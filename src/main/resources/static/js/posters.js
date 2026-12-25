/* ─── POSTER PICKER ────────────────────────────────────────
   The "＋" on a poster opens other posters for the same title.
   Hovering one shows it large, clicking it applies it.
   In the list and the detail window the choice is saved at once;
   in the add / edit form it is saved together with the form.      */

const PP = { token: 0, entry: null, inForm: false, current: null };

const sameTitle = (names, labels) => {
  const wanted = names.map(titleKey).filter(Boolean);
  return labels.some(l => l && wanted.includes(titleKey(l)));
};
const uniquePosters = list => [...new Map(list.filter(p => p.full).map(p => [p.full, p])).values()];

// ─── WHERE POSTERS COME FROM ──────────────────────────────
function malPosters(data) {
  return (data?.data || []).map(p => ({
    thumb: p.jpg?.image_url, full: p.jpg?.large_image_url || p.jpg?.image_url, tag: 'MAL' }));
}

function aniListPosters(media) {
  const c = media?.coverImage || {};
  return [{ thumb: c.large || c.extraLarge, full: c.extraLarge || c.large, tag: 'AniList' }];
}

async function findAnimePosters(entry, name, names) {
  const q = encodeURIComponent(name);
  let mal = null, online = false;
  if (isCyrillic(name)) {                         // Shikimori IDs are MAL IDs
    const list = await getJson(`/api/tenrai/shikimori?q=${q}`);
    online = !!list;
    const best = (list || []).find(a => sameTitle(names, [a.russian, a.name])) || list?.[0];
    if (best) mal = { id: best.id, title: best.name };
  } else {
    const found = await getJson(`/api/tenrai/search?q=${q}`);
    online = !!found;
    const labels = a => [a.title, a.title_english, ...(a.title_synonyms || [])];
    const best = (found?.data || []).find(a => sameTitle(names, labels(a))) || found?.data?.[0];
    if (best) mal = { id: best.mal_id, title: best.title };
  }
  const [pictures, ani] = await Promise.all([
    mal ? getJson(`/api/tenrai/pictures/anime/${mal.id}`) : null,
    getJson(`/api/tenrai/anilist/search?q=${encodeURIComponent(mal?.title || name)}`)]);
  if (!online && !ani) throw new Error('Poster sources are unavailable');
  const media = ani?.data?.Page?.media || [];
  const labels = m => [m.title?.romaji, m.title?.english, m.title?.native];
  const match = media.find(m => sameTitle(mal ? [mal.title] : names, labels(m))) || (mal ? null : media[0]);
  const title = mal?.title || match?.title?.romaji || '';
  const known = [match?.title?.native, match?.title?.english, title].filter(Boolean);
  return { title, posters: uniquePosters([...malPosters(pictures), ...(match ? aniListPosters(match) : []),
           ...(known.length ? await tmdbAnimePosters(known, match?.seasonYear || entry.year) : [])]) };
}

// TMDB has posters for whole shows only, so a second season finds nothing here
async function tmdbAnimePosters(names, year) {
  try {
    const found = (await searchScreen(names[0])).filter(i => i.animated && sameTitle(names, [i.title_english, i.original]));
    const item = found.find(i => i.year === year) || found[0];
    return item ? await tmdbPosters(item) : [];
  } catch { return []; }                          // no TMDB key, or no answer
}

