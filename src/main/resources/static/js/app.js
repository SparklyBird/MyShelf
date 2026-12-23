/* ============================================================
   ANIME TRACKER v3 — app.js
   UPDATED WITH: Favorite toggle, Rating sync, Grouped search
   ============================================================ */

const STATUS_CFG = {
  WATCHING:  { label:'Watching',        color:'#00B4D8' },
  WILL_WATCH:{ label:'Will Watch', color:'#F77F00' },
  WATCHED:   { label:'Finished',   color:'#4CAF50' },
  FAVORITE:  { label:'Favorite',       color:'#FFD60A' },
  DROPPED:   { label:'Dropped',       color:'#EF233C' },
  AXED:      { label:'Axed',          color:'#94A3B8' },
};

const CATEGORY_CFG = {
  ANIME:   { icon:'🎌', title:'Anime Tracker', noun:'anime', add:'Add Anime', watching:'Watching', will:'Will Watch',
             unit:'ep.', total:'Episodes total', done:'Watched ep.', original:'Japanese Name' },
  READING: { icon:'📖', title:'Reading Tracker', noun:'titles', add:'Add Title', watching:'Reading', will:'Will Read',
             unit:'ch.', total:'Chapters total', done:'Read ch.', original:'Original Name',
             kinds:{ MANGA:'Manga', MANHWA:'Manhwa', MANHUA:'Manhua' } },
  SCREEN:  { icon:'🎬', title:'Movies & Series Tracker', noun:'titles', add:'Add Title', watching:'Watching', will:'Will Watch',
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
  'Girls Love':'Юри','Boys Love':'Яой',Yuri:'Юри',Yaoi:'Яой',
};

const cfg = () => CATEGORY_CFG[S.category];
const isReading = () => S.category === 'READING';
const isScreen = () => S.category === 'SCREEN';
const genreList = () => isScreen() ? SCREEN_GENRES : GENRES;
const has18 = () => !isScreen();   // Movies & Series has no 18+ mark or filter
const searchLabel = () => isScreen() ? 'Search TMDB' : isReading() ? 'Search' : 'Search MAL';
// Reading has Axed (cancelled, no continuation) where the other fields have Favorite
const inCategory = st => st === 'AXED' ? isReading() : st === 'FAVORITE' ? !isReading() : true;
const assignable = () => ['WATCHING', 'WILL_WATCH', 'WATCHED', 'AXED', 'DROPPED'].filter(inCategory);

// MangaDex refuses covers embedded in other sites, so they are fetched by our own server
const coverSrc = url => (url || '').replace(/^https:\/\/(uploads\.)?mangadex\.org\/covers\//, '/api/reading/cover/');

const S = { status:'WATCHING', sort:'date_desc', query:'', list:[], editingId:null, detailId:null, selectedRating:0, noImageOnly:false,
  category: CATEGORY_CFG[loadPref('category')] ? loadPref('category') : 'ANIME',
  hideAdult: loadPref('hideAdult') === '1', kind:'', formAdult:null };
const F = { genres:new Set(), yearFrom:1960, yearTo:2030, minRating:0, active:false };

// ─── PAGINATION STATE ──────────────────────────────────────
let S_page = 0;
let S_loading = false;
let S_lastPage = false;
let S_gen = 0;   // bumped on every reset, so late responses are dropped
const PAGE_SIZE = 50;

// ─── INIT ─────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', async () => {
  await Promise.all([loadGenreNames(), chooseFirstLanguages()]);
  buildInteractiveStars();
  setupTabs();
  setupSearch();
  setupSort();
  document.getElementById('addBtn').addEventListener('click', openAddModal);
  document.getElementById('exitBtn').addEventListener('click', confirmExit);
  document.getElementById('fRussianName').addEventListener('input', e => { e.target.style.border=''; e.target.title=''; });
  // Close export menu when clicking outside
  document.addEventListener('click', e => {
    const wrap = document.getElementById('exportWrap');
    if (wrap && !wrap.contains(e.target)) closeExportMenu();
  });
  document.querySelectorAll('.modal-backdrop').forEach(el =>
    el.addEventListener('click', e => { if (e.target === el) closeModal(el.id); }));
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') ['confirmDialog','detailModal','editModal','bulkModal','langModal'].forEach(closeModal);
    if (e.key === 'Enter' && document.activeElement.id === 'tenraiInput') doTenraiSearch();
  });
  // Rating filter buttons
  document.querySelectorAll('.rating-filter-btn').forEach(btn =>
    btn.addEventListener('click', e => {
      document.querySelectorAll('.rating-filter-btn').forEach(b => b.classList.remove('active'));
      e.target.classList.add('active');
      F.minRating = parseInt(e.target.dataset.rating);
      applyFilters();
    })
  );
  document.addEventListener('click', e => {
    if (!document.getElementById('catWrap').contains(e.target)) document.getElementById('catMenu').classList.add('hidden');
  });
  applyCategory();
  loadCounts();
  loadSection(S.status);
});

// ─── CATEGORY / 18+ ───────────────────────────────────────
function toggleCatMenu() { document.getElementById('catMenu').classList.toggle('hidden'); }

function applyCategory() {
  const c = cfg();
  document.documentElement.dataset.category = S.category;
  STATUS_CFG.WATCHING.label = c.watching;
  STATUS_CFG.WILL_WATCH.label = c.will;
  document.title = c.title;
  document.getElementById('logoBtn').textContent = `${c.icon} ${c.title}`;
  document.getElementById('addBtn').textContent = `＋ ${c.add}`;
  document.getElementById('searchInput').placeholder = `Search ${c.noun}...`;
  document.querySelectorAll('.tab').forEach(tab => {
    const label = [...tab.childNodes].find(n => n.nodeType === 3 && n.textContent.trim());
    label.textContent = ` ${STATUS_CFG[tab.dataset.status].label} `;
  });
  document.querySelectorAll('.tab').forEach(tab => tab.classList.toggle('hidden', !inCategory(tab.dataset.status)));
  ['fStatus','detailMoveSelect','bulkStatus'].forEach(id => document.getElementById(id)
    .replaceChildren(...assignable().map(st => new Option(STATUS_CFG[st].label, st))));
  document.getElementById('tmdbCredit').classList.toggle('hidden', !isScreen());
  document.getElementById('lblTotal').textContent = c.total;
  document.getElementById('lblDone').textContent = c.done;
  document.getElementById('fJapaneseName').placeholder = isReading() ? 'e.g. Na Honjaman Level Up' : isScreen() ? 'e.g. Breaking Bad' : 'e.g. Shingeki no Kyojin';
  const kinds = Object.entries(c.kinds || {});
  document.getElementById('kindSelect').classList.toggle('hidden', !kinds.length);
  document.getElementById('kindRow').classList.toggle('hidden', !kinds.length);
  document.getElementById('kindSelect').replaceChildren(new Option('All types', ''), ...kinds.map(([v, t]) => new Option(t, v)));
  document.getElementById('fKind').replaceChildren(new Option('Unknown', ''), ...kinds.map(([v, t]) => new Option(t, v)));
  document.getElementById('adultBtn').classList.toggle('hidden', !has18());
  document.getElementById('detailAdultBtn').classList.toggle('hidden', !has18());
  F.genres.clear();
  applyLanguages();
  const what = isScreen() ? 'movie / series (RU / EN)' : isReading() ? 'manga / manhwa (EN / original)' : 'anime (RU / EN / JP)';
  document.getElementById('tenraiInput').placeholder = `Search ${what}…`;
  document.getElementById('tenraiBtn').textContent = searchLabel();
  updateAdultToggle();
}

function switchCategory(category) {
  document.getElementById('catMenu').classList.add('hidden');
  S.category = category; S.kind = '';
  document.getElementById('kindSelect').value = '';
  savePref('category', category);
  applyCategory();
  loadCounts();
  switchTab(inCategory(S.status) ? S.status : 'WATCHING');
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

// search results are filtered here; paged lists and counts are filtered by the server
function visible(list) {
  return list.filter(a => (!S.hideAdult || !has18() || !a.adult) && (!S.kind || a.kind === S.kind));
}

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
      await Promise.all([loadCounts(), refreshList()]);
    } catch { showError('Could not change 18+ mark'); }
  };
}

// ─── TABS ─────────────────────────────────────────────────
function setupTabs() {
  document.querySelectorAll('.tab').forEach(btn =>
    btn.addEventListener('click', () => switchTab(btn.dataset.status)));
}

function switchTab(status) {
  document.querySelectorAll('.tab').forEach(b => b.classList.remove('active'));
  document.querySelector(`.tab[data-status="${status}"]`)?.classList.add('active');
  S.status = status; S.query = ''; S_page = 0; S_loading = false; S_lastPage = false;
  S.list = []; S_gen++;
  document.getElementById('searchInput').value = '';
  window.scrollTo(0, 0);
  loadSection(status);
}

async function loadCounts() {
  const category = S.category;
  try {
    const c = await api('GET', '/api/anime/counts');
    if (category !== S.category) return;
    Object.keys(c).forEach(status => {
      // a section from another field stays reachable while it still holds entries
      document.querySelector(`.tab[data-status="${status}"]`)?.classList.toggle('hidden', !inCategory(status) && !c[status]);
      const el = document.querySelector(`.tab-count[data-status="${status}"]`);
      if (el) el.textContent = c[status];
    });
  } catch {}
}

async function loadSection(status, append = false) {
  if (S_loading || S_lastPage) return;
  S_loading = true;
  const gen = S_gen;
  
  // Only show full loading spinner on initial load, not during scroll
  if (!append) {
    showLoading();
  }
  
  try {
    const data = await api('GET', `/api/anime?status=${status}&page=${S_page}&size=${PAGE_SIZE}`);
    if (gen !== S_gen) return;
    if (append) {
      S.list = [...S.list, ...data.content];
      // Remove any existing loading spinner
      const spinner = document.querySelector('.loading-wrap');
      if (spinner) spinner.remove();
      // When noImageOnly is active, only render items without images
      const toRender = S.noImageOnly ? data.content.filter(a => !a.imagePath) : data.content;
      if (toRender.length > 0) {
        // Remove empty state if it's currently showing
        const emptyState = document.querySelector('#listArea .empty-state');
        if (emptyState) emptyState.remove();
        const frag = document.createDocumentFragment();
        toRender.forEach(a => frag.appendChild(createItem(a)));
        document.getElementById('listArea').appendChild(frag);
      }
      // Update count dynamically
      updateResultCount();
    } else {
      S.list = data.content;
      render();
    }
    S_page = data.page + 1;
    S_lastPage = data.last;
    S_loading = false;
  } catch (e) {
    if (gen !== S_gen) return;
    S_loading = false;
    showError('Issue loading anime: ' + (e.message || 'Server error'));
  }
}

