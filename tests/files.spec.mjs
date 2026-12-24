import { readFileSync } from 'node:fs';
import { test, expect, openTracker, tab, count, names, cards, toast } from './app.mjs';

const importFile = (page, name, text) => page.locator('#importFileInput').setInputFiles({ name, mimeType: 'text/plain', buffer: Buffer.from(text) });

for (const [category, file] of [['ANIME', 'anime-tracker'], ['READING', 'reading-tracker'], ['SCREEN', 'movies-series-tracker']]) {
  test(`${category}: every export can be imported again`, async ({ page, app }) => {
    await app.add('Наруто, часть 1', 'WATCHED', { category, rating: 4.5, genres: ['Драма'], description: 'Line 1\nLine 2' });
    await page.goto(app.url);
    await openTracker(page, category);
    for (const format of ['xlsx', 'csv', 'json', 'txt']) {
      await page.locator('#exportBtn').click();
      const [download] = await Promise.all([page.waitForEvent('download'), page.locator('#exportMenu').getByText(format.toUpperCase(), { exact: true }).click()]);
      expect(download.suggestedFilename()).toBe(`${file}.${format}`);
      await expect(page.locator('#exportMenu')).toBeHidden();
      const path = await download.path(), before = (await app.titles(category, 'WATCHED'))[0];
      await app.call('DELETE', `/api/anime/${before.id}`);
      await page.locator('#importFileInput').setInputFiles({ name: download.suggestedFilename(), mimeType: 'application/octet-stream', buffer: readFileSync(path) });
      await expect(toast(page)).toHaveText('Imported 1');
      await expect(count(page, 'WATCHED')).toHaveText('1');
      expect((await app.titles(category, 'WATCHED'))[0]).toMatchObject({ russianName: 'Наруто, часть 1', rating: 4.5, genres: ['Драма'], description: 'Line 1\nLine 2' });
    }
  });
}

test('an import tells what happened and shows new tabs', async ({ page, app }) => {
  await app.add('Наруто', 'WATCHING');
  await page.goto(app.url);
  await importFile(page, 'list.csv', 'russianName,status\nНаруто,WATCHING\nБлич,On hold\nВан-Пис,WATCHING\n');
  await expect(toast(page)).toHaveText('Imported 2, skipped 1 duplicate. New tabs: On hold');
  await expect(page.locator('.tab', { hasText: 'On hold' })).toBeVisible();
  await expect(names(page)).toHaveText(['Ван-Пис', 'Наруто']);
});

test('a broken file is explained and changes nothing', async ({ page, app }) => {
  await app.add('Наруто', 'WATCHING');
  await page.goto(app.url);
  for (const [name, text, reason] of [['a.json', '{oops', 'JSON'], ['a.xlsx', 'no table', 'cannot be read'], ['a.txt', '', 'empty']]) {
    await importFile(page, name, text);
    await expect(toast(page)).toContainText(reason);
  }
  await expect(cards(page)).toHaveCount(1);
});

test('a pasted list is added in its order, without duplicates', async ({ page, app }) => {
  await app.add('Наруто', 'WATCHED');
  await page.goto(app.url);
  await tab(page, 'DROPPED').click();
  await page.getByText('≡ Paste list').click();
  await expect(page.locator('#bulkStatus')).toHaveValue('DROPPED');
  await page.locator('#bulkModal .btn-primary').click();
  await expect(toast(page)).toHaveText('Nothing to add');
  await page.locator('#bulkText').fill('Блич\r\n\n  Ван-Пис  \nнаруто\nБЛИЧ\n');
  await page.locator('#bulkModal .btn-primary').click();
  await expect(toast(page)).toHaveText('Added 2, skipped 2 duplicates');
  await expect(page.locator('#bulkModal')).toBeHidden();
  await expect(names(page)).toHaveText(['Блич', 'Ван-Пис']);
  await expect(count(page, 'DROPPED')).toHaveText('2');
  await page.getByText('≡ Paste list').click();
  await expect(page.locator('#bulkText')).toHaveValue('');
});
