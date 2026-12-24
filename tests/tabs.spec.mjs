import { test, expect, openTracker, openDetail, tab, count, names, card, toast } from './app.mjs';

const row = page => page.locator('.tab');
const tabNames = async page => (await row(page).allInnerTexts()).map(t => t.replace(/\s*\d+$/, '').trim());
const expectTabs = (page, wanted) => expect.poll(() => tabNames(page)).toEqual(wanted);
const popup = page => page.locator('.tab-popup');

async function addTab(page, name) {
  await page.locator('#tabAddBtn').click();
  await popup(page).locator('input[type=text]').fill(name);
  await popup(page).getByRole('button', { name: 'Add tab' }).click();
}
async function menu(page, name, item) {
  await row(page).filter({ hasText: name }).click({ button: 'right' });
  await popup(page).getByRole('menuitem', { name: item, exact: true }).click();
}

test('a new tab is opened and can hold titles right away', async ({ page, app }) => {
  await page.goto(app.url);
  await addTab(page, 'На паузе');
  await expect(popup(page)).toBeHidden();
  await expect(row(page).last()).toHaveClass(/active/);
  await page.locator('#addBtn').click();
  await expect(page.locator('#fStatus option:checked')).toHaveText('На паузе');
  await page.locator('#fRussianName').fill('Наруто');
  await page.locator('#editModal .modal-footer .btn-primary').click();
  await expect(names(page)).toHaveText(['Наруто']);
  await page.reload();
  await expectTabs(page, ['Watching', 'Will Watch', 'Finished', 'Favorite', 'Dropped', 'На паузе']);
  await expect(row(page).last()).toContainText('1');
});

test('tabs can be renamed, recolored, and reset', async ({ page, app }) => {
  await app.add('Наруто', 'WATCHING');
  await page.goto(app.url);
  await menu(page, 'Watching', 'Edit');
  await popup(page).locator('input[type=text]').fill('Сейчас');
  await popup(page).locator('.tab-color').nth(1).click();
  await popup(page).getByRole('button', { name: 'Save' }).click();
  await expect(tab(page, 'WATCHING')).toContainText('Сейчас');
  await expect(tab(page, 'WATCHING').locator('.tab-dot')).toHaveCSS('background-color', 'rgb(244, 114, 182)');
  await openDetail(page, 'Наруто');
  await expect(page.locator('#detailStatusBadge')).toHaveText('Сейчас');
  await page.keyboard.press('Escape');
  await menu(page, 'Сейчас', 'Reset name and color');
  await expect(tab(page, 'WATCHING')).toContainText('Watching');
});

test('mistakes in a tab name are explained', async ({ page, app }) => {
  await page.goto(app.url);
  await addTab(page, 'watching');
  await expect(popup(page).getByRole('alert')).toHaveText('Two tabs are named "watching"');
  await popup(page).locator('input[type=text]').fill('  ');
  await popup(page).getByRole('button', { name: 'Add tab' }).click();
  await expect(popup(page).getByRole('alert')).toHaveText('Every tab needs a name');
  await page.keyboard.press('Escape');
  await expect(popup(page)).toBeHidden();
  await expect(row(page)).toHaveCount(5);
});

test('tabs can be dragged to another place', async ({ page, app }) => {
  await page.goto(app.url);
  await expect(row(page)).toHaveCount(5);
  const from = await tab(page, 'DROPPED').boundingBox(), to = await tab(page, 'WATCHING').boundingBox();
  await page.mouse.move(from.x + from.width / 2, from.y + 10);
  await page.mouse.down();
  await page.mouse.move(to.x + 5, to.y + 10, { steps: 10 });
  await page.mouse.up();
  const moved = ['Dropped', 'Watching', 'Will Watch', 'Finished', 'Favorite'];
  await expectTabs(page, moved);
  await expect.poll(async () => (await app.call('GET', '/api/tabs')).ANIME.map(t => t.name)).toEqual(moved);
  await page.reload();
  await expectTabs(page, moved);
});

