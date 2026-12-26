/* ============================================================
   MyShelf — app.js: lists, search, forms, details, auto-fill
   ============================================================ */

const CATEGORY_CFG = {
  ANIME:   { icon:'🎌', title:'Anime Tracker', noun:'anime',
             unit:'ep.', total:'Episodes total', done:'Watched ep.', original:'Japanese Name' },
  READING: { icon:'📖', title:'Reading Tracker', noun:'titles',
             unit:'ch.', total:'Chapters total', done:'Read ch.', original:'Original Name',
             kinds:{ MANGA:'Manga', MANHWA:'Manhwa', MANHUA:'Manhua' } },
  SCREEN:  { icon:'🎬', title:'Movies & Series Tracker', noun:'titles',
             unit:'ep.', total:'Episodes total', done:'Watched ep.', original:'Original Name',
             kinds:{ MOVIE:'Movie', SERIES:'Series' } },
};

const SCREEN_GENRES = ['Боевик','Приключения','Комедия','Криминал','Драма','Семейный','Фэнтези','Исторический',
  'Ужасы','Музыка','Мистика','Романтика','Фантастика','Триллер','Военный','Вестерн','Документальный',
  'Мультфильм','Детектив','Спорт'];

const GENRES = [
  'Боевые искусства','Вампиры','Гарем','Демоны','Детектив','Дзёсей',
  'Драма','Игры','Исекай','Исторический','Киберпанк','Комедия',
  'Магия','Меха','Мистика','Музыка','Пародия','Повседневность',
  'Приключения','Психологическое','Романтика','Сверхъестественное',
  'Сёдзе','Сёдзе-ай','Сейнен','Сёнен','Спорт','Супер сила',
  'Триллер','Криминал','Ужасы','Фантастика','Фэнтези','Школа','Экшен','Этти',
  'Юри','Яой'
];

const GENRE_TIPS = {
  'Боевые искусства': 'Бои, единоборства, боевые техники',
  'Вампиры':          'Вампиры как центральный элемент сюжета',
  'Гарем':            'Один персонаж окружён несколькими романтическими интересами',
  'Демоны':           'Демоны, нечисть, потусторонние существа',
  'Детектив':         'Расследования, загадки, поиск преступника',
  'Дзёсей':           'Ориентировано на взрослых женщин (18+)',
  'Драма':            'Эмоциональные, серьёзные истории с внутренними конфликтами',
  'Игры':             'Карточные, видео- или настольные игры как основа сюжета',
  'Исекай':           'Герой попадает в другой мир или реинкарнируется',
  'Исторический':     'События в реальном или вымышленном историческом прошлом',
  'Киберпанк':        'Высокие технологии, антиутопия, корпоративный мир будущего',
  'Комедия':          'Юмор, смешные ситуации, комедийные персонажи',
  'Магия':            'Магические способности, заклинания, волшебный мир',
  'Меха':             'Гигантские боевые роботы, пилотируемые персонажами',
  'Мистика':          'Загадочные события, тайны, необъяснимые явления',
  'Музыка':           'Музыканты, концерты, творческий путь',
  'Пародия':          'Высмеивание клише аниме и поп-культуры',
  'Повседневность':   'Спокойная жизнь без экшена — быт, дружба, мелкие события',
  'Приключения':      'Путешествия, исследования, приключенческий сюжет',
  'Психологическое':  'Глубокий психологизм, игры разума, ненадёжный рассказчик',
  'Романтика':        'Любовные отношения, флирт, романтические линии',
  'Сверхъестественное':'Призраки, духи, магические существа вне обычного мира',
  'Сёдзе':            'Ориентировано на девочек-подростков: чувства, отношения',
  'Сёдзе-ай':         'Романтика между девушками (без явного контента)',
  'Сейнен':           'Ориентировано на взрослых мужчин (18+), зрелые темы',
  'Сёнен':            'Ориентировано на мальчиков: экшен, дружба, рост',
  'Спорт':            'Спортивные соревнования, командный дух, тренировки',
  'Супер сила':       'Персонажи со сверхчеловеческими способностями',
  'Триллер':          'Напряжение, саспенс, опасность на каждом шагу',
  'Криминал':         'Преступный мир, мафия, нелегальная деятельность',
  'Ужасы':            'Страх, монстры, атмосфера ужаса и угрозы',
  'Фантастика':       'Научная фантастика: технологии, космос, будущее',
  'Фэнтези':          'Магические миры, эльфы, драконы, квесты',
  'Школа':            'События разворачиваются в школьной среде',
  'Экшен':            'Динамичные бои, взрывы, высокий темп действия',
  'Этти':             'Лёгкий фансервис, пикантные моменты без явного контента',
};

const GENRE_MAP = {
  Action:'Экшен',Fantasy:'Фэнтези',Romance:'Романтика',Comedy:'Комедия',
  Drama:'Драма',Horror:'Ужасы',Mystery:'Мистика','Sci-Fi':'Фантастика',
  Sports:'Спорт',Supernatural:'Сверхъестественное',Thriller:'Триллер',
  Adventure:'Приключения',Magic:'Магия',Demons:'Демоны',
  Psychological:'Психологическое',School:'Школа',Historical:'Исторический',
  Vampire:'Вампиры','Martial Arts':'Боевые искусства',Mecha:'Меха',
  Ecchi:'Этти',Josei:'Дзёсей',Seinen:'Сейнен',Shounen:'Сёнен',
  Shoujo:'Сёдзе',Isekai:'Исекай',Crime:'Криминал',Game:'Игры',
  Music:'Музыка',Parody:'Пародия','Slice of Life':'Повседневность',
  'Girls Love':'Юри','Boys Love':'Яой',Yuri:'Юри',Yaoi:'Яой',"Girls' Love":'Юри',"Boys' Love":'Яой',
  Suspense:'Триллер','Super Power':'Супер сила',Harem:'Гарем','Reverse Harem':'Гарем',Detective:'Детектив','Organized Crime':'Криминал',
  'Mahou Shoujo':'Магия','Video Game':'Игры','Strategy Game':'Игры','High Stakes Game':'Игры','Team Sports':'Спорт','Combat Sports':'Спорт',Racing:'Спорт',
};

const cfg = () => CATEGORY_CFG[S.category];
const isReading = () => S.category === 'READING';
const isScreen = () => S.category === 'SCREEN';
const genreList = () => isScreen() ? SCREEN_GENRES : GENRES;
const has18 = () => !isScreen();   // Movies & Series has no 18+ mark or filter
const searchLabel = () => isScreen() ? 'Search TMDB' : isReading() ? 'Search' : 'Search MAL';

// MangaDex refuses covers embedded in other sites, so they are fetched by our own server
const coverSrc = url => (url || '').replace(/^https:\/\/(uploads\.)?mangadex\.org\/covers\//, '/api/reading/cover/');

const S = { status:'WATCHING', sort:'date_desc', query:'', list:[], editing:null, detailId:null, noImageOnly:false, state:'', checking:null,
  category: CATEGORY_CFG[loadPref('category')] ? loadPref('category') : 'ANIME',
  hideAdult: loadPref('hideAdult') === '1', kind:'', formAdult:null, formNo:0 };
const F = { genres:new Set(), yearFrom:null, yearTo:null, minRating:0 };

const $ = id => document.getElementById(id);

// ─── INIT ─────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', async () => {
  setupSearch();
  $('sortSelect').addEventListener('change', e => { S.sort = e.target.value; refreshList(); });
  $('addBtn').addEventListener('click', openAddModal);
  $('exitBtn').addEventListener('click', confirmExit);
  $('formSave').addEventListener('click', saveForm);
  $('formCancel').addEventListener('click', () => S.duplicate ? askAboutDuplicate(null) : closeModal('editModal'));
  $('fRussianName').addEventListener('input', () => { askAboutDuplicate(null); markName(false); });
  // Close menus when clicking outside
  document.addEventListener('click', e => {
    if (!$('exportWrap').contains(e.target)) closeExportMenu();
    if (!$('catWrap').contains(e.target)) $('catMenu').classList.add('hidden');
  });
  // A window closes by a click beside it, but not when a mouse that was selecting text is let go there
  let pressedOn;
  document.addEventListener('mousedown', e => { pressedOn = e.target; }, true);
  document.querySelectorAll('.modal-backdrop').forEach(el =>
    el.addEventListener('click', e => { if (e.target === el && pressedOn === el) closeModal(el.id); }));
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {   // the window on top only
      const open = ['confirmDialog','langModal','folderModal','bulkModal','editModal','detailModal'].find(id => !$(id).classList.contains('hidden'));
      if (open) closeModal(open);
    }
    if (e.key === 'Enter' && e.target.id === 'tenraiInput') doTenraiSearch();
    if (e.key === 'Enter' && e.target.closest?.('.year-range-row')) applyFilters();
  });
  // Rating filter buttons
  document.querySelectorAll('.rating-filter-btn').forEach(btn =>
    btn.addEventListener('click', () => { F.minRating = parseInt(btn.dataset.rating); applyFilters(); }));

  await Promise.all([loadTabs(), loadGenreNames(), chooseFirstLanguages()]);
  S.status = tabs()[0].code;
  document.body.inert = false;
  applyCategory();
  loadCounts();
  refreshList();
});

