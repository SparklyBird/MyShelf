import { test, expect, openTracker, openEdit, save, names, cards, card, toast } from './app.mjs';

const query = page => page.locator('#tenraiInput');
const results = page => page.locator('.tenrai-card');
const field = (page, id) => page.locator(`#${id}`);
const checkedGenres = page => page.locator('.genre-cb:checked').evaluateAll(list => list.map(c => c.value).sort());

async function openAdd(page, app, category = 'ANIME') {
  await page.goto(app.url);
  if (category !== 'ANIME') await openTracker(page, category);
  await page.locator('#addBtn').click();
}
async function searchFor(page, text) {
  await query(page).fill(text);
  await query(page).press('Enter');
}
const quick = (page, name) => card(page, name).locator('.autofill');
async function quickFill(page, name) { await card(page, name).hover(); await quick(page, name).click(); }

test.describe('Anime', () => {
  test('an English search fills in the whole form', async ({ page, app }) => {
    await openAdd(page, app);
    await searchFor(page, 'Attack on Titan');
    await expect(results(page)).toHaveCount(2);
    await results(page).filter({ hasText: '2013' }).click();
    await expect(toast(page)).toContainText('Auto-filled');
    await expect(field(page, 'fRussianName')).toHaveValue('[ru] Attack on Titan');   // machine translation, MyAnimeList has no Russian title
    await expect(field(page, 'fJapaneseName')).toHaveValue('Shingeki no Kyojin');
    await expect(field(page, 'fYear')).toHaveValue('2013');
    await expect(field(page, 'fEpisodeCount')).toHaveValue('25');
    await expect(field(page, 'fDescription')).toHaveValue('Story of Attack on Titan.');
    await expect(field(page, 'imgUrl')).toHaveValue(/Shingeki.*large\.jpg/);
    expect(await checkedGenres(page)).toEqual(['Драма', 'Экшен']);
    await expect(results(page)).toHaveCount(0);
    await save(page);
    await expect(names(page)).toHaveText(['[ru] Attack on Titan']);
  });

  test('themes and audience count as genres', async ({ page, app }) => {
    await openAdd(page, app);
    await searchFor(page, 'My Hero Academia');
    await results(page).first().click();
    await expect(field(page, 'fEpisodeCount')).toHaveValue('13');
    expect(await checkedGenres(page)).toEqual(['Супер сила', 'Сёнен', 'Школа', 'Экшен']);
  });

  test('a Russian search uses the official Russian title of the picked result', async ({ page, app }) => {
    await openAdd(page, app);
    await searchFor(page, 'Атака титанов');
    await expect(results(page)).toHaveCount(2);
    await results(page).filter({ hasText: 'Season 2' }).click();
    await expect(field(page, 'fEpisodeCount')).toHaveValue('12');
    await expect(field(page, 'fRussianName'), 'not the name of the first result').toHaveValue('Атака титанов 2');

    await searchFor(page, 'Атака титанов');
    await results(page).filter({ hasNotText: 'Season 2' }).click();
    await expect(field(page, 'fEpisodeCount')).toHaveValue('25');
    await expect(field(page, 'fRussianName')).toHaveValue('Атака титанов');
    await expect(field(page, 'fYear')).toHaveValue('2013');
  });

  test('another pick replaces the first one, but keeps what was typed', async ({ page, app }) => {
    await openAdd(page, app);
    await field(page, 'fRussianName').fill('Моё название');
    await searchFor(page, 'Frieren');
    await results(page).first().click();
    await expect(field(page, 'fEpisodeCount')).toHaveValue('28');
    await field(page, 'fYear').fill('2024');
    await searchFor(page, 'Season 2');
    await results(page).first().click();
    await expect(field(page, 'fEpisodeCount')).toHaveValue('12');
    await expect(field(page, 'fRussianName')).toHaveValue('Моё название');
    expect(await checkedGenres(page), 'genres of the first pick are gone').toEqual(['Экшен']);
  });

  test('when MyAnimeList is down, AniList helps out with the same title', async ({ page, app }) => {
    app.outside.down.add('tenrai');
    await openAdd(page, app);
    await searchFor(page, 'Frieren');
    await results(page).first().click();
    await expect(field(page, 'fJapaneseName')).toHaveValue('Sousou no Frieren');
    await expect(field(page, 'fEpisodeCount')).toHaveValue('28');
    await expect(field(page, 'fDescription')).toHaveValue('Story of Frieren: Beyond Journey\'s End.');
    expect(await checkedGenres(page)).toEqual(['Приключения', 'Фэнтези']);
  });

  test('a result from AniList never brings the details of another anime', async ({ page, app }) => {
    // the search fails, the details work: numbers of AniList mean something else on MyAnimeList
    await page.route('**/api/tenrai/search?**', route => route.fulfill({ status: 503, contentType: 'application/json', body: '{"error":"down"}' }));
    await openAdd(page, app);
    await searchFor(page, 'Frieren');
    await results(page).first().click();
    await expect(field(page, 'fEpisodeCount')).toHaveValue('28');
    await expect(field(page, 'fJapaneseName')).toHaveValue('Sousou no Frieren');
  });

  test('⚡ fills only what is empty', async ({ page, app }) => {
    await app.add('Атака титанов', 'WATCHING', { year: 1900, description: 'Моё описание' });
    await page.goto(app.url);
    await quickFill(page, 'Атака титанов');
    await expect(toast(page)).toContainText('Auto-filled');
    expect(await app.title('Атака титанов')).toMatchObject({ japaneseName: 'Shingeki no Kyojin', year: 1900, description: 'Моё описание', episodeCount: 25, genres: ['Экшен', 'Драма'], imagePath: expect.stringContaining('large') });
    await expect(card(page, 'Атака титанов').locator('.item-poster img')).toBeVisible();
    await expect(quick(page, 'Атака титанов')).toBeEnabled();
  });

  test('⚡ works through AniList when MyAnimeList is down', async ({ page, app }) => {
    app.outside.down.add('tenrai');
    await app.add('Провожающая в последний путь Фрирен', 'WATCHING');
    await page.goto(app.url);
    await quickFill(page, 'Провожающая в последний путь Фрирен');
    await expect(toast(page)).toContainText('Auto-filled');
    expect(await app.title('Провожающая в последний путь Фрирен')).toMatchObject({ japaneseName: 'Sousou no Frieren', episodeCount: 28, year: 2023 });
  });

  for (const [language, name] of [['ja', '葬送のフリーレン'], ['ko', '장송의 프리렌'], ['zh', '葬送的芙莉莲'], ['en', "Frieren: Beyond Journey's End"]]) {
    test.describe(`in ${language}`, () => {
      test.use({ languages: { ANIME_title: language, ANIME_text: language } });
      test('the name and the description come in that language', async ({ page, app }) => {
        await openAdd(page, app);
        await searchFor(page, 'Frieren');
        await results(page).first().click();
        await expect(field(page, 'fRussianName')).toHaveValue(name);
        await expect(field(page, 'fJapaneseName')).toHaveValue('Sousou no Frieren');
        await expect(field(page, 'fDescription')).toHaveValue(`${{ ja: '[ja] ', ko: '[ko] ', zh: '[zh-CN] ', en: '' }[language]}Story of Frieren: Beyond Journey's End.`);
      });
    });
  }

  test('a name that could not be translated is marked', async ({ page, app }) => {
    app.outside.down.add('google-translate');
    await openAdd(page, app);
    await searchFor(page, 'Frieren');
    await results(page).first().click();
    await expect(field(page, 'fRussianName')).toHaveValue("Frieren: Beyond Journey's End");
    await expect(field(page, 'fRussianName')).toHaveAttribute('title', 'Replace with the Russian title');
    await field(page, 'fRussianName').fill('Фрирен');
    await expect(field(page, 'fRussianName')).toHaveAttribute('title', '');
  });
});

