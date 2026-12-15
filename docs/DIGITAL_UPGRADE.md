# Maranatha Prayer House – Digital Church Platform Upgrade

This document lists the changes, database models, API endpoints, environment variables, integration setup, test results, and known limitations for the upgrade.

---

## 1. Modified and new source files

### Server (new)
| File | Purpose |
| --- | --- |
| `server/src/services/bible.js` | Digital Bible service. Fetches real chapters from the Midvash Bible API, caches them in MongoDB, compares translations, searches cached verses, builds the daily verse schedule and runs the background import job. |
| `server/src/services/youtube.js` | Official YouTube channel integration. Uses the YouTube Data API v3 when `YOUTUBE_API_KEY` is set, otherwise the public channel RSS feed. Upserts by video ID, classifies categories, keeps admin category choices. |
| `server/src/services/songs.js` | Songbook service. Imports authorised JSON exports and syncs from `SONGS_API_URL` when the Songs owner provides an API. |
| `server/src/routes-digital.js` | Public, member and admin routes for the Bible, daily verse, videos, songs, poster studio, poster backgrounds and integration status. Starts background sync jobs. |

### Server (modified)
| File | Change |
| --- | --- |
| `server/src/models/index.js` | Added models: `BibleTranslation`, `BibleBook`, `BibleChapter`, `BibleVerse`, `DailyVerseSchedule`, `PosterBackground`, `BiblePosterDesign`, `YouTubeVideo`, `SongCategory`, `Song`, `IntegrationSetting`, `SyncLog`. Added member preferences: `language`, `favouriteVerses`, `readingHistory`, `readingProgress`, `favouriteSongs`, `recentSongs`. |
| `server/server.js` | Registers `digitalRoutes`, rate limits for Bible and Studio routes, new sitemap URLs, starts integration jobs after the database is ready. |
| `server/src/routes-themes.js` | `/api/public/splash` now returns the uploaded church logo for the intro. |

### Client (new)
| File | Purpose |
| --- | --- |
| `client/src/pages/DigitalPages.jsx` | `DigitalBible`, `Videos` and `Songbook` pages. |
| `client/src/pages/VerseStudioPage.jsx` | Bible Verse Studio: Canvas editor, verse loading, background library, two/three-language text, drag to move text/logo, overlays, decorations, PNG/JPG export, 2× HD, saved designs. |
| `client/src/components/DailyVerseSection.jsx` | Homepage Daily Bible Verse section with language-aware text, share, image download and “View in Bible”. |
| `client/src/lib/poster.js` | Shared Canvas helpers (fonts, wrapping, cover drawing, logo mark, export). |
| `client/src/admin/AdminIntegrationsPage.jsx` | Integration status, manual sync, YouTube channel and categories, Bible settings/import progress, Songs import, sync log. |
| `client/src/admin/AdminDailyVersePage.jsx` | Daily verse schedule: create/edit by date, preview three translations, featured/published toggles, delete. |
| `client/src/admin/AdminBackgroundsPage.jsx` | Built-in background list, upload/enable/delete custom poster backgrounds. |
| `client/public/backgrounds/*.svg` | 12 built-in poster backgrounds (nature, mountains, sunrise, clouds, cross, bible, worship, ocean, flowers, gradient, christmas, easter). |
| `docs/DIGITAL_UPGRADE.md` | This document. |

### Client (modified)
- `client/src/main.jsx`: routes `/digital-bible`, `/verse-studio`, `/songbook`, `/videos`.
- `client/src/components/PublicLayout.jsx`: header redesigned (logo, aligned main links, search, language selector, Theme Studio, light/dark toggle, profile, Prayer Request button, mobile menu); footer links to YouTube and MPH Songs.
- `client/src/components/Intro.jsx`: shows the uploaded logo in the splash screen.
- `client/src/pages/Home.jsx`: adds the Daily Bible Verse section after the first homepage section.
- `client/src/pages/MemberPages.jsx`: uploaded logo on auth screens and member card.
- `client/src/admin/AdminAuth.jsx`, `client/src/admin/AdminShell.jsx`: uploaded logo.
- `client/src/admin/AdminApp.jsx`, `client/src/admin/AdminShell.jsx`: routes and sidebar items for Daily Bible Verse, Integrations, Poster Backgrounds.
- `client/src/components/Icon.jsx`: added icons used by the new pages.
- `client/src/i18n/messages/{en,te,hi}.js`: all new interface strings in English, Telugu and Hindi.
- `.env.example`: new environment variables.