// ─── CATEGORY / 18+ ───────────────────────────────────────
function toggleCatMenu() { document.getElementById('catMenu').classList.toggle('hidden'); }

function applyCategory() {
  const c = cfg();
  document.documentElement.dataset.category = S.category;
  document.title = c.title;
  document.getElementById('logoBtn').textContent = `${c.icon} ${c.title}`;
  document.getElementById('searchInput').placeholder = `Search ${c.noun}...`;
  renderTabs();
  document.getElementById('tmdbCredit').classList.toggle('hidden', !isScreen());
  document.getElementById('lblTotal').textContent = c.total;
  document.getElementById('lblDone').textContent = c.done;
  document.getElementById('fJapaneseName').placeholder = isReading() ? 'e.g. Na Honjaman Level Up' : isScreen() ? 'e.g. Breaking Bad' : 'e.g. Shingeki no Kyojin';
  const kinds = Object.entries(c.kinds || {});
  document.getElementById('kindSelect').classList.toggle('hidden', !kinds.length);
  document.getElementById('kindRow').classList.toggle('hidden', !kinds.length);
  document.getElementById('kindSelect').replaceChildren(new Option('All types', ''), ...kinds.map(([v, t]) => new Option(t, v)));
  document.getElementById('fKind').replaceChildren(new Option('Unknown', ''), ...kinds.map(([v, t]) => new Option(t, v)));
  $('stateSelect').replaceChildren(...stateOptions().map(([v, t]) => new Option(t, v)));
  $('checkEndedBtn').classList.toggle('hidden', !isReading());
  $('fEpisodeCount').placeholder = isReading() ? 'empty = ongoing' : '12';
  if (!S.checking) showChecking();
  document.getElementById('adultBtn').classList.toggle('hidden', !has18());
  document.getElementById('detailAdultBtn').classList.toggle('hidden', !has18());
  clearFilters();
  applyLanguages();
  const what = isScreen() ? 'movie / series (RU / EN)' : isReading() ? 'manga / manhwa (EN / original)' : 'anime (RU / EN / JP)';
  document.getElementById('tenraiInput').placeholder = `Search ${what}…`;
  document.getElementById('tenraiBtn').textContent = searchLabel();
  updateAdultToggle();
  updateNoImageButton();
}

function switchCategory(category) {
  document.getElementById('catMenu').classList.add('hidden');
  S.category = category; S.kind = ''; S.state = '';
  $('kindSelect').value = '';
  savePref('category', category);
  $('tabsRow').replaceChildren();   // its numbers belong to the other tracker
  applyCategory();
  loadCounts();
  switchTab(inCategory(S.status) ? S.status : tabs()[0].code);
}

function updateAdultToggle() {
  const btn = document.getElementById('adultBtn');
  btn.classList.toggle('active', S.hideAdult);
  btn.textContent = S.hideAdult ? 'Show 18+' : 'Hide 18+';
}

function toggleHideAdult() {
  S.hideAdult = !S.hideAdult;
  savePref('hideAdult', S.hideAdult ? '1' : '0');
  updateAdultToggle();
  loadCounts();
  refreshList();
}

function setKind(kind) { S.kind = kind; refreshList(); }

function updateAdultButton(anime) {
  const btn = document.getElementById('detailAdultBtn');
  btn.classList.toggle('on', !!anime.adult);
  btn.title = anime.adult ? 'Marked 18+. Click to unmark' : 'Mark as 18+';
  btn.onclick = async () => {
    try {
      const saved = await api('PUT', `/api/anime/${anime.id}/adult?value=${!anime.adult}`);
      anime.adult = saved.adult;
      updateAdultButton(anime);
      showToast(saved.adult ? 'Marked 18+' : '18+ mark removed', 'success');
      await Promise.all([loadCounts(), refreshList(true)]);
    } catch (e) { showError('Could not change 18+ mark: ' + e.message); }
  };
}

function updateAxedButton(anime) {
  const btn = $('detailAxedBtn');
  btn.classList.toggle('on', !!anime.axed);
  btn.title = anime.axed ? 'Marked as axed. Click to unmark' : 'Mark as axed: cancelled, there will be no real ending';
  btn.onclick = async () => {
    try {
      const saved = await api('PUT', `/api/anime/${anime.id}/axed?value=${!anime.axed}`);
      anime.axed = saved.axed;
      updateAxedButton(anime);
      $('detailEpisodes').textContent = progressLine(anime);
      showToast(saved.axed ? 'Marked as axed' : 'Axed mark removed', 'success');
      await refreshList(true);
    } catch (e) { showError('Could not change axed mark: ' + e.message); }
  };
}

// ─── TABS ─────────────────────────────────────────────────
function switchTab(status) {
  document.querySelectorAll('.tab').forEach(b => b.classList.toggle('active', b.dataset.status === status));
  S.status = status;
  clearSearch();
  window.scrollTo(0, 0);
  refreshList();
}

async function loadCounts() {
  const category = S.category;
  try {
    const c = await api('GET', `/api/anime/counts?category=${category}&hideAdult=${S.hideAdult && has18()}`);
    if (category !== S.category) return;
    if (Object.keys(c).some(code => !tabs().some(t => t.code === code))) { await loadTabs(); renderTabs(); }   // changed elsewhere
    Object.keys(c).forEach(status => {
      // a leftover tab goes away with its last title
      document.querySelector(`.tab[data-status="${status}"]`)?.classList.toggle('hidden', !!tabOf(status).leftover && !c[status]);
      const el = document.querySelector(`.tab-count[data-status="${status}"]`);
      if (el) el.textContent = c[status];
    });
  } catch {}
}

// ─── LIST ─────────────────────────────────────────────────
// The server filters and sorts, so a long tab arrives page by page in the right order.
// S.list is what has arrived so far. A search answers at once, but thousands of results are drawn in the same steps.
let S_gen = 0;           // bumped on every reload, so late answers are dropped
let S_loading = false;
let S_lastPage = true;
const PAGE_SIZE = 50;
const drawn = () => $('listArea').querySelectorAll('.anime-item').length;

const endOfList = new IntersectionObserver(entries => { if (entries.at(-1).isIntersecting) loadMore(); }, { rootMargin: '200px' });
function watchEnd() {   // from the start each time: on a tall screen the end can still be in sight after a step
  endOfList.disconnect();
  if (!S_lastPage) endOfList.observe($('sentinelItem'));
}

function listUrl(path, more) {
  const p = new URLSearchParams({ category: S.category, sort: S.sort, ...more });
  if (S.hideAdult && has18()) p.set('hideAdult', 'true');
  if (S.noImageOnly) p.set('noImage', 'true');
  if (S.kind) p.set('kind', S.kind);
  if (S.state) p.set('state', S.state);
  if (F.genres.size) p.set('genres', [...F.genres]);
  if (F.yearFrom) p.set('yearFrom', F.yearFrom);
  if (F.yearTo) p.set('yearTo', F.yearTo);
  if (F.minRating) p.set('minRating', F.minRating);
  return `${path}?${p}`;
}

// keepPlace: after a change to one title, when the list must not jump back to its top
async function refreshList(keepPlace = false) {
  const gen = ++S_gen, top = window.scrollY;
  const size = keepPlace ? Math.max(PAGE_SIZE, Math.ceil(drawn() / PAGE_SIZE) * PAGE_SIZE) : PAGE_SIZE;
  S_loading = false; S_lastPage = true;
  if (!keepPlace) showLoading();
  try {
    if (S.query) {
      const found = await api('GET', listUrl('/api/anime/search', { q: S.query, ...(S.status === 'FAVORITE' && { status: 'FAVORITE' }) }));
      if (gen !== S_gen) return;
      renderSearch(found, size);
    } else {
      const data = await api('GET', listUrl('/api/anime', { status: S.status, page: 0, size }));
      if (gen !== S_gen) return;
      S_lastPage = data.last;
      renderList(data);
    }
    if (keepPlace) window.scrollTo(0, top);
    watchEnd();
  } catch (e) {
    if (gen !== S_gen) return;
    showEmpty('The list could not be loaded');
    showError(e.message);
  }
}

async function loadMore() {
  if (S_loading || S_lastPage) return;
  if (S.query) { drawResults(PAGE_SIZE); return watchEnd(); }
  S_loading = true;
  const gen = S_gen;
  try {
    const data = await api('GET', listUrl('/api/anime', { status: S.status, page: S.list.length / PAGE_SIZE, size: PAGE_SIZE }));
    if (gen !== S_gen) return;
    S.list.push(...data.content);
    S_lastPage = data.last;
    $('listArea').append(...data.content.map(createItem));
    S_loading = false;
    watchEnd();
  } catch (e) { if (gen === S_gen) { S_loading = false; showError(e.message); } }
}

