/* ─── LANGUAGES ────────────────────────────────────────────
   Which language auto-fill uses, per tracker and per field.
   Titles and descriptions are saved as they were filled in, so a change affects new ones only.
   Genres are always stored under their Russian names and only shown in another language,
   so that change is instant and nothing in the database is touched.                       */

function loadPref(key) { try { return localStorage.getItem(key); } catch { return null; } }
function savePref(key, value) { try { localStorage.setItem(key, value); } catch {} }

const LANG_NAMES = { en: 'English', ru: 'Русский', zh: '中文', ja: '日本語', ko: '한국어' };
const LANG_DEFAULT = { ANIME_title: 'ru', ANIME_text: 'en', READING_title: 'en', READING_text: 'en', SCREEN_title: 'ru', SCREEN_text: 'ru', genres: 'ru' };
const allFieldsIn = lang => Object.fromEntries(Object.keys(LANG_DEFAULT).map(key => [key, lang]));

const LANG = { ...LANG_DEFAULT };
try {
  const saved = JSON.parse(loadPref('languages')) || {};
  for (const key in LANG_DEFAULT) if (LANG_NAMES[saved[key]]) LANG[key] = saved[key];
} catch {}

const titleLang = () => LANG[`${S.category}_title`];
const textLang  = () => LANG[`${S.category}_text`];
const genreLang = () => LANG.genres;

// ─── GENRES ───────────────────────────────────────────────
// genres.json has the names in every language; Genres.java reads the same file for exports and imports
let GENRE_NAMES = {};
async function loadGenreNames() {
  try { GENRE_NAMES = await (await fetch('/genres.json')).json(); } catch {}
}

const GENRE_TIPS_EN = {
  'Боевые искусства':'Fights and fighting techniques', 'Вампиры':'Vampires at the center of the story', 'Гарем':'One character, several love interests',
  'Демоны':'Demons and other dark beings', 'Детектив':'Investigations and puzzles', 'Дзёсей':'Aimed at adult women', 'Драма':'Serious, emotional stories',
  'Игры':'Card, board, or video games drive the plot', 'Исекай':'The hero ends up in another world', 'Исторический':'Set in a real or invented past',
  'Киберпанк':'High tech in a grim future', 'Комедия':'Humor and funny situations', 'Магия':'Spells and magical abilities', 'Меха':'Giant piloted robots',
  'Мистика':'Secrets and unexplained events', 'Музыка':'Musicians, concerts, creative life', 'Пародия':'Makes fun of familiar clichés',
  'Повседневность':'Calm everyday life', 'Приключения':'Journeys and exploration', 'Психологическое':'Mind games and unreliable narrators',
  'Романтика':'Love stories', 'Сверхъестественное':'Ghosts, spirits, and beings from beyond', 'Сёдзе':'Aimed at girls: feelings and relationships',
  'Сёдзе-ай':'Mild romance between girls', 'Сейнен':'Aimed at adult men, mature themes', 'Сёнен':'Aimed at boys: action, friendship, growth',
  'Спорт':'Competitions, team spirit, training', 'Супер сила':'Characters with superhuman powers', 'Триллер':'Tension and suspense',
  'Криминал':'The criminal world, mafia', 'Ужасы':'Fear, monsters, dread', 'Фантастика':'Technology, space, the future', 'Фэнтези':'Magical worlds and quests',
  'Школа':'Set at a school', 'Экшен':'Fast-paced fights', 'Этти':'Light fan service',
};

const genreName = g => GENRE_NAMES[g]?.[genreLang()] || g;
const genreTip  = g => (genreLang() === 'ru' ? GENRE_TIPS : GENRE_TIPS_EN)[g] || '';
const sortedGenres = () => genreLang() === 'ru' ? genreList() : [...genreList()].sort((a, b) => genreName(a).localeCompare(genreName(b), genreLang()));