async function refreshList() {
  S_gen++;
  S.list = []; S_page = 0; S_loading = false; S_lastPage = false;
  if (S.query) {
    if (S.status !== 'FAVORITE') {
      searchModeGrouped(S.query);
    } else {
      searchMode(S.query);
    }
  } else if (S.noImageOnly) {
    await loadUntilItemsFound();
  } else {
    loadSection(S.status);
  }
}

// Helper function to keep loading until we have items that pass the filter
async function loadUntilItemsFound() {
  showLoading();
  let attempts = 0;
  const maxAttempts = 20; // Don't loop forever
  
  while (attempts < maxAttempts && !S_lastPage) {
    try {
      const data = await api('GET', `/api/anime?status=${S.status}&page=${S_page}&size=${PAGE_SIZE}`);
      S.list = [...S.list, ...data.content];
      S_page = data.page + 1;
      S_lastPage = data.last;
      
      // Check if we have any items matching the filter
      const filtered = S.list.filter(a => !a.imagePath);
      if (filtered.length > 0 || S_lastPage) {
        // Found some items or reached the end
        render();
        return;
      }
      
      attempts++;
    } catch (e) {
      showError('Failed to load');
      return;
    }
  }
  
  // If we get here, render whatever we have
  render();
}

// Infinite scroll
const obs = new IntersectionObserver(entries => {
  if (entries[0].isIntersecting && !S.query && !S_loading && !S_lastPage) {
    loadSection(S.status, true);
  }
}, { rootMargin: '200px' });
window.addEventListener('load', () => {
  const sentinel = document.getElementById('sentinelItem');
  if (sentinel) obs.observe(sentinel);
});

// ─── API ──────────────────────────────────────────────────
// list, search and count requests always carry the open category
function scoped(method, path) {
  const [route, query] = path.split('?');
  if (method !== 'GET' || !['/api/anime','/api/anime/search','/api/anime/counts'].includes(route)) return path;
  const params = new URLSearchParams(query);
  params.set('category', S.category);
  if (route !== '/api/anime/search' && S.hideAdult && has18()) params.set('hideAdult', 'true');
  if (route === '/api/anime' && S.kind) params.set('kind', S.kind);
  return `${route}?${params}`;
}

async function api(method, path, body) {
  path = scoped(method, path);
  const opts = { method, headers: { 'Content-Type': 'application/json' } };
  if (body) opts.body = JSON.stringify(body);
  const res = await fetch(path, opts);
  if (!res.ok) throw new Error(res.statusText);
  if (res.status === 204 || res.headers.get('content-length') === '0') return null;
  return res.json();
}

// ─── SEARCH ───────────────────────────────────────────────
function setupSearch() {
  let t;
  document.getElementById('searchInput').addEventListener('input', e => {
    S.query=e.target.value.trim().toLowerCase();
    clearTimeout(t);
    t = setTimeout(() => {
      if (S.query) {
        // Search with grouped results if NOT in Favorites tab
        if (S.status !== 'FAVORITE') {
          searchModeGrouped(S.query);
        } else {
          searchMode(S.query);
        }
      } else {
        // Back to normal paginated view
        S.list = []; S_page = 0; S_loading = false; S_lastPage = false;
        loadSection(S.status);
      }
    }, 300);
  });
}

// ─── SORT ─────────────────────────────────────────────────
function setupSort() {
  document.getElementById('sortSelect').addEventListener('change', e => { S.sort=e.target.value; render(); });
}

function applySort(list) {
  const a=[...list];
  switch(S.sort) {
    case 'name_asc':      return a.sort((x,y)=>(x.russianName||'').localeCompare(y.russianName||''));
    case 'name_desc':     return a.sort((x,y)=>(y.russianName||'').localeCompare(x.russianName||''));
    case 'rating_desc':   return a.sort((x,y)=>(y.rating||0)-(x.rating||0));
    case 'rating_asc':    return a.sort((x,y)=>(x.rating||0)-(y.rating||0));
    case 'date_asc':      return a.sort((x,y)=>x.id-y.id);
    case 'episodes_desc': return a.sort((x,y)=>(y.episodeCount||0)-(x.episodeCount||0));
    case 'episodes_asc':  return a.sort((x,y)=>(x.episodeCount||0)-(y.episodeCount||0));
    default:              return a.sort((x,y)=>y.id-x.id);
  }
}

// ─── FILTER ───────────────────────────────────────────────
function toggleFilter() {
  const sb = document.getElementById('filterSidebar');
  const btn = document.getElementById('filterToggleBtn');
  const isNowOpen = sb.classList.contains('hidden');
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

function applyFilters() {
  F.yearFrom = parseInt(document.getElementById('filterYearFrom').value) || 1960;
  F.yearTo   = parseInt(document.getElementById('filterYearTo').value)   || 2030;
  F.active   = F.genres.size > 0 || F.yearFrom > 1960 || F.yearTo < 2030 || F.minRating > 0;
  document.getElementById('filterActiveDot').classList.toggle('hidden', !F.active);
  render();
}

function resetFilters() {
  F.genres.clear(); F.yearFrom=1960; F.yearTo=2030; F.minRating=0; F.active=false;
  document.querySelectorAll('#genreDropdownList input[type=checkbox]').forEach(cb => cb.checked=false);
  document.getElementById('genreTriggerLabel').textContent = genreTriggerText();
  document.getElementById('filterYearFrom').value=1960;
  document.getElementById('filterYearTo').value=2030;
  document.querySelectorAll('.rating-filter-btn').forEach(b=>b.classList.remove('active'));
  document.querySelector('.rating-filter-btn[data-rating="0"]').classList.add('active');
  document.getElementById('filterActiveDot').classList.add('hidden');
  render();
}

function filterList(list) {
  return list.filter(a => {
    if (S.query && !(a.russianName||'').toLowerCase().includes(S.query) && !(a.japaneseName||'').toLowerCase().includes(S.query)) return false;
    if (F.genres.size > 0 && !(a.genres||[]).some(g => F.genres.has(g))) return false;
    if (a.year && (a.year < F.yearFrom || a.year > F.yearTo)) return false;
    if (F.minRating > 0 && (a.rating||0) < F.minRating) return false;
    return true;
  });
}

// ─── SEARCH MODE (single section) ─────────────────────────
async function searchMode(q) {
  showLoading();
  try {
    const results = await api('GET', `/api/anime/search?q=${encodeURIComponent(q)}&status=${S.status}`);
    S.list = results;
    const area = document.getElementById('listArea');
    document.getElementById('resultCount').textContent = `${visible(results).length} ${cfg().noun}`;
    area.innerHTML = '';
    if (!visible(results).length) {
      area.innerHTML = `<div class="empty-state"><div class="empty-icon">${cfg().icon}</div><p>No results</p></div>`;
      return;
    }
    const frag = document.createDocumentFragment();
    filterList(visible(results)).forEach(a => frag.appendChild(createItem(a)));
    area.appendChild(frag);
  } catch (e) { 
    showError('Search issue: ' + (e.message || 'Try again')); 
  }
}

// ─── SEARCH MODE GROUPED (all sections except FAVORITE) ────
async function searchModeGrouped(q) {
  showLoading();
  try {
    // Search across all statuses
    const allResults = await api('GET', `/api/anime/search?q=${encodeURIComponent(q)}`);
    
    // Group by status (excluding FAVORITE from grouping)
    const grouped = {};
    const statuses = ['WATCHED', 'WATCHING', 'WILL_WATCH', 'AXED', 'DROPPED'];
    statuses.forEach(st => { grouped[st] = []; });
    
    visible(allResults).forEach(anime => {
      if (anime.status !== 'FAVORITE' && grouped[anime.status]) {
        grouped[anime.status].push(anime);
      }
    });
    
    // Remove empty groups
    const nonEmptyGroups = statuses.filter(st => grouped[st].length > 0);
    
    const area = document.getElementById('listArea');
    const totalCount = nonEmptyGroups.reduce((sum, st) => sum + grouped[st].length, 0);
    document.getElementById('resultCount').textContent = `${totalCount} ${cfg().noun}`;
    
    if (totalCount === 0) {
      area.innerHTML = `<div class="empty-state"><div class="empty-icon">${cfg().icon}</div><p>No results</p></div>`;
      return;
    }
    
    area.innerHTML = '';
    const frag = document.createDocumentFragment();
    
    nonEmptyGroups.forEach((status, idx) => {
      // Add separator with status label and color
      const separator = document.createElement('div');
      separator.className = `search-group-separator status-${status}`;
      separator.innerHTML = `<h3>${STATUS_CFG[status].label}</h3><hr>`;
      frag.appendChild(separator);
      
      // Add anime items for this group
      filterList(grouped[status]).forEach(a => frag.appendChild(createItem(a)));
    });
    
    area.appendChild(frag);
    S.list = allResults.filter(a => a.status !== 'FAVORITE'); // Store for filtering
  } catch (e) { 
    showError('Search issue: ' + (e.message || 'Try again')); 
  }
}

// ─── RENDER ───────────────────────────────────────────────
function showLoading() {
  document.getElementById('listArea').innerHTML='<div class="loading-wrap"><div class="spinner"></div></div>';
  document.getElementById('resultCount').textContent='';
}

// render() is used by filters/sort/noImage — re-renders from in-memory S.list
function render() {
  let filtered = filterList(S.list);
  if (S.noImageOnly) filtered = filtered.filter(a => !a.imagePath);
  const sorted = applySort(filtered);
  const area = document.getElementById('listArea');
  document.getElementById('resultCount').textContent = `${sorted.length} ${cfg().noun}`;
  if (!sorted.length) {
    area.innerHTML = `<div class="empty-state"><div class="empty-icon">${cfg().icon}</div><p>Nothing here yet</p></div>`;
    return;
  }
  area.innerHTML = '';
  const frag = document.createDocumentFragment();
  sorted.forEach(a => frag.appendChild(createItem(a)));
  area.appendChild(frag);
}

function updateResultCount() {
  const count = document.getElementById('listArea').querySelectorAll('.anime-item').length;
  document.getElementById('resultCount').textContent = `${count} ${cfg().noun}`;
}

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
  el.dataset.title = (anime.russianName || '').toLowerCase();

  const stars = starsHtml(anime.rating,'istar');
  const genresLine = (anime.genres||[]).map(g=>`<span data-genre="${esc(g)}">${esc(genreName(g))}</span>`).join('');
  const metaParts=[];
  if(stars) metaParts.push(`<span class="item-stars">${stars}</span>`);
  if(anime.year) metaParts.push(`<span>${anime.year}</span>`);
  if(anime.episodeCount) metaParts.push(`<span>${anime.episodesWatched!=null?anime.episodesWatched+' / ':''}${anime.episodeCount} ${cfg().unit}</span>`);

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
  return assignable().includes(status) ? status : 'WATCHING';
}

