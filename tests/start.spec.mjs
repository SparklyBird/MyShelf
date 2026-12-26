import { test, expect, TRACKERS, openTracker, tab, names, cards } from './app.mjs';

const EXPECTED = {
  ANIME: { title: 'Anime Tracker', color: '#fe3635', tabs: ['Watching', 'Will Watch', 'Finished', 'Favorite', 'Dropped'], total: 'Episodes total', done: 'Watched ep.', original: 'Japanese Name', types: null, adult: true, states: ['Axed or not', 'Axed', 'Not axed'], search: 'Search MAL', noun: 'anime' },
  READING: { title: 'Reading Tracker', color: '#913fe2', tabs: ['Reading', 'Will Read', 'Finished', 'Dropped'], total: 'Chapters total', done: 'Read ch.', original: 'Original Name', types: ['All types', 'Manga', 'Manhwa', 'Manhua'], adult: true, states: ['Ended or not', 'Ended', 'Ongoing', 'Axed'], search: 'Search', noun: 'titles' },
  SCREEN: { title: 'Movies & Series Tracker', color: '#2563eb', tabs: ['Watching', 'Will Watch', 'Finished', 'Favorite', 'Dropped'], total: 'Episodes total', done: 'Watched ep.', original: 'Original Name', types: ['All types', 'Movie', 'Series'], adult: false, states: ['Axed or not', 'Axed', 'Not axed'], search: 'Search TMDB', noun: 'titles' },
};

for (const [tracker, wanted] of Object.entries(EXPECTED)) {
  test(`${tracker}: own name, color, tabs, and fields, also after a reload`, async ({ page, app }) => {
    await page.goto(app.url);
    await openTracker(page, tracker);
    for (const reloaded of [false, true]) {
      if (reloaded) await page.reload();
      await expect(page.locator('#logoBtn')).toContainText(wanted.title);
      await expect(page).toHaveTitle(wanted.title);
      await expect(page.locator('.tab')).toHaveCount(wanted.tabs.length);
      expect((await page.locator('.tab').allInnerTexts()).map(t => t.replace(/\s*\d+$/, '').trim())).toEqual(wanted.tabs);
      expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--accent').trim())).toBe(wanted.color);
      await expect(page.locator('#searchInput')).toHaveAttribute('placeholder', `Search ${wanted.noun}...`);
      await expect(page.locator('#adultBtn')).toBeVisible({ visible: wanted.adult });
      await expect(page.locator('#kindSelect')).toBeVisible({ visible: !!wanted.types });
      expect(await page.locator('#stateSelect option').allInnerTexts()).toEqual(wanted.states);
      if (wanted.types) expect(await page.locator('#kindSelect option').allInnerTexts()).toEqual(wanted.types);
      await expect(page.locator('#listArea')).toContainText('Nothing here yet');
      await expect(page.locator('#resultCount')).toHaveText(`0 ${wanted.noun}`);
    }
    await page.locator('#addBtn').click();
    await expect(page.locator('#lblTotal')).toHaveText(wanted.total);
    await expect(page.locator('#lblDone')).toHaveText(wanted.done);
    await expect(page.locator('#lblOriginal')).toHaveText(wanted.original);
    await expect(page.locator('#tenraiBtn')).toHaveText(wanted.search);
    await expect(page.locator('#kindRow')).toBeVisible({ visible: !!wanted.types });
    await expect(page.locator('#tmdbCredit')).toBeVisible({ visible: tracker === 'SCREEN' });
    expect(await page.locator('#fStatus option').allInnerTexts()).toEqual(wanted.tabs.filter(t => t !== 'Favorite'));
  });
}

test('trackers do not mix their titles', async ({ page, app }) => {
  for (const category of Object.keys(TRACKERS)) await app.add(`Only in ${category}`, 'WATCHING', { category });
  await page.goto(app.url);
  for (const category of ['READING', 'SCREEN', 'ANIME']) {
    await openTracker(page, category);
    await expect(names(page)).toHaveText([`Only in ${category}`]);
    await expect(page.locator('.tab-count[data-status="WATCHING"]')).toHaveText('1');
  }
});

test('clicking away or on another tab works at once', async ({ page, app }) => {
  await app.add('Первое', 'WATCHING');
  await app.add('Второе', 'DROPPED');
  await page.goto(app.url);
  await page.locator('#logoBtn').click();
  await expect(page.locator('#catMenu')).toBeVisible();
  await page.mouse.click(640, 500);
  await expect(page.locator('#catMenu')).toBeHidden();
  await tab(page, 'DROPPED').click();
  await expect(names(page)).toHaveText(['Второе']);
  await expect(tab(page, 'DROPPED')).toHaveClass(/active/);
  await expect(tab(page, 'WATCHING')).not.toHaveClass(/active/);
});