---

## 2. Database and migrations

MongoDB (Mongoose) creates collections and indexes automatically on first use. No SQL migration tool is used.

New collections and indexes:

| Collection | Key index |
| --- | --- |
| `bibletranslations` | `code` unique |
| `biblebooks` | `slug` unique |
| `biblechapters` | `(translation, book, chapter)` unique |
| `bibleverses` | `(translation, book, chapter, verse)` unique; text index on `text` |
| `dailyverseschedules` | `dateKey` unique; `(published, dateKey)`; `(featured, dateKey)` |
| `posterbackgrounds` | `(enabled, category, order)` |
| `bibleposterdesigns` | `(owner, updatedAt)` |
| `youtubevideos` | `videoId` unique; `(publishedAt)`; `(category, publishedAt)` |
| `songcategories` | `key` unique |
| `songs` | `sourceId` unique; `(category, language, active)` |
| `integrationsettings` | `key` unique |
| `synclogs` | `(integration, createdAt)`; TTL 90 days |

Member preferences are stored inside the existing `members` document (`preferences.*`), so no member migration is needed. Existing documents keep working with schema defaults.

> Note: `songs` deliberately has no text index. MongoDB treats a field named `language` as the text-search language override, which rejects values like `te`. Song search uses case-insensitive regex queries.

---

## 3. API documentation

All routes are under `/api`. JSON in and out. Admin routes need a staff Bearer token (`protect`); member routes need a member Bearer token (`protectMember`). Errors return `{ "message": "…" }`.

### Public

| Method | Path | Description |
| --- | --- | --- |
| GET | `/public/bible/translations` | Enabled translations (English WEB, Telugu IRV, Hindi IRV). |
| GET | `/public/bible/books` | 66 books with testament, category and chapter count. |
| GET | `/public/bible/chapter/:translation/:book/:chapter` | One chapter (`translation` = `en`, `te`, `hi`). Fetches from the real source on first use and caches it. `?refresh=1` replaces the cache. |
| GET | `/public/bible/compare?book=&chapter=&verse=&langs=en,te,hi` | The same verse in the requested languages. Missing translations are reported as errors, never invented. |
| GET | `/public/bible/search?q=&lang=&limit=` | Keyword search over cached/indexed verses. |
| GET | `/public/daily-verse?lang=` | Today's verse for the church timezone (default `Asia/Kolkata`), in the requested language, plus all three translations, logo and fallback background. |
| GET | `/public/videos?category=&search=&page=&limit=` | Synced YouTube uploads with categories. |
| GET | `/public/videos/:videoId` | One video with description. |
| GET | `/public/songs?search=&category=&language=&page=&limit=` | Active songs (title, number, category, language). |
| GET | `/public/songs/:id` | One song with lyrics (`_id` or `sourceId`). |
| GET | `/public/studio/backgrounds` | Built-in and uploaded backgrounds, categories, poster formats. |
| GET | `/public/integrations` | Non-secret connection status of YouTube, Bible and Songs. |

### Member (`/api/member/*`, member token)