test('removing a tab moves its titles', async ({ page, app }) => {
  await page.goto(app.url);
  await addTab(page, 'На паузе');
  await expect(row(page)).toHaveCount(6);
  await app.add('Наруто', (await app.call('GET', '/api/tabs')).ANIME[5].code);
  await page.reload();
  await menu(page, 'На паузе', 'Remove');
  await expect(popup(page)).toContainText('Move 1 title to');
  await popup(page).locator('select').selectOption('WATCHED');
  await popup(page).getByRole('button', { name: 'Remove' }).click();
  await expect(row(page)).toHaveCount(5);
  await expect(count(page, 'WATCHED')).toHaveText('1');
  await row(page).first().click({ button: 'right' });
  await expect(popup(page).getByRole('menuitem', { name: 'Remove' })).toBeDisabled();
});

test('a tab named Favorites brings the favorite button to Reading', async ({ page, app }) => {
  await app.add('Berserk', 'WATCHING', { category: 'READING' });
  await page.goto(app.url);
  await openTracker(page, 'READING');
  await openDetail(page, 'Berserk');
  await expect(page.locator('#detailFavoriteBtn')).toBeHidden();
  await page.keyboard.press('Escape');
  await addTab(page, 'Favorites');
  await expect(toast(page)).toContainText('Add to Favorites');
  await tab(page, 'WATCHING').click();
  await openDetail(page, 'Berserk');
  await page.locator('#detailFavoriteBtn').click();
  await expect(count(page, 'FAVORITE')).toHaveText('1');
  await page.keyboard.press('Escape');
  await menu(page, 'Favorites', 'Remove');
  await popup(page).getByRole('button', { name: 'Remove' }).click();
  await expect(row(page)).toHaveCount(5);
  await expect(count(page, 'WATCHING'), 'the title itself stays').toHaveText('1');
  await expect(card(page, 'Berserk')).toBeVisible();
});

test('the menu works with the keyboard, and with a long press on a touch screen', async ({ page, app }) => {
  await page.goto(app.url);
  await tab(page, 'WATCHED').click({ button: 'right' });
  await expect(popup(page).getByRole('menuitem', { name: 'Edit' })).toBeFocused();
  await page.keyboard.press('ArrowDown');                    // "Remove" is off for built-in tabs, so the focus goes round
  await expect(popup(page).getByRole('menuitem', { name: 'Edit' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(popup(page)).toBeHidden();
  await expect(tab(page, 'WATCHED')).toBeFocused();

  await tab(page, 'WATCHED').dispatchEvent('contextmenu', { pointerType: 'touch' });
  await popup(page).getByRole('menuitem', { name: 'Move left' }).click();
  await expectTabs(page, ['Watching', 'Finished', 'Will Watch', 'Favorite', 'Dropped']);
});

test('any color can be picked, and 20 tabs are the limit', async ({ page, app }) => {
  const { ANIME } = await app.call('GET', '/api/tabs');
  await app.call('PUT', '/api/tabs?category=ANIME', { tabs: [...ANIME, ...Array.from({ length: 14 }, (_, i) => ({ name: `Tab ${i}`, color: '#A78BFA' }))] });
  await page.goto(app.url);
  await page.locator('#tabAddBtn').click();
  await popup(page).locator('input[type=text]').fill('Last');
  await popup(page).locator('input[type=color]').fill('#123456');
  await popup(page).getByRole('button', { name: 'Add tab' }).click();
  await expect(row(page)).toHaveCount(20);
  await expect(row(page).last().locator('.tab-dot')).toHaveCSS('background-color', 'rgb(18, 52, 86)');
  await expect(page.locator('#tabAddBtn')).toBeDisabled();
});

test('tabs changed in another window are noticed', async ({ page, app }) => {
  await page.goto(app.url);
  await expect(row(page)).toHaveCount(5);
  const { ANIME } = await app.call('GET', '/api/tabs');
  await app.call('PUT', '/api/tabs?category=ANIME', { tabs: [...ANIME, { name: 'Чужая', color: '#A78BFA' }] });
  await addTab(page, 'Моя');
  await expect(popup(page).getByRole('alert')).toContainText('changed in another window');
});