test.describe('languages', () => {
  const genre = page => page.locator('.item-genres-line');

  test('one language for everything, then the mixed setup again', async ({ page, app }) => {
    await app.add('Наруто', 'WATCHING', { genres: ['Экшен', 'Комедия'] });
    await page.goto(app.url);
    await expect(genre(page)).toContainText('Экшен');
    const texts = { English: ['Action', 'Genres', 'English Name'], '中文': ['动作', '类型', 'Chinese Name'], '日本語': ['アクション', 'ジャンル', 'Japanese Name'], '한국어': ['액션', '장르', 'Korean Name'], 'Русский': ['Экшен', 'Жанры', 'Russian Name'] };
    for (const [language, [action, genres, name]] of Object.entries(texts)) {
      await page.locator('#langBtn').click();
      await page.locator('#langPresets').getByText(language, { exact: true }).click();
      await page.locator('#langModal .modal-close').click();
      await expect(genre(page)).toContainText(action);
      await page.locator('#filterToggleBtn').click();
      await expect(page.locator('[data-t="genres"]')).toHaveText(genres);
      await page.locator('#filterToggleBtn').click();
      await page.locator('#addBtn').click();
      await expect(page.locator('#lblName')).toHaveText(name);
      await page.locator('#editModal .modal-close').click();
    }
    await page.reload();
    await expect(genre(page)).toContainText('Экшен');
    await page.locator('#langBtn').click();
    await page.locator('#langModal').getByText('Mixed').click();
    await expect(page.locator('select[data-lang="ANIME_title"]')).toHaveValue('ru');
    await expect(page.locator('select[data-lang="ANIME_text"]')).toHaveValue('en');
    await expect(page.locator('select[data-lang="READING_title"]')).toHaveValue('en');
  });

  test('each field has its own language', async ({ page, app }) => {
    await page.goto(app.url);
    await page.locator('#langBtn').click();
    await page.locator('select[data-lang="SCREEN_title"]').selectOption('ko');
    await page.locator('select[data-lang="genres"]').selectOption('en');
    await page.keyboard.press('Escape');
    await expect(page.locator('#langModal')).toBeHidden();
    await page.locator('#addBtn').click();
    await expect(page.locator('#lblName')).toHaveText('Russian Name');
    await expect(page.locator('#genreGrid')).toContainText('Slice of Life');
    await page.keyboard.press('Escape');
    await openTracker(page, 'SCREEN');
    await page.locator('#addBtn').click();
    await expect(page.locator('#lblName')).toHaveText('Korean Name');
  });

  test.describe('first visit', () => {
    test.use({ languages: null });
    for (const [locale, name] of [['ru-RU', 'Russian Name'], ['ko-KR', 'Korean Name'], ['lv-LV', 'English Name']]) {
      test.describe(locale, () => {
        test.use({ locale });
        test('a new library starts in the language of the browser', async ({ page, app }) => {
          await page.goto(app.url);
          await expect(page.locator('#listArea')).toContainText('Nothing here yet');
          await page.locator('#addBtn').click();
          await expect(page.locator('#lblName')).toHaveText(name);
        });
      });
    }
    test('an existing library keeps the languages it was filled with', async ({ page, app }) => {
      await app.add('Наруто', 'DROPPED', { category: 'READING' });
      await page.goto(app.url);
      await expect(cards(page)).toHaveCount(0);
      await page.locator('#addBtn').click();
      await expect(page.locator('#lblName')).toHaveText('Russian Name');
    });
  });
});

test('a slow start holds clicks back until the page is ready', async ({ page, app }) => {
  await page.route('**/api/tabs', async route => { await new Promise(done => setTimeout(done, 1500)); await route.continue(); });
  await page.goto(app.url);
  await page.locator('#addBtn').click();
  await expect(page.locator('#editModal')).toBeVisible();
  await expect(page.locator('#fStatus option')).not.toHaveCount(0);
  await page.reload();
  await page.locator('#searchInput').fill('nothing like that');
  await expect(page.locator('#addBtn')).toBeEnabled();
  await openTracker(page, 'READING');
  await expect(tab(page, 'WATCHED')).toBeVisible();
});