// MangaBaka has covers of seasons and volumes in many languages. An id from another site is safer than a name
async function mangaBakaPosters(ids, name, names) {
  const ask = path => getJson(`/api/reading/mangabaka${path}`);
  let series = null;
  for (const [site, id] of ids) series ||= id ? (await ask(`/${site}/${id}`))?.data?.series?.[0] : null;
  if (!series) {
    const labels = s => [s.title, s.native_title, s.romanized_title, ...Object.values(s.secondary_titles || {}).flat().map(t => t.title)];
    series = ((await ask(`?q=${encodeURIComponent(name)}`))?.data || []).find(s => sameTitle(names, labels(s)));
  }
  if (!series) return null;
  const lists = await Promise.all(['season', 'other', 'volume'].map(type => ask(`/${series.id}/${type}`)));
  const covers = lists.flatMap(list => list?.data || []).map(c => ({
    thumb: c.image?.x250?.x1, full: c.image?.raw?.url, volume: c.type === 'volume' ? `${c.index}/${c.language}` : '',
    tag: [{ season: `Season ${c.index || 1}`, volume: `Vol. ${c.index}` }[c.type] || 'MangaBaka', (c.language || '').toUpperCase()].filter(Boolean).join(' · ') }));
  return { title: series.title, aniId: series.source?.anilist?.id, malId: series.source?.my_anime_list?.id,
           posters: [{ thumb: series.cover?.x250?.x1, full: series.cover?.raw?.url, tag: 'MangaBaka' }, ...covers] };
}

async function findBookPosters(entry, name, names, typed) {
  const q = encodeURIComponent(name);
  const [ani, dex] = await Promise.all([getJson(`/api/reading/anilist?q=${q}`), getJson(`/api/reading/mangadex?q=${q}`)]);
  const books = (ani?.data?.Page?.media || []).map(m => ({ media: m, ...fromAniList(m) }));
  const mangas = (dex?.data || []).map(m => ({ dexId: m.id, links: m.attributes?.links, ...fromMangaDex(m) }));
  const labels = i => [i.title_english, i.original, i.key, ...(i.names || []), ...Object.values(i.local || {})];
  // a MangaDex cover already says exactly which title it belongs to
  const knownId = typed ? null : entry.imagePath?.match(/mangadex\.org\/covers\/([0-9a-f-]{36})/)?.[1];
  let manga = mangas.find(m => m.dexId === knownId) || (knownId ? { dexId: knownId } : mangas.find(m => sameTitle(names, labels(m))));
  let book = books.find(b => sameTitle(names, labels(b)));
  let baka = null;
  if (!manga && !book) {
    baka = await mangaBakaPosters([], name, names);                    // knows more names than the others
    book = baka ? books.find(b => b.media.id === baka.aniId) : books[0];
    if (!baka && !book) manga = mangas[0];
  }

  const aniId = book?.media.id || manga?.links?.al, malId = book?.media.idMal || manga?.links?.mal || baka?.malId;
  const [pictures, covers, found] = await Promise.all([
    malId ? getJson(`/api/tenrai/pictures/manga/${malId}`) : null,
    manga ? getJson(`/api/reading/covers/${manga.dexId}`) : null,
    baka || mangaBakaPosters([['anilist', aniId], ['my-anime-list', malId]], name, names)]);
  baka = found;
  if (!ani && !dex && !baka) throw new Error('Poster sources are unavailable');
  const dexPosters = (covers?.data || []).map(c => c.attributes || {}).map(a => {
    const url = `https://uploads.mangadex.org/covers/${manga.dexId}/${a.fileName}`;
    return { thumb: `${url}.256.jpg`, full: `${url}.512.jpg`, volume: `${a.volume}/${a.locale}`,
             tag: [a.volume ? `Vol. ${a.volume}` : 'MangaDex', (a.locale || '').toUpperCase()].filter(Boolean).join(' · ') };
  });
  const more = (baka?.posters || []).filter(p => !p.volume || !dexPosters.some(d => d.volume === p.volume));
  return { title: book?.title_english || manga?.title_english || baka?.title || entry.russianName || name,
           posters: uniquePosters([...(book ? aniListPosters(book.media) : []), ...malPosters(pictures),
                                   ...more.filter(p => !p.volume), ...dexPosters, ...more.filter(p => p.volume)]) };
}

async function findScreenPosters(entry, name, names) {
  const found = await searchScreen(name);
  const rightKind = found.filter(i => !entry.kind || i.kind === entry.kind);
  const named = rightKind.filter(i => sameTitle(names, [i.title_english, i.original]));
  const pool = named.length ? named : rightKind;
  const item = pool.find(i => entry.year && i.year === entry.year) || pool[0];
  if (!item) return { title: '', posters: [] };
  return { title: item.year ? `${item.title_english} (${item.year})` : item.title_english, posters: uniquePosters(await tmdbPosters(item)) };
}

