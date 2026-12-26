// Runs the packaged app the way a user would: start, add titles, export, exit, start again.
// Everything happens in a temporary folder, so a real database is never touched.
// Usage (after "mvn package"): node .github/smoke-test.mjs
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { connect } from 'node:net';
import { networkInterfaces, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import assert from 'node:assert/strict';

const PORT = 18080, BASE = `http://127.0.0.1:${PORT}`;
const work = mkdtempSync(join(tmpdir(), 'anime-tracker-'));
const jar = readdirSync('target').find(f => /^anime-tracker-.*\.jar$/.test(f));
assert.ok(jar, 'No jar in target. Run "mvn package" first');

let app, log = '';

function launch(...options) {
  app = spawn('java', ['-jar', resolve('target', jar), `--server.port=${PORT}`, ...options], { cwd: work });
  app.closed = new Promise(done => app.once('exit', done));
  app.stdout.on('data', d => { log += d; });
  app.stderr.on('data', d => { log += d; });
}

async function start(...options) {
  launch(...options);
  for (let i = 0; i < 90; i++) {
    if (app.exitCode !== null) throw new Error(`The app stopped with code ${app.exitCode}`);
    try { if ((await fetch(`${BASE}/api/anime/counts`)).ok) return; } catch { /* not up yet */ }
    await new Promise(r => setTimeout(r, 1000));
  }
  throw new Error('The app did not start within 90 seconds');
}

// A timer that is not needed any more must not keep this script running
const tooLate = ms => new Promise(r => setTimeout(r, ms, 'timeout').unref());

async function exit() {
  await call('POST', '/api/system/shutdown');
  const code = await Promise.race([app.closed, tooLate(30_000)]);
  assert.equal(code, 0, `Exit button: expected code 0, got ${code}`);
}

// The app must stop by itself. Returns the reason it left for the user.
async function refuses(...options) {
  launch(...options);
  const code = await Promise.race([app.closed, tooLate(90_000)]);
  assert.equal(code, 1, `The app should have refused to start, got ${code}`);
  return readFileSync(join(work, 'backups', 'problem.txt'), 'utf8');
}

async function call(method, path, body) {
  const res = await fetch(BASE + path, { method, body: body && JSON.stringify(body), headers: { 'Content-Type': 'application/json' } });
  assert.ok(res.ok, `${method} ${path} answered ${res.status}`);
  return res;
}
const json = async (...args) => (await call(...args)).json();

const answers = (host, port) => new Promise(done => {
  const socket = connect({ host, port, timeout: 5000 });
  const end = result => { socket.destroy(); done(result); };
  socket.once('connect', () => end(true)).once('error', () => end(false)).once('timeout', () => end(false));
});

async function step(name, run) {
  await run();
  console.log(`ok  ${name}`);
}

const TITLES = [
  { category: 'ANIME', status: 'WATCHED', russianName: 'Наруто', japaneseName: 'Naruto', genres: ['Экшен'] },
  { category: 'ANIME', status: 'FAVORITE', russianName: 'Наруто', japaneseName: 'Naruto' },
  { category: 'READING', status: 'WATCHED', russianName: 'Tower Hunter', japaneseName: '탑 사냥꾼', kind: 'MANHWA', adult: true, axed: true },
  { category: 'SCREEN', status: 'WATCHING', russianName: 'Во все тяжкие', japaneseName: 'Breaking Bad', kind: 'SERIES', episodeCount: 62 },
];
const POSTER = 'https://example.com/poster.jpg';

async function checkSaved() {
  for (const t of TITLES) {
    const page = await json('GET', `/api/anime?category=${t.category}&status=${t.status}`);
    assert.equal(page.content.length, 1, `${t.category} ${t.status}: expected 1 title`);
    for (const [key, value] of Object.entries(t)) assert.deepEqual(page.content[0][key], value, `${t.russianName}: ${key}`);
    if (t.category === 'ANIME') assert.equal(page.content[0].imagePath, POSTER, 'poster is shared with the Favorites copy');
  }
}

async function checkTabs() {
  const tabs = (await json('GET', '/api/tabs')).ANIME;
  assert.deepEqual(tabs.map(t => t.name), ['On hold', 'Сейчас', 'Will Watch', 'Finished', 'Favorite', 'Dropped']);
  assert.equal(tabs[1].color, '#FF00AA');
  const page = await json('GET', `/api/anime?category=ANIME&status=${tabs[0].code}`);
  assert.deepEqual(page.content.map(a => a.russianName), ['Пауза'], 'the added tab lost its title');
}

try {
  await step('starts with an empty database', start);
  await step('serves the page and its files', async () => {
    const html = await (await call('GET', '/')).text();
    const files = [...html.matchAll(/(?:src|href)="(\/(?:js|css)\/[^"]+)"/g)].map(m => m[1]);
    assert.ok(files.length >= 3, `Expected scripts and styles, found ${files}`);
    for (const file of [...files, '/genres.json']) await call('GET', file);
  });
  await step('can be reached from this computer only', async () => {
    const addresses = Object.values(networkInterfaces()).flat();
    const others = addresses.filter(a => !a.internal && a.family === 'IPv4').map(a => a.address);
    assert.ok(others.length, 'This computer is in no network, so there is nothing to check');
    const database = readFileSync(join(work, 'data', 'animedb.lock.db'), 'utf8').match(/^server=.*:(\d+)/m)[1];
    for (const port of [PORT, database]) {
      assert.ok(await answers('127.0.0.1', port), `nobody answers on port ${port}`);
      for (const address of others) assert.ok(!await answers(address, port), `port ${port} is open to the network at ${address}`);
    }
    if (addresses.some(a => a.address === '::1')) assert.ok(await answers('::1', PORT), 'localhost is slow on Windows without ::1');
  });
  await step('saves titles in all three trackers', async () => {
    let first;
    for (const t of TITLES) { const saved = await json('POST', '/api/anime', t); first ??= saved.id; }
    await json('PUT', `/api/anime/${first}/poster`, { imagePath: POSTER });
    await checkSaved();
  });
  await step('hides 18+ titles', async () => {
    assert.equal((await json('GET', '/api/anime/counts?category=READING&hideAdult=true')).WATCHED, 0);
    assert.equal((await json('GET', '/api/anime/counts?category=READING')).WATCHED, 1);
  });
  await step('exports every format', async () => {
    for (const format of ['json', 'csv', 'txt', 'xlsx']) {
      const data = Buffer.from(await (await call('GET', `/api/anime/export/${format}?category=ANIME`)).arrayBuffer());
      if (format === 'xlsx') assert.equal(data.subarray(0, 2).toString(), 'PK', 'xlsx is not a zip file');
      else assert.ok(data.toString('utf8').includes('Наруто'), `${format} lost the Cyrillic title`);
    }
  });
  await step('translates genres in exports and imports', async () => {
    const english = await (await call('GET', '/api/anime/export/csv?category=ANIME&genres=en')).text();
    assert.ok(english.includes('Action') && !english.includes('Экшен'), 'the export still has Russian genres');
    const file = new FormData();
    file.append('file', new Blob(['russianName,status,genres\n"Heat",DROPPED,"Action;범죄"\n']), 'english.csv');
    const res = await fetch(`${BASE}/api/anime/import?category=SCREEN`, { method: 'POST', body: file });
    assert.equal((await res.json()).imported, 1);
    const page = await json('GET', '/api/anime?category=SCREEN&status=DROPPED');
    assert.deepEqual(page.content[0].genres, ['Боевик', 'Криминал'], 'translated genres were not recognized');
  });
  await step('renames, recolors and adds tabs', async () => {
    const tabs = (await json('GET', '/api/tabs')).ANIME;
    Object.assign(tabs[0], { name: 'Сейчас', color: '#ff00aa' });
    const saved = await json('PUT', '/api/tabs?category=ANIME', { tabs: [{ name: 'On hold', color: '#A78BFA' }, ...tabs], removed: {} });
    await json('POST', '/api/anime', { category: 'ANIME', status: saved[0].code, russianName: 'Пауза' });
    await checkTabs();
    const text = await (await call('GET', '/api/anime/export/txt?category=ANIME')).text();
    assert.ok(text.includes('# On hold (1)'), 'the text export has no section for the added tab');
    const refused = await fetch(`${BASE}/api/tabs?category=ANIME`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: '{"tabs":[]}' });
    assert.equal(refused.status, 400, 'tabs with titles must not vanish');
  });
  await step('removes an added tab without losing titles', async () => {
    const tabs = (await json('GET', '/api/tabs')).READING;
    const saved = await json('PUT', '/api/tabs?category=READING', { tabs: [...tabs, { name: 'Later', color: '#34D399' }] });
    const code = saved.at(-1).code;
    await json('POST', '/api/anime', { category: 'READING', status: code, russianName: 'Moved' });
    await json('PUT', '/api/tabs?category=READING', { tabs, removed: { [code]: 'DROPPED' } });
    const page = await json('GET', '/api/anime?category=READING&status=DROPPED');
    assert.deepEqual(page.content.map(a => a.russianName), ['Moved']);
  });
  await step('turns a tab named Favorites into real favorites', async () => {
    const tabs = (await json('GET', '/api/tabs')).READING;
    const saved = await json('PUT', '/api/tabs?category=READING', { tabs: [...tabs, { name: 'Favorites', color: '#FFD60A' }] });
    assert.equal(saved.at(-1).code, 'FAVORITE');
    await json('POST', '/api/anime', { category: 'READING', status: 'FAVORITE', russianName: 'Moved' });
    await json('PUT', '/api/tabs?category=READING', { tabs, removed: { FAVORITE: 'WATCHING' } });
    const counts = await json('GET', '/api/anime/counts?category=READING');
    assert.deepEqual([counts.DROPPED, counts.WATCHING, counts.FAVORITE ?? 0], [1, 0, 0], 'removing Favorites must delete only the copy');
  });
  await step('exits cleanly', exit);
  await step('keeps the database in its own folder', async () => assert.ok(existsSync(join(work, 'data', 'animedb.mv.db'))));
  await step('starts again with everything still there', async () => { await start(); await checkSaved(); await checkTabs(); });
  await step('exits cleanly again', exit);
  const database = join(work, 'data', 'animedb.mv.db');
  const backups = () => readdirSync(join(work, 'backups')).filter(f => f.startsWith('backup_'));
  await step('made a backup', async () => assert.ok(backups().some(f => f.endsWith('_7-titles.mv.db')), `No backup with 7 titles in ${backups()}`));
  await step('stops when the database is gone', async () => {
    rmSync(database);
    assert.match(await refuses(), /^RESTORE ACCEPT CLOSE\n[^]*Last time it had 7 titles/);
    assert.ok(!existsSync(database), 'an empty database was created');
  });
  await step('restores the newest backup', async () => { await start('--app.recovery=restore'); await checkSaved(); await checkTabs(); await exit(); });
  await step('stops when starting empties the database', async () => {
    assert.match(await refuses('--spring.jpa.hibernate.ddl-auto=create'), /^CLOSE\n[^]*7 before, 0 after[^]*back as it was, with 7 titles/);
  });
  await step('has every title after that', async () => { await start(); await checkSaved(); await checkTabs(); await exit(); });
  console.log(`\nAll good on ${process.platform}`);
} catch (e) {
  console.error(`\nFAILED: ${e.message}\n\n--- app log ---\n${log.slice(-6000)}`);
  process.exitCode = 1;
} finally {
  if (app && app.exitCode === null) { app.kill(); await app.closed; }
  try { rmSync(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 }); } catch { /* temp folder, the OS cleans it */ }
}