// A favorite entry keeps its status when edited: show it locked instead of selectable.
function setEditStatus(status) {
  const sel = document.getElementById('fStatus');
  sel.querySelector('option[value="FAVORITE"]')?.remove();
  if (status === 'FAVORITE' && inCategory('FAVORITE')) {
    sel.add(new Option('Favorite', 'FAVORITE'));
    sel.value = 'FAVORITE';
    sel.disabled = true;
  } else {
    sel.disabled = false;
    sel.value = assignableStatus(status);
  }
}

function openAddModal() {
  S.editingId=null; clearForm(); clearTenrai();
  document.getElementById('editModalTitle').textContent=cfg().add;
  S.formAdult=null; S.lastPick=null;
  setEditStatus(assignableStatus(S.status));
  document.getElementById('dupeWarning').classList.add('hidden');
  openModal('editModal');
}

async function openEditModalById(id) {
  try {
    const anime=await api('GET',`/api/anime/${id}`);
    openEditModal(anime);
  } catch (e) { 
    showError('Issue loading anime: ' + (e.message || 'Not found')); 
  }
}

function openEditModal(anime) {
  S.editingId=anime.id; clearTenrai();
  document.getElementById('editModalTitle').textContent=isReading()?'Edit Title':'Edit Anime';
  S.formAdult=null; S.lastPick=null;
  document.getElementById('fKind').value=anime.kind||'';
  document.getElementById('fRussianName').value=anime.russianName||'';
  document.getElementById('fJapaneseName').value=anime.japaneseName||'';
  setEditStatus(anime.status);
  document.getElementById('fYear').value=anime.year||'';
  document.getElementById('fEpisodeCount').value=anime.episodeCount||'';
  document.getElementById('fEpisodesWatched').value=anime.episodesWatched||'';
  document.getElementById('fDescription').value=anime.description||'';
  document.getElementById('fRating').value=anime.rating||0;
  S.selectedRating = anime.rating || 0;
  renderFormStars();
  document.querySelectorAll('.genre-cb').forEach(c=>c.checked=(anime.genres||[]).includes(c.value));
  if (anime.imagePath) {
    if (anime.imagePath.startsWith('http') || anime.imagePath.startsWith('/uploads/')) {
      setImgMode('url'); document.getElementById('imgUrl').value=anime.imagePath; previewUrl(anime.imagePath);
    }
  } else { clearImgPreview(); setImgMode('url'); }
  document.getElementById('dupeWarning').classList.add('hidden');
  openModal('editModal');
}

async function saveAnime() {
  const name = document.getElementById('fRussianName').value.trim();
  if (!name) { showError(`${TITLE_FIELD[titleLang()].name} is required`); return; }

  // ── Duplicate check ───────────────────────────────────
  if (!S.editingId) {
    try {
      const found = await api('GET', `/api/anime/search?q=${encodeURIComponent(name)}`);
      // A favorite is a copy made by the "Add to Favorites" button, so it never counts as a duplicate here
      const relevant = found.filter(a =>
        a.russianName.toLowerCase() === name.toLowerCase() && a.status !== 'FAVORITE');

      if (relevant.length > 0) {
        const sec = STATUS_CFG[relevant[0].status]?.label || relevant[0].status;
        const dupe = document.getElementById('dupeWarning');
        const dupeText = document.getElementById('dupeWarningText');
        dupeText.textContent = `"${name}" already exists in section "${sec}". Save anyways?`;
        dupe.classList.remove('hidden');
        const footer = dupe.closest('.modal-box').querySelector('.modal-footer');
        footer.innerHTML = `
          <button class="btn-ghost" onclick="hideDupeWarning()">Cancel</button>
          <button class="btn-primary" onclick="confirmSave()">Yes, add</button>`;
        return;
      }
    } catch {}
  }
  await performSave();
}

function hideDupeWarning() {
  document.getElementById('dupeWarning').classList.add('hidden');
  const footer = document.querySelector('#editModal .modal-footer');
  footer.innerHTML = `
    <button class="btn-ghost" onclick="closeModal('editModal')">Cancel</button>
    <button class="btn-primary" onclick="saveAnime()">Save</button>`;
}

async function confirmSave() {
  hideDupeWarning();
  await performSave();
}

async function performSave() {
  const name = document.getElementById('fRussianName').value.trim();
  const imgMode = document.querySelector('input[name=imgMode]:checked')?.value;
  const imgUrl  = document.getElementById('imgUrl').value.trim();
  const newRating = parseFloat(document.getElementById('fRating').value) || null;
  
  const body = {
    russianName:     name,
    japaneseName:    document.getElementById('fJapaneseName').value.trim() || null,
    status:          document.getElementById('fStatus').value,
    rating:          newRating,
    genres:          [...document.querySelectorAll('.genre-cb:checked')].map(c => c.value),
    year:            parseInt(document.getElementById('fYear').value) || null,
    episodeCount:    parseInt(document.getElementById('fEpisodeCount').value) || null,
    episodesWatched: parseInt(document.getElementById('fEpisodesWatched').value) || null,
    description:     document.getElementById('fDescription').value.trim() || null,
    imagePath:       (imgMode === 'url' && imgUrl) ? imgUrl : null,
    category:        S.category,
    kind:            isReading() ? document.getElementById('fKind').value : null,
    adult:           S.formAdult,
  };
  
  try {
    let saved = S.editingId
      ? await api('PUT', `/api/anime/${S.editingId}`, body)
      : await api('POST', '/api/anime', body);
      
    if (imgMode === 'upload') {
      const file = document.getElementById('imgFile').files[0];
      if (file) await uploadImage(saved.id, file);
    }
    
    // ═══ RATING SYNC: Update FAVORITE entry if it exists ═══
    if (S.editingId && newRating !== null) {
      try {
        const allMatches = await api('GET', `/api/anime/search?q=${encodeURIComponent(name)}`);
        const favoriteEntry = allMatches.find(a => 
          a.status === 'FAVORITE' && 
          a.russianName.toLowerCase() === name.toLowerCase() &&
          a.id !== S.editingId
        );
        
        if (favoriteEntry && favoriteEntry.rating !== newRating) {
          await api('PUT', `/api/anime/${favoriteEntry.id}`, {
            ...buildBody(favoriteEntry),
            rating: newRating
          });
        }
      } catch (e) {
        console.error('Failed to sync rating to favorite:', e);
      }
    }
    
    const scrollPos = window.scrollY;
    closeModal('editModal');
    showToast(S.editingId ? 'Updated!' : 'Added!', 'success');

    if (S.editingId) {
      // ── EDIT: patch in-place, no full reload ─────────────
      // Update S.list entry
      const idx = S.list.findIndex(a => a.id === saved.id);
      if (idx !== -1) S.list[idx] = saved;

      // Update the DOM card in-place
      const editBtn = document.querySelector(`button[onclick*="openEditModalById(${saved.id})"]`);
      if (editBtn) {
        editBtn.closest('.anime-item')?.replaceWith(createItem(saved));
      }

      // Restore scroll immediately (no re-render needed)
      window.scrollTo(0, scrollPos);
      await loadCounts();
    } else {
      // ── NEW: full reload so new item appears at top ───────
      await Promise.all([loadCounts(), refreshList()]);
    }
  } catch (e) { showError('Save failed: ' + e.message); }
}

async function uploadImage(id,file) {
  const fd=new FormData(); fd.append('file',file);
  const res=await fetch(`/api/anime/${id}/image`,{method:'POST',body:fd});
  if(!res.ok) throw new Error('Image upload failed');
  return res.json();
}

// ─── FORM HELPERS ─────────────────────────────────────────
function clearForm() {
  ['fRussianName','fJapaneseName','fYear','fEpisodeCount','fEpisodesWatched','fDescription']
    .forEach(id=>{ document.getElementById(id).value=''; });
  document.getElementById('fRating').value=0;
  S.selectedRating=0; renderFormStars();
  document.getElementById('fKind').value='';
  document.getElementById('imgUrl').value='';
  document.getElementById('imgFile').value='';
  document.querySelectorAll('.genre-cb').forEach(c=>c.checked=false);
  clearImgPreview(); setImgMode('url');
  hideDupeWarning();
}
function setImgMode(mode) {
  document.querySelectorAll('input[name=imgMode]').forEach(r=>r.checked=r.value===mode);
  document.getElementById('imgUrlWrap').classList.toggle('hidden',mode!=='url');
  document.getElementById('imgUploadWrap').classList.toggle('hidden',mode!=='upload');
}
function previewUrl(url) {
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
  document.getElementById('imgUrl').value='';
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

function buildInteractiveStars() {
  const box = document.getElementById('formStars');
  box.innerHTML = '';
  
  for(let i=1; i<=5; i++) {
    const s = document.createElement('span');
    s.style.cssText = 'font-size:1.6rem;cursor:pointer;transition:all 0.15s;user-select:none;display:inline-block;';
    s.textContent = '☆';
    s.dataset.starIndex = i;
    box.appendChild(s);
  }
  
  attachStarListeners();
  
  box.addEventListener('mouseleave', () => {
    renderFormStars();
    Array.from(box.children).forEach(s => s.style.transform = 'scale(1)');
  });
}

function attachStarListeners() {
  const box = document.getElementById('formStars');
  
  Array.from(box.children).forEach((s, idx) => {
    const i = idx + 1;
    
    // Remove old listeners by cloning
    const newStar = s.cloneNode(true);
    s.parentNode.replaceChild(newStar, s);
    
    // Click - detect which half was clicked
    newStar.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      
      // Check if clicked on left or right half
      const rect = newStar.getBoundingClientRect();
      const clickX = e.clientX - rect.left;
      const isLeftHalf = clickX < rect.width / 2;
      
      S.selectedRating = isLeftHalf ? (i - 0.5) : i;
      document.getElementById('fRating').value = S.selectedRating;
      renderFormStars();
    });
    
    // Hover effect
    newStar.addEventListener('mouseenter', () => {
      const box = document.getElementById('formStars');
      for(let j=0; j<5; j++) {
        if (box.children[j]) {
          box.children[j].style.color = (j < i) ? 'var(--star)' : 'var(--star-e)';
          box.children[j].style.transform = (j < i) ? 'scale(1.15)' : 'scale(1)';
        }
      }
    });
  });
}