async function tmdbPosters(item) {
  const data = await screenApi(`images/${item.type}/${item.id}?langs=${[...new Set([titleLang(), 'en', item.lang || 'en'])]}`);
  const order = l => l === titleLang() ? 0 : l === 'en' ? 1 : l ? 2 : 3;
  return (data.posters || []).slice().sort((a, b) => order(a.iso_639_1) - order(b.iso_639_1)).slice(0, 90)
    .map(p => ({ thumb: `https://image.tmdb.org/t/p/w185${p.file_path}`, full: `https://image.tmdb.org/t/p/w500${p.file_path}`,
                 tag: p.iso_639_1 ? p.iso_639_1.toUpperCase() : 'No text' }));
}

async function findPosters(entry, typed) {
  const names = typed ? [typed] : [...new Set([entry.japaneseName, entry.russianName].filter(Boolean))];
  const find = { ANIME: findAnimePosters, READING: findBookPosters, SCREEN: findScreenPosters }[entry.category];
  for (const name of names) {
    const found = await find(entry, name, names, !!typed);
    if (found.posters.length) return found;
  }
  return { title: '', posters: [] };
}

// ─── WINDOW ───────────────────────────────────────────────
const ppEl = id => document.getElementById(id);
const pickerOpen = () => !ppEl('posterPicker').classList.contains('hidden');

function closePosterPicker() {
  PP.token++;
  ppEl('posterPicker').classList.add('hidden');
  ppEl('posterZoom').classList.add('hidden');
}

async function openPosterPicker(button, id) {
  const spot = button.closest('.poster-spot').getBoundingClientRect();
  PP.inForm = id == null;
  try { PP.entry = PP.inForm ? formEntry() : await api('GET', `/api/anime/${id}`); }
  catch { showError('Issue loading title'); return; }
  PP.current = PP.entry.imagePath || null;
  PP.first = PP.current;
  ppEl('posterQuery').value = PP.entry.japaneseName || PP.entry.russianName || '';

  const box = ppEl('posterPicker');
  box.classList.remove('hidden');
  const gap = 10, w = box.offsetWidth, h = box.offsetHeight;
  const right = spot.right + gap + w <= innerWidth - gap;
  box.style.left = `${Math.max(gap, right ? spot.right + gap : Math.min(spot.left, innerWidth - w - gap))}px`;
  box.style.top = `${Math.max(gap, Math.min(spot.top, innerHeight - h - gap))}px`;
  loadPosters(null);
}

function formEntry() {
  const val = id => ppEl(id).value.trim();
  return { russianName: val('fRussianName'), japaneseName: val('fJapaneseName'), year: parseInt(val('fYear')) || null,
           kind: val('fKind') || null, imagePath: val('imgUrl') || null, category: S.category };
}

async function loadPosters(typed) {
  const token = ++PP.token, note = ppEl('posterNote');
  drawPosters([]);
  if (!typed && !PP.entry.russianName && !PP.entry.japaneseName) { note.textContent = 'Type a title and press Enter'; ppEl('posterQuery').focus(); return; }
  note.textContent = 'Searching…';
  try {
    const found = await findPosters(PP.entry, typed);
    if (token !== PP.token) return;               // closed or searched again meanwhile
    note.textContent = found.posters.length ? `${found.title} · ${found.posters.length} found` : 'Nothing found. Try another title';
    drawPosters(found.posters);
  } catch (e) { if (token === PP.token) note.textContent = e.message || 'Search failed'; }
}

const firstTag = () => PP.current === PP.first ? 'Current' : 'Previous';

