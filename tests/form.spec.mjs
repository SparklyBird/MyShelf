import { test, expect, openTracker, openEdit, openDetail, save, tab, count, names, cards, card, toast, clickStar } from './app.mjs';

const form = page => page.locator('#editModal');
const PNG = { name: 'my poster #1.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64') };

async function openAdd(page, app) {
  await page.goto(app.url);
  await page.locator('#addBtn').click();
  await expect(form(page)).toBeVisible();
}

for (const [category, kind, genre] of [['ANIME', null, 'Экшен'], ['READING', 'MANHWA', 'Экшен'], ['SCREEN', 'SERIES', 'Боевик']]) {
  test(`${category}: every field of a new title is saved`, async ({ page, app }) => {
    await page.goto(app.url);
    await openTracker(page, category);
    await page.locator('#addBtn').click();
    await page.locator('#fRussianName').fill('  Новое  ');
    await page.locator('#fJapaneseName').fill('New one');
    await page.locator('#fStatus').selectOption('WATCHED');
    await page.locator('#fYear').fill('1942');
    if (kind) await page.locator('#fKind').selectOption(kind);
    await page.locator('#fEpisodeCount').fill('12');
    await page.locator('#fEpisodesWatched').fill('0');
    await clickStar(page, '#formStars', 4, 'left');
    await page.locator('#genreGrid').getByText(genre, { exact: true }).click();
    await page.locator('#fDescription').fill('Line 1\nLine 2');
    await page.locator('#imgUrl').fill('https://images.example/new.jpg');
    await save(page);
    await expect(form(page)).toBeHidden();
    await expect(toast(page)).toHaveText('Added!');
    await expect(count(page, 'WATCHED')).toHaveText('1');
    expect((await app.titles(category, 'WATCHED'))[0]).toMatchObject({ russianName: 'Новое', japaneseName: 'New one', year: 1942, kind, episodeCount: 12, episodesWatched: 0,
      rating: 3.5, genres: [genre], description: 'Line 1\nLine 2', imagePath: 'https://images.example/new.jpg', category });
    await tab(page, 'WATCHED').click();
    await expect(card(page, 'Новое').locator('.item-meta-line')).toContainText('12 / 0');
  });

  test(`${category}: every field can be changed and cleared`, async ({ page, app }) => {
    await app.add('Старое', 'WATCHING', { category, kind, japaneseName: 'Old', year: 2001, episodeCount: 12, episodesWatched: 3, rating: 4, genres: [genre, 'Своя метка'], description: 'Old text',
      imagePath: 'https://images.example/old.jpg', adult: category !== 'SCREEN' });
    await page.goto(app.url);
    await openTracker(page, category);
    await openEdit(page, 'Старое');
    await expect(page.locator('#fKind')).toHaveValue(kind || '');
    await expect(page.locator('#imgUrl')).toHaveValue('https://images.example/old.jpg');
    await page.locator('#fRussianName').fill('Другое');
    await save(page);
    await expect(card(page, 'Другое')).toBeVisible();
    expect((await app.titles(category))[0], 'a genre the form does not know must survive').toMatchObject({ kind, genres: [genre, 'Своя метка'], imagePath: 'https://images.example/old.jpg', rating: 4, adult: category !== 'SCREEN' });

    await openEdit(page, 'Другое');
    for (const id of ['fJapaneseName', 'fYear', 'fEpisodeCount', 'fEpisodesWatched', 'fDescription', 'imgUrl']) await page.locator(`#${id}`).fill('');
    await page.locator('#fKind').evaluate(el => { el.value = ''; });
    await page.locator('#genreGrid').getByText(genre, { exact: true }).click();
    await clickStar(page, '#formStars', 4);                                     // the current rating again takes it away
    await save(page);
    await expect(form(page)).toBeHidden();
    expect((await app.titles(category))[0]).toMatchObject({ russianName: 'Другое', japaneseName: null, year: null, episodeCount: null, episodesWatched: null, description: null, rating: null, kind: null, imagePath: null });
    await expect(card(page, 'Другое').locator('.item-poster-placeholder')).toBeVisible();
  });
}