function renderFormStars() {
  const r = S.selectedRating;
  const box = document.getElementById('formStars');
  
  Array.from(box.children).forEach((s, i) => {
    const val = i + 1;
    
    // Clear any inline HTML
    s.style.color = '';
    
    if (r >= val) {
      s.textContent = '★';
      s.style.color = 'var(--star)';
    } else if (r >= val - 0.5) {
      // Half star using background gradient trick
      s.innerHTML = '<span style="position:relative;display:inline-block;color:var(--star-e);">☆<span style="position:absolute;left:0;top:0;width:50%;overflow:hidden;color:var(--star);">★</span></span>';
    } else {
      s.textContent = '☆';
      s.style.color = 'var(--star-e)';
    }
  });
  
  // Re-attach listeners after innerHTML changes
  attachStarListeners();
}

// ─── TENRAI (MAL) ──────────────────────────────────────────
function clearTenrai() {
  document.getElementById('tenraiInput').value='';
  document.getElementById('tenraiResults').classList.add('hidden');
  document.getElementById('tenraiResults').innerHTML='';
  S._russianQuery=null;
}

function isCyrillic(text) {
  return /[а-яё]/i.test(text);
}

async function translateRuToEn(text) {
  try {
    const res = await fetch(`/api/tenrai/translate?q=${encodeURIComponent(text)}&sl=ru&tl=en`);
    const data = await res.json();
    const translated = data.responseData?.translatedText;
    return (translated && translated !== text && !/МАМА МИА/i.test(translated)) ? translated : text;
  } catch { return text; }
}

async function doTenraiSearch() {
  if (isReading()) return doReadingSearch();
  if (isScreen()) return doScreenSearch();
  const rawQ = document.getElementById('tenraiInput').value.trim();
  if (!rawQ) return;
  const btn = document.getElementById('tenraiBtn');
  btn.disabled = true;

  if (isCyrillic(rawQ)) {
    try {
      // Step 1: search Shikimori with Russian query → get official Russian title + romaji name
      btn.textContent = '↻ Shikimori…';
      const shikiResult = await fetch(`/api/tenrai/shikimori?q=${encodeURIComponent(rawQ)}`).then(r => r.json());
      let searchTerm = rawQ;  // fallback
      let shikiMalId = null;
      if (shikiResult && shikiResult.length > 0) {
        const best = shikiResult[0];
        if (best.name) {
          S._russianQuery = best.russian || best.name;
          searchTerm = best.name;
          shikiMalId = best.id;  // Shikimori ID = MAL ID
          showToast(`Shikimori: «${best.russian || best.name}» → MAL: «${searchTerm}»`, 'success');
        }
      } else {
        // Shikimori found nothing — fall back to Google Translate
        btn.textContent = '↻ Translating…';
        searchTerm = await translateRuToEn(rawQ);
        if (searchTerm !== rawQ) showToast(`Translated: «${searchTerm}»`, 'success');
      }

      btn.textContent = '…';

      // Step 2: search MAL/Tenrai with romaji name (+ direct ID fetch if we have shikiMalId)
      const fetches = [
        fetch(`/api/tenrai/search?q=${encodeURIComponent(searchTerm)}`).then(r => r.json()),
        searchTerm !== rawQ
          ? fetch(`/api/tenrai/search?q=${encodeURIComponent(rawQ)}`).then(r => r.json())
          : Promise.resolve({ data: [] }),
      ];
      // If Shikimori gave us the MAL ID, also fetch that entry directly so it's always present
      if (shikiMalId) {
        fetches.push(fetch(`/api/tenrai/details/${shikiMalId}`).then(r => r.json()).then(d => ({ data: d.data ? [d.data] : [] })));
      }

      const settled = await Promise.allSettled(fetches);
      const seen = new Set();
      const merged = [];
      for (const r of settled) {
        if (r.status === 'fulfilled') {
          for (const item of (r.value?.data || [])) {
            if (!seen.has(item.mal_id)) { seen.add(item.mal_id); merged.push(item); }
          }
        }
      }
      // Pin Shikimori-matched entry to position 0
      if (shikiMalId) {
        const idx = merged.findIndex(a => a.mal_id === shikiMalId);
        if (idx > 0) { const [pinned] = merged.splice(idx, 1); merged.unshift(pinned); }
        // sort the rest by score
        const rest = merged.slice(1).sort((a, b) => (b.score || 0) - (a.score || 0));
        merged.splice(1, rest.length, ...rest);
      } else {
        merged.sort((a, b) => (b.score || 0) - (a.score || 0));
      }
      
      // ══ ANILIST FALLBACK if Tenrai returned nothing ══
      if (merged.length === 0) {
        btn.textContent = '↻ AniList…';
        try {
          const anilistRes = await fetch(`/api/tenrai/anilist/search?q=${encodeURIComponent(searchTerm)}`);
          const anilistData = await anilistRes.json();
          if (anilistData?.data?.Page?.media) {
            const anilistAnime = anilistData.data.Page.media.map(a => ({
              mal_id: a.id,
              title: a.title?.english || a.title?.romaji || '',
              title_english: a.title?.english,
              title_japanese: a.title?.native,
              images: { jpg: { image_url: a.coverImage?.large || '' } },
              synopsis: (a.description || '').replace(/<[^>]+>/g, ''),
              episodes: a.episodes,
              score: a.averageScore ? a.averageScore / 10 : null,
              year: a.seasonYear,
              genres: (a.genres || []).map(g => ({ name: g }))
            }));
            showToast('✓ Found via AniList (Tenrai is down)', 'success');
            showTenraiResults(anilistAnime);
            btn.textContent = 'Search MAL'; btn.disabled = false;
            return;
          }
        } catch (e) {
          console.error('AniList fallback failed:', e);
        }
      }
      
      showTenraiResults(merged);

    } catch { showError('MAL search failed'); }
    finally { btn.textContent = 'Search MAL'; btn.disabled = false; }

  } else {
    // Plain English/romaji search — single query
    btn.textContent = '…';
    try {
      const data = await (await fetch(`/api/tenrai/search?q=${encodeURIComponent(rawQ)}`)).json();
      const results = data.data || [];
      
      // ══ ANILIST FALLBACK if Tenrai returned nothing ══
      if (results.length === 0) {
        btn.textContent = '↻ AniList…';
        try {
          const anilistRes = await fetch(`/api/tenrai/anilist/search?q=${encodeURIComponent(rawQ)}`);
          const anilistData = await anilistRes.json();
          if (anilistData?.data?.Page?.media) {
            const anilistAnime = anilistData.data.Page.media.map(a => ({
              mal_id: a.id,
              title: a.title?.english || a.title?.romaji || '',
              title_english: a.title?.english,
              title_japanese: a.title?.native,
              images: { jpg: { image_url: a.coverImage?.large || '' } },
              synopsis: (a.description || '').replace(/<[^>]+>/g, ''),
              episodes: a.episodes,
              score: a.averageScore ? a.averageScore / 10 : null,
              year: a.seasonYear,
              genres: (a.genres || []).map(g => ({ name: g }))
            }));
            showToast('✓ Found via AniList (Tenrai is down)', 'success');
            showTenraiResults(anilistAnime);
            btn.textContent = 'Search MAL'; btn.disabled = false;
            return;
          }
        } catch (e) {
          console.error('AniList fallback failed:', e);
        }
      }
      
      showTenraiResults(results);
    } catch { showError('MAL search failed'); }
    finally { btn.textContent = 'Search MAL'; btn.disabled = false; }
  }
}

async function translateEnToRu(text) {
  try {
    const res = await fetch(`/api/tenrai/translate?q=${encodeURIComponent(text)}&sl=en&tl=ru`);
    const data = await res.json();
    const translated = data.responseData?.translatedText;
    return (translated && translated !== text && !/МАМА МИА/i.test(translated)) ? translated : null;
  } catch { return null; }
}

function showTenraiResults(items, onPick = fillFromTenrai) {
  const box = document.getElementById('tenraiResults');
  if (!items.length) {
    box.innerHTML = `<span style="color:var(--muted);font-size:.8rem">No results — try the ${isReading() ? 'English or original' : 'Japanese/English'} title</span>`;
    box.classList.remove('hidden'); return;
  }
  box.classList.remove('hidden');
  box.innerHTML = items.slice(0,8).map((item,i) => {
    const img   = item.images?.jpg?.image_url || '';
    const title = item.title_english || item.title || '';
    const year  = item.year || item.aired?.prop?.from?.year || '';
    const eps   = item.episodes ? `${item.episodes} ${isReading() ? 'ch' : 'ep'}` : '';
    const score = item.score ? '★' + item.score : '';
    const meta  = [year, eps, score].filter(Boolean).join(' · ');
    return `<div class="tenrai-card" data-i="${i}">
      ${img ? `<img src="${esc(coverSrc(img))}" alt="">` : '<div style="width:32px;flex-shrink:0"></div>'}
      <div class="tenrai-card-info">
        <div class="tenrai-title">${esc(title)}</div>
        ${meta ? `<div class="tenrai-sub">${esc(meta)}</div>` : ''}
      </div>
    </div>`;
  }).join('');
  box.querySelectorAll('.tenrai-card').forEach((card,i) =>
    card.addEventListener('click', () => pickResult(items[i], onPick)));
}

// ─── PICKING A RESULT ─────────────────────────────────────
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
  const img = document.getElementById('imgUrl').value;
  if (img) previewUrl(img); else clearImgPreview();
}

