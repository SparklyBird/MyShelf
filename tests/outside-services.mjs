// Small copies of MyAnimeList, Shikimori, AniList, MangaDex, MangaBaka, TMDB, and Google Translate, with the answers in their real format.
import { createServer } from 'node:http';

export const PICTURE = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

const ANIME = [   // id on MyAnimeList and Shikimori, id on AniList
  { mal: 16498, ani: 9001, title: 'Shingeki no Kyojin', english: 'Attack on Titan', japanese: '進撃の巨人', russian: 'Атака титанов', year: 2013, episodes: 25, genres: ['Action', 'Drama'], score: 8.5 },
  { mal: 25777, ani: 9002, title: 'Shingeki no Kyojin Season 2', english: 'Attack on Titan Season 2', japanese: '進撃の巨人 Season 2', russian: 'Атака титанов 2', year: 2017, episodes: 12, genres: ['Action'], score: 8.4 },
  { mal: 52991, ani: 9003, title: 'Sousou no Frieren', english: "Frieren: Beyond Journey's End", japanese: '葬送のフリーレン', russian: 'Провожающая в последний путь Фрирен', year: 2023, episodes: 28, genres: ['Adventure', 'Fantasy'], score: 9.2,
    synonyms: ['장송의 프리렌', '葬送的芙莉莲'] },
  { mal: 31964, ani: 9005, title: 'Boku no Hero Academia', english: 'My Hero Academia', japanese: '僕のヒーローアカデミア', russian: 'Моя геройская академия', year: 2016, episodes: 13,
    genres: ['Action'], themes: ['School', 'Super Power'], demographics: ['Shounen'], score: 7.8 },
  { mal: 9003, ani: 9004, title: 'Some Other Show', english: 'Some Other Show', japanese: '別の番組', russian: 'Совсем другое', year: 1999, episodes: 1, genres: ['Horror'], score: 5 },   // its MyAnimeList id is Frieren's id on AniList
];
export const BOOKS = [
  { ani: 105398, mal: 121496, dex: '32d76d19-8a05-4db0-9fc2-e0b0648fe9d0', english: 'Solo Leveling', romaji: 'Na Honjaman Level Up', native: '나 혼자만 레벨업', russian: 'Поднятие уровня в одиночку',
    country: 'KR', lang: 'ko', year: 2018, chapters: 201, genres: ['Action', 'Fantasy'], adult: false, synonyms: ['Only I Level Up'] },
  { ani: 30002, mal: 2, dex: '801513ba-a712-498c-8f57-cae55b38cc92', english: 'Berserk', romaji: 'Berserk', native: 'ベルセルク', russian: 'Берсерк',
    country: 'JP', lang: 'ja', year: 1989, chapters: null, genres: ['Action', 'Horror'], adult: false },
  { dex: 'a1b2c3d4-0000-4000-8000-000000000001', english: 'Night Shift Stories', romaji: 'Yagan Geunmu', native: '야간 근무', russian: 'Ночная смена', country: 'KR', lang: 'ko', year: 2021, chapters: 40, genres: ['Romance'], adult: true },
  { ani: 111000, dex: 'a1b2c3d4-0000-4000-8000-000000000002', english: 'Under One Roof', romaji: 'Under One Roof', native: 'ひとつ屋根', russian: 'Под одной крышей', country: 'JP', lang: 'ja', year: 2010, chapters: 11, genres: ['Romance'], adult: false },
];
const SCREEN = [
  { id: 1396, type: 'tv', ru: 'Во все тяжкие', en: 'Breaking Bad', original: 'Breaking Bad', date: '2008-01-20', genres: [18, 80], episodes: 62 },
  { id: 289, type: 'movie', ru: 'Касабланка', en: 'Casablanca', original: 'Casablanca', date: '1942-11-26', genres: [18, 10749] },
  { id: 438631, type: 'movie', ru: 'Дюна', en: 'Dune', original: 'Dune', date: '2021-09-15', genres: [878, 12] },
  { id: 841, type: 'movie', ru: 'Дюна', en: 'Dune', original: 'Dune', date: '1984-12-14', genres: [878] },
  { id: 303857, type: 'movie', ru: 'Атака титанов', en: 'Attack on Titan', original: '進撃の巨人', date: '2015-08-01', genres: [28] },   // with actors
  { id: 1429, type: 'tv', ru: 'Атака титанов', en: 'Attack on Titan', original: '進撃の巨人', date: '2013-04-07', genres: [16, 10759], episodes: 25 },
];
const COVERS = [   // on MangaBaka, by the id on AniList
  { id: 501, ani: 105398, title: 'Solo Leveling', native: '나 혼자만 레벨업', other: ['Only I Level Up', 'I Alone Got Stronger'],
    images: ['season/1/ko', 'season/1/en', 'volume/1/ja', 'volume/1/de', 'volume_back/1/ko', 'banner/1/en'] },
  { id: 502, title: 'Hidden Gem', native: '숨은 보석', other: ['Sumeun Boseok'], images: ['season/2/en'] },   // no other site has this one
];