// ─── TEXTS NEXT TO THE GENRES ─────────────────────────────
const UI_TEXT = {
  ru: { genres:'Жанры', genresSub:() => `Показывать ${S.category === 'ANIME' ? 'аниме' : 'тайтлы'} с выбранными жанрами`, pickGenres:'Укажите жанры', picked:'Выбрано',
        period:'Период выхода', from:'От', to:'До', minRating:'Минимальный рейтинг', any:'Все', apply:'✓ Применить', reset:'✕ Сбросить' },
  en: { genres:'Genres', genresSub:() => `Show ${S.category === 'ANIME' ? 'anime' : 'titles'} with these genres`, pickGenres:'Choose genres', picked:'Selected',
        period:'Release year', from:'From', to:'To', minRating:'Minimum rating', any:'All', apply:'✓ Apply', reset:'✕ Reset' },
  zh: { genres:'类型', genresSub:() => `显示包含所选类型的${S.category === 'ANIME' ? '动画' : '作品'}`, pickGenres:'选择类型', picked:'已选',
        period:'发行年份', from:'从', to:'到', minRating:'最低评分', any:'全部', apply:'✓ 应用', reset:'✕ 重置' },
  ja: { genres:'ジャンル', genresSub:() => `選択したジャンルの${S.category === 'ANIME' ? 'アニメ' : '作品'}を表示`, pickGenres:'ジャンルを選択', picked:'選択中',
        period:'公開年', from:'開始', to:'終了', minRating:'最低評価', any:'すべて', apply:'✓ 適用', reset:'✕ リセット' },
  ko: { genres:'장르', genresSub:() => `선택한 장르의 ${S.category === 'ANIME' ? '애니메이션' : '작품'} 표시`, pickGenres:'장르 선택', picked:'선택됨',
        period:'출시 연도', from:'시작', to:'끝', minRating:'최소 평점', any:'전체', apply:'✓ 적용', reset:'✕ 초기화' },
};
const uiText = key => { const t = UI_TEXT[genreLang()][key]; return typeof t === 'function' ? t() : t; };
const genreTriggerText = () => F.genres.size ? `${uiText('picked')}: ${F.genres.size}` : uiText('pickGenres');

const TITLE_FIELD = {
  ru: { name: 'Russian Name', placeholder: 'Название на русском…' },
  en: { name: 'English Name', placeholder: 'Title in English…' },
  zh: { name: 'Chinese Name', placeholder: '中文名称…' },
  ja: { name: 'Japanese Name', placeholder: '日本語のタイトル…' },
  ko: { name: 'Korean Name', placeholder: '한국어 제목…' },
};
const BULK_EXAMPLE = {
  ru: { ANIME: 'Наруто\nБлич\nВан-Пис', READING: 'Поднятие уровня в одиночку\nБашня Бога\nЧеловек-бензопила', SCREEN: 'Начало\nИнтерстеллар\nВо все тяжкие' },
  en: { ANIME: 'Naruto\nBleach\nOne Piece', READING: 'Solo Leveling\nTower of God\nChainsaw Man', SCREEN: 'Inception\nInterstellar\nBreaking Bad' },
  zh: { ANIME: '火影忍者\n死神\n海贼王', READING: '我独自升级\n神之塔\n电锯人', SCREEN: '盗梦空间\n星际穿越\n绝命毒师' },
  ja: { ANIME: 'NARUTO -ナルト-\nBLEACH\nワンピース', READING: '俺だけレベルアップな件\n神之塔\nチェンソーマン', SCREEN: 'インセプション\nインターステラー\nブレイキング・バッド' },
  ko: { ANIME: '나루토\n블리치\n원피스', READING: '나 혼자만 레벨업\n신의 탑\n체인소 맨', SCREEN: '인셉션\n인터스텔라\n브레이킹 배드' },
};

// Everything on the page that depends on the chosen languages, except the cards themselves
function applyLanguages() {
  document.documentElement.lang = genreLang();
  document.querySelectorAll('[data-t]').forEach(el => { el.textContent = uiText(el.dataset.t); });
  buildGenreGrid();
  buildFilterGenreList();
  document.getElementById('genreTriggerLabel').textContent = genreTriggerText();
  document.getElementById('lblName').textContent = TITLE_FIELD[titleLang()].name;
  document.getElementById('fRussianName').placeholder = TITLE_FIELD[titleLang()].placeholder;
  // with Japanese titles on top, the second field holds only the romaji
  const romajiOnly = S.category === 'ANIME' && titleLang() === 'ja';
  document.getElementById('lblOriginal').textContent = romajiOnly ? 'Romaji Name' : cfg().original;
  document.getElementById('lblRomaji').textContent = S.category === 'ANIME' && !romajiOnly ? '(romaji)' : '';
  document.getElementById('bulkText').placeholder = BULK_EXAMPLE[titleLang()][S.category];
}