async function pickResult(item, fill) {
  undoLastPick();
  const before = formSnapshot();
  await fill(item);
  S.lastPick = { before, after: formSnapshot() };
}

async function fillFromTenrai(item) {
  const malId   = item.mal_id;
  const romaji  = item.title || '';

  // Fetch FULL details to get all language titles (search endpoint omits some)
  let fullItem = item;
  try {
    const det = await (await fetch(`/api/tenrai/details/${malId}`)).json();
    if (det.data) fullItem = det.data;
  } catch {}

  const title   = fullItem.title_english || fullItem.title || '';
  // Store up to 1500 chars of synopsis
  const synopsis = (fullItem.synopsis || '')
    .replace(/\[Written by MAL Rewrite\]/gi, '').trim()
    .substring(0, 1500);
  const imgUrl  = fullItem.images?.jpg?.large_image_url || fullItem.images?.jpg?.image_url || '';
  const genres  = (fullItem.genres || []).map(g => GENRE_MAP[g.name] || g.name).filter(g => GENRES.includes(g));

  // Find Russian title: check titles array (case-insensitive type match),
  // then check synonyms for any Cyrillic text
  const titles = fullItem.titles || [];
  const ruFromMAL =
    titles.find(t => /russian/i.test(t.type))?.title ||
    (fullItem.title_synonyms || []).find(s => /[а-яё]/i.test(s)) ||
    null;

  const russianField = document.getElementById('fRussianName');

  if (titleLang() !== 'ru') {
    if (!russianField.value.trim()) {
      russianField.value = '…'; russianField.disabled = true;
      russianField.value = await animeTitle(fullItem, title);
      russianField.disabled = false;
    }
  } else if (S._russianQuery) {
    russianField.value = S._russianQuery;
    russianField.style.border = ''; russianField.title = '';
    S._russianQuery = null;
  } else if (!russianField.value.trim()) {
    if (ruFromMAL) {
      russianField.value = ruFromMAL;
      russianField.style.border = '1px solid #4CAF50';
      russianField.title = 'Official Russian title from MAL';
      setTimeout(() => { russianField.style.border = ''; russianField.title = ''; }, 2500);
    } else {
      // Try translating English title to Russian
      russianField.value = '…'; russianField.disabled = true;
      // First try AI (handles both title + short synopsis in one call)
      let aiDone = false;
      try {
        const res = await fetch('/api/tenrai/ai-process', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ title })
        });
        const ai = await res.json();
        if (ai.ruTitle && ai.ruTitle !== title && ai.ruTitle.length > 0) {
          russianField.value = ai.ruTitle;
          russianField.style.border = '1px solid #4CAF50';
          setTimeout(() => { russianField.style.border = ''; }, 2000);
          aiDone = true;
        }
      } catch {}
      russianField.disabled = false;
      if (!aiDone) {
        // Fall back to MyMemory translation
        const ruT = await translateEnToRu(title);
        if (ruT && ruT.toLowerCase() !== title.toLowerCase()) {
          russianField.value = ruT;
          russianField.style.border = '1px solid #4CAF50';
          setTimeout(() => { russianField.style.border = ''; }, 2000);
        } else {
          russianField.value = title;
          russianField.style.border = '1px solid #F77F00';
          russianField.title = 'Replace with Russian title';
        }
      }
    }
  }

  document.getElementById('fJapaneseName').value = romaji;
  const yearVal = fullItem.year || fullItem.aired?.prop?.from?.year || null;
  if (yearVal) document.getElementById('fYear').value = yearVal;
  if (fullItem.episodes) document.getElementById('fEpisodeCount').value = fullItem.episodes;
  if (synopsis)          document.getElementById('fDescription').value  = await describe(synopsis);
  if (imgUrl) { setImgMode('url'); document.getElementById('imgUrl').value = imgUrl; previewUrl(imgUrl); }
  genres.forEach(g => { const cb = document.querySelector(`.genre-cb[value="${g}"]`); if (cb) cb.checked = true; });

  clearTenrai();
  showToast('Auto-filled from MAL!', 'success');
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
    synopsis: plainText(m.description), episodes: m.chapters, year: m.startDate?.year,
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
    synopsis: mangaDexText(a.description?.en), episodes: parseInt(a.lastChapter) || null, year: a.year,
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

async function doReadingSearch() {
  const query = document.getElementById('tenraiInput').value.trim();
  if (!query) return;
  const btn = document.getElementById('tenraiBtn');
  btn.disabled = true; btn.textContent = '…';
  try { showTenraiResults(await searchReading(query), fillFromReading); }
  catch (e) { showError(e.message); }
  finally { btn.disabled = false; btn.textContent = 'Search'; }
}

function mapGenres(names) {
  return names.map(n => GENRE_MAP[n] || n).filter(g => genreList().includes(g));
}

const fillText = item => item.localText?.[textLang()] || describe(item.synopsis, item.synopsisLang);

async function fillFromReading(item) {
  const name = document.getElementById('fRussianName');
  if (!name.value.trim()) name.value = item.title_english;
  document.getElementById('fJapaneseName').value = item.original;
  if (item.year) document.getElementById('fYear').value = item.year;
  if (item.episodes) document.getElementById('fEpisodeCount').value = item.episodes;
  const text = await fillText(item);
  if (text) document.getElementById('fDescription').value = text;
  const img = item.images.jpg.image_url;
  if (img) { setImgMode('url'); document.getElementById('imgUrl').value = img; previewUrl(img); }
  mapGenres(item.genres).forEach(g => { const cb = document.querySelector(`.genre-cb[value="${g}"]`); if (cb) cb.checked = true; });
  document.getElementById('fKind').value = item.kind;
  if (item.adult) S.formAdult = true;
  clearTenrai();
  showToast('Auto-filled!', 'success');
}

// ⚡ button: fills only the empty fields
async function quickReadingFill(id, btnEl) {
  const origText = btnEl.textContent;
  btnEl.textContent = '↻'; btnEl.disabled = true;
  try {
    const entry = await api('GET', `/api/anime/${id}`);
    const item = (await searchReading(entry.japaneseName || entry.russianName))[0];
    if (!item) { showToast('No result found', 'error'); return; }
    const body = buildBody(entry);
    body.japaneseName ||= item.original || null;
    body.imagePath ||= item.images.jpg.image_url || null;
    body.description ||= await fillText(item) || null;
    body.year ||= item.year || null;
    body.episodeCount ||= item.episodes || null;
    body.kind ||= item.kind || null;
    if (!body.genres?.length) body.genres = mapGenres(item.genres);
    if (item.adult) body.adult = true;
    const updated = await api('PUT', `/api/anime/${id}`, body);
    btnEl.closest('.anime-item')?.replaceWith(createItem(updated));
    const i = S.list.findIndex(a => a.id === id);
    if (i !== -1) S.list[i] = updated;
    showToast('Auto-filled!', 'success');
  } catch { showToast('Auto-fill failed', 'error'); }
  finally { btnEl.textContent = origText; btnEl.disabled = false; }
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
    kind: m.media_type === 'tv' ? 'SERIES' : 'MOVIE',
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

async function doScreenSearch() {
  const query = document.getElementById('tenraiInput').value.trim();
  if (!query) return;
  const btn = document.getElementById('tenraiBtn');
  btn.disabled = true; btn.textContent = '…';
  try { showTenraiResults(await searchScreen(query), fillFromScreen); }
  catch (e) { showError(e.message); }
  finally { btn.disabled = false; btn.textContent = searchLabel(); }
}

async function fillFromScreen(item) {
  await addDetails(item);
  await fillFromReading(item);   // same form fields
}

async function quickScreenFill(id, btnEl) {
  const origText = btnEl.textContent;
  btnEl.textContent = '↻'; btnEl.disabled = true;
  try {
    const entry = await api('GET', `/api/anime/${id}`);
    const found = await searchScreen(entry.japaneseName || entry.russianName);
    const item = found.find(i => !entry.kind || i.kind === entry.kind);
    if (!item) { showToast('No result found', 'error'); return; }
    await addDetails(item);
    const body = buildBody(entry);
    body.japaneseName ||= item.original || null;
    body.imagePath ||= item.images.jpg.image_url || null;
    body.description ||= await fillText(item) || null;
    body.year ||= item.year;
    body.episodeCount ||= item.episodes;
    body.kind ||= item.kind;
    if (!body.genres?.length) body.genres = mapGenres(item.genres);
    const updated = await api('PUT', `/api/anime/${id}`, body);
    btnEl.closest('.anime-item')?.replaceWith(createItem(updated));
    const i = S.list.findIndex(a => a.id === id);
    if (i !== -1) S.list[i] = updated;
    showToast('Auto-filled!', 'success');
  } catch (e) { showToast(e.message || 'Auto-fill failed', 'error'); }
  finally { btnEl.textContent = origText; btnEl.disabled = false; }
}

// ─── EXPORT / IMPORT ──────────────────────────────────────
async function toggleNoImageFilter() {
  S.noImageOnly = !S.noImageOnly;
  const btn = document.getElementById('noImageBtn');
  btn.classList.toggle('active', S.noImageOnly);
  btn.textContent = S.noImageOnly ? 'All anime' : 'No image';
  
  if (S.noImageOnly) {
    // Reload and keep loading until we find items without images
    S.list = [];
    S_page = 0;
    S_lastPage = false;
    await loadUntilItemsFound();
  } else {
    // Just reload normally
    S.list = [];
    S_page = 0;
    S_lastPage = false;
    loadSection(S.status);
  }
}
function toggleExportMenu() {
  document.getElementById('exportMenu').classList.toggle('hidden');
}
function closeExportMenu() {
  document.getElementById('exportMenu').classList.add('hidden');
}
async function exportList(format) {
  closeExportMenu();
  try {
    const res=await fetch(`/api/anime/export/${format}?category=${S.category}&genres=${genreLang()}`);
    if(!res.ok) throw new Error(`HTTP ${res.status}`);   // fetch does not throw on 4xx/5xx
    const blob=await res.blob();
    const url=URL.createObjectURL(blob);
    const a=document.createElement('a');
    a.href=url; a.download=`${isScreen() ? 'movies-series' : S.category.toLowerCase()}-tracker.${format}`; a.click();
    URL.revokeObjectURL(url);
    showToast('Exported!','success');
  } catch { showError('Export failed'); }
}
async function importList(event) {
  const file=event.target.files[0];
  if(!file) return;
  const fd=new FormData(); fd.append('file',file);
  try {
    const res=await fetch(`/api/anime/import?category=${S.category}`,{method:'POST',body:fd});
    if(!res.ok) throw new Error(`HTTP ${res.status}`);
    const r=await res.json();
    event.target.value='';
    showToast(`Imported ${r.imported}${r.skipped ? `, skipped ${r.skipped} duplicate${r.skipped===1?'':'s'}` : ''}`,'success');
    await Promise.all([loadCounts(), refreshList()]);
  } catch {
    event.target.value='';
    showError('Import failed');
  }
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
  } catch { showError('Bulk add failed'); }
}

