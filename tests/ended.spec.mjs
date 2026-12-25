import { test, expect, openTracker, openDetail, tab, names, card, toast } from './app.mjs';

const check = page => page.locator('#checkEndedBtn');
const dialog = page => page.locator('#confirmDialog');
const book = (russianName, status, more) => ({ russianName, status, category: 'READING', ...more });

/** Opens Reading. The pause between two questions is there for the real AniList only. */
async function openReading(page, app, pause = 0) {
  await page.goto(app.url);
  await openTracker(page, 'READING');
  await expect(check(page)).toHaveText('↻ Check ended');
  await page.evaluate(ms => { CHECK.pause = ms; }, pause);
}

test('every title in Reading says if it has ended, by its number of chapters', async ({ page, app }) => {
  await app.add('Аниме', 'WATCHING', { episodeCount: 25 });
  await app.addAll([book('Done', 'WATCHING', { episodeCount: 156, episodesWatched: 126 }), book('Going on', 'WATCHING', { episodesWatched: 50 }), book('Not started', 'WATCHING')]);
  await page.goto(app.url);
  await expect(card(page, 'Аниме').locator('.item-meta-line')).toHaveText('25 ep.');
  await expect(page.locator('#endedSelect')).toBeHidden();
  await expect(check(page)).toBeHidden();

  await openTracker(page, 'READING');
  await expect(card(page, 'Done').locator('.item-meta-line')).toHaveText('156 / 126 ch.Ended');
  await expect(card(page, 'Going on').locator('.item-meta-line')).toHaveText('? / 50 ch.Ongoing');
  await expect(card(page, 'Not started').locator('.item-meta-line')).toHaveText('Ongoing');
  await page.locator('#endedSelect').selectOption('Ended');
  await expect(names(page)).toHaveText(['Done']);
  await page.locator('#endedSelect').selectOption('Ongoing');
  await expect(names(page)).toHaveText(['Going on', 'Not started']);
  await page.locator('#searchInput').fill('o');
  await expect(names(page)).toHaveText(['Going on', 'Not started']);

  await openTracker(page, 'ANIME');
  await expect(names(page), 'the filter stays in Reading').toHaveText(['Аниме']);
  await openTracker(page, 'READING');
  await expect(page.locator('#endedSelect')).toHaveValue('');
  await expect(names(page)).toHaveCount(3);
  await openDetail(page, 'Done');
  await expect(page.locator('#detailEpisodes')).toHaveText('156 / 126 ch. · Ended');
  await page.keyboard.press('Escape');
  await openDetail(page, 'Not started');
  await expect(page.locator('#detailEpisodes')).toHaveText('Ongoing');
});

test('the check finds titles that have ended since they were added', async ({ page, app }) => {
  await app.addAll([
    book('Only I Level Up', 'WILL_WATCH', { kind: 'MANHWA', year: 2018, episodesWatched: 50, rating: 4 }),   // Solo Leveling under another name
    book('Yagan Geunmu', 'WILL_WATCH', { adult: true }),                                                     // MangaDex only
    book('Under One Roof', 'WILL_WATCH', { kind: 'MANHWA', year: 2022 }),                                    // the one the services know is of 2010
    book('Nobody knows it', 'WILL_WATCH'), book('Berserk', 'WATCHING', { episodesWatched: 5 }), book('Known', 'WATCHED', { episodeCount: 7 }),
  ]);
  await openReading(page, app);
  await page.locator('#adultBtn').click();   // hidden titles are checked too
  await tab(page, 'WILL_WATCH').click();
  await check(page).click();
  await expect(dialog(page)).toContainText('Ended since the last check: 2Only I Level UpYagan Geunmu');
  await expect(check(page)).toHaveText('↻ Check ended');
  await dialog(page).getByRole('button', { name: 'Show ended' }).click();
  await expect(names(page)).toHaveText(['Only I Level Up']);
  await page.locator('#adultBtn').click();
  await expect(names(page)).toHaveText(['Only I Level Up', 'Yagan Geunmu18+']);

  expect(await app.title('Only I Level Up', 'READING')).toMatchObject({ episodeCount: 201, episodesWatched: 50, rating: 4, year: 2018, status: 'WILL_WATCH' });
  expect(await app.title('Yagan Geunmu', 'READING')).toMatchObject({ episodeCount: 40, adult: true });
  for (const name of ['Under One Roof', 'Nobody knows it', 'Berserk']) expect((await app.title(name, 'READING')).episodeCount, name).toBeNull();
  expect(app.outside.searches.filter(s => /Known/.test(s)), 'an ended title is not asked again').toEqual([]);

  await page.locator('#endedSelect').selectOption('');
  await check(page).click();
  await expect(toast(page)).toHaveText('Checked 3, nothing new has ended');
});

test('the check does not disturb what happens meanwhile', async ({ page, app }) => {
  await app.addAll([book('Berserk', 'WATCHING'), book('Solo Leveling', 'WATCHING', { episodesWatched: 1 })]);
  app.outside.slow = { anilist: 1000 };
  await openReading(page, app);
  await check(page).click();
  await expect(check(page)).toHaveText('■ 1 / 2');
  const solo = await app.title('Solo Leveling', 'READING');
  await app.call('PUT', `/api/anime/${solo.id}`, { ...solo, episodesWatched: 77 });
  await openTracker(page, 'ANIME');
  await expect(check(page)).toBeHidden();
  await dialog(page).getByRole('button', { name: 'Show ended' }).click();   // leads back to Reading
  await expect(names(page)).toHaveText(['Solo Leveling']);
  await expect(card(page, 'Solo Leveling').locator('.item-meta-line')).toHaveText('201 / 77 ch.Ended');
});

test('the check asks slowly, can be stopped, and says when the services are down', async ({ page, app }) => {
  await app.addAll(['One', 'Two', 'Three', 'Four'].map(name => book(name, 'WATCHING')));
  await openReading(page, app, 700);
  await check(page).click();
  await expect(check(page)).toHaveText('■ 2 / 4');
  await check(page).click();
  await expect(check(page)).toHaveText('↻ Check ended');
  await expect(toast(page)).toHaveText('Checked 2, nothing new has ended');
  const asked = app.outside.searches.length;
  await page.waitForTimeout(1500);
  expect(app.outside.searches.length, 'no more questions after the stop').toBe(asked);

  app.outside.down = new Set(['anilist', 'mangadex']);
  await check(page).click();
  await expect(toast(page)).toHaveText('Check stopped: Search sources are unavailable');
  await expect(check(page)).toHaveText('↻ Check ended');
});