function showLoading() {
  $('listArea').innerHTML = '<div class="loading-wrap"><div class="spinner"></div></div>';
  $('resultCount').textContent = '';
}

function showEmpty(text) {
  $('listArea').innerHTML = `<div class="empty-state"><div class="empty-icon">${cfg().icon}</div><p>${esc(text)}</p></div>`;
}

function showTotal(n) { $('resultCount').textContent = `${n} ${n === 1 && cfg().noun === 'titles' ? 'title' : cfg().noun}`; }

function renderList({ content, totalElements }) {
  S.list = content;
  showTotal(totalElements);
  if (content.length) $('listArea').replaceChildren(...content.map(createItem));
  else showEmpty(filtersActive() || S.noImageOnly || S.kind || S.state ? 'Nothing matches the filters' : 'Nothing here yet');
}

// Results come from all tabs and are grouped by them. A favorite is a copy, so it is left out if its title was found as well.
function renderSearch(found, size) {
  const key = a => a.russianName.toLowerCase();
  const inTabs = new Set(found.filter(a => a.status !== 'FAVORITE').map(key));
  const results = found.filter(a => a.status !== 'FAVORITE' || !inTabs.has(key(a)));
  S.list = tabs().flatMap(({ code }) => results.filter(a => a.status === code));
  showTotal(S.list.length);
  if (!S.list.length) return showEmpty('No results');
  $('listArea').replaceChildren();
  drawResults(size);
}

function drawResults(n) {
  const from = drawn();
  S.list.slice(from, from + n).forEach((title, i) => {
    if (S.status !== 'FAVORITE' && title.status !== S.list[from + i - 1]?.status) {
      const { name, color } = tabOf(title.status), head = make('div', 'search-group-separator');
      head.innerHTML = `<h3 style="color:${color};background:${color}1A;border-left:3px solid ${color}">${esc(name)}</h3>`;
      $('listArea').append(head);
    }
    $('listArea').append(createItem(title));
  });
  S_lastPage = from + n >= S.list.length;
}

// Shows a changed title without reloading the list, unless a filter hides it now
function updateCard(title) {
  if (S.hideAdult && has18() && title.adult || S.noImageOnly && title.imagePath || !hasState(title, S.state)) { loadCounts(); refreshList(true); return; }
  const i = S.list.findIndex(a => a.id === title.id);
  if (i !== -1) S.list[i] = title;
  document.querySelector(`.anime-item[data-id="${title.id}"]`)?.replaceWith(createItem(title));
}

// ─── API ──────────────────────────────────────────────────
// body: an object, or FormData for files. Errors carry the reason the server gives.
async function api(method, path, body) {
  const isFile = body instanceof FormData;
  const res = await fetch(path, { method, headers: isFile ? {} : { 'Content-Type': 'application/json' }, body: isFile ? body : body && JSON.stringify(body) })
    .catch(() => { throw new Error('The app does not answer. Is it still running?'); });
  const text = await res.text();
  if (res.ok) return text ? JSON.parse(text) : null;
  let reason;
  try { reason = JSON.parse(text).error; } catch {}
  throw new Error(reason || `Error ${res.status}`);
}

// ─── SEARCH ───────────────────────────────────────────────
let searchTimer;
function setupSearch() {
  $('searchInput').addEventListener('input', e => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => { S.query = e.target.value.trim(); refreshList(); }, 300);
  });
}
function clearSearch() {
  clearTimeout(searchTimer);
  S.query = ''; $('searchInput').value = '';
}

// ─── FILTER ───────────────────────────────────────────────
function toggleFilter() {
  const sb = document.getElementById('filterSidebar');
  const btn = document.getElementById('filterToggleBtn');
  const isNowOpen = sb.classList.contains('hidden');
  const top = Math.max(btn.getBoundingClientRect().bottom, document.querySelector('.sticky-top').offsetHeight) + 8;   // never over its own button
  sb.style.top = `${top}px`;
  sb.style.maxHeight = `calc(100vh - ${top + 10}px)`;
  sb.classList.toggle('hidden');
  btn.classList.toggle('active', isNowOpen);
}

// Close filter when clicking outside
document.addEventListener('click', e => {
  const sb = document.getElementById('filterSidebar');
  const btn = document.getElementById('filterToggleBtn');
  if (!sb || sb.classList.contains('hidden')) return;
  if (!sb.contains(e.target) && !btn.contains(e.target)) {
    sb.classList.add('hidden');
    btn.classList.remove('active');
  }
});

function buildFilterGenreList() {
  const list = document.getElementById('genreDropdownList');
  list.innerHTML = sortedGenres().map(g => `
    <div class="genre-filter-item">
      <input type="checkbox" id="fg_${g.replace(/\s/g,'_')}" value="${g}" ${F.genres.has(g) ? 'checked' : ''} onchange="onFilterGenreChange(this)">
      <label for="fg_${g.replace(/\s/g,'_')}">${genreName(g)}</label>
    </div>`).join('');
}

function toggleGenreDropdown() {
  const list = document.getElementById('genreDropdownList');
  const arrow = document.getElementById('genreTriggerArrow');
  list.classList.toggle('hidden');
  arrow.textContent = list.classList.contains('hidden') ? '▾' : '▴';
}

function onFilterGenreChange(cb) {
  if (cb.checked) F.genres.add(cb.value);
  else F.genres.delete(cb.value);
  document.getElementById('genreTriggerLabel').textContent = genreTriggerText();
}

const filtersActive = () => !!(F.genres.size || F.yearFrom || F.yearTo || F.minRating);

function showFilters() {
  $('filterActiveDot').classList.toggle('hidden', !filtersActive());
  $('genreTriggerLabel').textContent = genreTriggerText();
  document.querySelectorAll('.rating-filter-btn').forEach(b => b.classList.toggle('active', +b.dataset.rating === F.minRating));
}

function applyFilters() {
  F.yearFrom = parseInt($('filterYearFrom').value) || null;
  F.yearTo   = parseInt($('filterYearTo').value) || null;
  showFilters();
  refreshList();
}

function clearFilters() {
  F.genres.clear(); F.yearFrom = F.yearTo = null; F.minRating = 0;
  $('filterYearFrom').value = $('filterYearTo').value = '';
  document.querySelectorAll('#genreDropdownList input').forEach(cb => { cb.checked = false; });
  showFilters();
}

function resetFilters() { clearFilters(); refreshList(); }

function updateNoImageButton() {
  $('noImageBtn').classList.toggle('active', S.noImageOnly);
  $('noImageBtn').textContent = S.noImageOnly ? `All ${cfg().noun}` : 'No image';
}

function toggleNoImageFilter() {
  S.noImageOnly = !S.noImageOnly;
  updateNoImageButton();
  refreshList();
}

// ─── CARDS ────────────────────────────────────────────────
function starsHtml(rating, cls) {
  if (!rating) return '';
  let h='';
  for (let i=1;i<=5;i++) {
    if (rating>=i)       h+=`<span class="${cls}-full">★</span>`;
    else if (rating>=i-.5) h+=`<span class="${cls}-half">★</span>`;
    else                 h+=`<span class="${cls}-empty">☆</span>`;
  }
  return h;
}

// Total first, then how far you are: "24 / 7 ep.", or "? / 7 ep." while nobody knows how long it gets
function progressText({ episodesWatched: done, episodeCount: total }) {
  if (!done && !total) return '';
  return `${total || '?'}${done != null ? ` / ${done}` : ''} ${cfg().unit}`;
}

function posterHtml(anime) {
  const poster = anime.imagePath
    ? `<img src="${esc(coverSrc(anime.imagePath))}" alt="" loading="lazy" onerror="this.outerHTML='<div class=item-poster-placeholder>${cfg().icon}</div>'">`
    : `<div class="item-poster-placeholder">${cfg().icon}</div>`;
  return `${poster}<button type="button" class="poster-btn" title="Change poster" aria-label="Change poster" onclick="event.stopPropagation();openPosterPicker(this,${anime.id})">＋</button>`;
}

function createItem(anime) {
  const el = document.createElement('div');
  el.className='anime-item';
  el.dataset.id = anime.id;

  const stars = starsHtml(anime.rating,'istar');
  const genresLine = (anime.genres||[]).map(g=>`<span data-genre="${esc(g)}">${esc(genreName(g))}</span>`).join('');
  const metaParts=[];
  if(stars) metaParts.push(`<span class="item-stars">${stars}</span>`);
  if(anime.year) metaParts.push(`<span>${anime.year}</span>`);
  if(progressText(anime)) metaParts.push(`<span>${progressText(anime)}</span>`);
  if(releaseState(anime)) metaParts.push(`<span class="${releaseState(anime).toLowerCase()}">${releaseState(anime)}</span>`);

  el.innerHTML=`
    <div class="item-poster poster-spot">${posterHtml(anime)}</div>
    <div class="item-info">
      <div class="item-title">${esc(anime.russianName)}${anime.adult&&has18()?'<span class="badge-adult">18+</span>':''}</div>
      ${anime.japaneseName&&!sameText(anime.japaneseName,anime.russianName)?`<div class="item-japanese">${esc(anime.japaneseName)}</div>`:''}
      ${genresLine?`<div class="item-genres-line">${genresLine}</div>`:''}
      ${metaParts.length?`<div class="item-meta-line">${metaParts.join('')}</div>`:''}
      ${anime.description?`<div class="item-synopsis">${esc(anime.description)}</div>`:''}
    </div>
    <div class="item-actions">
      <button class="item-act autofill" onclick="event.stopPropagation();quickAutoFill(${anime.id},this)">⚡</button>
      <button class="item-act" onclick="event.stopPropagation();openEditModalById(${anime.id})">✎ Edit</button>
    </div>
  `;
  el.onclick=()=>openDetailModal(anime.id);
  return el;
}