// ─── AUTO-FILL HELPERS ────────────────────────────────────
async function translate(text, from, to) {
  const google = lang => lang === 'zh' ? 'zh-CN' : lang;
  try {
    const res = await fetch(`/api/tenrai/translate?q=${encodeURIComponent(text)}&sl=${google(from)}&tl=${google(to)}`);
    const translated = (await res.json()).responseData?.translatedText;
    return translated && translated !== text ? translated : null;
  } catch { return null; }
}

// If translating fails, the source text is better than nothing
async function describe(text, from = 'en') {
  if (!text || from === textLang()) return text;
  return await translate(text, from, textLang()) || text;
}

const COUNTRY_LANG = { JP: 'ja', KR: 'ko', CN: 'zh', TW: 'zh' };
const isKorean  = t => /\p{Script=Hangul}/u.test(t);
const isChinese = t => /\p{Script=Han}/u.test(t) && !/[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u.test(t);

// MAL knows English and Japanese titles. AniList often has Chinese and Korean ones among the synonyms
async function animeTitle(item, english) {
  const lang = titleLang();
  if (lang === 'en') return english;
  if (lang === 'ja' && item.title_japanese) return item.title_japanese;
  if (lang === 'ru') {
    return item.titles?.find(t => /russian/i.test(t.type))?.title || item.title_synonyms?.find(isCyrillic) || await translate(english, 'en', 'ru') || english;
  }
  const found = await getJson(`/api/tenrai/anilist/search?q=${encodeURIComponent(item.title || english)}`);
  const media = (found?.data?.Page?.media || []).find(m => m.idMal === item.mal_id);
  const native = media?.title?.native;
  if (native && (COUNTRY_LANG[media.countryOfOrigin] || 'ja') === lang) return native;
  const isOwn = { ko: isKorean, zh: isChinese }[lang];
  const synonym = isOwn && [...(media?.synonyms || []), ...(item.title_synonyms || [])].find(t => isOwn(t) && t !== native && t !== item.title_japanese);
  return synonym || await translate(english, 'en', lang) || english;
}

const plainName = t => (t || '').trim().toLowerCase().replace(/’/g, "'");
const sameText = (a, b) => plainName(a) === plainName(b);

// ─── SETTINGS WINDOW ──────────────────────────────────────
function openLanguages() {
  document.getElementById('langPresets').replaceChildren(...Object.entries(LANG_NAMES).map(([lang, name]) => {
    const button = document.createElement('button');
    button.className = 'btn-accent';
    button.textContent = name;
    button.onclick = () => setLanguages(allFieldsIn(lang));
    return button;
  }));
  document.querySelectorAll('#langModal select').forEach(select => {
    select.replaceChildren(...Object.entries(LANG_NAMES).map(([value, name]) => new Option(name, value)));
    select.value = LANG[select.dataset.lang];
    select.onchange = () => setLanguages({ [select.dataset.lang]: select.value });
  });
  openModal('langModal');
}

function setLanguages(changes) {
  Object.assign(LANG, changes);
  savePref('languages', JSON.stringify(LANG));
  document.querySelectorAll('#langModal select').forEach(select => { select.value = LANG[select.dataset.lang]; });
  applyLanguages();
  document.querySelectorAll('[data-genre]').forEach(el => { el.textContent = genreName(el.dataset.genre); });
}

// First start: an existing library keeps the languages it was filled with.
// An empty one starts in the language of the browser, or in English if that one is not supported.
async function chooseFirstLanguages() {
  if (loadPref('languages')) return;
  try {
    const counts = await Promise.all(Object.keys(CATEGORY_CFG).map(c => fetch(`/api/anime/counts?category=${c}`).then(r => r.json())));
    const empty = !counts.some(c => Object.values(c).some(n => n > 0));
    const own = navigator.language.slice(0, 2).toLowerCase();
    if (empty) Object.assign(LANG, allFieldsIn(LANG_NAMES[own] ? own : 'en'));
    savePref('languages', JSON.stringify(LANG));
  } catch {}
}
