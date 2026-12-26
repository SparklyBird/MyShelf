import { test, expect, openTracker, openDetail, openEdit, cards, toast, clickStar } from './app.mjs';

test('Exit asks first and closes the app', async ({ page, app }) => {
  let closed = 0;
  await page.route('**/api/system/shutdown', route => { closed++; return route.fulfill({ status: 200 }); });   // the other tests still need the app
  await page.goto(app.url);
  await page.locator('#exitBtn').click();
  await expect(page.locator('#confirmDialog')).toContainText('Exit the app?');
  await page.locator('#confirmDialog').getByText('Cancel').click();
  expect(closed).toBe(0);
  await page.locator('#exitBtn').click();
  await page.locator('#confirmOkBtn').click();
  await expect.poll(() => closed).toBe(1);
  if (!page.isClosed()) await expect(page.locator('body')).toContainText('App stopped');
});

test('when the app is gone, every action says so and nothing pretends to work', async ({ page, app }) => {
  await app.add('Наруто', 'WATCHING', { rating: 1 });
  await page.goto(app.url);
  await openDetail(page, 'Наруто');
  let gone = false;
  await page.route('**/api/**', route => gone ? route.abort() : route.continue());
  const says = async (what, act) => {
    await page.evaluate(() => { document.getElementById('toast').textContent = ''; });
    gone = true;
    await act();
    await expect(toast(page), what).toContainText(/does not answer|failed/);
    gone = false;
  };
  await says('rating', () => clickStar(page, '#detailStars', 5));
  await says('18+', () => page.locator('#detailAdultBtn').click());
  await says('favorite', () => page.locator('#detailFavoriteBtn').click());
  await says('move', async () => { await page.locator('#detailMoveSelect').selectOption('DROPPED'); await page.locator('#detailMoveWrap button').click(); });
  await says('delete', async () => { await page.locator('#detailDeleteBtn').click(); await page.locator('#confirmOkBtn').click(); });
  await says('edit', () => page.locator('#detailEditBtn').click());
  await expect(page.locator('#editModal')).toBeHidden();
  await says('paste', async () => { await page.getByText('≡ Paste list').click(); await page.locator('#bulkText').fill('Блич'); await page.locator('#bulkModal .btn-primary').click(); });
  await expect(page.locator('#bulkText'), 'the list is still there').toHaveValue('Блич');
  await page.keyboard.press('Escape');
  await says('export', async () => { await page.locator('#exportBtn').click(); await page.getByText('JSON', { exact: true }).click(); });
  await says('⚡', async () => { await cards(page).first().hover(); await cards(page).first().locator('.autofill').click(); });
  await openEdit(page, 'Наруто');
  await page.locator('#fRussianName').fill('Другое');
  await says('save', () => page.locator('#formSave').click());
  await expect(page.locator('#fRussianName'), 'the form is still there').toHaveValue('Другое');
  expect(await app.titles()).toMatchObject([{ russianName: 'Наруто', rating: 1, adult: false }]);
});

for (const width of [1280, 1000, 800]) {
  test(`everything fits into a window ${width} pixels wide`, async ({ page, app }) => {
    await app.addAll(['ANIME', 'READING', 'SCREEN'].map(category => ({ russianName: 'Наруто', category, episodeCount: 220 })));
    await page.setViewportSize({ width, height: 700 });
    await page.goto(app.url);
    for (const category of ['READING', 'SCREEN', 'ANIME']) {
      await openTracker(page, category);
      await expect(cards(page)).toHaveCount(1);
      const right = await page.evaluate(() => Math.max(document.documentElement.scrollWidth, ...[...document.querySelectorAll('header *, .toolbar *')].map(e => e.getBoundingClientRect().right)));
      expect(right, category).toBeLessThanOrEqual(width);
    }
  });
}