| Method | Path | Description |
| --- | --- | --- |
| GET | `/member/bible/library` | Favourite verses, reading history, reading progress, favourite/recent songs. |
| POST | `/member/bible/favourite` | Toggle a favourite verse: `{ reference: "john:3:16" }`. |
| POST | `/member/bible/reading` | Save reading history/progress: `{ book, chapter, verse? }`. |
| POST | `/member/songs/:id/favourite` | Toggle a favourite song. |
| POST | `/member/songs/:id/recent` | Mark a song as recently read. |
| GET | `/member/studio/designs` | Saved poster designs (max 100 per member). |
| POST | `/member/studio/designs` | Create a design: `{ name, format, data, thumbnail }`. |
| PATCH | `/member/studio/designs/:id` | Update own design. |
| DELETE | `/member/studio/designs/:id` | Delete own design. |
| POST | `/member/studio/upload` | Upload a poster background image (JPG/PNG/WebP, multipart `file`). Uses Cloudinary in production. |

### Admin (`/api/admin/*`, staff token)

| Method | Path | Role | Description |
| --- | --- | --- | --- |
| GET | `/admin/integrations` | staff | Full status, counts, categories, translations, recent logs. |
| GET | `/admin/integrations/logs?integration=` | staff | Sync log history. |
| POST | `/admin/integrations/youtube/sync` | admin/editor | Sync now (Data API v3 or RSS). |
| PUT | `/admin/integrations/youtube` | admin | Set `channelId`, `handle`, `enabled`. |
| PATCH | `/admin/integrations/videos/:id` | admin/editor | Set video `category` (kept on future syncs). |
| POST | `/admin/integrations/songs/import` | admin/editor | Import `{ songs: [ … ] }` from an authorised export. |
| POST | `/admin/integrations/songs/sync` | admin/editor | Sync from `SONGS_API_URL` when configured. |
| PUT | `/admin/integrations/songs` | admin | Enable/disable the Songs integration. |
| PUT | `/admin/integrations/bible` | admin | Set church `timezone` and `autoDaily`. |
| POST | `/admin/integrations/bible/import` | admin/editor | Start background import: `{ scope: "new" }` (New Testament) or `"all"`. Returns `202`. |
| GET | `/admin/integrations/bible/status` | staff | Import progress, chapter/verse counts. |
| GET | `/admin/integrations/bible/preview?book=&chapter=&verse=` | admin/editor | Preview the verse in English, Telugu and Hindi. |
| POST | `/admin/integrations/bible/chapter/refresh` | admin/editor | Force refresh one cached chapter. |
| GET | `/admin/daily-verses?from=&to=` | staff | Schedule list, today's date in church timezone, auto setting. |
| POST | `/admin/daily-verses` | admin/editor | Create/replace a date: `{ dateKey, book, chapter, verse, note:{en,te,hi}, background, featured, published }`. Text is loaded from the Bible source. |
| PATCH | `/admin/daily-verses/:id` | admin/editor | Toggle `featured`/`published`, edit `note`, `background`, `displayReference`. |
| DELETE | `/admin/daily-verses/:id` | admin/editor | Delete a scheduled verse. |
| GET | `/admin/studio/backgrounds` | staff | Built-in and custom backgrounds. |
| POST | `/admin/studio/backgrounds` | admin/editor | Upload a background (multipart `file`, `title`, `category`). |
| PATCH | `/admin/studio/backgrounds/:id` | admin/editor | Edit title/category/order/enabled. |
| DELETE | `/admin/studio/backgrounds/:id` | admin/editor | Delete a custom background. |

Existing endpoints are unchanged.

---

## 4. Environment variables

New variables (also in `.env.example`):

| Variable | Required | Purpose |
| --- | --- | --- |
| `YOUTUBE_CHANNEL_ID` | no | Channel ID for @mphsubhashnagar5999. Default: `UC3AhNqHSm2MvBymaxbyvVKg`. |
| `YOUTUBE_API_KEY` | no | YouTube Data API v3 key. Without it, the public RSS feed is used (latest 15 uploads, no duration). |
| `BIBLE_API_BASE` | no | Midvash API base. Default: `https://api.midvash.com/v1`. |
| `SONGS_SOURCE_URL` | no | Public Songs app link. Default: `https://mph-songs.vercel.app/`. |
| `SONGS_API_URL` | no | Authorised Songs API endpoint (JSON list) when the owner provides it. |
| `SONGS_API_TOKEN` | no | Bearer token for `SONGS_API_URL`. Server-side only. |