test('a name is needed', async ({ page, app }) => {
  await openAdd(page, app);
  await page.locator('#fRussianName').fill('   ');
  await save(page);
  await expect(toast(page)).toHaveText('Russian Name is required');
  await expect(form(page)).toBeVisible();
  expect(await app.titles()).toHaveLength(0);
});

test('wrong values are explained and nothing typed is lost', async ({ page, app }) => {
  await openAdd(page, app);
  await page.locator('#fRussianName').fill('Наруто');
  for (const [field, value, reason] of [['fYear', '99999', 'Year'], ['fEpisodeCount', '-5', 'episodes'], ['imgUrl', 'www.example.com/a.jpg', 'image address']]) {
    await page.locator(`#${field}`).fill(value);
    await save(page);
    await expect(toast(page)).toContainText(reason);
    await expect(form(page)).toBeVisible();
    await page.locator(`#${field}`).fill('');
  }
  await save(page);
  await expect(names(page)).toHaveText(['Наруто']);
});

test('adding a title twice asks first', async ({ page, app }) => {
  await app.add('Дюна', 'WATCHED');
  await openAdd(page, app);
  const buttons = form(page).locator('.modal-footer button');
  await page.locator('#fRussianName').fill('дюна');
  await save(page);
  await expect(page.locator('#dupeWarning')).toContainText('"дюна" already exists in section "Finished"');
  await buttons.getByText('Cancel').click();
  await expect(page.locator('#dupeWarning')).toBeHidden();
  await expect(buttons).toHaveText(['Cancel', 'Save']);
  await save(page);
  await buttons.getByText('Yes, add').click();
  await expect(form(page)).toBeHidden();
  await expect(names(page)).toHaveText(['дюна']);

  // the same name with another kind of apostrophe
  await app.add('I’m Not the Hero', 'WILL_WATCH');
  await page.locator('#addBtn').click();
  await page.locator('#fRussianName').fill("I'm not the hero");
  await save(page);
  await expect(page.locator('#dupeWarning')).toContainText('already exists in section "Will Watch"');
  await buttons.getByText('Cancel').click();
  await form(page).locator('.modal-close').click();

  // closed in the middle of the question: the next form starts with the usual buttons
  await page.locator('#addBtn').click();
  await page.locator('#fRussianName').fill('Дюна');
  await save(page);
  await expect(page.locator('#dupeWarning')).toBeVisible();
  await form(page).locator('.modal-close').click();
  await openEdit(page, 'дюна');
  await expect(page.locator('#dupeWarning')).toBeHidden();
  await expect(buttons).toHaveText(['Cancel', 'Save']);
});

test('a favorite with that name is no reason to ask', async ({ page, app }) => {
  await app.add('Наруто', 'FAVORITE');
  await openAdd(page, app);
  await page.locator('#fRussianName').fill('Наруто');
  await save(page);
  await expect(names(page)).toHaveText(['Наруто']);
});

test('an impatient double click adds one title', async ({ page, app }) => {
  await openAdd(page, app);
  await page.route('**/api/anime', async route => { await new Promise(r => setTimeout(r, 500)); await route.continue(); });
  await page.locator('#fRussianName').fill('Наруто');
  await form(page).locator('.modal-footer .btn-primary').dblclick();
  await expect(form(page)).toBeHidden();
  await page.waitForTimeout(700);
  expect(await app.titles()).toHaveLength(1);
});

