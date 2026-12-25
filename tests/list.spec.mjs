import { test, expect, openTracker, tab, count, names, cards, card, toast, scrollToEnd } from './app.mjs';

const pad = n => String(n).padStart(3, '0');
/** 120 titles are three pages. T001 is on top, so T120 is what the page sees last. */
const many = (more = () => ({})) => Array.from({ length: 120 }, (_, i) => ({ russianName: `T${pad(i + 1)}`, ...more(i + 1) }));
const shown = page => names(page).allInnerTexts();
const result = page => page.locator('#resultCount');

test('a long tab loads page by page without gaps', async ({ page, app }) => {
  await app.addAll(many());
  await page.goto(app.url);
  await expect(cards(page).first()).toContainText('T001');
  await expect(result(page), 'the whole tab, not only what is loaded').toHaveText('120 anime');
  expect(await cards(page).count()).toBeLessThan(120);
  await scrollToEnd(page, 120);
  expect(await shown(page)).toEqual(many().map(t => t.russianName));
  await expect(result(page)).toHaveText('120 anime');
});

test('a screen taller than one page of the list is filled', async ({ page, app }) => {
  await app.addAll(many());
  await page.setViewportSize({ width: 1280, height: 40_000 });
  await page.goto(app.url);
  await expect(cards(page)).toHaveCount(120);
  await page.locator('#sortSelect').selectOption('name_desc');
  await expect(names(page).first()).toHaveText('T120');
  await expect(cards(page)).toHaveCount(120);
  await page.locator('#searchInput').fill('t');
  await expect(page.locator('.search-group-separator')).toHaveCount(1);
  await expect(cards(page)).toHaveCount(120);
});

test('sorting covers the whole tab, not only the loaded part', async ({ page, app }) => {
  // the best values are at the end, where nothing is loaded yet
  await app.addAll(many(i => ({ rating: i === 120 ? 5 : 3, episodeCount: i, year: 2000 })));
  await page.goto(app.url);
  await expect(cards(page).first()).toContainText('T001');
  const first = { name_desc: 'T120', rating_desc: 'T120', episodes_desc: 'T120', date_asc: 'T120', name_asc: 'T001', episodes_asc: 'T001', date_desc: 'T001' };
  for (const [sort, name] of Object.entries(first)) {
    await page.locator('#sortSelect').selectOption(sort);
    await expect(names(page).first(), sort).toHaveText(name);
  }
  await page.locator('#sortSelect').selectOption('name_desc');
  await expect(names(page).first()).toHaveText('T120');
  await scrollToEnd(page, 120);
  expect(await shown(page)).toEqual(many().map(t => t.russianName).reverse());
});

test('filters cover the whole tab and stay on while scrolling', async ({ page, app }) => {
  await app.addAll(many(i => ({ genres: i % 2 ? ['Драма'] : ['Экшен'], rating: i > 100 ? 5 : 2, year: i > 110 ? 2020 : 2000 })));
  await page.goto(app.url);
  await expect(cards(page).first()).toContainText('T001');

  await page.locator('#filterToggleBtn').click();
  await page.locator('#genreTrigger').click();
  await page.locator('#genreDropdownList').getByText('Драма', { exact: true }).click();
  await page.locator('.btn-apply').click();
  await expect(result(page)).toHaveText('60 anime');
  await expect(page.locator('#filterActiveDot')).toBeVisible();
  await scrollToEnd(page, 60);
  expect((await shown(page)).every(name => +name.slice(1) % 2)).toBe(true);

  await page.locator('.rating-filter-btn[data-rating="4"]').click();
  await expect(names(page)).toHaveText(['T101', 'T103', 'T105', 'T107', 'T109', 'T111', 'T113', 'T115', 'T117', 'T119']);
  await page.locator('#filterYearFrom').fill('2010');
  await page.locator('.btn-apply').click();
  await expect(names(page)).toHaveText(['T111', 'T113', 'T115', 'T117', 'T119']);
  await page.locator('#filterYearTo').fill('2015');
  await page.locator('.btn-apply').click();
  await expect(page.locator('#listArea')).toContainText('Nothing matches the filters');

  await page.locator('.btn-reset').click();
  await expect(result(page)).toHaveText('120 anime');
  await expect(page.locator('#filterActiveDot')).toBeHidden();
  await expect(page.locator('#genreTriggerLabel')).toHaveText('Укажите жанры');
});

test('old movies are shown without any filter', async ({ page, app }) => {
  await app.add('Касабланка', 'WATCHING', { category: 'SCREEN', year: 1942 });
  await app.add('Скоро', 'WATCHING', { category: 'SCREEN', year: 2034 });
  await page.goto(app.url);
  await openTracker(page, 'SCREEN');
  await expect(names(page)).toHaveText(['Скоро', 'Касабланка']);
  await page.locator('#filterToggleBtn').click();
  await page.locator('#filterYearTo').fill('1950');
  await page.locator('#filterYearTo').press('Enter');
  await expect(names(page)).toHaveText(['Касабланка']);
});

test('filters do not follow into another tracker', async ({ page, app }) => {
  await app.add('Аниме', 'WATCHING', { rating: 5 });
  await app.add('Манга', 'WATCHING', { category: 'READING' });
  await page.goto(app.url);
  await page.locator('#filterToggleBtn').click();
  await page.locator('.rating-filter-btn[data-rating="4"]').click();
  await expect(names(page)).toHaveText(['Аниме']);
  await openTracker(page, 'READING');
  await expect(names(page)).toHaveText(['Манга']);
  await expect(page.locator('#filterActiveDot')).toBeHidden();
  await page.locator('#filterToggleBtn').click();
  await expect(page.locator('.rating-filter-btn[data-rating="0"]')).toHaveClass(/active/);
});