Existing variables used by these features: `MONGODB_URI`, `JWT_SECRET`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `CORS_ORIGIN`, `CLIENT_URL`, `PUBLIC_SITE_URL`, `GOOGLE_CLIENT_ID`.

Never add server secrets to `client/` or to `VITE_*` variables.

---

## 5. YouTube API setup

The handle `@mphsubhashnagar5999` was resolved to channel ID **`UC3AhNqHSm2MvBymaxbyvVKg`**.

The integration works without a key through YouTube's public channel RSS feed. For descriptions, duration and more than 15 uploads:

1. Open Google Cloud Console → **APIs & Services → Library** → enable **YouTube Data API v3**.
2. **Credentials → Create credentials → API key**. Restrict it to YouTube Data API v3 and to your server (IP restriction) if you have a fixed address.
3. Set `YOUTUBE_API_KEY` on Render (and optionally `YOUTUBE_CHANNEL_ID=UC3AhNqHSm2MvBymaxbyvVKg`).
4. Restart the service. Open **Admin → Integrations → YouTube → Sync now**. The status should read `connected`.
5. Sync runs automatically at server start and every 30 minutes. Duplicate video IDs are updated, not inserted twice. Admin category choices are preserved.

Limits: the RSS fallback returns the latest 15 uploads and no durations. YouTube Data API has a daily quota; sync falls back to RSS when the API fails.

---

## 6. Bible source integration

### What was provided
No Bible APK files are present in the repository or workspace. Android APK files cannot be executed inside a website, and their contents cannot be extracted without checking the licence.

### What is connected now (real source)
The **Midvash free Bible API** (`https://api.midvash.com/v1`, no key) is connected:

| Language | Translation | Version slug | Licence |
| --- | --- | --- | --- |
| English | World English Bible (WEB) | `web` | Public Domain (CC0) |
| Telugu | Indian Revised Version (IRV) Telugu 2019 | `irv-te` | CC BY-SA 4.0 (© Bridge Connectivity Solutions, source eBible.org) |
| Hindi | Indian Revised Version (IRV) Hindi 2019 | `irv-hi` | CC BY-SA 4.0 (© Bridge Connectivity Solutions, source eBible.org) |

Copyright and licence text is stored in `bibletranslations` and shown on the Bible page and in the Studio compare panel. Verse text is always fetched from this source; the server never generates or machine-translates Bible text.

### How it works
- **Reading:** opening a chapter fetches it from Midvash (or reads the MongoDB cache), then indexes its verses in `bibleverses`.
- **Compare:** fetches each language's chapter and picks the same book/chapter/verse number. A missing verse in one language shows an error for that language only.
- **Search:** searches indexed verses in the chosen language. Reading a chapter indexes it automatically. To index the whole Bible for full search, use **Admin → Integrations → Digital Bible → Import whole Bible** (background job, 3 languages × 1,189 chapters). The New Testament import is faster.
- **Daily verse:** uses the configured timezone (default `Asia/Kolkata`), picks deterministically by date from a fixed pool of references, loads real text for all three languages, and stores one row per date in `dailyverseschedules`. All users see the same verse for a date. Admin-scheduled or featured rows override automatic selection. If the source is unreachable, the old `Verse` collection is used as fallback.

### If you want the APK text instead
Provide a licensed export (SQLite database, JSON, XML or USFM) from the APK publisher or a written licence that permits website use. Importing an APK's private database into the site without that permission is not done. Once a licensed export is available, it can be loaded into the same `biblechapters`/`bibleverses` collections without changing the website.

---

## 7. Songs integration

Source: `https://mph-songs.vercel.app/`.

The public source app was inspected. Its page shows “0 songs found” and stores songs in the browser (`localStorage`). It exposes no public API or server database endpoint. No private data was scraped and no access controls were bypassed.