// ─── DETAIL MODAL ─────────────────────────────────────────
async function openDetailModal(id) {
  S.detailId=id;
  document.getElementById('detailMalScore').classList.add('hidden');
  document.getElementById('malPickerWrap').classList.add('hidden');
  document.getElementById('malPickerWrap').innerHTML='';
  try { 
    const anime = await api('GET',`/api/anime/${id}`);
    await populateDetail(anime); 
    openModal('detailModal'); 
  } catch (e) { 
    showError('Issue loading anime details: ' + (e.message || 'Not found')); 
  }
}

async function populateDetail(anime) {
  document.getElementById('detailRussian').textContent =anime.russianName||'';
  document.getElementById('detailJapanese').textContent=sameText(anime.japaneseName,anime.russianName)?'':anime.japaneseName||'';
  const img=document.getElementById('detailImg');
  if(anime.imagePath){ img.src=coverSrc(anime.imagePath); img.style.display=''; } else { img.src=''; img.style.display='none'; }
  const badge=document.getElementById('detailStatusBadge');
  badge.textContent=STATUS_CFG[anime.status]?.label||anime.status;
  badge.className=`status-badge badge-${anime.status}`;
  const yr=document.getElementById('detailYear');
  yr.textContent=anime.year?String(anime.year):''; yr.style.display=anime.year?'':'none';
  const ep=document.getElementById('detailEpisodes');
  if(anime.episodeCount){ ep.textContent=anime.episodesWatched!=null?`${anime.episodesWatched} / ${anime.episodeCount} ${cfg().unit}`:`${anime.episodeCount} ${cfg().unit}`; ep.style.display=''; }
  else ep.style.display='none';
  
  // Interactive stars in detail modal
  const starsBox = document.getElementById('detailStars');
  starsBox.innerHTML = '';
  starsBox.style.cssText = 'display:flex;gap:4px;align-items:center;';
  
  let currentRating = anime.rating || 0;
  
  // Create all 5 stars
  for (let i = 1; i <= 5; i++) {
    const star = document.createElement('span');
    star.style.cssText = 'font-size:1.4rem;transition:all 0.15s;cursor:pointer;user-select:none;display:inline-block;';
    star.dataset.starIndex = i;
    starsBox.appendChild(star);
  }
  
  function renderDetailStars(rating) {
    currentRating = rating;
    
    for (let i = 1; i <= 5; i++) {
      const star = starsBox.children[i - 1];
      
      // Clear previous content and listeners by cloning
      const newStar = star.cloneNode(false);
      star.parentNode.replaceChild(newStar, star);
      
      newStar.style.cssText = 'font-size:1.4rem;transition:all 0.15s;cursor:pointer;user-select:none;display:inline-block;';
      newStar.dataset.starIndex = i;
      
      if (rating >= i) {
        newStar.textContent = '★';
        newStar.style.color = 'var(--star)';
      } else if (rating >= i - 0.5) {
        newStar.innerHTML = '<span style="position:relative;display:inline-block;color:var(--star-e);">☆<span style="position:absolute;left:0;top:0;width:50%;overflow:hidden;color:var(--star);">★</span></span>';
      } else {
        newStar.textContent = '☆';
        newStar.style.color = 'var(--star-e)';
      }
      
      // Click - detect which half was clicked
      newStar.addEventListener('click', async (e) => {
        e.preventDefault();
        e.stopPropagation();
        
        // Check if clicked on left or right half
        const rect = newStar.getBoundingClientRect();
        const clickX = e.clientX - rect.left;
        const isLeftHalf = clickX < rect.width / 2;
        
        const newRating = isLeftHalf ? (i - 0.5) : i;
        renderDetailStars(newRating);
        anime.rating = newRating;
        await updateAnimeRating(anime.id, newRating);
      });
      
      // Hover preview
      newStar.addEventListener('mouseenter', () => {
        for (let j = 1; j <= 5; j++) {
          const s = starsBox.children[j-1];
          if (s) {
            if (j <= i) {
              s.style.color = 'var(--star)';
              s.style.transform = 'scale(1.1)';
            } else {
              s.style.color = 'var(--star-e)';
              s.style.transform = 'scale(1)';
            }
          }
        }
      });
    }
  }
  
  // Reset hover
  starsBox.addEventListener('mouseleave', () => {
    renderDetailStars(currentRating);
    Array.from(starsBox.children).forEach(s => s.style.transform = 'scale(1)');
  });
  
  renderDetailStars(currentRating);
  
  document.getElementById('detailSynopsis').textContent=anime.description||'';
  document.getElementById('detailGenres').innerHTML=(anime.genres||[]).map(g=>`<span class="detail-genre-tag">${esc(genreName(g))}</span>`).join('');
  // Favorite entries can't be moved: they are removed via the Remove Favorite button instead
  const isFavEntry = anime.status === 'FAVORITE' && inCategory('FAVORITE');
  document.getElementById('detailMoveWrap').classList.toggle('hidden', isFavEntry);
  if (!isFavEntry) document.getElementById('detailMoveSelect').value=assignableStatus(anime.status);
  document.getElementById('detailEditBtn').onclick=()=>{ closeModal('detailModal'); openEditModal(anime); };
  document.getElementById('detailDeleteBtn').onclick=()=>confirmDelete(anime.id,anime.russianName,anime.status);
  
  // ═══ FAVORITE TOGGLE BUTTON ═══
  updateAdultButton(anime);
  await updateFavoriteButton(anime);
}

// Helper function to update anime rating
async function updateAnimeRating(id, rating) {
  try {
    const anime = await api('GET', `/api/anime/${id}`);
    await api('PUT', `/api/anime/${id}`, { ...buildBody(anime), rating });
    
    // Sync rating to favorite entry if exists
    const allMatches = await api('GET', `/api/anime/search?q=${encodeURIComponent(anime.russianName)}`);
    const favoriteEntry = allMatches.find(a => 
      a.status === 'FAVORITE' && 
      a.russianName.toLowerCase() === anime.russianName.toLowerCase() &&
      a.id !== id
    );
    
    if (favoriteEntry && favoriteEntry.rating !== rating) {
      await api('PUT', `/api/anime/${favoriteEntry.id}`, {
        ...buildBody(favoriteEntry),
        rating: rating
      });
    }
    
    showToast(`Rated ${rating} stars!`, 'success');
  } catch (e) {
    showError('Failed to update rating: ' + (e.message || 'Try again'));
  }
}

async function updateFavoriteButton(anime) {
  const favBtn = document.getElementById('detailFavoriteBtn');
  if (!favBtn) return;
  favBtn.classList.toggle('hidden', isReading());   // Reading has no Favorite section
  
  // Check if a favorite entry exists for this anime (by name, different ID)
  try {
    const allMatches = await api('GET', `/api/anime/search?q=${encodeURIComponent(anime.russianName)}`);
    const favoriteEntry = allMatches.find(a => 
      a.status === 'FAVORITE' && 
      a.russianName.toLowerCase() === anime.russianName.toLowerCase()
    );
    
    if (favoriteEntry) {
      favBtn.innerHTML = '<span style="color:var(--star);">★</span> Remove Favorite';
      favBtn.className = 'btn-accent';
      favBtn.onclick = () => removeFavorite(anime, favoriteEntry.id);
    } else {
      favBtn.textContent = '☆ Add to Favorites';
      favBtn.className = 'btn-accent';
      favBtn.onclick = () => addToFavorites(anime);
    }
    // an older Reading favorite can still be removed
    favBtn.classList.toggle('hidden', isReading() && !favoriteEntry);
  } catch (e) {
    console.error('Failed to check favorite status:', e);
  }
}

async function addToFavorites(anime) {
  try {
    // Create a copy of the anime in FAVORITE status
    const body = {
      ...buildBody(anime),
      status: 'FAVORITE'
    };
    
    await api('POST', '/api/anime', body);
    showToast('Added to Favorites!', 'success');
    
    // Reload the button state
    const currentAnime = await api('GET', `/api/anime/${S.detailId}`);
    await updateFavoriteButton(currentAnime);
    await loadCounts();
  } catch (e) {
    showError('Failed to add to favorites: ' + e.message);
  }
}

