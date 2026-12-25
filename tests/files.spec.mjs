import { existsSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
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

const exportAs = async (page, format) => {
  await page.locator('#exportBtn').click();
  await page.locator('#exportMenu').getByText(format, { exact: true }).click();
};
const typeFolder = async (page, path) => {
  await page.locator('#exportBtn').click();
  await page.locator('#exportFolderBtn').click();
  await page.locator('#folderInput').fill(path);
  await page.locator('#folderModal .btn-primary').click();
};

test('exports of all trackers can go to a folder, and nothing there is replaced', async ({ page, app }) => {
  const folder = join(app.folder, 'Мои exports', '1');
  let downloads = 0;
  page.on('download', () => downloads++);
  await app.add('Наруто', 'WATCHED');
  await app.add('Берсерк', 'WATCHED', { category: 'READING' });
  await page.goto(app.url);
  await page.locator('#exportBtn').click();
  await expect(page.locator('#exportFolderBtn')).toHaveText('📁 Save to: Downloads');
  await page.locator('#exportBtn').click();

  await typeFolder(page, `"${folder}"`);   // Explorer copies paths with quotes
  await expect(page.locator('#confirmMsg')).toContainText(folder);
  await page.keyboard.press('Escape');
  await expect(page.locator('#confirmDialog')).toBeHidden();
  await expect(page.locator('#folderInput'), 'the typed path is still there').toHaveValue(`"${folder}"`);
  expect(existsSync(folder)).toBe(false);
  await page.keyboard.press('Enter');
  await page.locator('#confirmOkBtn').click();
  await expect(toast(page)).toHaveText(`Exports are now saved to ${folder}`);
  await expect(page.locator('#folderModal')).toBeHidden();

  await exportAs(page, 'JSON');
  await expect(toast(page)).toHaveText(`Saved as ${join(folder, 'anime-tracker.json')}`);
  await page.reload();
  await openTracker(page, 'READING');
  await page.locator('#exportBtn').click();
  await expect(page.locator('#exportFolderBtn')).toHaveText(`📁 Save to: ${folder}`);
  await page.locator('#exportBtn').click();
  await exportAs(page, 'JSON');
  await expect(toast(page)).toHaveText(`Saved as ${join(folder, 'reading-tracker.json')}`);
  await exportAs(page, 'JSON');
  await expect(toast(page)).toHaveText(`Saved as ${join(folder, 'reading-tracker (1).json')}`);
  expect(readdirSync(folder).sort()).toEqual(['anime-tracker.json', 'reading-tracker (1).json', 'reading-tracker.json']);
  expect(JSON.parse(readFileSync(join(folder, 'reading-tracker (1).json'), 'utf8'))).toMatchObject([{ russianName: 'Берсерк' }]);
  expect(downloads).toBe(0);
});

test('an export is downloaded when its folder is gone, or when none is chosen any more', async ({ page, app }) => {
  const folder = join(app.folder, 'usb stick');
  await app.add('Наруто', 'WATCHED');
  await page.goto(app.url);
  await typeFolder(page, folder);
  await page.locator('#confirmOkBtn').click();
  await expect(toast(page)).toContainText('now saved to');
  rmSync(folder, { recursive: true });
  let [download] = await Promise.all([page.waitForEvent('download'), exportAs(page, 'CSV')]);
  expect(download.suggestedFilename()).toBe('anime-tracker.csv');
  await expect(toast(page)).toHaveText(`There is no folder ${folder}. This export went to Downloads`);

  await typeFolder(page, '  ');
  await expect(toast(page)).toHaveText('Exports are now saved to Downloads');
  [download] = await Promise.all([page.waitForEvent('download'), exportAs(page, 'CSV')]);
  await expect(toast(page)).toHaveText('Exported!');
});

test('a wrong path is explained, and the old folder stays chosen', async ({ page, app }) => {
  await page.addInitScript(folder => localStorage.setItem('exportFolder', folder), app.folder);
  await page.goto(app.url);
  await typeFolder(page, 'exports');
  await expect(toast(page)).toContainText('Write the whole path');
  await expect(page.locator('#folderInput')).toHaveValue('exports');
  await page.keyboard.press('Escape');
  await expect(page.locator('#folderModal')).toBeHidden();
  await page.locator('#exportBtn').click();
  await expect(page.locator('#exportFolderBtn')).toHaveText(`📁 Save to: ${app.folder}`);
});

test('a page opened from another computer offers downloads only', async ({ page, app }) => {
  await page.route('http://other-computer/**', async route => route.fulfill({ response: await route.fetch({ url: route.request().url().replace('http://other-computer', app.url) }) }));
  await page.goto('http://other-computer/');
  await page.locator('#exportBtn').click();
  await expect(page.locator('#exportMenu')).toBeVisible();
  await expect(page.locator('#exportFolderBtn')).toBeHidden();
});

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