test('the form never keeps anything from the title before', async ({ page, app }) => {
  await app.addAll([{ russianName: 'С постером', imagePath: 'https://images.example/a.jpg', rating: 5, genres: ['Драма'] }, { russianName: 'Без постера' }]);
  await page.goto(app.url);
  await openEdit(page, 'С постером');
  await expect(page.locator('#imgUrl')).toHaveValue('https://images.example/a.jpg');
  await form(page).locator('.modal-close').click();
  await openEdit(page, 'Без постера');
  await expect(page.locator('#imgUrl')).toHaveValue('');
  await expect(page.locator('#imgPreview')).toBeHidden();
  await save(page);
  await expect(form(page)).toBeHidden();
  expect(await app.title('Без постера')).toMatchObject({ imagePath: null, rating: null, genres: [] });
});

test('uploaded posters are shown at once', async ({ page, app }) => {
  await openAdd(page, app);
  await page.locator('#fRussianName').fill('Наруто');
  await page.locator('input[name=imgMode][value=upload]').check();
  await page.locator('#imgFile').setInputFiles(PNG);
  await expect(page.locator('#imgPreview')).toBeVisible();
  await save(page);
  const poster = card(page, 'Наруто').locator('.item-poster img');
  await expect(poster).toHaveAttribute('src', /^\/uploads\//);
  expect(await poster.evaluate(async img => { await img.decode(); return img.naturalWidth; }), 'the picture itself').toBe(1);

  const before = await poster.getAttribute('src');
  await openEdit(page, 'Наруто');
  await expect(page.locator('#imgUrl')).toHaveValue(before);
  await page.locator('input[name=imgMode][value=upload]').check();
  await expect(page.locator('#imgFile'), 'the file of the last upload').toHaveValue('');
  await page.locator('#imgFile').setInputFiles(PNG);
  await save(page);
  await expect(poster).not.toHaveAttribute('src', before);
  await expect(poster).toHaveAttribute('src', /^\/uploads\//);
});

test('a failed upload does not add the title twice', async ({ page, app }) => {
  await openAdd(page, app);
  await page.locator('#fRussianName').fill('Наруто');
  await page.locator('input[name=imgMode][value=upload]').check();
  await page.locator('#imgFile').setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('text') });
  await save(page);
  await expect(toast(page)).toContainText('not an image');
  await page.locator('#imgFile').setInputFiles(PNG);
  await save(page);
  await expect(form(page)).toBeHidden();
  expect(await app.titles()).toHaveLength(1);
  expect((await app.titles())[0].imagePath).toMatch(/^\/uploads\//);
});

test('the preview shows what will be saved', async ({ page, app }) => {
  await app.add('Наруто', 'WATCHING', { imagePath: 'https://images.example/a.jpg' });
  await page.goto(app.url);
  await openEdit(page, 'Наруто');
  const preview = page.locator('#imgPreview');
  await page.locator('input[name=imgMode][value=upload]').check();
  await page.locator('#imgFile').setInputFiles(PNG);
  await expect(preview).toHaveAttribute('src', /^blob:/);
  await page.locator('input[name=imgMode][value=url]').check();
  await expect(preview).toHaveAttribute('src', 'https://images.example/a.jpg');
  await page.locator('#imgUrl').fill('');
  await expect(preview).toBeHidden();
  await page.locator('#imgUrl').fill('https://images.example/b.jpg');
  await expect(preview).toHaveAttribute('src', 'https://images.example/b.jpg');
  await save(page);
  await expect(card(page, 'Наруто').locator('.item-poster img')).toHaveAttribute('src', 'https://images.example/b.jpg');
});

test('covers of sites that refuse to be shown on other pages', async ({ page, app }) => {
  // such a site looks at the address of the page that asks
  await page.route('https://strict.example/**', async route => (await route.request().allHeaders()).referer
    ? route.fulfill({ status: 403 }) : route.fulfill({ contentType: 'image/png', body: PNG.buffer }));
  await app.add('Наруто', 'WATCHING');
  await page.goto(app.url);
  await openEdit(page, 'Наруто');
  await page.locator('#imgUrl').fill('https://strict.example/cover.png');
  await expect(page.locator('#imgPreview')).toHaveJSProperty('naturalWidth', 1);
  await save(page);
  await expect(page.locator('.anime-item .item-poster img')).toHaveJSProperty('naturalWidth', 1);
});

test('changing the section takes the card out of the tab', async ({ page, app }) => {
  await app.addAll([{ russianName: 'Наруто' }, { russianName: 'Блич' }]);
  await page.goto(app.url);
  await openEdit(page, 'Наруто');
  await page.locator('#fStatus').selectOption('DROPPED');
  await save(page);
  await expect(names(page)).toHaveText(['Блич']);
  await expect(page.locator('#resultCount')).toHaveText('1 anime');
  await expect(count(page, 'DROPPED')).toHaveText('1');
});

test('a favorite keeps its section, and both entries change together', async ({ page, app }) => {
  await app.add('Наруто', 'WATCHED');
  await app.add('Наруто', 'FAVORITE');
  await page.goto(app.url);
  await tab(page, 'FAVORITE').click();
  await openEdit(page, 'Наруто');
  await expect(page.locator('#fStatus')).toBeDisabled();
  await page.locator('#fRussianName').fill('Naruto');
  await save(page);
  await expect(names(page)).toHaveText(['Naruto']);
  await tab(page, 'WATCHED').click();
  await expect(names(page)).toHaveText(['Naruto']);
  await openEdit(page, 'Naruto');
  await expect(page.locator('#fStatus')).toBeEnabled();
  await expect(page.locator('#fStatus option')).toHaveText(['Watching', 'Will Watch', 'Finished', 'Dropped']);
});

test('the form closes only when it should', async ({ page, app }) => {
  await openAdd(page, app);
  const name = page.locator('#fRussianName');
  await name.fill('Длинное название, которое выделяют мышкой');
  const { x, y, height } = await name.boundingBox();
  await page.mouse.move(x + 150, y + height / 2);
  await page.mouse.down();
  await page.mouse.move(3, y + height / 2, { steps: 5 });   // selecting text and letting go outside
  await page.mouse.up();
  await expect(form(page)).toBeVisible();
  await expect(name).toHaveValue(/Длинное/);
  await page.mouse.click(3, 300);
  await expect(form(page)).toBeHidden();
  for (const close of [() => page.keyboard.press('Escape'), () => form(page).locator('.modal-close').click(), () => form(page).getByText('Cancel').click()]) {
    await page.locator('#addBtn').click();
    await expect(form(page)).toBeVisible();
    await expect(name).toHaveValue('');
    await close();
    await expect(form(page)).toBeHidden();
  }
  expect(await app.titles()).toHaveLength(0);
});

test('stars take halves, and the same star again removes the rating', async ({ page, app }) => {
  await openAdd(page, app);
  const stars = page.locator('#formStars');
  const shows = async (full, half) => {
    await page.mouse.move(5, 5);   // away from the stars, which show a preview
    await expect(stars.locator('.lit')).toHaveCount(full);
    await expect(stars.locator('.half-lit')).toHaveCount(half);
  };
  await clickStar(page, '#formStars', 1, 'left');
  await shows(0, 1);
  await clickStar(page, '#formStars', 5);
  await shows(5, 0);
  await clickStar(page, '#formStars', 5, 'left');
  await shows(4, 1);
  await clickStar(page, '#formStars', 5, 'left');
  await shows(0, 0);
});

test('editing from the detail window works like from the list', async ({ page, app }) => {
  await app.add('Наруто', 'WATCHING', { year: 2002 });
  await page.goto(app.url);
  await openDetail(page, 'Наруто');
  await page.locator('#detailEditBtn').click();
  await expect(page.locator('#detailModal')).toBeHidden();
  await expect(page.locator('#fYear')).toHaveValue('2002');
  await page.locator('#fYear').fill('2003');
  await save(page);
  await expect(card(page, 'Наруто').locator('.item-meta-line')).toContainText('2003');
  await expect(cards(page)).toHaveCount(1);
});