// ─── MODALS ───────────────────────────────────────────────
function openModal(id) { document.getElementById(id).classList.remove('hidden'); }
function closeModal(id) { document.getElementById(id).classList.add('hidden'); }

// Favorites are added ONLY via the "Add to Favorites" button in the detail modal,
// so FAVORITE is never a selectable option in the add / edit / move / paste dropdowns.
function assignableStatus(status) {
  return assignable().includes(status) ? status : assignable()[0];
}

// A favorite entry keeps its status when edited: show it locked instead of selectable.
function setEditStatus(status) {
  const sel = document.getElementById('fStatus');
  sel.querySelector('option[value="FAVORITE"]')?.remove();
  if (status === 'FAVORITE' && inCategory('FAVORITE')) {
    sel.add(new Option(tabOf('FAVORITE').name, 'FAVORITE'));
    sel.value = 'FAVORITE';
    sel.disabled = true;
  } else {
    sel.disabled = false;
    sel.value = assignableStatus(status);
  }
}

function openAddModal() {
  openForm(null);
  setEditStatus(assignableStatus(S.status));
}

async function openEditModalById(id) {
  try { openEditModal(await api('GET', `/api/anime/${id}`)); }
  catch (e) { showError('Issue loading title: ' + e.message); }
}

function openEditModal(anime) {
  openForm(anime);
  setEditStatus(anime.status);
  const values = { fRussianName: anime.russianName, fJapaneseName: anime.japaneseName, fKind: anime.kind, fYear: anime.year, fEpisodeCount: anime.episodeCount,
    fEpisodesWatched: anime.episodesWatched, fDescription: anime.description, imgUrl: anime.imagePath };
  for (const id in values) $(id).value = values[id] ?? '';
  previewUrl(anime.imagePath || '');
  setRating(anime.rating);
  checkGenres(anime.genres || []);
}

// Every opening gets a number, so that a slow auto-fill cannot write into the next form
function openForm(title) {
  S.editing = title; S.formNo++; S.formAdult = null; S.lastPick = null;
  $('editModalTitle').textContent = title ? 'Edit Title' : 'Add Title';
  clearForm(); clearTenrai();
  openModal('editModal');
}
const isFormOpen = no => no === S.formNo && !$('editModal').classList.contains('hidden');

// The warning above the form. Save then means "yes", and Cancel goes back to the form.
function askAboutDuplicate(text) {
  S.duplicate = !!text;
  $('dupeWarning').classList.toggle('hidden', !text);
  $('dupeWarningText').textContent = text || '';
  $('formSave').textContent = !text ? 'Save' : S.editing ? 'Yes, save' : 'Yes, add';
}

const wholeNumber = id => $(id).value.trim() === '' ? null : Math.trunc(Number($(id).value));

async function saveForm() {
  const name = $('fRussianName').value.trim(), before = S.editing;
  if (!name) { showError(`${TITLE_FIELD[titleLang()].name} is required`); return; }
  if ($('formSave').disabled) return;   // an impatient second click
  $('formSave').disabled = true;
  try {
    if (!S.duplicate && !sameText(name, before?.russianName)) {
      // A favorite is a copy made by the "Add to Favorites" button, so it never counts as a duplicate here
      const same = (await api('GET', `/api/anime/search?category=${S.category}&q=${encodeURIComponent(name)}`))
        .find(a => sameText(a.russianName, name) && a.status !== 'FAVORITE' && a.id !== before?.id && a.id !== before?.pairId);
      if (same) { askAboutDuplicate(`"${name}" already exists in section "${tabOf(same.status).name}". Save anyways?`); return; }
    }
    const file = $('imgFile').files[0], byUrl = document.querySelector('input[name=imgMode]:checked').value === 'url';
    const known = genreList();
    const body = {
      russianName: name, japaneseName: $('fJapaneseName').value.trim() || null, status: $('fStatus').value, category: S.category,
      rating: getRating() || null, year: wholeNumber('fYear'), episodeCount: wholeNumber('fEpisodeCount'), episodesWatched: wholeNumber('fEpisodesWatched'),
      description: $('fDescription').value.trim() || null, kind: cfg().kinds ? $('fKind').value : null, adult: S.formAdult,
      // genres from an import that the form does not know stay
      genres: [...[...document.querySelectorAll('.genre-cb:checked')].map(c => c.value), ...(before?.genres || []).filter(g => !known.includes(g))],
      imagePath: byUrl ? $('imgUrl').value.trim() : null,   // an empty text removes the poster, null keeps it
    };
    let saved = await (before ? api('PUT', `/api/anime/${before.id}`, body) : api('POST', '/api/anime', body));
    if (!byUrl && file) {
      S.editing = saved;   // if the upload fails, the next try must not add the title again
      saved = await uploadImage(saved.id, file).catch(e => {
        loadCounts(); refreshList(true);
        throw new Error('the title is there, but its poster is not: ' + e.message);
      });
    }
    closeModal('editModal');
    showToast(before ? 'Updated!' : 'Added!', 'success');
    if (before && saved.status === before.status) updateCard(saved);
    else refreshList(!!before);
    loadCounts();
  } catch (e) { showError('Save failed: ' + e.message); }
  finally { $('formSave').disabled = false; }
}

function uploadImage(id, file) {
  const data = new FormData();
  data.append('file', file);
  return api('POST', `/api/anime/${id}/image`, data);
}

// ─── FORM HELPERS ─────────────────────────────────────────
function clearForm() {
  ['fRussianName','fJapaneseName','fYear','fEpisodeCount','fEpisodesWatched','fDescription','fKind','imgUrl','imgFile'].forEach(id => { $(id).value = ''; });
  markName(false);
  setRating(0);
  checkGenres([]);
  setImgMode('url');
  askAboutDuplicate(null);
}
// Orange while the name is only a stand-in in another language
function markName(standIn) {
  $('fRussianName').style.borderColor = standIn ? '#F77F00' : '';
  $('fRussianName').title = standIn ? `Replace with the ${TITLE_FIELD[titleLang()].name.replace(' Name', ' title')}` : '';
}
function checkGenres(genres) { document.querySelectorAll('.genre-cb').forEach(c => { c.checked = genres.includes(c.value); }); }
function setImgMode(mode) {
  document.querySelectorAll('input[name=imgMode]').forEach(r=>r.checked=r.value===mode);
  document.getElementById('imgUrlWrap').classList.toggle('hidden',mode!=='url');
  document.getElementById('imgUploadWrap').classList.toggle('hidden',mode!=='upload');
  if (mode === 'url') previewUrl($('imgUrl').value);   // instead of a file that will not be uploaded
}
function previewUrl(url) {
  if (!url.trim()) return clearImgPreview();
  const p=document.getElementById('imgPreview');
  p.src=coverSrc(url); p.style.display='block';
  document.getElementById('imgFile').value='';
}
function previewFile(input) {
  const file=input.files[0];
  if(!file) return;
  const url=URL.createObjectURL(file);
  const p=document.getElementById('imgPreview');
  p.src=url; p.style.display='block';
}
function clearImgPreview() {
  const p=document.getElementById('imgPreview');
  p.src=''; p.style.display='none';
}

function buildGenreGrid() {
  const grid=document.getElementById('genreGrid');
  grid.innerHTML=sortedGenres().map(g=>{
    const tip=genreTip(g);
    return `<div class="genre-item" title="${esc(tip)}">
      <input type="checkbox" id="g_${g.replace(/\s/g,'_')}" class="genre-cb" value="${g}">
      <label class="genre-label" for="g_${g.replace(/\s/g,'_')}">${genreName(g)}</label>
    </div>`;
  }).join('');
}