What is implemented:
- Full Songbook pages: search by title, number or lyrics; category filters (Songs, Choir Practice, Good Friday/GF, Christmas Songs, Church Youth, Sunday School); language filter; favourites and recent songs for signed-in members; copy, share, print; mobile-friendly reading.
- **Admin → Integrations → MPH Songbook** accepts an authorised JSON export (paste or upload via text). Fields: `title`, `number`, `lyrics`, `language` (`en`/`te`/`hi`), `category`, optional `id`/`sourceId`, `updatedAt`.
- If the Songs owner provides an authorised API returning a JSON array (or `{ songs: [...] }`), set `SONGS_API_URL` and `SONGS_API_TOKEN` on the server. **Sync from API** imports and updates songs and de-duplicates by `sourceId`. Songs missing from a later sync can be marked inactive through the API flow.

This part stays **not connected** until an authorised API/export is supplied. The public page shows an honest empty state, not dummy songs.

---

## 8. Deployment instructions

1. Ensure the Render service has `MONGODB_URI`, `JWT_SECRET`, `CORS_ORIGIN`, `CLIENT_URL`, Cloudinary credentials, `GOOGLE_CLIENT_ID` (existing).
2. Add the new optional variables you want to use: `YOUTUBE_API_KEY`, `YOUTUBE_CHANNEL_ID`, `BIBLE_API_BASE`, `SONGS_API_URL`, `SONGS_API_TOKEN`.
3. Deploy `main` (Render auto-deploy or manual). The client is built from the repo.
4. After deploy:
   - `GET /api/public/bible/books` → 66 books.
   - `GET /api/public/bible/chapter/te/john/3` → Telugu text.
   - `GET /api/public/daily-verse?lang=te` → today's verse.
   - `GET /api/public/videos` → 15 videos (after startup sync, about 5 s).
   - Open **Admin → Integrations** and check statuses. Press **Sync now** for YouTube.
   - Run **Import New Testament** (or **Import whole Bible**) for full-text search. Progress is shown in the card.
   - Upload the official logo in **Admin → Settings → Branding** (header, footer, auth screens, splash, member card, admin, Studio and downloaded posters use it).
   - Upload the official intro GIF/video and set the splash options in **Admin → Theme Manager**.
   - Import songs in **Admin → Integrations → MPH Songbook** when the authorised export is available.
5. MongoDB indexes build automatically. No manual migration is needed for a fresh database.

No changes were pushed or deployed by this work.

---

## 9. Testing report

Tests were run on 15 December 2026 against the local API (port 5001, local `grace_church_demo` database) and the local client build.

### Passed
| Check | Result |
| --- | --- |
| `npm run build` in `client/` | Passed (Vite build, 2777 modules). |
| `node --check` on new/modified server files | Passed. |
| Bible books | 66 books returned from Midvash. |
| Telugu, Hindi, English chapter load | John 3 returned real text in all three languages; cached in MongoDB. |
| Verse compare | John 3:16 returned WEB, IRV-TE and IRV-HI; Psalms 23:1 returned all three; `displayReference` fixed to “Psalms 23:1”. |
| Telugu keyword search | `ప్రేమించాడు` returned యోహాను 3:16 after 90 verses were indexed. |
| Daily verse | Returned Matthew 11:28 on 2026-12-15 for `Asia/Kolkata` in English, Telugu and Hindi with the same reference. |
| Admin daily verse preview | Psalms 23:1 preview returned all three translations. |
| Admin schedule create/list/delete | Created 2026-12-25 (Isaiah 9:6, note in three languages, featured); listed; deleted (test row removed). |
| YouTube sync | Startup RSS sync stored 15 real videos from channel `UC3AhNqHSm2MvBymaxbyvVKg`; status `connected`. |
| Songs import/search/detail | Imported a test song with Telugu lyrics; search by number and lyrics detail worked; test song removed. |
| Member Bible library | Favourite toggle, reading history/progress saved and returned. |
| Poster design API | Create, list and delete own design worked (test data removed). |
| Public studio backgrounds | 12 built-in SVG backgrounds returned. |
| SPA routes | `/digital-bible` returned 200 (served from built client). |
| Browser: Digital Bible (Telugu) | Title, headings and book name localized ("యోహాను 3"); 36 Telugu verses rendered; language selector and header visible; no header overflow at 1366 px. |
| Browser: Verse Studio | Canvas created at 1080×1350; daily verse and background drawn; background library and language tabs shown; no console errors. |
| Browser: Videos | 15 real video cards loaded from synced YouTube data. |
| Browser: Home (Hindi) | Daily verse shown in Hindi (मत्ती 11:28) with translated buttons; `html lang=hi`; hreflang en/te/hi/x-default present. |
| Fixes found by testing | Kept `?lang=` when moving between books/chapters; localized book names; removed doubled quotes around verses; translated video category labels. |