test.describe('Reading', () => {
  test('AniList and MangaDex are searched together', async ({ page, app }) => {
    await openAdd(page, app, 'READING');
    await searchFor(page, 'Solo Leveling');
    await expect(results(page)).toHaveCount(1);
    await results(page).first().click();
    await expect(field(page, 'fRussianName')).toHaveValue('Solo Leveling');
    await expect(field(page, 'fJapaneseName')).toHaveValue('Na Honjaman Level Up');
    await expect(field(page, 'fKind')).toHaveValue('MANHWA');
    await expect(field(page, 'fEpisodeCount')).toHaveValue('201');
    await expect(field(page, 'fDescription')).toHaveValue('Story of Solo Leveling.\nSecond line');
    expect(await checkedGenres(page)).toEqual(['Фэнтези', 'Экшен']);
  });

  test('an adult title is marked, and its MangaDex cover is shown', async ({ page, app }) => {
    await openAdd(page, app, 'READING');
    await searchFor(page, 'Night Shift Stories');
    await results(page).first().click();
    await expect(field(page, 'imgUrl')).toHaveValue(/uploads\.mangadex\.org/);
    await save(page);
    await expect(names(page)).toHaveText(['Night Shift Stories18+']);
    const cover = card(page, 'Night Shift Stories').locator('.item-poster img');
    await expect(cover).toHaveAttribute('src', /^\/api\/reading\/cover\//);
    await expect.poll(() => cover.evaluate(img => img.naturalWidth)).toBe(1);
  });

  test('⚡ on an adult title hides it when 18+ is hidden', async ({ page, app }) => {
    await app.addAll([{ russianName: 'Night Shift Stories', category: 'READING' }, { russianName: 'Berserk', category: 'READING' }]);
    await page.goto(app.url);
    await openTracker(page, 'READING');
    await page.locator('#adultBtn').click();
    await expect(cards(page)).toHaveCount(2);
    await quickFill(page, 'Night Shift Stories');
    await expect(names(page)).toHaveText(['Berserk']);
    await expect(page.locator('.tab-count[data-status="WATCHING"]')).toHaveText('1');
  });

  test('one of the two sources is enough', async ({ page, app }) => {
    app.outside.down.add('anilist');
    await openAdd(page, app, 'READING');
    await searchFor(page, 'Berserk');
    await results(page).first().click();
    await expect(field(page, 'fRussianName')).toHaveValue('Berserk');
    await expect(field(page, 'fKind')).toHaveValue('MANGA');
    await expect(field(page, 'fYear')).toHaveValue('1989');
  });

  test('⚡ fills only what is empty', async ({ page, app }) => {
    await app.add('Berserk', 'WATCHING', { category: 'READING', episodesWatched: 5, rating: 5 });
    await page.goto(app.url);
    await openTracker(page, 'READING');
    await quickFill(page, 'Berserk');
    await expect(toast(page)).toContainText('Auto-filled');
    expect(await app.title('Berserk', 'READING')).toMatchObject({ kind: 'MANGA', year: 1989, episodesWatched: 5, rating: 5, genres: ['Экшен', 'Ужасы'] });
  });
});

test.describe('Movies & Series', () => {
  test('a series comes in Russian with its episodes and type', async ({ page, app }) => {
    await openAdd(page, app, 'SCREEN');
    await searchFor(page, 'Breaking Bad');
    await results(page).first().click();
    await expect(field(page, 'fRussianName')).toHaveValue('Во все тяжкие');
    await expect(field(page, 'fJapaneseName')).toHaveValue('Breaking Bad');
    await expect(field(page, 'fEpisodeCount')).toHaveValue('62');
    await expect(field(page, 'fDescription')).toHaveValue('Описание: Во все тяжкие');
    expect(await checkedGenres(page)).toEqual(['Драма', 'Криминал']);
    await save(page);
    await expect(names(page)).toHaveText(['Во все тяжкие']);
    expect((await app.titles('SCREEN'))[0].kind).toBe('SERIES');
  });

  test.describe('with English descriptions', () => {
    test.use({ languages: { SCREEN_title: 'ru', SCREEN_text: 'en' } });
    test('the name and the description come in their own languages', async ({ page, app }) => {
      await openAdd(page, app, 'SCREEN');
      await searchFor(page, 'Breaking Bad');
      await results(page).first().click();
      await expect(field(page, 'fRussianName')).toHaveValue('Во все тяжкие');
      await expect(field(page, 'fDescription')).toHaveValue('About Breaking Bad');
    });
  });

  test('⚡ takes the right type', async ({ page, app }) => {
    await app.add('Касабланка', 'WATCHING', { category: 'SCREEN' });
    await page.goto(app.url);
    await openTracker(page, 'SCREEN');
    await quickFill(page, 'Касабланка');
    await expect(toast(page)).toContainText('Auto-filled');
    expect(await app.title('Касабланка', 'SCREEN')).toMatchObject({ kind: 'MOVIE', year: 1942, japaneseName: 'Casablanca', genres: ['Драма', 'Романтика'] });
    await expect(names(page)).toHaveText(['Касабланка']);
  });
});

for (const category of ['ANIME', 'READING', 'SCREEN']) {
  test.describe(`${category}: when things go wrong`, () => {
    test('nothing found', async ({ page, app }) => {
      await app.add('Zzz unknown', 'WATCHING', { category });
      await openAdd(page, app, category);
      await searchFor(page, 'zzz unknown');
      await expect(page.locator('#tenraiResults')).toContainText('No results');
      await page.keyboard.press('Escape');
      await quickFill(page, 'Zzz unknown');
      await expect(toast(page)).toContainText('No result found');
      await expect(quick(page, 'Zzz unknown')).toBeEnabled();
      await expect(quick(page, 'Zzz unknown')).toHaveText('⚡');
    });

    test('all sources are down', async ({ page, app }) => {
      for (const service of ['tenrai', 'shikimori', 'anilist', 'mangadex', 'tmdb', 'google-translate']) app.outside.down.add(service);
      await app.add('Наруто', 'WATCHING', { category });
      await openAdd(page, app, category);
      const button = page.locator('#tenraiBtn'), label = await button.innerText();
      await searchFor(page, 'Наруто');
      await expect(toast(page)).toContainText(/unavailable|failed/i);
      await expect(button).toBeEnabled();
      await expect(button).toHaveText(label);
      await page.keyboard.press('Escape');
      await quickFill(page, 'Наруто');
      await expect(quick(page, 'Наруто')).toHaveText('⚡');
      await expect(toast(page)).toContainText(/failed|unavailable/i);
      expect(await app.title('Наруто', category)).toMatchObject({ japaneseName: null, imagePath: null });
    });

    test('a result that arrives after the form was closed stays out of the next one', async ({ page, app }) => {
      await openAdd(page, app, category);
      await searchFor(page, { ANIME: 'Frieren', READING: 'Berserk', SCREEN: 'Breaking Bad' }[category]);
      await expect(results(page).first()).toBeVisible();
      await page.route(/\/api\/(tenrai|screen)\/(details|translate)/, async route => { await new Promise(r => setTimeout(r, 900)); await route.continue(); });
      if (category === 'READING') await page.evaluate(() => { LANG.READING_text = 'ru'; });   // the description has to be translated first
      await results(page).first().click();
      await page.keyboard.press('Escape');
      await page.locator('#addBtn').click();
      await field(page, 'fRussianName').fill('Совсем другое');
      await page.waitForTimeout(1500);
      await expect(field(page, 'fRussianName')).toHaveValue('Совсем другое');
      for (const id of ['fJapaneseName', 'fYear', 'fEpisodeCount', 'fDescription', 'imgUrl']) await expect(field(page, id)).toHaveValue('');
      expect(await checkedGenres(page)).toEqual([]);
    });

    test('pressing Enter twice searches once', async ({ page, app }) => {
      app.outside.slow = { tenrai: 400, anilist: 400, mangadex: 400, tmdb: 400 };
      await openAdd(page, app, category);
      await query(page).fill('Berserk');
      await query(page).press('Enter');
      await query(page).press('Enter');
      await page.waitForTimeout(1500);
      const asked = app.outside.searches.filter(s => !s.startsWith('anilist') || category === 'READING');
      expect(new Set(asked).size).toBe(asked.length);
    });

    test('searches keep every character', async ({ page, app }) => {
      await openAdd(page, app, category);
      await searchFor(page, 'Spice & Wolf + 100% #1?');
      await expect(page.locator('#tenraiResults')).toContainText('No results');
      expect(app.outside.searches.length).toBeGreaterThan(0);
      for (const search of app.outside.searches) expect(search).toContain(': Spice & Wolf + 100% #1?');
    });
  });
}

test('auto-fill in edit mode keeps the name and the section', async ({ page, app }) => {
  await app.add('Фрирен', 'WATCHING', { rating: 4 });
  await page.goto(app.url);
  await openEdit(page, 'Фрирен');
  await searchFor(page, 'Frieren');
  await results(page).first().click();
  await expect(field(page, 'fEpisodeCount')).toHaveValue('28');
  await save(page);
  await expect(toast(page)).toHaveText('Updated!');
  await expect(cards(page)).toHaveCount(1);
  expect(await app.title('Фрирен')).toMatchObject({ rating: 4, episodeCount: 28, status: 'WATCHING' });
});