// ─── STARS ────────────────────────────────────────────────
// Five stars that take halves. The current rating again removes it.
function makeStars(box, onPick) {
  let rating = 0;
  const stars = [1, 2, 3, 4, 5].map(() => make('span', 'si-star'));
  const draw = value => stars.forEach((star, i) => {
    const full = value > i + .5, half = value === i + .5;
    star.className = `si-star${full ? ' lit' : half ? ' half-lit' : ''}`;
    star.textContent = full ? '★' : '☆';
  });
  stars.forEach((star, i) => {
    const at = e => e.clientX < star.getBoundingClientRect().left + star.offsetWidth / 2 ? i + .5 : i + 1;
    star.onmousemove = e => draw(at(e));
    star.onclick = e => { set(at(e) === rating ? 0 : at(e)); onPick?.(rating); };
  });
  box.onmouseleave = () => draw(rating);
  box.replaceChildren(...stars);
  function set(value) { rating = value || 0; draw(rating); }
  return { set, get: () => rating };
}

let formStars;
const getRating = () => formStars.get();
function setRating(rating) { (formStars ??= makeStars($('formStars'))).set(rating); }

// ─── AUTO-FILL ────────────────────────────────────────────
// Each tracker has a search, and a function that turns a picked result into what goes into the form.
const SEARCH = { ANIME: searchAnime, READING: searchReading, SCREEN: searchScreen };
const COMPLETE = { ANIME: completeAnime, READING: completeBook, SCREEN: async (item, needsName) => completeBook(await addDetails(item), needsName) };

function clearTenrai() {
  $('tenraiInput').value = '';
  $('tenraiResults').classList.add('hidden');
  $('tenraiResults').replaceChildren();
  tenraiBusy('');
}
function tenraiBusy(text) { $('tenraiBtn').disabled = !!text; $('tenraiBtn').textContent = text || searchLabel(); }

async function doTenraiSearch() {
  const query = $('tenraiInput').value.trim(), form = S.formNo;
  if (!query || $('tenraiBtn').disabled) return;
  tenraiBusy('…');
  try {
    const items = await SEARCH[S.category](query);
    if (isFormOpen(form)) showTenraiResults(items);
  } catch (e) { if (isFormOpen(form)) showError(e.message); }
  finally { if (form === S.formNo) tenraiBusy(''); }
}

function showTenraiResults(items) {
  const box = $('tenraiResults');
  box.classList.remove('hidden');
  if (!items.length) {
    box.innerHTML = `<span style="color:var(--muted);font-size:.8rem">No results — try the ${isReading() ? 'English or original' : 'Japanese/English'} title</span>`;
    return;
  }
  box.replaceChildren(...items.slice(0, 8).map(item => {
    const img   = item.images?.jpg?.image_url || '';
    const year  = item.year || item.aired?.prop?.from?.year || '';
    const eps   = item.episodes ? `${item.episodes} ${isReading() ? 'ch' : 'ep'}` : '';
    const meta  = [year, eps, item.score ? '★' + item.score : ''].filter(Boolean).join(' · ');
    const card = make('div', 'tenrai-card', { onclick: () => pickResult(item) });
    card.innerHTML = `
      ${img ? `<img src="${esc(coverSrc(img))}" alt="">` : '<div style="width:32px;flex-shrink:0"></div>'}
      <div class="tenrai-card-info">
        <div class="tenrai-title">${esc(item.title_english || item.title || '')}</div>
        ${meta ? `<div class="tenrai-sub">${esc(meta)}</div>` : ''}
      </div>`;
    return card;
  }));
}

const AUTOFILLED = ['fRussianName','fJapaneseName','fYear','fEpisodeCount','fDescription','fKind','imgUrl'];

function formSnapshot() {
  return {
    fields: Object.fromEntries(AUTOFILLED.map(id => [id, document.getElementById(id).value])),
    genres: new Set([...document.querySelectorAll('.genre-cb:checked')].map(c => c.value)),
    adult: S.formAdult,
  };
}

// Takes back what the previous pick filled in; anything edited by hand since then stays
function undoLastPick() {
  const last = S.lastPick;
  S.lastPick = null;
  if (!last) return;
  const { before, after } = last;
  AUTOFILLED.forEach(id => {
    const el = document.getElementById(id);
    if (el.value === after.fields[id]) el.value = before.fields[id];
  });
  document.querySelectorAll('.genre-cb').forEach(c => {
    if (c.checked === after.genres.has(c.value)) c.checked = before.genres.has(c.value);
  });
  if (S.formAdult === after.adult) S.formAdult = before.adult;
  previewUrl(document.getElementById('imgUrl').value);
}

async function pickResult(item) {
  const form = S.formNo;
  if ($('tenraiBtn').disabled) return;
  tenraiBusy('Filling…');
  undoLastPick();
  const before = formSnapshot();
  try {
    const data = await COMPLETE[S.category](item, !before.fields.fRussianName.trim());
    if (!isFormOpen(form)) return;
    fillForm(data);
    S.lastPick = { before, after: formSnapshot() };
    clearTenrai();
    showToast('Auto-filled!', 'success');
  } catch (e) { if (isFormOpen(form)) showError('Auto-fill failed: ' + e.message); }
  finally { if (form === S.formNo) tenraiBusy(''); }
}

function fillForm(data) {
  const fields = { fRussianName: data.name, fJapaneseName: data.original, fYear: data.year, fEpisodeCount: data.episodes, fDescription: data.text, fKind: data.kind };
  for (const id in fields) if (fields[id]) $(id).value = fields[id];
  if (data.name) { markName(data.standIn); askAboutDuplicate(null); }
  if (data.image) { setImgMode('url'); $('imgUrl').value = data.image; previewUrl(data.image); }
  data.genres.forEach(g => { const cb = document.querySelector(`.genre-cb[value="${g}"]`); if (cb) cb.checked = true; });
  if (data.adult) S.formAdult = true;
}

// ⚡ button: fills only the empty fields
async function quickAutoFill(id, button) {
  button.textContent = '↻'; button.disabled = true;
  const category = S.category;
  try {
    const title = await api('GET', `/api/anime/${id}`), query = title.japaneseName || title.russianName;
    const rightType = (await SEARCH[category](query)).filter(i => !title.kind || !i.kind || i.kind === title.kind);
    const item = rightType.find(i => sameTitle([query], [i.title, i.title_english, i.original, i.russian])) || rightType[0];
    if (!item) { showError('No result found for: ' + query); return; }
    const data = await COMPLETE[category](item, false);
    const body = buildBody(title);
    body.japaneseName ||= sameText(data.original, title.russianName) ? null : data.original || null;
    body.imagePath    ||= data.image || null;
    body.description  ||= data.text || null;
    body.year         ||= data.year || null;
    body.episodeCount ||= data.episodes || null;
    body.kind         ||= data.kind || null;
    if (!body.genres?.length) body.genres = data.genres;
    if (data.adult) body.adult = true;
    const saved = await api('PUT', `/api/anime/${id}`, body);
    showToast('Auto-filled!', 'success');
    if (category === S.category) updateCard(saved);
  } catch (e) { showError('Auto-fill failed: ' + e.message); }
  finally { button.textContent = '⚡'; button.disabled = false; }
}

// ─── ANIME SEARCH (MyAnimeList, AniList as backup) ────────
const isCyrillic = text => /[а-яё]/i.test(text);

// Shikimori knows the Russian titles, and its ids are the ones of MyAnimeList
async function searchAnime(query) {
  let term = query, first = null;
  const russian = {};
  if (isCyrillic(query)) {
    const known = await getJson(`/api/tenrai/shikimori?q=${encodeURIComponent(query)}`) || [];
    known.forEach(a => { russian[a.id] = a.russian; });
    first = known[0]?.id;
    term = known[0]?.name || await translate(query, 'ru', 'en') || query;
    if (term !== query) showToast(`Searching for «${term}»`, 'success');
  }
  const lists = [...new Set([term, query])].map(q => getJson(`/api/tenrai/search?q=${encodeURIComponent(q)}`));
  const [exact, ...found] = await Promise.all([first ? getJson(`/api/tenrai/details/${first}`) : null, ...lists]);
  const rest = found.flatMap(list => list?.data || []);
  if (term !== query) rest.sort((a, b) => (b.score || 0) - (a.score || 0));
  let items = [exact?.data, ...rest].filter(Boolean);
  if (!items.length) {
    const backup = await getJson(`/api/tenrai/anilist/search?q=${encodeURIComponent(term)}`);
    if (!backup && !found.some(Boolean)) throw new Error('MyAnimeList and AniList are unavailable');
    items = (backup?.data?.Page?.media || []).map(fromAniListAnime);
  }
  const unique = new Map(items.map(item => [item.mal_id || item.title, item]).reverse());
  return [...unique.values()].reverse().map(item => ({ ...item, russian: russian[item.mal_id] }));
}

const fromAniListAnime = m => ({
  mal_id: m.idMal, title: m.title?.romaji || m.title?.english || '', title_english: m.title?.english, title_japanese: m.title?.native, title_synonyms: m.synonyms,
  images: { jpg: { image_url: m.coverImage?.large || '' } }, synopsis: plainText(m.description), episodes: m.episodes, year: m.seasonYear,
  score: m.averageScore ? m.averageScore / 10 : null, genres: (m.genres || []).map(name => ({ name })),
});

