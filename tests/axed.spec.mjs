import { test, expect, openTracker, openDetail, tab, names, card, toast, openEdit, save } from './app.mjs';

const axed = page => page.locator('#detailAxedBtn');
const filter = page => page.locator('#stateSelect');
const line = (page, name) => card(page, name).locator('.item-meta-line');

for (const category of ['READING', 'ANIME', 'SCREEN']) {
  test(`${category}: a title in Finished can be marked as axed and found by it`, async ({ page, app }) => {
    await app.addAll([{ russianName: 'Tower', status: 'WATCHED', category, episodeCount: 45, episodesWatched: 45 }, { russianName: 'Other', status: 'WATCHED', category, episodeCount: 12 }]);
    await page.goto(app.url);
    await openTracker(page, category);
    await tab(page, 'WATCHED').click();
    await openDetail(page, 'Tower');
    await axed(page).click();
    await expect(toast(page)).toHaveText('Marked as axed');
    await expect(axed(page)).toHaveClass(/\bon\b/);
    await expect(page.locator('#detailEpisodes')).toHaveText(/^45 \/ 45 .+ · Axed$/);
    await expect(page.locator('#detailStatusBadge')).toHaveText('Finished');
    await page.keyboard.press('Escape');
    await expect(line(page, 'Tower')).toContainText('Axed');
    await expect(line(page, 'Other')).not.toContainText('Axed');

    await filter(page).selectOption('Axed');
    await expect(names(page)).toHaveText(['Tower']);
    await page.reload();
    await tab(page, 'WATCHED').click();
    await expect(line(page, 'Tower'), 'still marked after a reload').toContainText('Axed');
    await filter(page).selectOption(category === 'READING' ? 'Ended' : 'Not axed');
    await expect(names(page)).toHaveText(['Other']);

    // an edit keeps the mark, and with the filter on, a title leaves the list together with its mark
    await filter(page).selectOption('Axed');
    await openEdit(page, 'Tower');
    await page.locator('#fYear').fill('2020');
    await save(page);
    await expect(line(page, 'Tower')).toContainText('2020');
    expect(await app.title('Tower', category)).toMatchObject({ axed: true, year: 2020, status: 'WATCHED' });
    await openDetail(page, 'Tower');
    await axed(page).click();
    await expect(toast(page)).toHaveText('Axed mark removed');
    await page.keyboard.press('Escape');
    await expect(page.locator('#listArea')).toContainText('Nothing matches the filters');
  });
}

test('an axed title is neither ended nor ongoing, and the check leaves it alone', async ({ page, app }) => {
  await app.addAll([{ russianName: 'Berserk', category: 'READING', axed: true }, { russianName: 'Nobody knows it', category: 'READING' }]);
  await page.goto(app.url);
  await openTracker(page, 'READING');
  await expect(line(page, 'Berserk')).toHaveText('Axed');
  for (const [state, wanted] of [['Ongoing', ['Nobody knows it']], ['Ended', []], ['Axed', ['Berserk']]]) {
    await filter(page).selectOption(state);
    await expect(names(page)).toHaveText(wanted);
  }
  await page.evaluate(() => { CHECK.pause = 0; });
  await page.locator('#checkEndedBtn').click();
  await expect(toast(page)).toHaveText('Checked 1, nothing new has ended');
  expect(app.outside.searches.filter(s => /Berserk/.test(s))).toEqual([]);
});

test('moving a title and adding it to Favorites keep the mark', async ({ page, app }) => {
  await app.add('Firefly', 'WATCHED', { category: 'SCREEN', axed: true });
  await page.goto(app.url);
  await openTracker(page, 'SCREEN');
  await tab(page, 'WATCHED').click();
  await openDetail(page, 'Firefly');
  await page.locator('#detailModal').getByText(/Add to Favorites/).click();
  await expect(async () => expect((await app.titles('SCREEN', 'FAVORITE'))[0]).toMatchObject({ russianName: 'Firefly', axed: true })).toPass();
  await page.locator('#detailMoveSelect').selectOption('Dropped');
  await page.locator('#detailMoveWrap button').click();
  await expect(async () => expect((await app.titles('SCREEN', 'DROPPED'))[0]).toMatchObject({ russianName: 'Firefly', axed: true })).toPass();
});