const bakaImage = name => ({ raw: { url: image(`baka ${name}`), width: 690 }, x250: { x1: image(`baka ${name} small`) } });
const bakaSeries = c => ({ id: c.id, title: c.title, native_title: c.native, romanized_title: null, secondary_titles: { en: c.other.map(title => ({ type: 'alternative', title, note: null })) },
  cover: bakaImage(`${c.id}/${c.images[0]}`), source: { anilist: { id: c.ani || null }, my_anime_list: { id: null } } });
const has = (query, ...names) => names.some(n => n && (n.toLowerCase().includes(query.toLowerCase()) || query.toLowerCase().includes(n.toLowerCase())));
const image = name => `https://images.example/${encodeURIComponent(name)}.jpg`;

const mal = a => ({ mal_id: a.mal, title: a.title, title_english: a.english, title_japanese: a.japanese, titles: [{ type: 'Default', title: a.title }], title_synonyms: [], year: a.year,
  episodes: a.episodes, score: a.score, synopsis: `Story of ${a.english}. [Written by MAL Rewrite]`, genres: a.genres.map(name => ({ name })),
  themes: (a.themes || []).map(name => ({ name })), demographics: (a.demographics || []).map(name => ({ name })), images: { jpg: { image_url: image(a.title), large_image_url: image(`${a.title} large`) } } });
const aniAnime = a => ({ id: a.ani, idMal: a.mal, title: { english: a.english, romaji: a.title, native: a.japanese }, synonyms: a.synonyms || [], countryOfOrigin: 'JP', episodes: a.episodes, seasonYear: a.year,
  averageScore: a.score * 10, description: `<b>Story</b> of ${a.english}.`, genres: a.genres, coverImage: { large: image(`${a.title} anilist`), extraLarge: image(`${a.title} anilist large`) } });
const aniBook = b => ({ id: b.ani, idMal: b.mal, title: { english: b.english, romaji: b.romaji, native: b.native }, synonyms: b.synonyms || [], countryOfOrigin: b.country, status: b.chapters ? 'FINISHED' : 'RELEASING', chapters: b.chapters, startDate: { year: b.year },
  description: `Story of ${b.english}.<br>Second line`, genres: b.genres, isAdult: b.adult, coverImage: { large: image(`${b.english} anilist`), extraLarge: image(`${b.english} anilist large`) } });
const dexBook = b => ({ id: b.dex, attributes: { title: { en: b.english }, altTitles: [{ [b.lang]: b.native }, { [`${b.lang}-ro`]: b.romaji }, { ru: b.russian }], originalLanguage: b.lang, year: b.year, lastChapter: String(b.chapters || ''), status: b.chapters ? 'completed' : 'ongoing',
  contentRating: b.adult ? 'pornographic' : 'safe', description: { en: `MangaDex about ${b.english}.` }, tags: b.genres.map(en => ({ attributes: { group: 'genre', name: { en } } })) },
  relationships: [{ type: 'cover_art', attributes: { fileName: 'cover.jpg' } }] });
const tmdb = (m, lang) => ({ id: m.id, media_type: m.type, [m.type === 'tv' ? 'name' : 'title']: lang.startsWith('ru') ? m.ru : m.en, [m.type === 'tv' ? 'original_name' : 'original_title']: m.original, original_language: 'en',
  [m.type === 'tv' ? 'first_air_date' : 'release_date']: m.date, genre_ids: m.genres, overview: lang.startsWith('ru') ? `Описание: ${m.ru}` : `About ${m.en}`, poster_path: `/${m.id}.jpg` });

