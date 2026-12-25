import { test, expect, openTracker, openDetail, tab, count, names, cards, card, toast, clickStar } from './app.mjs';

const detail = page => page.locator('#detailModal');
const confirm = page => page.locator('#confirmDialog');
const favorite = page => page.locator('#detailFavoriteBtn');

test('the detail window shows everything', async ({ page, app }) => {
  await app.add('<i>Наруто</i>', 'WATCHED', { japaneseName: 'Naruto', year: 2002, episodeCount: 220, episodesWatched: 0, rating: 4.5, genres: ['Экшен'], description: 'Line 1\n<b>Line 2</b>', imagePath: 'https://images.example/a.jpg' });
  await app.add('Пусто', 'WATCHED');
  await page.goto(app.url);
  await tab(page, 'WATCHED').click();
  await openDetail(page, '<i>Наруто</i>');
  await expect(page.locator('#detailJapanese')).toHaveText('Naruto');
  await expect(page.locator('#detailStatusBadge')).toHaveText('Finished');
  await expect(page.locator('#detailYear')).toHaveText('2002');
  await expect(page.locator('#detailEpisodes')).toHaveText('220 / 0 ep.');
  await expect(page.locator('#detailGenres')).toHaveText('Экшен');
  await expect(page.locator('#detailSynopsis')).toHaveText('Line 1\n<b>Line 2</b>');
  await expect(page.locator('#detailImg')).toHaveAttribute('src', 'https://images.example/a.jpg');
  await page.keyboard.press('Escape');
  await expect(detail(page)).toBeHidden();

  await openDetail(page, 'Пусто');
  for (const id of ['detailYear', 'detailEpisodes', 'detailImg']) await expect(page.locator(`#${id}`)).toBeHidden();
  for (const id of ['detailJapanese', 'detailGenres', 'detailSynopsis']) await expect(page.locator(`#${id}`)).toHaveText('');
});

test('a rating is saved at once and seen everywhere', async ({ page, app }) => {
  await app.add('Наруто', 'WATCHED');
  await app.add('Наруто', 'FAVORITE');
  await page.goto(app.url);
  await tab(page, 'WATCHED').click();
  await openDetail(page, 'Наруто');
  await clickStar(page, '#detailStars', 4, 'left');
  await expect(toast(page)).toContainText('3.5');
  for (const status of ['WATCHED', 'FAVORITE']) expect((await app.titles('ANIME', status))[0].rating).toBe(3.5);
  await expect(card(page, 'Наруто').locator('.istar-full'), 'the card behind the window').toHaveCount(3);
  await clickStar(page, '#detailStars', 4, 'left');
  await expect(toast(page)).toContainText(/removed/i);
  for (const status of ['WATCHED', 'FAVORITE']) expect((await app.titles('ANIME', status))[0].rating).toBeNull();
  await page.keyboard.press('Escape');
  await expect(card(page, 'Наруто').locator('.item-stars')).toHaveCount(0);
});

