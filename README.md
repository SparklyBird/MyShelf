# 📚 MyShelf

[![CI](https://github.com/SparklyBird/MyShelf/actions/workflows/ci.yml/badge.svg)](https://github.com/SparklyBird/MyShelf/actions/workflows/ci.yml)

A personal tracker for **anime**, **manga / manhwa / manhua**, and **movies & series**, built with **Spring Boot** + **vanilla JS**.  
Track what you're watching or reading, finished, dropped, or plan to start — with posters, descriptions, genres, and episode or chapter counts pulled automatically.

![Java](https://img.shields.io/badge/Java-17-orange?style=flat-square)
![Spring Boot](https://img.shields.io/badge/Spring%20Boot-3.x-brightgreen?style=flat-square)
![H2](https://img.shields.io/badge/Database-H2-blue?style=flat-square)

---

## 📸 Screenshots

### **Main list view:**

<img width="600" alt="Main list view" src="https://github.com/user-attachments/assets/7ec5e30f-14c7-41b6-88f0-1ce027cffebe" />

### **Detail modal:**

<img width="350" alt="Detail modal" src="https://github.com/user-attachments/assets/5868ae78-da67-413f-b65a-0df22249bf9c" />

### **Edit modal with MAL search:**

<img width="450" alt="Edit modal" src="https://github.com/user-attachments/assets/7cf3e741-9f8f-45db-bd49-2fd63bbddd69" />

---

## ✨ Features

### Three trackers in one app

Click the logo to switch. Each tracker has its own lists, counts, and accent color.

| Tracker | What it holds | Tabs to start with | Info comes from |
|---------|---------------|-------|-----------------|
| 🎌 **Anime** | Anime series and movies | Watching, Will Watch, Finished, Favorite, Dropped | MyAnimeList, Shikimori, AniList |
| 📖 **Reading** | Manga, manhwa, manhua | Reading, Will Read, Finished, Axed, Dropped | AniList, MangaDex |
| 🎬 **Movies & Series** | Movies and TV series | Watching, Will Watch, Finished, Favorite, Dropped | TMDB *(free key needed)* |

### Auto-fill

- **Search and fill** — pick a search result to fill in the title, poster, genres, description, year, and episode or chapter count
- **Anime** — type a Russian title, routes through Shikimori → romaji → MyAnimeList; if Tenrai/MAL is unavailable, retries via AniList GraphQL
- **Reading** — searches AniList and MangaDex together, by English or original title
- **Movies & Series** — searches TMDB in any language
- **🌐 Languages** — titles, descriptions, and genres in English, Russian, Chinese, Japanese, or Korean, chosen separately for each tracker
- **⚡ Quick auto-fill** — one-click fill per card without opening any modal
- **🖼️ Poster picker** — hover a poster and press **＋** to see other posters for the title (MyAnimeList, AniList, MangaDex volume covers, TMDB); hover one to enlarge it, click to use it

### Organizing

- **Tabs like in a browser** — drag to reorder, right-click to rename, recolor, or remove, **+** to add your own (up to 20 in each tracker). Removing an added tab asks where its titles should go; the built-in ones can be renamed, but not removed
- **⭐ Favorite toggle** — add or remove a title from Favorites with one click in the detail modal. Anime and Movies & Series have it from the start; in Reading, add a tab named **Favorites** and the button appears
- **🪓 Axed list** — for manga and manhwa that were cancelled and won't continue (Reading)
- **🔞 18+ mark** — mark a title as 18+ in the detail modal, and hide marked titles with one button (Anime, Reading)
- **Type filter** — Manga / Manhwa / Manhua, or Movie / Series
- **Filters** — by genre, year range, and minimum rating
- **🔍 Grouped search** — search results organized by list with color-coded headers
- **📊 Rating sync** — ratings automatically sync between the main list and the Favorites entry
- **🗑️ Cascade delete** — removing a title from any list also removes its paired Favorites entry automatically
- **Duplicate protection** — prevents adding the same title twice within a tracker (with a Favorites exception)

### Import, export, and the rest

- **Bulk import** — paste a plain text list of titles, or import an existing CSV / JSON / XLSX / TXT backup
- **Export** — save the current tracker as Excel (XLSX), CSV, JSON, or TXT at any time. Added tabs are part of every export and come back with an import; JSON and CSV also survive renamed built-in tabs
- **Infinite scroll** — loads pages on demand, no pagination clicks
- **Remembers your tracker** — after a refresh, reopens the tracker you were in and keeps your Hide 18+ choice
- **⏻ Exit button** — gracefully shuts down the app from the browser, safely releasing the database file

---

## 🚀 Running Locally

### Prerequisites

- **Java 17+** — [Download](https://adoptium.net/)
- **Maven 3.8+** — [Download](https://maven.apache.org/download.cgi) *(or use the Maven wrapper if added)*

### Steps

```bash
# 1. Clone the repo
git clone https://github.com/SparklyBird/MyShelf.git
cd MyShelf

# 2. Build
mvn clean package -DskipTests

# 3. Run
java -jar target/anime-tracker-*.jar
```

Then open **http://localhost:8080** in your browser.

The H2 database is created automatically at `./data/animedb.mv.db` on first run — this file is gitignored (it's your personal data).

**Updating from an older version?** The database is upgraded automatically on the next start, and existing titles stay in the Anime tracker. A copy of the database is made first.

### Backups

The app copies the database to the `backups` folder before every start and after you press **Exit**. The file names say when and how many titles: `backup_2026-12-23_19-40-05_2968-titles.mv.db`. It keeps the newest 5, plus the last one of each day for 14 days.

It also refuses to run when titles disappear, for example after a backend change:

- **The list is empty, far shorter than last time, or its file is missing** — the app stops before it touches anything. Start it once with `--app.recovery=restore` to put the newest backup back, or with `--app.recovery=accept` if the list is right as it is.
- **Titles disappear while the app starts** (a wrong `ddl-auto`, a renamed table) — the app stops and puts the database back by itself.

With Maven, set the environment variable `APP_RECOVERY` to `restore` or `accept` for that one start. The reason for the last stop is in `backups/problem.txt`. To go back to an older backup, close the app and copy that file over `data/animedb.mv.db`. Uploaded posters are not part of the backups.

### Tests

`mvn verify` runs the unit tests. After that, `node .github/smoke-test.mjs` starts the built app in a temporary folder, adds titles, exports them, restarts it, and checks that nothing was lost. Then it empties the database in two ways and checks that the app stops and brings the titles back. Both run on Windows, Linux, and macOS on every push.

---

## 🔧 Configuration

All settings are in `src/main/resources/application.properties`. The defaults work out of the box.

| Property | Default | Description |
|----------|---------|-------------|
| `server.port` | `8080` | Port the app runs on |
| `app.upload-dir` | `./uploads` | Where uploaded poster images are stored |
| `app.backup-dir` | `./backups` | Where copies of the database are kept |
| `tmdb.api.key` | *(empty)* | Turns on search in Movies & Series |

### TMDB key (Movies & Series search)

Without a key everything else works, and movies can still be added by hand.

1. Create a free account at [themoviedb.org](https://www.themoviedb.org/) and request a key under **Settings → API** (free for non-commercial use).
2. Create the file `config/application.properties` in the folder you run the app from, with this line:

   ```properties
   tmdb.api.key=YOUR_KEY
   ```

3. Restart the app.

The `config` folder is gitignored, so the key never ends up in the repo. The `TMDB_API_KEY` environment variable works too.

---

## 🌐 Languages

Press **🌐** in the header to choose a language: **English, Russian, Chinese, Japanese, or Korean**. Everything can use the same one, or each tracker its own, separately for titles and descriptions. Genres and the filter panel have one setting for the whole app.

- **First start** — a new library starts in the language of the browser, or in English if that one is not supported. An existing library keeps the mixed setup it was made with: Russian titles for anime and movies, English titles for reading.
- **Original title** — always shown below the main one (Japanese romaji for anime), unless both are the same.
- **Titles and descriptions** are saved the way they were filled in, so a change applies to titles added after it.
- **Genres** switch everywhere at once. The database keeps one set of names, and exports use the chosen language. Imports understand all of them.
- **Descriptions** come from TMDB and MangaDex in the chosen language when they have one. Otherwise the English one is machine-translated.
- **Anime titles** — Russian from Shikimori and MyAnimeList, Japanese from MyAnimeList, Chinese and Korean from AniList. If none is found, the English title is machine-translated.
- **Reading titles** come from MangaDex and AniList. If there is none in the chosen language, the English title stays.

To add another language: page texts are in `lang.js`, genre names in `genres.json`, and the TMDB language code in `ScreenController.java`.

---

## 🛠️ Tech Stack

| Layer | Technology |
|-------|-----------|
| Language | Java 17 |
| Backend | Spring Boot 3, Spring Data JPA |
| Database | H2 (file-based, embedded) |
| Frontend | Vanilla JS, HTML5, CSS3 |
| APIs | Tenrai API (MAL wrapper), [Shikimori](https://shikimori.one/api/doc), [AniList GraphQL](https://anilist.gitbook.io/anilist-apiv2-docs/), [MangaDex](https://api.mangadex.org/docs/), [TMDB](https://developer.themoviedb.org/docs), Google Translate (free proxy) |
| Testing | JUnit 5, Mockito, MockMvc |
| Build | Maven |
| CI | GitHub Actions: Windows and Linux on Java 17 and 21, macOS on Java 21 |

---

## 📁 Project Structure

```
src/
├── main/
│   ├── java/com/animetracker/
│   │   ├── controller/       # REST endpoints (Anime, Tabs, Tenrai, Reading, Screen, System)
│   │   ├── service/          # Business logic
│   │   ├── repository/       # Spring Data JPA
│   │   ├── model/            # Titles, tabs, trackers
│   │   ├── dto/              # Request/Response DTOs
│   │   ├── mapper/           # Entity ↔ DTO conversion
│   │   ├── config/           # Serving uploaded images
│   │   └── init/             # Safe start, backups, database upgrade
│   └── resources/
│       ├── application.properties
│       └── static/           # Frontend (index.html, app.js, lang.js, tabs.js, posters.js, style.css, genres.json)
└── test/
    └── java/com/animetracker/
        ├── controller/       # MockMvc tests
        ├── init/             # Backup and recovery tests with real H2 files
        └── service/          # Mockito unit tests
```

---

## 🙏 Credits

This product uses the TMDB API but is not endorsed or certified by TMDB.

Anime data comes from MyAnimeList, Shikimori, and AniList. Manga, manhwa, and manhua data comes from AniList and MangaDex.

---

## 📝 License

Personal use only — see [LICENSE](LICENSE) for details.