async function completeAnime(item, needsName) {
  // the search leaves out some titles
  const a = (item.mal_id && (await getJson(`/api/tenrai/details/${item.mal_id}`))?.data) || item;
  const english = a.title_english || a.title || '';
  const official = titleLang() === 'ru' && item.russian;
  const synopsis = (a.synopsis || '').replace(/\[Written by MAL Rewrite\]/gi, '').trim().substring(0, 1500);
  const [name, text] = await Promise.all([official || (needsName ? animeTitle(a, english) : ''), describe(synopsis)]);
  return {
    name, standIn: !!name && titleLang() !== 'en' && name === english, original: a.title || '', text,
    year: a.year || a.aired?.prop?.from?.year, episodes: a.episodes,
    image: a.images?.jpg?.large_image_url || a.images?.jpg?.image_url || '',
    // MyAnimeList files "School" under themes and "Shounen" under demographics
    genres: mapGenres([a.genres, a.themes, a.demographics].flatMap(list => list || []).map(g => g.name)),
  };
}

// ─── READING SEARCH (AniList, MangaDex as backup) ─────────
const KIND_BY_ORIGIN = { JP:'MANGA', ja:'MANGA', KR:'MANHWA', ko:'MANHWA', CN:'MANHUA', TW:'MANHUA', zh:'MANHUA', 'zh-hk':'MANHUA' };

function plainText(html) {
  return (html || '').replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '').replace(/\n{3,}/g, '\n\n').trim().substring(0, 1500);
}

// MangaDex descriptions are markdown, usually with a list of links after a "---" line
function mangaDexText(text) {
  return plainText((text || '').replace(/\r/g, '')
    .replace(/\n\s*-{3,}\s*\n[\s\S]*$/, rest => rest.includes('](') ? '' : rest)
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/\*\*|__/g, ''));
}