test('the 18+ mark can be set and removed', async ({ page, app }) => {
  await app.add('Наруто', 'WATCHING');
  await page.goto(app.url);
  await openDetail(page, 'Наруто');
  await page.locator('#detailAdultBtn').click();
  await expect(page.locator('#detailAdultBtn')).toHaveClass(/on/);
  await expect(page.locator('.badge-adult')).toHaveCount(1);
  await page.locator('#detailAdultBtn').click();
  await expect(page.locator('#detailAdultBtn')).not.toHaveClass(/on/);
  await expect(page.locator('.badge-adult')).toHaveCount(0);
  await page.locator('#detailAdultBtn').click();
  await expect(page.locator('.badge-adult')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await page.locator('#adultBtn').click();
  await expect(cards(page)).toHaveCount(0);
});

test('favorites are added and removed with one button', async ({ page, app }) => {
  await app.add('Наруто', 'WATCHED', { rating: 5, imagePath: 'https://images.example/a.jpg' });
  await page.goto(app.url);
  await tab(page, 'WATCHED').click();
  await openDetail(page, 'Наруто');
  await expect(favorite(page)).toHaveText('☆ Add to Favorites');
  await favorite(page).dblclick();
  await expect(favorite(page)).toHaveText('★ Remove Favorite');
  await expect(count(page, 'FAVORITE')).toHaveText('1');
  expect(await app.titles('ANIME', 'FAVORITE')).toMatchObject([{ russianName: 'Наруто', rating: 5, imagePath: 'https://images.example/a.jpg' }]);

  await favorite(page).click();
  await expect(confirm(page)).toContainText('It will still exist in Finished');
  await confirm(page).getByText('Cancel').click();
  await expect(count(page, 'FAVORITE')).toHaveText('1');
  await favorite(page).click();
  await confirm(page).getByRole('button', { name: 'Remove' }).click();
  await expect(favorite(page)).toHaveText('☆ Add to Favorites');
  await expect(count(page, 'FAVORITE')).toHaveText('0');
  await expect(count(page, 'WATCHED')).toHaveText('1');
});

test('a favorite can be removed from inside Favorites', async ({ page, app }) => {
  await app.add('Наруто', 'WATCHED');
  await app.add('Наруто', 'FAVORITE');
  await app.add('Только здесь', 'FAVORITE');
  await page.goto(app.url);
  await tab(page, 'FAVORITE').click();
  await openDetail(page, 'Наруто');
  await expect(page.locator('#detailMoveWrap')).toBeHidden();
  await favorite(page).click();
  await confirm(page).getByRole('button', { name: 'Remove' }).click();
  await expect(detail(page)).toBeHidden();
  await expect(names(page)).toHaveText(['Только здесь']);
  await openDetail(page, 'Только здесь');
  await favorite(page).click();
  await expect(confirm(page)).toContainText('not in any other tab');
});

test('a remake with the same name is not the favorite', async ({ page, app }) => {
  await app.add('Дюна', 'WATCHED', { category: 'SCREEN', year: 1984 });
  await app.add('Дюна', 'WATCHED', { category: 'SCREEN', year: 2021 });
  await app.add('Дюна', 'FAVORITE', { category: 'SCREEN', year: 2021 });
  await page.goto(app.url);
  await openTracker(page, 'SCREEN');
  await tab(page, 'WATCHED').click();
  await cards(page).nth(1).locator('.item-title').click();
  await expect(page.locator('#detailYear')).toHaveText('1984');
  await expect(favorite(page)).toHaveText('☆ Add to Favorites');
  await page.keyboard.press('Escape');
  await cards(page).nth(0).locator('.item-title').click();
  await expect(page.locator('#detailYear')).toHaveText('2021');
  await expect(favorite(page)).toHaveText('★ Remove Favorite');
});

test('titles move between tabs', async ({ page, app }) => {
  await app.addAll([{ russianName: 'Наруто', rating: 5, adult: true }, { russianName: 'Блич' }]);
  await page.goto(app.url);
  await openDetail(page, 'Блич');
  await page.locator('#detailMoveSelect').selectOption('DROPPED');
  await page.locator('#detailMoveWrap button').click();
  await expect(toast(page)).toHaveText('Moved to Dropped!');
  await expect(detail(page)).toBeHidden();
  await expect(cards(page)).toHaveCount(1);
  await expect(count(page, 'DROPPED')).toHaveText('1');
  expect((await app.titles())[0]).toMatchObject({ russianName: 'Наруто', rating: 5, adult: true });
});

test('deleting asks first and takes the favorite along', async ({ page, app }) => {
  await app.addAll([{ russianName: 'Наруто "Shippuuden" <1>' }, { russianName: 'Блич' }]);
  await app.add('Наруто "Shippuuden" <1>', 'FAVORITE');
  await page.goto(app.url);
  await openDetail(page, 'Наруто "Shippuuden" <1>');
  await page.locator('#detailDeleteBtn').click();
  await expect(confirm(page)).toContainText('Delete "Наруто "Shippuuden" <1>"?');
  await page.keyboard.press('Escape');
  await expect(confirm(page)).toBeHidden();
  await expect(detail(page), 'Esc closes one window at a time').toBeVisible();
  await page.locator('#detailDeleteBtn').click();
  await confirm(page).getByRole('button', { name: 'Delete' }).click();
  await expect(toast(page)).toContainText('also removed from Favorites');
  await expect(names(page)).toHaveText(['Блич']);
  await expect(count(page, 'FAVORITE')).toHaveText('0');
});

test('deleting far down in a long tab keeps the place', async ({ page, app }) => {
  await app.addAll(Array.from({ length: 120 }, (_, i) => ({ russianName: `T${i + 1}` })));
  await page.goto(app.url);
  await expect(async () => { await page.mouse.wheel(0, 20_000); await expect(card(page, 'T90')).toBeAttached({ timeout: 300 }); }).toPass();
  await card(page, 'T80').scrollIntoViewIfNeeded();
  await openDetail(page, 'T80');
  await page.locator('#detailDeleteBtn').click();
  await confirm(page).getByRole('button', { name: 'Delete' }).click();
  await expect(card(page, 'T80')).toHaveCount(0);
  await expect(card(page, 'T81')).toBeInViewport();
  await expect(page.locator('#resultCount')).toHaveText('119 anime');
});

test('the window shows the title that was clicked last', async ({ page, app }) => {
  const slow = await app.add('Медленное', 'WATCHING');
  await app.add('Быстрое', 'WATCHING');
  await page.goto(app.url);
  await page.route(`**/api/anime/${slow.id}`, async route => { await new Promise(r => setTimeout(r, 900)); await route.continue(); });
  await card(page, 'Медленное').locator('.item-title').click();
  await openDetail(page, 'Быстрое');
  await page.waitForTimeout(1200);
  await expect(page.locator('#detailRussian')).toHaveText('Быстрое');
});

test('a title deleted in another window is reported', async ({ page, app }) => {
  const title = await app.add('Наруто', 'WATCHING');
  await page.goto(app.url);
  await expect(cards(page)).toHaveCount(1);
  await app.call('DELETE', `/api/anime/${title.id}`);
  await card(page, 'Наруто').locator('.item-title').click();
  await expect(toast(page)).toContainText(/issue|not/i);
  await expect(detail(page)).toBeHidden();
});