function drawPosters(posters) {
  const own = PP.first ? [{ thumb: PP.first, full: PP.first, tag: '' }] : [];   // the way back
  ppEl('posterGrid').replaceChildren(...uniquePosters([...own, ...posters]).map(p => {
    const tile = document.createElement('button');
    tile.type = 'button';
    tile.className = 'poster-tile' + (p.full === PP.current ? ' selected' : '');
    tile.dataset.full = p.full;
    const img = document.createElement('img');
    img.loading = 'lazy'; img.alt = '';
    img.onerror = () => tile.remove();
    img.src = coverSrc(p.thumb || p.full);
    const tag = document.createElement('span');
    tag.textContent = p.full === PP.first ? firstTag() : p.tag;
    tile.append(img, tag);
    tile.onmouseenter = () => showPosterZoom(p);
    tile.onmouseleave = () => ppEl('posterZoom').classList.add('hidden');
    tile.onclick = () => choosePoster(p.full);
    return tile;
  }));
}

function showPosterZoom(poster) {
  const zoom = ppEl('posterZoom'), box = ppEl('posterPicker').getBoundingClientRect(), gap = 10;
  const width = Math.min(340, Math.max(innerWidth - box.right, box.left) - 2 * gap);
  if (width < 180) return;                        // no room beside the picker
  const onRight = innerWidth - box.right - 2 * gap >= width;
  zoom.style.width = `${width}px`;
  zoom.style.left = `${onRight ? box.right + gap : box.left - gap - width}px`;
  zoom.style.top = `${Math.max(gap, Math.min(box.top, innerHeight - width * 1.5 - gap))}px`;
  zoom.dataset.full = poster.full;
  zoom.src = coverSrc(poster.thumb || poster.full);   // small one first, sharp one when ready
  zoom.classList.remove('hidden');
  const sharp = new Image();
  sharp.onload = () => { if (zoom.dataset.full === poster.full) zoom.src = sharp.src; };
  sharp.src = coverSrc(poster.full);
}

async function choosePoster(url) {
  if (url === PP.current) return;
  const entry = PP.entry;
  if (PP.inForm) {
    setImgMode('url');
    ppEl('imgUrl').value = url;
    previewUrl(url);
  } else {
    try { await api('PUT', `/api/anime/${entry.id}/poster`, { imagePath: url }); }
    catch { showError('Poster was not saved'); return; }
    applyPoster(entry, url);
    showToast('Poster changed', 'success');
  }
  if (PP.entry !== entry) return;                 // another title was opened meanwhile
  PP.current = url;
  document.querySelectorAll('.poster-tile').forEach(t => {
    t.classList.toggle('selected', t.dataset.full === url);
    if (t.dataset.full === PP.first) t.querySelector('span').textContent = firstTag();
  });
}

// A title and its favorite share the poster. The card stays the same element, because the picker belongs to it
function applyPoster(entry, url) {
  S.list.filter(a => a.id === entry.id || a.id === entry.pairId).forEach(a => {
    a.imagePath = url;
    const card = document.querySelector(`.anime-item[data-id="${a.id}"] .item-poster`);
    if (card) card.innerHTML = posterHtml(a);
  });
  if (S.detailId === entry.id) { const img = ppEl('detailImg'); img.src = coverSrc(url); img.style.display = ''; }
}

// ─── CLOSING ──────────────────────────────────────────────
document.addEventListener('keydown', e => {
  if (!pickerOpen()) return;
  if (e.key === 'Escape') { e.stopImmediatePropagation(); closePosterPicker(); }
  if (e.key === 'Enter' && e.target.id === 'posterQuery') {
    e.preventDefault(); e.stopImmediatePropagation();
    const typed = e.target.value.trim();
    if (typed) loadPosters(typed);
  }
}, true);

document.addEventListener('click', e => {
  if (!pickerOpen() || e.target.closest('#posterPicker')) return;
  closePosterPicker();
  // a click beside the picker only closes it; real controls still work
  if (!e.target.closest('button, a, input, select, textarea, label')) { e.stopPropagation(); e.preventDefault(); }
}, true);
window.addEventListener('scroll', () => { if (pickerOpen()) closePosterPicker(); }, { passive: true });
window.addEventListener('resize', () => { if (pickerOpen()) closePosterPicker(); });