test('"No image" finds titles anywhere in a long tab', async ({ page, app }) => {
  await app.addAll(many(i => ({ imagePath: i === 115 ? null : 'https://images.example/a.jpg' })));
  await app.add('Без постера', 'DROPPED');
  await app.add('С постером', 'DROPPED', { imagePath: 'https://images.example/a.jpg' });
  await page.goto(app.url);
  await expect(cards(page).first()).toContainText('T001');
  await page.locator('#noImageBtn').click();
  await expect(names(page)).toHaveText(['T115']);
  await expect(result(page)).toHaveText('1 anime');
  await tab(page, 'DROPPED').click();
  await expect(names(page)).toHaveText(['Без постера']);
  await tab(page, 'WATCHING').click();
  await expect(names(page)).toHaveText(['T115']);
  await page.locator('#noImageBtn').click();
  await expect(result(page)).toHaveText('120 anime');

  await openTracker(page, 'READING');
  await page.locator('#noImageBtn').click();
  await expect(page.locator('#noImageBtn')).toHaveText('All titles');
});

test('18+ titles and types can be filtered, and the choice is remembered', async ({ page, app }) => {
  await app.add('Манга', 'WATCHING', { category: 'READING', kind: 'MANGA' });
  await app.add('Манхва', 'WATCHING', { category: 'READING', kind: 'MANHWA', adult: true });
  await page.goto(app.url);
  await openTracker(page, 'READING');
  await expect(names(page)).toHaveText(['Манхва18+', 'Манга']);
  await page.locator('#adultBtn').click();
  await expect(names(page)).toHaveText(['Манга']);
  await expect(count(page, 'WATCHING')).toHaveText('1');
  await page.reload();
  await expect(names(page)).toHaveText(['Манга']);
  await page.locator('#adultBtn').click();
  await expect(cards(page)).toHaveCount(2);
  await page.locator('#kindSelect').selectOption('MANHWA');
  await expect(names(page)).toHaveText(['Манхва18+']);
  await page.locator('#kindSelect').selectOption('');
  await expect(cards(page)).toHaveCount(2);
});

test('a slow tab does not replace the one opened after it', async ({ page, app }) => {
  await app.add('Медленное', 'DROPPED');
  await app.add('Быстрое', 'WATCHED');
  await page.goto(app.url);
  await expect(page.locator('#listArea')).toContainText('Nothing here');
  await page.route(/status=DROPPED/, async route => { await new Promise(r => setTimeout(r, 800)); await route.continue(); });
  await tab(page, 'DROPPED').click();
  await tab(page, 'WATCHED').click();
  await expect(names(page)).toHaveText(['Быстрое']);
  await page.waitForTimeout(1200);
  await expect(names(page)).toHaveText(['Быстрое']);
});

test('a list that cannot be loaded says so', async ({ page, app }) => {
  await page.goto(app.url);
  await page.route(/\/api\/anime\?/, route => route.abort());
  await tab(page, 'DROPPED').click();
  await expect(toast(page)).toBeVisible();
  await expect(page.locator('#listArea .spinner')).toHaveCount(0);
  await expect(page.locator('#listArea')).toContainText(/could not/i);
  await page.unroute(/\/api\/anime\?/);
  await tab(page, 'WATCHED').click();
  await expect(page.locator('#listArea')).toContainText('Nothing here yet');
});

test('a card shows everything it knows and nothing it does not', async ({ page, app }) => {
  await app.add('Пусто', 'WATCHING');
  await app.add('Идёт', 'WATCHING', { episodesWatched: 7 });
  await app.add('<img src=x onerror=alert(1)> & "co"', 'WATCHING', { japaneseName: '<b>bold</b>', rating: 3.5, year: 1999, episodeCount: 24, episodesWatched: 0, description: '<script>alert(1)</script>',
    genres: ['Экшен', '"><img src=x onerror=alert(1)>'], imagePath: 'https://images.example/a.jpg"onerror="alert(1)', adult: true });
  await app.add('Сломанный постер', 'WATCHING', { imagePath: 'https://images.example/broken.jpg' });
  page.on('dialog', dialog => { throw new Error(`The title ran a script: ${dialog.message()}`); });
  await page.goto(app.url);
  await expect(cards(page)).toHaveCount(4);

  const full = cards(page).nth(1);
  await expect(full.locator('.item-title')).toHaveText('<img src=x onerror=alert(1)> & "co"18+');
  await expect(full.locator('.item-japanese')).toHaveText('<b>bold</b>');
  await expect(full.locator('.item-synopsis')).toHaveText('<script>alert(1)</script>');
  await expect(full.locator('.item-meta-line')).toContainText('1999');
  await expect(full.locator('.item-meta-line')).toContainText('24 / 0 ep.');
  await expect(full.locator('.istar-full')).toHaveCount(3);
  await expect(full.locator('.istar-half')).toHaveCount(1);
  await expect(full.locator('.item-info img')).toHaveCount(0);
  await expect(full.locator('.item-poster img')).toHaveAttribute('src', 'https://images.example/a.jpg"onerror="alert(1)');

  await expect(card(page, 'Сломанный постер').locator('.item-poster-placeholder')).toBeVisible();
  await expect(card(page, 'Пусто').locator('.item-meta-line')).toHaveCount(0);
  await expect(card(page, 'Идёт').locator('.item-meta-line')).toContainText('? / 7 ep.');
});