export class OutsideServices {
  async start() {
    this.server = createServer((req, res) => this.answer(req, res));
    await new Promise(done => this.server.listen(0, '127.0.0.1', done));
    this.url = `http://127.0.0.1:${this.server.address().port}`;
    this.reset();
    return this;
  }
  stop() { this.server.close(); this.server.closeAllConnections(); }

  /** down: names of services that fail. slow: service name → milliseconds. searches: everything that was asked. */
  reset() { this.down = new Set(); this.slow = {}; this.searches = []; }

  async answer(req, res) {
    let body = '';
    for await (const chunk of req) body += chunk;
    const url = new URL(req.url, this.url), [, service, ...rest] = url.pathname.split('/'), path = rest.join('/'), q = name => url.searchParams.get(name) || '';
    const data = this.find(service, path, q, body && JSON.parse(body));
    await new Promise(done => setTimeout(done, this.slow[service] || 0));
    if (this.down.has(service) || data === undefined) { res.writeHead(this.down.has(service) ? 500 : 404).end('error'); return; }
    if (Buffer.isBuffer(data)) res.writeHead(200, { 'Content-Type': 'image/png' }).end(data);
    else res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(data));
  }

  find(service, path, q, body) {
    const search = text => { this.searches.push(`${service}: ${text}`); return text; };
    const [kind, id, part] = path.split('/');
    switch (service) {
      case 'tenrai':
        if (part === 'pictures') return { data: [1, 2].map(n => ({ jpg: { image_url: image(`mal ${id} small ${n}`), large_image_url: image(`mal ${id} ${n}`) } })) };
        if (id) { const found = ANIME.find(a => a.mal === +id); return found && { data: mal(found) }; }
        search(q('q'));
        return { data: ANIME.filter(a => has(q('q'), a.title, a.english)).map(mal).reverse() };   // the best match does not come first
      case 'shikimori': search(q('search')); return ANIME.filter(a => has(q('search'), a.russian)).map(a => ({ id: a.mal, name: a.title, russian: a.russian }));
      case 'anilist': {
        const text = search(body.variables.search);
        const media = body.query.includes('type: MANGA') ? BOOKS.filter(b => b.ani && has(text, b.english, b.romaji, b.native, ...(b.synonyms || []))).map(aniBook) : ANIME.filter(a => has(text, a.title, a.english)).map(aniAnime);
        return { data: { Page: { media } } };
      }
      case 'google-translate': return [[[`[${q('tl')}] ${q('q')}`, q('q')]]];
      case 'mangadex':
        if (kind === 'cover') return { data: [1, 2, 3].map(volume => ({ attributes: { volume: String(volume), locale: 'ja', fileName: `vol${volume}.jpg` } })) };
        search(q('title'));
        return { data: BOOKS.filter(b => has(q('title'), b.english, b.romaji, b.native, b.russian)).map(dexBook) };
      case 'mangadex-covers': return PICTURE;
      case 'mangabaka': {
        if (kind === 'source') { const found = COVERS.find(c => id === 'anilist' && c.ani === +part); return found && { data: { series: [bakaSeries(found)] } }; }
        if (id === 'search') { search(q('q')); return { data: COVERS.filter(c => has(q('q'), c.title, c.native, ...c.other)).map(bakaSeries) }; }
        return { data: COVERS.find(c => c.id === +id).images.map(i => i.split('/')).filter(([type]) => type === q('type'))
          .map(([type, index, language]) => ({ type, index, language, image: bakaImage(`${id}/${type}/${index}/${language}`) })) };
      }
      case 'tmdb': {
        if (kind === 'search') { search(q('query')); return { results: SCREEN.filter(m => has(q('query'), m.ru, m.en, m.original)).map(m => tmdb(m, q('language'))) }; }
        const found = SCREEN.find(m => m.type === kind && m.id === +id);
        if (part === 'images') return { posters: ['ru', 'en', null].map(l => ({ iso_639_1: l, file_path: `/${id}-${l}.jpg` })) };
        return found && { ...tmdb(found, q('language')), number_of_episodes: found.episodes };
      }
    }
  }
}
