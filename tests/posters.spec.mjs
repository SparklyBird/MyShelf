import { test, expect, openTracker, openDetail, openEdit, save, cards, card, toast } from './app.mjs';

const picker = page => page.locator('#posterPicker');
const tiles = page => page.locator('.poster-tile');
const note = page => page.locator('#posterNote');

async function openFromCard(page, name) {
  await card(page, name).locator('.item-poster').hover();
  await card(page, name).locator('.poster-btn').click();
  await expect(picker(page)).toBeVisible();
}

for (const [category, name, found] of [['ANIME', 'Атака титанов', 6], ['READING', 'Solo Leveling', 9], ['SCREEN', 'Касабланка', 3]]) {
  test(`${category}: another poster is one click away`, async ({ page, app }) => {
    const old = 'https://images.example/old.jpg';
    await app.add(name, 'WATCHED', { category, imagePath: old });
    if (category !== 'READING') await app.add(name, 'FAVORITE', { category, imagePath: old });
    await page.goto(app.url);
    if (category !== 'ANIME') await openTracker(page, category);
    await page.locator('.tab[data-status="WATCHED"]').click();
    await openFromCard(page, name);
    await expect(note(page)).toContainText(`${found} found`);
    await expect(tiles(page)).toHaveCount(found + 1);          // the current one comes first
    await expect(tiles(page).first()).toHaveClass(/selected/);
    await tiles(page).nth(1).hover();
    await expect(page.locator('#posterZoom')).toBeVisible();
    await tiles(page).nth(1).click();
    await expect(toast(page)).toHaveText('Poster changed');
    const chosen = (await app.title(name, category)).imagePath;
    expect(chosen).not.toBe(old);
    if (category !== 'READING') expect((await app.titles(category, 'FAVORITE'))[0].imagePath).toBe(chosen);
    await expect(tiles(page).nth(1)).toHaveClass(/selected/);
    await tiles(page).first().click();                         // and back
    await expect.poll(async () => (await app.title(name, category)).imagePath).toBe(old);
    await page.keyboard.press('Escape');
    await expect(picker(page)).toBeHidden();
    await expect(card(page, name).locator('.item-poster img')).toHaveAttribute('src', old);
  });
}

test('the detail window shows the new poster too', async ({ page, app }) => {
  await app.add('Атака титанов', 'WATCHING');
  await page.goto(app.url);
  await openDetail(page, 'Атака титанов');
  await page.locator('#detailModal .poster-btn').click();
  await tiles(page).first().click();
  await expect(page.locator('#detailImg')).toBeVisible();
  await expect(page.locator('#detailImg')).toHaveAttribute('src', /images\.example/);
  await page.keyboard.press('Escape');
  await expect(picker(page)).toBeHidden();
  await expect(page.locator('#detailModal'), 'Esc closes only the picker').toBeVisible();
});

test('in the form the poster is saved together with the rest', async ({ page, app }) => {
  await app.add('Атака титанов', 'WATCHING');
  await page.goto(app.url);
  await openEdit(page, 'Атака титанов');
  await page.locator('#editModal .poster-btn').click();
  await tiles(page).first().click();
  await expect(page.locator('#imgUrl')).toHaveValue(/images\.example/);
  expect((await app.title('Атака титанов')).imagePath).toBeNull();
  await page.locator('.poster-picker-close').click();
  await save(page);
  await expect(card(page, 'Атака титанов').locator('.item-poster img')).toBeVisible();
  expect((await app.title('Атака титанов')).imagePath).toContain('images.example');
});

test('another title can be typed, and a click beside the picker only closes it', async ({ page, app }) => {
  await app.addAll([{ russianName: 'Что-то непонятное' }, { russianName: 'Другое' }]);
  await page.goto(app.url);
  await openFromCard(page, 'Что-то непонятное');
  await expect(note(page)).toContainText('Nothing found');
  await page.locator('#posterQuery').fill('Frieren');
  await page.locator('#posterQuery').press('Enter');
  await expect(note(page)).toContainText('found');
  await expect(tiles(page).first()).toBeVisible();
  await card(page, 'Другое').locator('.item-info').click({ position: { x: 600, y: 10 } });
  await expect(picker(page)).toBeHidden();
  await expect(page.locator('#detailModal')).toBeHidden();
});

test('a remake gets its own posters', async ({ page, app }) => {
  await app.add('Дюна', 'WATCHING', { category: 'SCREEN', year: 1984 });
  await page.goto(app.url);
  await openTracker(page, 'SCREEN');
  await openFromCard(page, 'Дюна');
  await expect(note(page)).toContainText('Дюна (1984)');
  await tiles(page).first().click();
  await expect.poll(async () => (await app.title('Дюна', 'SCREEN')).imagePath).toContain('/841-');
});

test('a new title without a name asks what to look for', async ({ page, app }) => {
  await page.goto(app.url);
  await page.locator('#addBtn').click();
  await page.locator('#editModal .poster-btn').click();
  await expect(note(page)).toHaveText('Type a title and press Enter');
  await page.keyboard.type('Frieren');
  await page.keyboard.press('Enter');
  await expect(tiles(page).first()).toBeVisible();
});

test('covers of seasons and of other languages come from MangaBaka', async ({ page, app }) => {
  await app.add('Solo Leveling', 'WATCHING', { category: 'READING' });
  await app.add('Hidden Gem', 'WATCHING', { category: 'READING' });
  await page.goto(app.url);
  await openTracker(page, 'READING');
  await openFromCard(page, 'Solo Leveling');
  await expect(tiles(page).locator('span'), 'no banners, no backs, and volume 1 in Japanese once')
    .toHaveText(['AniList', 'MAL', 'MAL', 'Season 1 · KO', 'Season 1 · EN', 'Vol. 1 · JA', 'Vol. 2 · JA', 'Vol. 3 · JA', 'Vol. 1 · DE']);
  await page.keyboard.press('Escape');
  await openFromCard(page, 'Hidden Gem');         // a title that no other source knows
  await expect(note(page)).toHaveText('Hidden Gem · 1 found');
  await tiles(page).first().click();
  await expect.poll(async () => (await app.title('Hidden Gem', 'READING')).imagePath).toContain('baka');
});

test('a name that only MangaBaka knows leads to the right title', async ({ page, app }) => {
  await app.add('Under One Roof', 'WATCHING', { category: 'READING', japaneseName: 'I Alone Got Stronger' });
  await page.goto(app.url);
  await openTracker(page, 'READING');
  await openFromCard(page, 'Under One Roof');
  await expect(tiles(page).filter({ hasText: 'Season 1 · EN' })).toBeVisible();
});

test('the picker works without MangaBaka and TMDB', async ({ page, app }) => {
  for (const service of ['mangabaka', 'tmdb']) app.outside.down.add(service);
  await app.add('Атака титанов', 'WATCHING');
  await app.add('Solo Leveling', 'WATCHING', { category: 'READING' });
  await page.goto(app.url);
  await openFromCard(page, 'Атака титанов');
  await expect(note(page)).toContainText('3 found');
  await page.keyboard.press('Escape');
  await openTracker(page, 'READING');
  await openFromCard(page, 'Solo Leveling');
  await expect(note(page)).toContainText('6 found');
});

test('sources that are down are reported', async ({ page, app }) => {
  for (const service of ['tenrai', 'shikimori', 'anilist']) app.outside.down.add(service);
  await app.add('Атака титанов', 'WATCHING');
  await page.goto(app.url);
  await expect(cards(page)).toHaveCount(1);
  await openFromCard(page, 'Атака титанов');
  await expect(note(page)).toContainText('unavailable');
});