### Not tested (see limitations)
- Canvas drag interactions and the downloaded PNG/JPG files (including Telugu/Hindi text in exported images).
- Admin pages in a browser after sign-in; the admin API routes were tested with a staff token.
- Header layout on every screen width (checked at 550 px and 1366 px only).
- Running the full background Bible import (the job and progress reporting are implemented, not executed for all 1,189 chapters here).
- YouTube Data API v3 path with a real key (RSS path was tested).
- Songs external API sync (no authorised URL exists yet).
- Google sign-in (existing feature, no Google test account used).
- Production deploy on Render/Vercel and the production MongoDB Atlas database.

---

## 10. Known limitations and pending integrations

1. **Official logo not received.** The site uses the uploaded logo from Admin → Settings → Branding wherever a logo is needed. Until it is uploaded, a gold cross fallback is shown. Favicon uses the existing `/favicon.svg` unless a favicon is uploaded.
2. **Intro video/GIF not received.** The existing splash screen (image/GIF/video upload, 3D push-in, particles, skip, replay, reduced-motion, fallback) is preserved and now shows the uploaded logo. Upload the official media in Admin → Theme Manager.
3. **Bible APK files not received.** The Digital Bible uses the licensed real Midvash API (WEB, IRV Telugu, IRV Hindi). See section 6.
4. **Songs app has no API.** Songbook UI, storage, search, favourites and JSON import are ready; live sync waits for an authorised API/export. See section 7.
5. **Full Bible text search needs import.** Reading works on demand; keyword search only covers indexed verses until the admin runs the Bible import.
6. **Admin screens are mostly English.** The public website, member auth screens and new integrations admin pages follow the existing staff UI. The new public pages and messages are translated in English, Telugu and Hindi.
6a. **Admin-managed church content is still single-language.** Events, sermons, ministries and homepage section text come from the existing database fields, so they show the stored language on all three interface languages. The Bible, daily verse (note per language), songbook (`language` field) and interface text support multiple languages. Adding per-language fields for events and sermons needs an admin editing UI and a content review; it is not auto-translated.
7. **Server messages stay English.** API validation and error messages are not translated.
8. **Cloudinary CORS for poster export.** Built-in backgrounds and uploaded logos are drawn on Canvas. Cross-origin images are requested with `crossorigin="anonymous"`. If a custom image host blocks CORS, the browser blocks PNG/JPG export for that image; use the built-in backgrounds or upload through the studio (Cloudinary/local upload).
9. **YouTube RSS limit.** Without `YOUTUBE_API_KEY`, only the latest 15 uploads are available and durations are empty. YouTube does not offer a public push feed for new uploads without PubSubHubbub setup; this implementation uses scheduled sync (every 30 minutes) and start-up sync as the supported method.
10. **Daily verse cache.** Automatic daily rows are created when first requested for a date (or at server start). If the Bible API is down at that moment, the homepage falls back to the existing `Verse` collection for that language until the next request succeeds.
