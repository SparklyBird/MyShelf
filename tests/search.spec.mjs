import { test, expect, tab, names, cards, card, openDetail, scrollToEnd } from './app.mjs';

const search = page => page.locator('#searchInput');
const groups = page => page.locator('.search-group-separator h3');

test('search looks through all tabs and groups what it finds', async ({ page, app }) => {
  await app.add('Атака титанов', 'WATCHED', { japaneseName: 'Shingeki no Kyojin' });
  await app.add('Атака титанов 2', 'WATCHING');
  await app.add('Наруто', 'WATCHING');
  await app.add('Атака в манге', 'WATCHING', { category: 'READING' });
  await page.goto(app.url);
  await search(page).fill('  АТАКА ');
  await expect(groups(page)).toHaveText(['Watching', 'Finished']);
  await expect(names(page)).toHaveText(['Атака титанов 2', 'Атака титанов']);
  await expect(page.locator('#resultCount')).toHaveText('2 anime');
  await search(page).fill('kyojin');
  await expect(names(page)).toHaveText(['Атака титанов']);
  await search(page).fill('нет такого');
  await expect(page.locator('#listArea')).toContainText('No results');
  await search(page).fill('');
  await expect(names(page)).toHaveText(['Наруто', 'Атака титанов 2']);
});

test('in Favorites only favorites are searched', async ({ page, app }) => {
  for (const status of ['WATCHED', 'FAVORITE']) await app.add('Наруто', status);
  await app.add('Наруто: фильм', 'WATCHED');
  await page.goto(app.url);
  await tab(page, 'FAVORITE').click();
  await search(page).fill('наруто');
  await expect(names(page)).toHaveText(['Наруто']);
});

test('a title that is only in Favorites is found from other tabs too', async ({ page, app }) => {
  await app.add('Наруто', 'FAVORITE');
  for (const status of ['WATCHED', 'FAVORITE']) await app.add('Наруто 2', status);
  await page.goto(app.url);
  await search(page).fill('наруто');
  await expect(groups(page)).toHaveText(['Finished', 'Favorite']);
  await expect(names(page)).toHaveText(['Наруто 2', 'Наруто']);
});

test('sorting and filters work on search results and keep the groups', async ({ page, app }) => {
  await app.addAll([{ russianName: 'Т Б', rating: 5 }, { russianName: 'Т А', rating: 3 }, { russianName: 'Т В', rating: 5, status: 'DROPPED' }, { russianName: 'Т Г', rating: 1, status: 'WATCHED' },
    { russianName: 'Т Д', rating: 5, status: 'WATCHED', adult: true }]);
  await page.goto(app.url);
  await page.locator('#adultBtn').click();
  await search(page).fill('т');
  await expect(names(page)).toHaveText(['Т Б', 'Т А', 'Т Г', 'Т В']);
  await page.locator('#sortSelect').selectOption('name_asc');
  await expect(names(page)).toHaveText(['Т А', 'Т Б', 'Т Г', 'Т В']);
  await page.locator('#filterToggleBtn').click();
  await page.locator('.rating-filter-btn[data-rating="4"]').click();
  await expect(names(page)).toHaveText(['Т Б', 'Т В']);
  await expect(groups(page), 'a group without results is left out').toHaveText(['Watching', 'Dropped']);
  await expect(page.locator('#resultCount')).toHaveText('2 anime');
  await page.locator('.btn-reset').click();
  await expect(cards(page)).toHaveCount(4);
});

test('many results come step by step while scrolling', async ({ page, app }) => {
  const some = (tab, status) => Array.from({ length: 70 }, (_, i) => ({ russianName: `${tab} ${i + 1}`, status }));
  await app.addAll([...some('Смотрю', 'WATCHING'), ...some('Досмотрено', 'WATCHED')]);
  await page.goto(app.url);
  await expect(page.locator('#resultCount')).toHaveText('70 anime');
  await search(page).fill('т');   // a Cyrillic letter of "Смотрю" and of "Досмотрено"
  await expect(page.locator('#resultCount')).toHaveText('140 anime');
  await expect(groups(page)).toHaveText(['Watching']);
  await expect(cards(page)).toHaveCount(50);
  await scrollToEnd(page, 140);
  await expect(groups(page)).toHaveText(['Watching', 'Finished']);
  expect(await names(page).allInnerTexts()).toEqual([...some('Смотрю'), ...some('Досмотрено')].map(t => t.russianName));

  await openDetail(page, 'Досмотрено 40');
  await page.locator('#detailDeleteBtn').click();
  await page.locator('#confirmDialog').getByRole('button', { name: 'Delete' }).click();
  await expect(page.locator('#resultCount')).toHaveText('139 anime');
  await expect(card(page, 'Досмотрено 41'), 'the place in the results is kept').toBeInViewport();
});

test('a slow answer does not replace a newer search', async ({ page, app }) => {
  await app.addAll([{ russianName: 'Аниме один' }, { russianName: 'Аниме два' }]);
  await page.goto(app.url);
  await expect(cards(page)).toHaveCount(2);
  await page.route(url => url.pathname.endsWith('/search') && url.searchParams.get('q') === 'аниме', async route => { await new Promise(r => setTimeout(r, 1200)); await route.continue(); });
  await search(page).fill('аниме');
  await page.waitForTimeout(400);
  await search(page).fill('аниме два');
  await expect(names(page)).toHaveText(['Аниме два']);
  await page.waitForTimeout(1300);
  await expect(names(page)).toHaveText(['Аниме два']);
});

test('switching the tab ends the search at once', async ({ page, app }) => {
  await app.add('Наруто', 'WATCHING');
  await app.add('Блич', 'DROPPED');
  await page.goto(app.url);
  await expect(cards(page)).toHaveCount(1);
  await search(page).fill('наруто');
  await tab(page, 'DROPPED').click();
  await expect(search(page)).toHaveValue('');
  await page.waitForTimeout(700);
  await expect(names(page)).toHaveText(['Блич']);
  await expect(groups(page)).toHaveCount(0);
});

test('a list that loads late does not replace search results', async ({ page, app }) => {
  await app.addAll([{ russianName: 'Наруто' }, { russianName: 'Блич' }]);
  await page.route(/\/api\/anime\?/, async route => { await new Promise(r => setTimeout(r, 1000)); await route.continue(); });
  await page.goto(app.url);
  await search(page).fill('блич');
  await expect(names(page)).toHaveText(['Блич']);
  await page.waitForTimeout(1200);
  await expect(names(page)).toHaveText(['Блич']);
});

for (const query of ['100%', '_', "'", '"', '<b>', '&', '\\', '#1', '+', '😀']) {
  test(`search for ${query}`, async ({ page, app }) => {
    await app.addAll([{ russianName: `Название ${query} здесь` }, { russianName: 'Другое' }]);
    await page.goto(app.url);
    await expect(cards(page)).toHaveCount(2);
    await search(page).fill(query);
    await expect(names(page)).toHaveText([`Название ${query} здесь`]);
  });
}