async function removeFavorite(anime, favoriteId) {
  // Use custom confirmation dialog with better styling
  document.getElementById('confirmMsg').innerHTML = `
    <div style="text-align:center;padding:1rem 0 0.5rem 0;">
      <div style="font-size:2.5rem;margin-bottom:1rem;color:var(--star);">★</div>
      <div style="font-size:1.1rem;font-weight:600;margin-bottom:0.8rem;">
        Remove from Favorites?
      </div>
      <div style="color:var(--text);font-size:0.95rem;margin-bottom:0.5rem;">
        <strong>"${anime.russianName}"</strong>
      </div>
      <div style="color:var(--muted);font-size:0.85rem;line-height:1.5;max-width:320px;margin:0 auto;">
        This will only remove it from Favorites.<br>
        It will still exist in ${STATUS_CFG[anime.status].label}.
      </div>
    </div>
  `;
  
  document.getElementById('confirmOkBtn').textContent = 'Remove';
  document.getElementById('confirmOkBtn').onclick = async () => {
    closeModal('confirmDialog');
    
    try {
      // DELETE returns 204 No Content, so don't try to parse JSON
      const res = await fetch(`/api/anime/${favoriteId}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Delete failed');
      
      showToast('Removed from Favorites!', 'success');
      
      // Reload the button state
      const currentAnime = await api('GET', `/api/anime/${S.detailId}`);
      await updateFavoriteButton(currentAnime);
      await loadCounts();
      
      // Refresh list if we're in Favorites tab
      if (S.status === 'FAVORITE') {
        await refreshList();
      }
    } catch (e) {
      showError('Issue removing from favorites: ' + (e.message || 'Try again'));
    }
  };
  
  openModal('confirmDialog');
}

async function applyMove() {
  const newStatus=document.getElementById('detailMoveSelect').value;
  if(!S.detailId) return;
  try {
    const anime=await api('GET',`/api/anime/${S.detailId}`);
    await api('PUT',`/api/anime/${S.detailId}`,{...buildBody(anime),status:newStatus});
    showToast(`Moved to ${STATUS_CFG[newStatus].label}!`,'success');
    closeModal('detailModal');
    await Promise.all([loadCounts(), refreshList()]);
  } catch { showError('Move failed'); }
}

function buildBody(a) {
  return { russianName:a.russianName, japaneseName:a.japaneseName, status:a.status,
    rating:a.rating, genres:a.genres, description:a.description, year:a.year,
    episodeCount:a.episodeCount, episodesWatched:a.episodesWatched, imagePath:a.imagePath,
    category:a.category, adult:a.adult, kind:a.kind };
}

// ─── FETCH FROM MAL ───────────────────────────────────────
async function fetchFromMAL() {
  const jaName = document.getElementById('detailJapanese').textContent.trim();
  const ruName = document.getElementById('detailRussian').textContent.trim();
  const btn = document.getElementById('fetchMalBtn');
  btn.disabled = true;

  let searchQ = jaName || ruName;
  if (!searchQ) { btn.disabled = false; return; }

  try {
    let results = [];

    if (isCyrillic(searchQ)) {
      btn.textContent = '↻ Shikimori…';
      // Use Shikimori to get romaji + MAL ID (same logic as the search box)
      let fetchTerm = searchQ;
      let shikiMalId = null;
      try {
        const shikiItems = await fetch(`/api/tenrai/shikimori?q=${encodeURIComponent(searchQ)}`).then(r=>r.json());
        if (shikiItems && shikiItems.length > 0) {
          const best = shikiItems[0];
          if (best.name) { fetchTerm = best.name; shikiMalId = best.id; }
        } else {
          fetchTerm = await translateRuToEn(searchQ) || searchQ;
        }
      } catch {}

      btn.textContent = '↻ Searching…';
      const fetches = [
        fetch(`/api/tenrai/search?q=${encodeURIComponent(fetchTerm)}`).then(r=>r.json()),
      ];
      if (shikiMalId) {
        fetches.push(fetch(`/api/tenrai/details/${shikiMalId}`).then(r=>r.json()).then(d=>({data: d.data?[d.data]:[]})));
      }
      const settled = await Promise.allSettled(fetches);
      const seen = new Set();
      for (const r of settled) {
        if (r.status==='fulfilled') {
          for (const item of (r.value?.data||[])) {
            if (!seen.has(item.mal_id)) { seen.add(item.mal_id); results.push(item); }
          }
        }
      }
      // Pin Shikimori match to top
      if (shikiMalId) {
        const idx = results.findIndex(a => a.mal_id === shikiMalId);
        if (idx > 0) { const [p] = results.splice(idx,1); results.unshift(p); }
        const rest = results.slice(1).sort((a,b)=>(b.score||0)-(a.score||0));
        results.splice(1, rest.length, ...rest);
      } else {
        results.sort((a,b)=>(b.score||0)-(a.score||0));
      }
    } else {
      btn.textContent = '↻ Searching…';
      const data = await fetch(`/api/tenrai/search?q=${encodeURIComponent(searchQ)}`).then(r=>r.json());
      results = data.data || [];
      results.sort((a,b)=>(b.score||0)-(a.score||0));
    }

    if (!results.length) { showToast('No MAL results — try editing and searching manually', 'error'); return; }
    const scoreBox = document.getElementById('detailMalScore');
    const wrap = document.getElementById('malPickerWrap');
    const first = results[0];
    if (first.score) {
      scoreBox.classList.remove('hidden');
      document.getElementById('detailMalScoreVal').textContent = first.score;
    }
    wrap.classList.remove('hidden');
    wrap.innerHTML = `
      <div style="font-size:.85rem;color:var(--muted);margin-bottom:.6rem">Select best match from MAL:</div>
      ${results.slice(0,5).map((item,i) => {
        const img = item.images?.jpg?.image_url || '';
        const title = item.title_english || item.title || '';
        const year = item.year || item.aired?.prop?.from?.year || '';
        const meta = [year, item.score ? '⭐'+item.score : ''].filter(Boolean).join(' · ');
        return `<div class="mal-match-card" onclick="applyMALUpdate(${i},this)">
          ${img ? `<img src="${esc(img)}" style="width:40px;height:56px;object-fit:cover;border-radius:4px">` : ''}
          <div style="flex:1">
            <div style="font-weight:600">${esc(title)}</div>
            ${meta ? `<div style="font-size:.8rem;color:var(--muted)">${esc(meta)}</div>` : ''}
          </div>
        </div>`;
      }).join('')}
    `;
    S._malResults = results;
    showToast('MAL results loaded — pick the best match below', 'success');
  } catch { showToast('Failed to fetch from MAL', 'error'); }
  finally { btn.textContent = '↻ Fetch from MAL'; btn.disabled = false; }
}

async function applyMALUpdate(idx, cardEl) {
  const selected = S._malResults?.[idx];
  if (!selected || !S.detailId) return;
  const btn = cardEl;
  const origHtml = btn.innerHTML;
  btn.innerHTML = '<div style="padding:1rem;text-align:center;color:var(--muted)">Updating…</div>';
  btn.style.pointerEvents = 'none';

  try {
    const anime = await api('GET', `/api/anime/${S.detailId}`);
    const searchQ = anime.japaneseName || anime.russianName;
    if (!searchQ) { showToast('No name to search with', 'error'); return; }

    let results = [];
    if (isCyrillic(searchQ)) {
      let shikiMalId = null, fetchTerm = searchQ;
      try {
        const shikiItems = await fetch(`/api/tenrai/shikimori?q=${encodeURIComponent(searchQ)}`).then(r=>r.json());
        if (shikiItems?.length > 0) { fetchTerm = shikiItems[0].name || searchQ; shikiMalId = shikiItems[0].id; }
        else { fetchTerm = await translateRuToEn(searchQ) || searchQ; }
      } catch {}
      const fetches = [ fetch(`/api/tenrai/search?q=${encodeURIComponent(fetchTerm)}`).then(r=>r.json()) ];
      if (shikiMalId) fetches.push(fetch(`/api/tenrai/details/${shikiMalId}`).then(r=>r.json()).then(d=>({data:d.data?[d.data]:[]})));
      const settled = await Promise.allSettled(fetches);
      const seen = new Set();
      for (const r of settled) {
        if (r.status==='fulfilled') {
          const data = await fetch(`/api/tenrai/search?q=${encodeURIComponent(fetchTerm)}`).then(r=>r.json());
          results = data.data || [];
        }
      }
    } else {
      const data = await fetch(`/api/tenrai/search?q=${encodeURIComponent(searchQ)}`).then(r=>r.json());
      results = data.data || [];
    }
    
    // If Tenrai search returned nothing, try AniList search as fallback
    if (results.length === 0) {
      try {
        const anilistSearchData = await fetch(`/api/tenrai/anilist/search?q=${encodeURIComponent(searchQ)}`).then(r=>r.json());
        if (anilistSearchData?.data?.Page?.media?.[0]) {
          const anilistItems = anilistSearchData.data.Page.media;
          results = anilistItems.map(a => ({
            mal_id: a.id,
            title: a.title?.english || a.title?.romaji || a.title?.native,
            titles: [{ type: 'Default', title: a.title?.english || a.title?.romaji }],
            images: { jpg: { image_url: a.coverImage?.large } }
          }));
          showToast('✓ Found via AniList (Tenrai search failed)', 'success');
        }
      } catch (e) {
        console.error('AniList search fallback failed:', e);
      }
    }
    
    const topItem = results.length > 0 ? results[0] : null;
    if (!topItem) { showToast('No result found for: ' + searchQ, 'error'); return; }

    let fullItem = await fetch(`/api/tenrai/details/${topItem.mal_id}`).then(r=>r.json()).then(d=>d.data).catch(() => null);
    
    // Try AniList fallback if Tenrai failed - search by NAME
    if (!fullItem) {
      try {
        const animeName = topItem.title || topItem.titles?.[0]?.title || searchQ;
        const anilistSearchData = await fetch(`/api/tenrai/anilist/search?q=${encodeURIComponent(animeName)}`).then(r=>r.json());
        if (anilistSearchData?.data?.Page?.media?.[0]) {
          const a = anilistSearchData.data.Page.media[0];
          fullItem = {
            mal_id: topItem.mal_id,  // Keep original MAL ID
            images: { jpg: { large_image_url: a.coverImage?.large, image_url: a.coverImage?.large } },
            titles: [{ type: 'Default', title: a.title?.english || a.title?.romaji }],
            title_synonyms: [a.title?.native],
            genres: (a.genres || []).map(g => ({ name: g })),
            year: a.seasonYear,
            episodes: a.episodes,
            synopsis: (a.description || '').replace(/<[^>]+>/g, '')
          };
          showToast('✓ Auto-filled via AniList', 'success');
        }
      } catch (e) {
        console.error('AniList fallback failed:', e);
      }
    }
    
    if (!fullItem) { 
      showToast('Failed to fetch full details', 'error'); 
      btnEl.textContent = origText; 
      btnEl.disabled = false; 
      return; 
    }

    const imgUrl = fullItem.images?.jpg?.large_image_url || fullItem.images?.jpg?.image_url || '';
    const russianTitle = fullItem.titles?.find(t => /russian/i.test(t.type))?.title ||
                         (fullItem.title_synonyms || []).find(s => /[а-яё]/i.test(s)) ||
                         null;
    const japaneseTitle = fullItem.title || fullItem.titles?.find(t => t.title && !/russian/i.test(t.type))?.title || null;
    const genres = (fullItem.genres || []).map(g => GENRE_MAP[g.name] || g.name).filter(g => GENRES.includes(g));
    const yearVal = fullItem.year || fullItem.aired?.prop?.from?.year || null;
    const episodeCount = fullItem.episodes || null;
    const synopsis = (fullItem.synopsis || '').replace(/\[Written by MAL Rewrite\]/gi, '').trim().substring(0, 1500);

    const body = { ...buildBody(anime) };
    if (!anime.russianName && russianTitle) body.russianName = russianTitle;
    if (!anime.japaneseName && japaneseTitle) body.japaneseName = japaneseTitle;
    if (imgUrl && !anime.imagePath) body.imagePath = imgUrl;
    if (genres.length > 0 && (!anime.genres || anime.genres.length === 0)) body.genres = genres;
    if (yearVal && !anime.year) body.year = yearVal;
    if (episodeCount && !anime.episodeCount) body.episodeCount = episodeCount;
    if (synopsis && !anime.description) body.description = await describe(synopsis);

    await api('PUT', `/api/anime/${S.detailId}`, body);
    showToast('Updated from MAL!', 'success');
    closeModal('detailModal');
    await refreshList();
  } catch { showToast('Update failed', 'error'); }
  finally { btn.innerHTML = origHtml; btn.style.pointerEvents = ''; }
}

async function quickAutoFill(id, btnEl) {
  if (isReading()) return quickReadingFill(id, btnEl);
  if (isScreen()) return quickScreenFill(id, btnEl);
  const origText = btnEl.textContent;
  btnEl.textContent = '↻';
  btnEl.disabled = true;
  try {
    const anime = await api('GET', `/api/anime/${id}`);
    const searchQ = anime.japaneseName || anime.russianName;
    if (!searchQ) { showToast('No name to search with', 'error'); return; }

    let results = [];
    let fetchTerm = searchQ;  // Use romaji if Shikimori provides it
    if (isCyrillic(searchQ)) {
      let shikiMalId = null;
      try {
        const shikiItems = await fetch(`/api/tenrai/shikimori?q=${encodeURIComponent(searchQ)}`).then(r=>r.json());
        if (shikiItems?.length > 0) { fetchTerm = shikiItems[0].name || searchQ; shikiMalId = shikiItems[0].id; }
        else { fetchTerm = await translateRuToEn(searchQ) || searchQ; }
      } catch {}
      const fetches = [ fetch(`/api/tenrai/search?q=${encodeURIComponent(fetchTerm)}`).then(r=>r.json()) ];
      if (shikiMalId) fetches.push(fetch(`/api/tenrai/details/${shikiMalId}`).then(r=>r.json()).then(d=>({data:d.data?[d.data]:[]})));
      const settled = await Promise.allSettled(fetches);
      const seen = new Set();
      for (const r of settled) {
        if (r.status==='fulfilled') {
          for (const item of (r.value?.data||[])) {
            if (!seen.has(item.mal_id)) { seen.add(item.mal_id); results.push(item); }
          }
        }
      }
    } else {
      const data = await fetch(`/api/tenrai/search?q=${encodeURIComponent(searchQ)}`).then(r=>r.json());
      results = data.data || [];
    }
    
    // If Tenrai search returned nothing, try AniList search with romaji from Shikimori
    if (results.length === 0) {
      try {
        const anilistSearchData = await fetch(`/api/tenrai/anilist/search?q=${encodeURIComponent(fetchTerm)}`).then(r=>r.json());
        if (anilistSearchData?.data?.Page?.media?.[0]) {
          const anilistItems = anilistSearchData.data.Page.media;
          results = anilistItems.map(a => ({
            mal_id: a.id,
            title: a.title?.english || a.title?.romaji || a.title?.native,
            titles: [{ type: 'Default', title: a.title?.english || a.title?.romaji }],
            images: { jpg: { image_url: a.coverImage?.large } }
          }));
          showToast('✓ Found via AniList (Tenrai search failed)', 'success');
        }
      } catch (e) {
        console.error('AniList search fallback failed:', e);
      }
    }
    
    const topItem = results.length > 0 ? results[0] : null;
    if (!topItem) { showToast('No result found for: ' + searchQ, 'error'); return; }

    let fullItem = await fetch(`/api/tenrai/details/${topItem.mal_id}`).then(r=>r.json()).then(d=>d.data).catch(() => null);
    
    // Try AniList fallback if Tenrai failed - search by NAME
    if (!fullItem) {
      try {
        const animeName = topItem.title || topItem.titles?.[0]?.title || searchQ;
        const anilistSearchData = await fetch(`/api/tenrai/anilist/search?q=${encodeURIComponent(animeName)}`).then(r=>r.json());
        if (anilistSearchData?.data?.Page?.media?.[0]) {
          const a = anilistSearchData.data.Page.media[0];
          fullItem = {
            mal_id: topItem.mal_id,  // Keep original MAL ID
            images: { jpg: { large_image_url: a.coverImage?.large, image_url: a.coverImage?.large } },
            titles: [{ type: 'Default', title: a.title?.english || a.title?.romaji }],
            title_synonyms: [a.title?.native],
            genres: (a.genres || []).map(g => ({ name: g })),
            year: a.seasonYear,
            episodes: a.episodes,
            synopsis: (a.description || '').replace(/<[^>]+>/g, '')
          };
          showToast('✓ Auto-filled via AniList', 'success');
        }
      } catch (e) {
        console.error('AniList fallback failed:', e);
      }
    }
    
    if (!fullItem) { 
      showToast('Failed to fetch full details', 'error'); 
      btnEl.textContent = origText; 
      btnEl.disabled = false; 
      return; 
    }

    const imgUrl = fullItem.images?.jpg?.large_image_url || fullItem.images?.jpg?.image_url || '';
    const russianTitle = fullItem.titles?.find(t => /russian/i.test(t.type))?.title ||
                         (fullItem.title_synonyms || []).find(s => /[а-яё]/i.test(s)) ||
                         null;
    const japaneseTitle = fullItem.title || fullItem.titles?.find(t => t.title && !/russian/i.test(t.type))?.title || null;
    const genres = (fullItem.genres || []).map(g => GENRE_MAP[g.name] || g.name).filter(g => GENRES.includes(g));
    const yearVal = fullItem.year || fullItem.aired?.prop?.from?.year || null;
    const episodeCount = fullItem.episodes || null;
    const synopsis = (fullItem.synopsis || '').replace(/\[Written by MAL Rewrite\]/gi, '').trim().substring(0, 1500);

    const body = { ...buildBody(anime) };
    if (!anime.russianName && russianTitle) body.russianName = russianTitle;
    if (!anime.japaneseName && japaneseTitle) body.japaneseName = japaneseTitle;
    if (imgUrl && !anime.imagePath) body.imagePath = imgUrl;
    if (genres.length > 0 && (!anime.genres || anime.genres.length === 0)) body.genres = genres;
    if (yearVal && !anime.year) body.year = yearVal;
    if (episodeCount && !anime.episodeCount) body.episodeCount = episodeCount;
    if (synopsis && !anime.description) body.description = await describe(synopsis);

    await api('PUT', `/api/anime/${id}`, body);
    
    // Update the item in S.list instead of refreshing everything
    const idx = S.list.findIndex(a => a.id === id);
    if (idx !== -1) {
      // Fetch updated anime data
      const updated = await api('GET', `/api/anime/${id}`);
      S.list[idx] = updated;
      
      // If "No image" filter is active and anime now has image, remove it from view
      if (S.noImageOnly && updated.imagePath) {
        const items = document.querySelectorAll('.anime-item');
        items.forEach(item => {
          const editBtn = item.querySelector(`button[onclick*="openEditModalById(${id})"]`);
          if (editBtn) {
            item.remove();
          }
        });
        updateResultCount();
      } else {
        // Update just this item in the DOM
        const items = document.querySelectorAll('.anime-item');
        items.forEach(item => {
          const editBtn = item.querySelector(`button[onclick*="openEditModalById(${id})"]`);
          if (editBtn) {
            const newItem = createItem(updated);
            item.replaceWith(newItem);
          }
        });
      }
    }
    
    btnEl.textContent = '✓';
    showToast('Auto-filled from MAL!', 'success');
    setTimeout(() => { btnEl.textContent = origText; btnEl.disabled = false; }, 1500);
  } catch { showToast('Auto-fill failed', 'error'); btnEl.textContent = origText; btnEl.disabled = false; }
}

// ─── DELETE ───────────────────────────────────────────────
function confirmExit() {
  document.getElementById('confirmMsg').textContent = 'Exit the app?';
  document.getElementById('confirmOkBtn').textContent = 'Exit';
  document.getElementById('confirmOkBtn').onclick = async () => {
    closeModal('confirmDialog');
    try {
      await fetch('/api/system/shutdown', { method: 'POST' });
    } catch {}
    window.close();
    document.body.innerHTML = '<div style="display:flex;align-items:center;justify-content:center;height:100vh;font-size:1.2rem;color:var(--muted);">App stopped. You can close this window.</div>';
  };
  openModal('confirmDialog');
}
function confirmDelete(id, name, status) {
  document.getElementById('confirmMsg').textContent = `Delete "${name}"?`;
  document.getElementById('confirmOkBtn').textContent = 'Delete';
  document.getElementById('confirmOkBtn').onclick = async () => {
    try {
      await api('DELETE', `/api/anime/${id}`);

      let alsoRemovedFavorite = false;
      if (status !== 'FAVORITE') {
        try {
          const matches = await api('GET', `/api/anime/search?q=${encodeURIComponent(name)}`);
          const favoriteEntry = matches.find(a =>
            a.status === 'FAVORITE' && a.russianName.toLowerCase() === name.toLowerCase()
          );
          if (favoriteEntry) {
            await api('DELETE', `/api/anime/${favoriteEntry.id}`);
            alsoRemovedFavorite = true;
          }
        } catch {}
      }

      showToast(alsoRemovedFavorite ? 'Deleted (also removed from Favorites)!' : 'Deleted!', 'success');
      closeModal('confirmDialog'); closeModal('detailModal');
      await Promise.all([loadCounts(), refreshList()]);
    } catch { showError('Delete failed'); }
  };
  openModal('confirmDialog');
}

// ─── TOAST / ERROR ────────────────────────────────────────
function showToast(msg, type) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.className = `toast show ${type === 'success' ? 'toast-success' : type === 'error' ? 'toast-error' : ''}`;
  clearTimeout(t._hideTimer);
  t._hideTimer = setTimeout(() => { t.className = 'toast hidden'; }, 3000);
}
function showError(msg) { showToast(msg, 'error'); }

// ─── UTIL ─────────────────────────────────────────────────
function esc(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}
