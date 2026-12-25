// Starts the built app for the page tests: temporary folder, free port, and no internet.
import { spawn } from 'node:child_process';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test as base, expect } from '@playwright/test';
import { OutsideServices, PICTURE } from './outside-services.mjs';

const TARGET = resolve(fileURLToPath(import.meta.url), '../../target');
const JAVA = process.env.JAVA_HOME ? join(process.env.JAVA_HOME, 'bin', 'java') : 'java';
const BUILT_IN = ['WATCHING', 'WILL_WATCH', 'WATCHED', 'FAVORITE', 'AXED', 'DROPPED'];   // in the order a new library has them

class App {
  log = '';

  async start() {
    const jar = readdirSync(TARGET).find(f => /^anime-tracker-.*\.jar$/.test(f));
    if (!jar) throw new Error('No jar in target. Run "mvn package" first');
    this.outside = await new OutsideServices().start();
    this.folder = mkdtempSync(join(tmpdir(), 'myshelf-page-'));
    const sources = ['tenrai', 'shikimori', 'anilist', 'google-translate', 'mangadex', 'mangadex-covers', 'mangabaka', 'tmdb']
      .map(name => `--app.sources.${name}=${this.outside.url}/${name}`);
    this.process = spawn(JAVA, ['-jar', join(TARGET, jar), '--server.port=0', '--tmdb.api.key=test-key', ...sources], { cwd: this.folder });
    this.closed = new Promise(done => this.process.once('exit', done));
    const port = await new Promise((found, failed) => {
      const read = data => {
        this.log += data;
        const port = this.log.match(/Tomcat started on port (\d+)/)?.[1];
        if (port) found(port);
      };
      this.process.stdout.on('data', read);
      this.process.stderr.on('data', read);
      this.process.once('error', failed);
      this.closed.then(code => failed(new Error(`The app stopped with code ${code}\n${this.log.slice(-4000)}`)));
    });
    this.url = `http://127.0.0.1:${port}`;
    return this;
  }

  async stop() {
    await fetch(`${this.url}/api/system/shutdown`, { method: 'POST' }).catch(() => {});
    if (await Promise.race([this.closed, new Promise(r => setTimeout(r, 15_000, 'late'))]) === 'late') { this.process.kill(); await this.closed; }
    this.outside.stop();
    try { rmSync(this.folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 }); } catch { /* temp folder, the OS cleans it */ }
  }

  async call(method, path, body) {
    const res = await fetch(this.url + path, { method, body: body && JSON.stringify(body), headers: { 'Content-Type': 'application/json' } });
    const text = await res.text();
    if (!res.ok) throw new Error(`${method} ${path} answered ${res.status} ${text}`);
    return text ? JSON.parse(text) : null;
  }

  /** Adds a title behind the page's back. Name and tab are enough. */
  add(russianName, status = 'WATCHING', more = {}) { return this.call('POST', '/api/anime', { russianName, status, ...more }); }

  /** Many titles at once. The first one of the list ends up on top. */
  addAll(titles) { return this.call('POST', '/api/anime/bulk', titles.map(t => ({ status: 'WATCHING', ...t }))); }

  async titles(category = 'ANIME', status = 'WATCHING') {
    return (await this.call('GET', `/api/anime?category=${category}&status=${encodeURIComponent(status)}&size=10000`)).content;
  }

  async title(name, category = 'ANIME') {
    const all = await this.call('GET', `/api/anime/search?category=${category}&q=${encodeURIComponent(name)}`);
    return all.find(t => t.russianName === name && t.status !== 'FAVORITE');
  }

  /** An empty library with the tabs of a new one. */
  async reset() {
    this.outside.reset();
    for (const [category, tabs] of Object.entries(await this.call('GET', '/api/tabs'))) {
      for (const tab of tabs) for (const t of await this.titles(category, tab.code)) await fetch(`${this.url}/api/anime/${t.id}`, { method: 'DELETE' });
      const own = tabs.filter(t => !t.leftover), kept = own.filter(t => t.builtIn).sort((a, b) => BUILT_IN.indexOf(a.code) - BUILT_IN.indexOf(b.code));
      const same = own.length === kept.length && own.every((t, i) => t === kept[i] && t.name === t.defaultName && t.color === t.defaultColor);
      if (!same) await this.call('PUT', `/api/tabs?category=${category}`, {
        tabs: kept.map(t => ({ code: t.code, name: t.defaultName, color: t.defaultColor })),
        removed: Object.fromEntries(own.filter(t => !t.builtIn).map(t => [t.code, 'DROPPED'])),
      });
    }
  }
}

export const test = base.extend({
  app: [async ({}, use) => {
    const app = await new App().start();
    await use(app);
    await app.stop();
  }, { scope: 'worker', timeout: 120_000 }],

  /** Languages picked in earlier visits. {} is the mixed setup of an old library, null means a first visit. */
  languages: [{}, { option: true }],

  /** The page with an empty library. A test adds what it needs, then opens it with page.goto(app.url). */
  page: async ({ page, context, app, languages }, use) => {
    await app.reset();
    if (languages) await page.addInitScript(l => { localStorage.getItem('languages') || localStorage.setItem('languages', JSON.stringify(l)); }, languages);
    await context.route(/^https:/, route => /broken/.test(route.request().url()) ? route.abort() : route.fulfill({ contentType: 'image/png', body: PICTURE }));
    const errors = [];
    page.on('pageerror', e => errors.push(e.stack || String(e)));
    page.on('console', m => { if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) errors.push(m.text()); });
    await use(page);
    expect(errors, 'errors in the browser console').toEqual([]);
  },
});
export { expect };

// ─── WHAT THE TESTS DO OFTEN ──────────────────────────────
export const TRACKERS = { ANIME: 'Anime', READING: 'Reading', SCREEN: 'Movies & Series' };

export async function openTracker(page, category) {
  await page.locator('#logoBtn').click();
  await page.locator('#catMenu').getByText(TRACKERS[category], { exact: false }).click();
}
export const tab = (page, code) => page.locator(`.tab[data-status="${code}"]`);
export const count = (page, code) => page.locator(`.tab-count[data-status="${code}"]`);
export const cards = page => page.locator('.anime-item');
export const names = page => page.locator('.anime-item .item-title');
export const card = (page, name) => cards(page).filter({ has: page.locator('.item-title', { hasText: new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(18\\+)?$`) }) });
export const toast = page => page.locator('#toast');

/** Scrolls until a long list has arrived completely. */
export async function scrollToEnd(page, total) {
  await expect(async () => {
    await page.mouse.wheel(0, 20_000);
    await expect(cards(page)).toHaveCount(total, { timeout: 300 });
  }).toPass({ timeout: 15_000 });
}

export async function openDetail(page, name) {
  await card(page, name).locator('.item-title').click();
  await expect(page.locator('#detailModal')).toBeVisible();
  await expect(page.locator('#detailRussian')).toHaveText(name);
}
export async function openEdit(page, name) {
  await card(page, name).hover();
  await card(page, name).getByText('✎ Edit').click();
  await expect(page.locator('#editModal')).toBeVisible();
}
export const save = page => page.locator('#editModal .modal-footer .btn-primary').click();

/** Clicks the left or the right half of a star. */
export async function clickStar(page, box, star, half = 'right') {
  const target = page.locator(`${box} > span`).nth(star - 1);
  const { width, height } = await target.boundingBox();
  await target.click({ position: { x: half === 'left' ? width * .2 : width * .8, y: height / 2 } });
}