test('the export menu stays inside the window, wherever its button is', async ({ page, app }) => {
  await page.addInitScript(() => localStorage.setItem('exportFolder', 'F:\\a folder\\with a long name\\for all exports'));
  await page.goto(app.url);
  for (const category of ['READING', 'SCREEN', 'ANIME']) {
    await openTracker(page, category);
    for (let width = 340; width <= 1000; width += 60) {
      await page.setViewportSize({ width, height: 700 });
      await page.locator('#exportBtn').click();
      const box = await page.locator('#exportMenu').boundingBox();
      expect(box.x, `${category}, ${width} pixels`).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width, `${category}, ${width} pixels`).toBeLessThanOrEqual(width);
      await page.locator('#exportBtn').click();
    }
  }
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true });

  for (const category of ['ANIME', 'READING', 'SCREEN']) {
    test(`${category}: nothing sticks out, and every button can be reached`, async ({ page, app }) => {
      const long = 'Оченьдлинноеназваниебезпробеловкотороенепомещаетсяниводнустрокунателефоне';
      await app.addAll([{ russianName: long, japaneseName: long, category, genres: ['Драма', 'Комедия', 'Романтика', 'Фантастика'], description: `${long} ${'слово '.repeat(80)}`, year: 2000, episodeCount: 12, rating: 4 }, { russianName: 'Второе', category }]);
      await page.goto(app.url);
      if (category !== 'ANIME') await openTracker(page, category);
      const fits = async where => {
        const [width, wide] = await page.evaluate(() => [document.documentElement.clientWidth, document.documentElement.scrollWidth]);
        expect(wide, `${where} is wider than the screen`).toBeLessThanOrEqual(width);
      };
      const reachable = async (...selectors) => {
        for (const selector of selectors) {
          const box = await page.locator(selector).first().boundingBox();
          expect(box, selector).not.toBeNull();
          expect(box.x, selector).toBeGreaterThanOrEqual(0);
          expect(box.x + box.width, selector).toBeLessThanOrEqual(390);
        }
      };
      await expect(cards(page)).toHaveCount(2);
      await fits('the list');
      await reachable('#logoBtn', '#searchInput', '#langBtn', '#addBtn', '#exitBtn', '#stateSelect', '#sortSelect', '#exportBtn', '#filterToggleBtn', '#noImageBtn', '.anime-item .item-title', '.item-act.autofill');
      await page.locator('#filterToggleBtn').click();
      await reachable('#filterSidebar', '.btn-apply');
      await page.locator('#filterToggleBtn').click();

      await openDetail(page, long);
      await fits('the detail window');
      await reachable('#detailModal .modal-close', '#detailModal .poster-btn', '#detailRussian', '#detailEditBtn', '#detailDeleteBtn', '#detailMoveSelect');
      await reachable('#detailAxedBtn');
      if (category !== 'SCREEN') await reachable('#detailAdultBtn');
      await page.locator('#detailEditBtn').click();
      await expect(page.locator('#editModal')).toBeVisible();
      await fits('the form');
      await reachable('#editModal .modal-close', '#fRussianName', '#fYear', '#formStars', '#genreGrid', '#fDescription', '#tenraiInput', '#tenraiBtn');
      await page.locator('#editModal .modal-footer .btn-primary').scrollIntoViewIfNeeded();
      await page.locator('#editModal .modal-footer .btn-primary').click();
      await expect(page.locator('#editModal')).toBeHidden();

      await page.locator('#langBtn').click();
      await fits('the languages');
      await reachable('#langModal .modal-close', 'select[data-lang="ANIME_text"]');
      await page.locator('#langModal .modal-close').click();
      await page.evaluate(() => localStorage.setItem('exportFolder', `F:\\${'very long folder name\\'.repeat(6)}`));
      await page.locator('#exportBtn').click();
      await fits('the export menu');
      await reachable('#exportMenu', '#exportFolderBtn');
      await page.locator('#exportFolderBtn').click();
      await reachable('#folderInput', '#folderModal .btn-primary');
      await page.locator('#folderModal .modal-close').click();
      await page.getByText('≡ Paste list').click();
      await reachable('#bulkText', '#bulkModal .btn-primary');
    });
  }
});