const titleKey = t => (t || '').toLowerCase().replace(/['’‘`]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

function fromAniList(m) {
  const english = m.title?.english || '', roman = m.title?.romaji || '', native = m.title?.native || '';
  return {
    ...bookTitles(english, roman, native), key: (roman || native).toLowerCase(), english,
    images: { jpg: { image_url: m.coverImage?.large || '' } },
    synopsis: plainText(m.description), episodes: ['FINISHED', 'CANCELLED'].includes(m.status) ? m.chapters : null, year: m.startDate?.year,
    allNames: [english, roman, native, ...(m.synonyms || [])],
    genres: m.genres || [], kind: KIND_BY_ORIGIN[m.countryOfOrigin] || '', adult: !!m.isAdult,
    local: native && COUNTRY_LANG[m.countryOfOrigin] ? { [COUNTRY_LANG[m.countryOfOrigin]]: native } : {},
  };
}

// English name is the title; original name (romanized) goes underneath
function bookTitles(english, roman, native) {
  const title = english || roman || native;
  const original = [roman, native].find(t => t && t.toLowerCase() !== title.toLowerCase()) || '';
  return { title_english: title, original };
}

function fromMangaDex(m) {
  const a = m.attributes || {};
  const titles = [a.title, ...(a.altTitles || [])].filter(Boolean);
  const pick = lang => titles.find(t => t[lang])?.[lang];
  const main = Object.values(a.title || {})[0] || '';
  const file = (m.relationships || []).find(r => r.type === 'cover_art')?.attributes?.fileName;
  const lang = a.originalLanguage || '';
  const roman = pick(`${lang.slice(0, 2)}-ro`) || '';
  // MangaDex often files the romanized name under "en", so skip that one
  const names = titles.map(t => t.en).filter(t => t && t.toLowerCase() !== roman.toLowerCase());
  const english = names[0] || '';
  return {
    ...bookTitles(english, roman || (english ? '' : main), pick(lang) || ''), key: (roman || main).toLowerCase(), english, names,
    local: { ru: pick('ru'), zh: pick('zh') || pick('zh-hk'), ja: pick('ja'), ko: pick('ko') },
    localText: { ru: mangaDexText(a.description?.ru), zh: mangaDexText(a.description?.zh || a.description?.['zh-hk']),
                 ja: mangaDexText(a.description?.ja), ko: mangaDexText(a.description?.ko) },
    images: { jpg: { image_url: file ? `https://uploads.mangadex.org/covers/${m.id}/${file}.512.jpg` : '' } },
    synopsis: mangaDexText(a.description?.en), episodes: ['completed', 'cancelled'].includes(a.status) && parseInt(a.lastChapter) || null, year: a.year,
    allNames: titles.flatMap(t => Object.values(t)),
    genres: (a.tags || []).filter(t => t.attributes?.group === 'genre').map(t => t.attributes.name?.en),
    kind: KIND_BY_ORIGIN[lang] || '',
    adult: ['erotica','pornographic'].includes(a.contentRating),
  };
}

async function getJson(url) {
  try { const res = await fetch(url); return res.ok ? await res.json() : null; }
  catch { return null; }
}

async function searchReading(query) {
  const q = encodeURIComponent(query);
  const [ani, dex] = await Promise.all([getJson(`/api/reading/anilist?q=${q}`), getJson(`/api/reading/mangadex?q=${q}`)]);
  if (!ani && !dex) throw new Error('Search sources are unavailable');
  const first = (ani?.data?.Page?.media || []).map(fromAniList);
  const second = (dex?.data || []).map(fromMangaDex);
  // AniList sometimes has no English name where MangaDex does
  first.filter(i => !i.english).forEach(i => {
    const match = second.find(d => d.english && d.key === i.key);
    if (match) Object.assign(i, bookTitles(match.english, i.title_english, i.original));
  });
  // MangaDex knows names and descriptions in more languages
  first.forEach(i => {
    const match = second.find(d => d.key === i.key || sameText(d.title_english, i.title_english));
    if (match) { i.local = { ...match.local, ...i.local }; i.localText = match.localText; }
  });
  const seen = new Set(first.flatMap(i => [i.key, i.title_english.toLowerCase()]));
  const extra = second.filter(i => !seen.has(i.key) && !seen.has(i.title_english.toLowerCase()));
  // keep room for MangaDex hits: it lists many adult manhwa that AniList lacks
  const items = [...first.slice(0, Math.max(4, 8 - extra.length)), ...extra].slice(0, 8);
  // one manhwa often has several English names: use the one that was searched for
  const wanted = titleKey(query);
  if (wanted.includes(' ')) items.forEach(i => {
    const name = i.names?.find(n => titleKey(n) === wanted);
    if (name) i.title_english = name;
  });
  items.forEach(i => { i.title_english = i.local?.[titleLang()] || i.title_english; });
  return items;
}

// ─── AXED, ENDED OR ONGOING ───────────────────────────────
// Axed is a mark set by hand in every tracker. The other two are for Reading: only a title that has ended gets
// a total number of chapters, so that number decides. The check asks AniList and MangaDex about the ongoing ones again.
const releaseState = title => title.axed ? 'Axed' : title.category !== 'READING' ? '' : title.episodeCount ? 'Ended' : 'Ongoing';
const progressLine = title => [progressText(title), releaseState(title)].filter(Boolean).join(' · ');
const stateOptions = () => isReading() ? [['', 'Ended or not'], ['ENDED', 'Ended'], ['ONGOING', 'Ongoing'], ['AXED', 'Axed']]
  : [['', 'Axed or not'], ['AXED', 'Axed'], ['NOT_AXED', 'Not axed']];
const hasState = (title, state) => !state || (state === 'NOT_AXED' ? !title.axed : releaseState(title).toUpperCase() === state);

function setState(value) { S.state = $('stateSelect').value = value; refreshList(); }

function showEnded() {
  if (!isReading()) switchCategory('READING');
  setState('ENDED');
}

function showChecking(done, all) {
  $('checkEndedBtn').textContent = all ? `■ ${done} / ${all}` : '↻ Check ended';
  $('checkEndedBtn').title = all ? 'Checking. Click to stop' : 'Find out which ongoing titles have ended';
}

async function ongoingTitles() {
  const found = [];
  for (const { code } of tabs().filter(t => t.code !== 'FAVORITE')) {   // a favorite follows its title
    for (let page = 0, data = {}; !data.last; page++) {
      data = await api('GET', `/api/anime?${new URLSearchParams({ category: 'READING', status: code, state: 'ONGOING', page, size: 500 })}`);
      found.push(...data.content);
    }
  }
  return found;
}

const CHECK = { pause: 2100, next: 0 };   // AniList answers 30 questions a minute
async function searchSlowly(name) {
  const now = Date.now(), wait = Math.max(0, CHECK.next - now);
  CHECK.next = now + wait + CHECK.pause;
  await new Promise(done => setTimeout(done, wait));
  return searchReading(name);
}

// The number of chapters if the title has ended. Another title with the same name must not answer for it
async function finalChapters(title) {
  const names = [title.russianName, title.japaneseName].filter(Boolean);
  const isSame = i => sameTitle(names, i.allNames) && (i.year && title.year ? Math.abs(i.year - title.year) <= 1 : !title.kind || i.kind === title.kind);
  for (const name of names) {
    const match = (await searchSlowly(name)).find(isSame);
    if (match) return match.episodes;
  }
}

async function checkEnded() {
  if (S.checking) { S.checking = null; showChecking(); return; }   // the second click stops it
  const run = S.checking = {}, ended = [];
  let failed = 0, checked = 0;
  try {
    const titles = await ongoingTitles();
    for (const title of titles) {
      if (S.checking !== run) break;
      showChecking(++checked, titles.length);
      try {
        const chapters = await finalChapters(title);
        failed = 0;
        if (chapters) {   // read it again: it may have been edited since the check began
          const saved = await api('PUT', `/api/anime/${title.id}`, { ...buildBody(await api('GET', `/api/anime/${title.id}`)), episodeCount: chapters });
          ended.push(saved.russianName);
          if (isReading()) updateCard(saved);
        }
      } catch (e) { if (++failed === 3) throw e; }
    }
    if (!ended.length) showToast(`Checked ${checked}, nothing new has ended`, 'success');
  } catch (e) { showError('Check stopped: ' + e.message); }
  finally { if (S.checking === run) { S.checking = null; showChecking(); } }
  if (ended.length) {
    const names = ended.slice(0, 12).map(esc).join('<br>') + (ended.length > 12 ? `<br>and ${ended.length - 12} more` : '');
    askFirst(`<b>Ended since the last check: ${ended.length}</b><br><br>${names}`, 'Show ended', showEnded);
  }
}

function mapGenres(names) {
  return [...new Set(names.map(n => GENRE_MAP[n] || n))].filter(g => genreList().includes(g));
}

// For Reading and Movies & Series, whose searches return the same shape
async function completeBook(item, needsName) {
  return {
    name: needsName ? item.title_english : '', original: item.original, year: item.year, episodes: item.episodes, kind: item.kind, adult: item.adult,
    text: item.localText?.[textLang()] || await describe(item.synopsis, item.synopsisLang), image: item.images.jpg.image_url, genres: mapGenres(item.genres),
  };
}

// ─── MOVIES & SERIES SEARCH (TMDB) ────────────────────────
const TMDB_GENRES = { 28:['Боевик'], 12:['Приключения'], 16:['Мультфильм'], 35:['Комедия'], 80:['Криминал'],
  99:['Документальный'], 18:['Драма'], 10751:['Семейный'], 14:['Фэнтези'], 36:['Исторический'], 27:['Ужасы'],
  10402:['Музыка'], 9648:['Мистика'], 10749:['Романтика'], 878:['Фантастика'], 53:['Триллер'], 10752:['Военный'],
  37:['Вестерн'], 10759:['Боевик','Приключения'], 10765:['Фантастика','Фэнтези'], 10768:['Военный'] };

async function screenApi(path) {
  const res = await fetch(`/api/screen/${path}`);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'TMDB search failed');
  return data;
}

function fromTmdb(m) {
  const title = m.title || m.name || '';
  const year = parseInt((m.release_date || m.first_air_date || '').slice(0, 4)) || null;
  return {
    id: m.id, type: m.media_type, lang: m.original_language, title_english: title,
    original: m.original_title || m.original_name || title, year,
    images: { jpg: { image_url: m.poster_path ? `https://image.tmdb.org/t/p/w500${m.poster_path}` : '' } },
    synopsis: m.overview || '', synopsisLang: titleLang(), episodes: null,
    genres: [...new Set((m.genre_ids || []).flatMap(id => TMDB_GENRES[id] || []))],
    kind: m.media_type === 'tv' ? 'SERIES' : 'MOVIE', animated: (m.genre_ids || []).includes(16),
  };
}

async function searchScreen(query) {
  const data = await screenApi(`search?lang=${titleLang()}&q=${encodeURIComponent(query)}`);
  return (data.results || []).filter(m => m.media_type === 'movie' || m.media_type === 'tv').slice(0, 8).map(fromTmdb);
}

// The search does not know episode counts, and describes titles in the title language only
async function addDetails(item) {
  const otherLang = textLang() !== titleLang();
  if (item.kind !== 'SERIES' && !otherLang && item.synopsis) return item;
  const details = lang => screenApi(`details/${item.type}/${item.id}?lang=${lang}`);
  try {
    const own = await details(textLang());
    item.episodes = own.number_of_episodes || null;
    if (otherLang || !item.synopsis) { item.synopsis = own.overview || ''; item.synopsisLang = textLang(); }
    // no description in this language yet: take the English one, it gets translated
    if (!item.synopsis && textLang() !== 'en') { item.synopsis = (await details('en')).overview || ''; item.synopsisLang = 'en'; }
  } catch {}
  return item;
}

// ─── EXPORT / IMPORT ──────────────────────────────────────
// A page can only put files into the browser's downloads. With a folder chosen, the app itself saves them there.
const exportFolder = () => loadPref('exportFolder') || '';

function toggleExportMenu() {
  $('exportFolderName').textContent = exportFolder() || 'Downloads';
  $('exportFolderBtn').classList.toggle('hidden', !['localhost', '127.0.0.1', '[::1]'].includes(location.hostname));   // the folder is on the app's computer
  const menu = $('exportMenu');
  menu.style.right = '';
  menu.classList.toggle('hidden');
  const { left } = menu.getBoundingClientRect();
  if (left < 0) menu.style.right = `${left - 8}px`;   // in a narrow window the button can be on the left
}
function closeExportMenu() {
  document.getElementById('exportMenu').classList.add('hidden');
}

function openExportFolder() {
  closeExportMenu();
  $('folderInput').value = exportFolder();
  $('folderBrowse').classList.toggle('hidden', !navigator.userAgent.includes('Windows'));
  openModal('folderModal');
  $('folderInput').focus();
}
// The app opens Explorer: a page may do that too, but it would not learn the path
let browseClicks = 0;
async function browseFolder() {
  const button = $('folderBrowse'), click = ++browseClicks;
  const opening = busy => {
    if (click !== browseClicks) return;   // a later click is waiting for its own window
    button.disabled = busy;
    button.textContent = busy ? 'Opening…' : 'Browse…';
  };
  opening(true);
  setTimeout(opening, 3000, false);   // Explorer is there by now. Another click opens it again, in front
  try {
    const { folder } = await api('POST', '/api/exports/browse', { folder: $('folderInput').value });
    if (folder) $('folderInput').value = folder;
  } catch (e) { showError(e.message); }
  opening(false);
}
async function saveExportFolder(create = false) {
  const typed = $('folderInput').value.trim();
  try {
    const { folder, exists } = typed ? await api('POST', '/api/exports/folder', { folder: typed, create }) : { folder: '', exists: true };
    if (!exists) return askFirst(`There is no folder<br><strong>${esc(folder)}</strong>`, 'Create it', () => saveExportFolder(true));
    savePref('exportFolder', folder);
    closeModal('folderModal');
    showToast(`Exports are now saved to ${folder || 'Downloads'}`, 'success');
  } catch (e) { showError(e.message); }
}

async function exportList(format) {
  closeExportMenu();
  let problem = '';
  if (exportFolder()) {
    try {
      const { file } = await api('POST', '/api/exports', { folder: exportFolder(), format, category: S.category, genres: genreLang() });
      return showToast(`Saved as ${file}`, 'success');
    } catch (e) { problem = e.message; }
  }
  try {
    const res=await fetch(`/api/anime/export/${format}?category=${S.category}&genres=${genreLang()}`);
    if(!res.ok) throw new Error(`HTTP ${res.status}`);   // fetch does not throw on 4xx/5xx
    const blob=await res.blob();
    const url=URL.createObjectURL(blob);
    const a=document.createElement('a');
    a.href=url; a.download=`${isScreen() ? 'movies-series' : S.category.toLowerCase()}-tracker.${format}`; a.click();
    URL.revokeObjectURL(url);
    if (problem) showError(`${problem}. This export went to Downloads`);
    else showToast('Exported!','success');
  } catch { showError('Export failed'); }
}
async function importList(event) {
  const file=event.target.files[0];
  if(!file) return;
  const fd=new FormData(); fd.append('file',file);
  event.target.value='';   // the same file can be picked again
  try {
    const r=await api('POST',`/api/anime/import?category=${S.category}`,fd);
    const added = r.newTabs?.length ? `. New tabs: ${r.newTabs.join(', ')}` : '';
    showToast(`Imported ${r.imported}${r.skipped ? `, skipped ${r.skipped} duplicate${r.skipped===1?'':'s'}` : ''}${added}`,'success');
    await loadTabs();   // a backup can bring its own tabs
    renderTabs();
    await Promise.all([loadCounts(), refreshList()]);
  } catch (e) { showError('Import failed: ' + e.message); }
}

// ─── BULK PASTE ───────────────────────────────────────────
function openBulkModal() {
  document.getElementById('bulkText').value='';
  document.getElementById('bulkStatus').value=assignableStatus(S.status);
  openModal('bulkModal');
}
async function submitBulkPaste() {
  const status=document.getElementById('bulkStatus').value;
  const titles=document.getElementById('bulkText').value
    .split(/\r?\n/).map(t=>t.trim()).filter(Boolean);
  if(!titles.length){ showError('Nothing to add'); return; }
  try {
    const created=await api('POST','/api/anime/bulk',titles.map(t=>({russianName:t,status,category:S.category})));
    const skipped=titles.length-created.length;
    closeModal('bulkModal');
    showToast(`Added ${created.length}${skipped ? `, skipped ${skipped} duplicate${skipped===1?'':'s'}` : ''}`,'success');
    await Promise.all([loadCounts(), refreshList()]);
  } catch (e) { showError('Bulk add failed: ' + e.message); }
}

// ─── DETAIL MODAL ─────────────────────────────────────────
async function openDetailModal(id) {
  S.detailId = id;
  try {
    const anime = await api('GET', `/api/anime/${id}`);
    if (S.detailId !== id) return;   // another title was clicked meanwhile
    populateDetail(anime);
    openModal('detailModal');
  } catch (e) { showError('Issue loading title: ' + e.message); }
}

function populateDetail(anime) {
  $('detailRussian').textContent = anime.russianName;
  $('detailJapanese').textContent = sameText(anime.japaneseName, anime.russianName) ? '' : anime.japaneseName || '';
  const img = $('detailImg');
  img.src = coverSrc(anime.imagePath); img.style.display = anime.imagePath ? '' : 'none';
  const { name: tabName, color: tabColor } = tabOf(anime.status);
  $('detailStatusBadge').textContent = tabName;
  $('detailStatusBadge').style.cssText = `color:${tabColor};background:${tabColor}26`;
  $('detailYear').textContent = anime.year || '';
  $('detailEpisodes').textContent = progressLine(anime);
  makeStars($('detailStars'), rating => rate(anime.id, rating)).set(anime.rating);
  $('detailSynopsis').textContent = anime.description || '';
  $('detailGenres').innerHTML = (anime.genres || []).map(g => `<span class="detail-genre-tag">${esc(genreName(g))}</span>`).join('');
  // Favorite entries can't be moved: they are removed via the Remove Favorite button instead
  const isFavEntry = anime.status === 'FAVORITE' && inCategory('FAVORITE');
  $('detailMoveWrap').classList.toggle('hidden', isFavEntry);
  if (!isFavEntry) $('detailMoveSelect').value = assignableStatus(anime.status);
  $('detailEditBtn').onclick = async () => { closeModal('detailModal'); await openEditModalById(anime.id); };
  $('detailDeleteBtn').onclick = () => confirmDelete(anime);
  updateAdultButton(anime);
  updateAxedButton(anime);
  updateFavoriteButton(anime);
}

async function rate(id, rating) {
  try {
    const anime = await api('GET', `/api/anime/${id}`);
    updateCard(await api('PUT', `/api/anime/${id}`, { ...buildBody(anime), rating: rating || null }));
    showToast(rating ? `Rated ${rating} stars!` : 'Rating removed', 'success');
  } catch (e) { showError('Failed to update rating: ' + e.message); }
}

// ─── FAVORITES ────────────────────────────────────────────
// A favorite is a second entry of the title. The server keeps the two alike and tells here which one is the other.
function updateFavoriteButton(anime) {
  const button = $('detailFavoriteBtn');
  const isFavorite = anime.status === 'FAVORITE' || anime.pairStatus === 'FAVORITE';
  // Reading gets this button when a tab named "Favorites" is added there.
  // A favorite from an old backup can be removed without such a tab.
  button.classList.toggle('hidden', !inCategory('FAVORITE') && !isFavorite);
  button.disabled = false;
  if (isFavorite) {
    button.innerHTML = `<span style="color:var(--star);">★</span> ${favoritesRenamed() ? `Remove from ${esc(favoritesName())}` : 'Remove Favorite'}`;
    button.onclick = () => removeFavorite(anime);
  } else {
    button.textContent = `☆ Add to ${favoritesName()}`;
    button.onclick = () => addToFavorites(anime);
  }
}

async function addToFavorites(anime) {
  $('detailFavoriteBtn').disabled = true;
  try {
    await api('POST', '/api/anime', { ...buildBody(await api('GET', `/api/anime/${anime.id}`)), status: 'FAVORITE' });
    showToast(`Added to ${favoritesName()}!`, 'success');
  } catch (e) { showError('Failed to add to favorites: ' + e.message); }
  refreshDetail(anime.id);
  loadCounts();
}

// The favorite button again, after the pair has changed
async function refreshDetail(id) {
  const anime = await api('GET', `/api/anime/${id}`).catch(() => null);
  if (anime && S.detailId === id) updateFavoriteButton(anime);
}

function removeFavorite(anime) {
  const isCopy = anime.status === 'FAVORITE', favoriteId = isCopy ? anime.id : anime.pairId;
  const home = isCopy ? anime.pairStatus : anime.status;   // missing if the title is only in Favorites
  askFirst(`
    <div style="text-align:center;padding:1rem 0 0.5rem 0;">
      <div style="font-size:2.5rem;margin-bottom:1rem;color:var(--star);">★</div>
      <div style="font-size:1.1rem;font-weight:600;margin-bottom:0.8rem;">
        Remove from ${esc(favoritesName())}?
      </div>
      <div style="color:var(--text);font-size:0.95rem;margin-bottom:0.5rem;">
        <strong>"${esc(anime.russianName)}"</strong>
      </div>
      <div style="color:var(--muted);font-size:0.85rem;line-height:1.5;max-width:320px;margin:0 auto;">
        ${home
          ? `This will only remove it from ${esc(favoritesName())}.<br>It will still exist in ${esc(tabOf(home).name)}.`
          : 'It is not in any other tab, so this deletes it.'}
      </div>
    </div>`, 'Remove', async () => {
    try {
      await api('DELETE', `/api/anime/${favoriteId}`);
      showToast(`Removed from ${favoritesName()}!`, 'success');
      if (isCopy) closeModal('detailModal');   // it showed the entry that was just removed
      else refreshDetail(anime.id);
      loadCounts();
      if (S.status === 'FAVORITE' || S.query) refreshList(true);
    } catch (e) { showError('Issue removing from favorites: ' + e.message); }
  });
}

async function applyMove() {
  const id = S.detailId, status = $('detailMoveSelect').value;
  try {
    const anime = await api('GET', `/api/anime/${id}`);
    await api('PUT', `/api/anime/${id}`, { ...buildBody(anime), status });
    showToast(`Moved to ${tabOf(status).name}!`, 'success');
    closeModal('detailModal');
    await Promise.all([loadCounts(), refreshList(true)]);
  } catch (e) { showError('Move failed: ' + e.message); }
}

function buildBody(a) {
  return { russianName:a.russianName, japaneseName:a.japaneseName, status:a.status,
    rating:a.rating, genres:a.genres, description:a.description, year:a.year,
    episodeCount:a.episodeCount, episodesWatched:a.episodesWatched, imagePath:a.imagePath,
    category:a.category, adult:a.adult, axed:a.axed, kind:a.kind };
}

// ─── QUESTIONS ────────────────────────────────────────────
function askFirst(html, button, action) {
  $('confirmMsg').innerHTML = html;
  $('confirmOkBtn').textContent = button;
  $('confirmOkBtn').onclick = () => { closeModal('confirmDialog'); action(); };
  openModal('confirmDialog');
}

function confirmExit() {
  askFirst('Exit the app?', 'Exit', async () => {
    await fetch('/api/system/shutdown', { method: 'POST' }).catch(() => {});
    window.close();
    document.body.innerHTML = '<div style="display:flex;align-items:center;justify-content:center;height:100vh;font-size:1.2rem;color:var(--muted);">App stopped. You can close this window.</div>';
  });
}

function confirmDelete(anime) {
  askFirst(`Delete "${esc(anime.russianName)}"?`, 'Delete', async () => {
    try {
      await api('DELETE', `/api/anime/${anime.id}`);   // its favorite goes with it
      showToast(anime.pairStatus === 'FAVORITE' ? `Deleted (also removed from ${favoritesName()})!` : 'Deleted!', 'success');
      closeModal('detailModal');
      await Promise.all([loadCounts(), refreshList(true)]);
    } catch (e) { showError('Delete failed: ' + e.message); }
  });
}

// ─── TOAST / ERROR ────────────────────────────────────────
function showToast(msg, type) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.className = `toast show ${type === 'success' ? 'toast-success' : type === 'error' ? 'toast-error' : ''}`;
  clearTimeout(t._hideTimer);
  t._hideTimer = setTimeout(() => { t.className = 'toast hidden'; }, type === 'error' || msg.length > 50 ? 6000 : 3000);   // a reason or a path takes longer to read
}
function showError(msg) { showToast(msg, 'error'); }

// ─── UTIL ─────────────────────────────────────────────────
const ESCAPED = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = str => String(str ?? '').replace(/[&<>"']/g, c => ESCAPED[c]);
