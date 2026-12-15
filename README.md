# Grace Community Church — Premium Church Website & Admin CMS

A complete database-driven church website with a cinematic public experience and a full admin content management system. All site content, branding, themes, homepage sections, media and submissions are stored in MongoDB and managed from the admin panel.

## What is included

### Digital church modules (new)
- **Digital Bible** (`/digital-bible`): English (WEB), Telugu (IRV) and Hindi (IRV) from a real licensed API, 66 books, chapter navigation, verse compare across all three languages, keyword search, favourites, reading history/progress, text size and reading modes.
- **Daily Bible Verse** on the homepage: one verse per date in the church timezone (`Asia/Kolkata`), language-aware text, share, PNG image download, “View in Bible”.
- **Bible Verse Studio** (`/verse-studio`): Canvas poster editor with built-in and uploaded backgrounds, two/three-language text, drag positioning, fonts, colours, shadow, overlay, brightness, decorations, logo and PNG/JPG export (2× HD), saved member designs.
- **Sermons & Videos** (`/videos`): official YouTube channel `@mphsubhashnagar5999` synced automatically, categories, search, in-site player.
- **MPH Digital Songbook** (`/songbook`): search by title, number or lyrics, categories, language filter, favourites, recent songs, copy/share/print, authorised JSON import.
- **Admin**: Daily Bible Verse schedule, Integrations status and sync page, Poster Backgrounds, logo on admin/member screens and splash.

See [`docs/DIGITAL_UPGRADE.md`](docs/DIGITAL_UPGRADE.md) for API documentation, environment variables, integration setup, testing report and pending items.

### Public website
- Cinematic splash intro with the admin-uploaded GIF, image or MP4/WebM, subtle 3D push-in, skip, replay, once-per-session playback, reduced-motion support and a media-failure fallback.
- **Theme Studio** (`/theme-studio`): 13 designed themes plus seasonal themes, live preview, apply, favourites, recently used, custom theme creator, and safe import from JSON, CSS or an image palette. Each member keeps their own themes and active theme.
- Dynamic homepage sections: hero, about, services, events, sermons, ministries, gallery, Bible verse, prayer, contact, testimonials, pastors, calls to action, custom text/image/video.
- Dedicated pages for About, Services, Events, Sermons, Ministries, Gallery, Prayer, Giving, Bible Assistant, Contact and custom database-driven pages.
- Event and sermon detail routes with SEO-friendly slugs; upcoming and past event views.
- Online giving with server-verified card payments (Stripe), bank-transfer pledges, reference tracking and PDF receipts for verified gifts.
- Member portal: registration, sign in, profile, digital membership card with QR code, attendance history, event registration and giving history.
- QR attendance check-in page for welcome teams, plus manual attendance in the admin.
- Digital Bible reading planner with member progress tracking (admin-managed reading days).
- Global search, gallery lightbox, sermon video embeds, prayer request and contact forms.
- Per-account themes built on CSS variables, responsive layouts, animated transitions, skeleton loading and empty states.

### Admin CMS
- Secure staff JWT login, bcrypt password hashing, protected API routes and role-based permissions (`admin`, `editor`, `viewer`). Member accounts are a separate login with their own token and cannot reach staff routes.
- Member management, attendance (manual and QR), donations with verification and receipts, volunteers, ministry reports and AI tools.
- Reports with Excel-compatible CSV exports and a printable PDF summary built from real data only.
- Universal **+ Add** workflow on every content list, with validation, edit, view, publish/unpublish, preview, search, filters, pagination and delete confirmation.
- Manage events, announcements, sermons, ministries, albums, gallery, services, verses, pastors, pages, testimonials, prayer requests, contact messages, homepage sections, social links, notifications, themes and users.
- Image/video uploads via Cloudinary (required in production); local development falls back to `server/uploads`.
- Dashboard with statistics, charts, quick actions, recent activity, messages, prayer requests, events and notifications.
- Admin Theme Manager: publish or unpublish global and seasonal themes, set the website default, edit or delete themes, and manage the splash media, duration, skip and replay rules.
- Legacy Theme Studio editor with presets, live preview, activate, create, edit, duplicate, delete and reset.
- Homepage Builder with drag-and-drop section ordering, visibility toggles and add/edit/delete.
- Prayer requests and contact messages are private and only available to authenticated admins/editors.

## Tech stack

| Area | Stack |
| --- | --- |
| API | Express 5, Mongoose 8, JWT, bcryptjs, multer, helmet, cors, express-rate-limit, nodemailer |
| Database | MongoDB Atlas in production; local MongoDB fallback for development only |
| Media | Cloudinary (required in production); local uploads for development |
| Client | React 19, React Router 7, Vite 7, Tailwind CSS v4, Framer Motion, Zustand, Recharts, lucide-react |
| Node | 20 or newer |

## Repository structure

```text
.
├── client/                 # React/Vite public site + admin SPA
│   └── src/
│       ├── admin/          # Admin dashboard, CMS pages, Theme Studio, Section Builder
│       ├── components/     # Shared public layout, section renderer, UI primitives
│       ├── context/        # Site/theme context
│       ├── pages/          # Public routes
│       ├── shared/         # Shared constants
│       └── store/          # Auth/toast state
├── server/                 # Express API
│   ├── scripts/seed.js     # Demo content seed/reset script
│   ├── src/
│   │   ├── models/         # Mongoose schemas
│   │   ├── routes-*.js     # Auth and extra API routes
│   │   ├── crud.js         # Generic admin/public CRUD
│   │   ├── db.js           # MongoDB connection + local fallback
│   │   ├── upload.js       # Cloudinary/local upload handling
│   │   └── constants.js    # Theme presets used by the API
│   ├── uploads/            # Local uploads when Cloudinary is not configured
│   └── server.js           # API entry point; also serves built client in production
└── .env.example            # Environment variable reference
```

## Quick start

### 1. Install dependencies

```powershell
npm install
```

The root install also installs the `server` and `client` workspaces.

### 2. Configure environment

Copy `.env.example` to `server/.env` and adjust the values.

```powershell
Copy-Item .env.example server\.env
```

For local development the defaults are enough. Set a strong `JWT_SECRET` before exposing the app.

### 3. Seed demo content

```powershell
npm run seed
```

To replace existing demo content:

```powershell
npm run seed -- --force
```

Seeded logins:

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@gracecommunity.org` | `ChangeMe123!` |
| Editor | `editor@gracecommunity.org` | `Editor123!` |

Change these passwords in a real deployment.

### 4. Run development servers

```powershell
npm run dev
```

- Website: http://localhost:5173
- Admin: http://localhost:5173/admin
- API: http://localhost:5000/api
- Health check: http://localhost:5000/api/health

The Vite dev server proxies `/api` and `/uploads` to the API.

### Local MongoDB fallback

If `MONGODB_URI` is empty, the API connects to `mongodb://127.0.0.1:27018/grace-church`. If that is unavailable, it starts `mongod` automatically using `server/.data` as the data directory. Set `MONGOD_PATH` if `mongod.exe` is not detected automatically.

## Environment variables

Create `server/.env` (or root `.env` when running `node server/server.js` directly from the repository root).

| Variable | Purpose |
| --- | --- |
| `PORT` | API port. Default `5000`. |
| `NODE_ENV` | `development` or `production`. |
| `JWT_SECRET` | Secret used to sign access tokens. Required in production. |
| `CORS_ORIGIN` | Comma-separated allowed origins. Use your public site URL in production. |
| `MONGODB_URI` | MongoDB connection string. Leave empty for the local fallback. |
| `MONGOD_PATH` | Optional explicit path to the `mongod` executable. |
| `CLOUDINARY_CLOUD_NAME` | Cloudinary cloud name for remote uploads. |
| `CLOUDINARY_API_KEY` | Cloudinary API key. |
| `CLOUDINARY_API_SECRET` | Cloudinary API secret. |
| `SMTP_HOST` | SMTP host for password resets and contact replies. |
| `SMTP_PORT` | SMTP port. Default `587`. |
| `SMTP_USER` | SMTP username. |
| `SMTP_PASS` | SMTP password. |
| `MAIL_FROM` | Sender address for outgoing mail. |
| `ADMIN_EMAIL` | Admin email used by the seed script. |
| `ADMIN_PASSWORD` | Admin password used by the seed script. |
| `VITE_API_URL` | Client-only variable for split deployments. Leave empty for same-origin hosting. Example: `https://api.example.com`. |

`VITE_API_URL` is read by the Vite client at build time, so set it in the client build environment (or `client/.env`) rather than `server/.env`.

Without Cloudinary credentials, uploaded media is written to `server/uploads` and served at `/uploads`. On platforms with ephemeral filesystems, configure Cloudinary for persistent media.

## Production build and start

```powershell
npm run build
npm start
```

`npm start` runs the API, which also serves the built React app from `client/dist`. For a same-origin deployment, point DNS at port `5000` (or the port assigned by your host) and set `CORS_ORIGIN` to your site URL.

## Deployment notes

This repository includes deployment configuration for the recommended split setup: **client on Vercel, API on Render**.

### Render API
The root `render.yaml` provisions the API:

- Build command: `npm ci && npm run build`
- Start command: `npm start`
- Health check: `/api/health/live` (liveness); `/api/health` reports database state
- Secrets are marked `sync: false`; add them in the Render dashboard or connect them from a secret file.

After the first deploy, copy the generated `https://...onrender.com` URL.

### Vercel client
The root `vercel.json` builds the client from the monorepo root and outputs `client/dist`.

Set the Vercel environment variable:

```text
VITE_API_URL=https://<your-render-service>.onrender.com
```

Then set the Render environment variable:

```text
CORS_ORIGIN=https://<your-vercel-app>.vercel.app
```

Include your custom domain in `CORS_ORIGIN` as well if you use one.

### Same-origin alternative
If you do not want a split deployment, run `npm run build && npm start` on a single Node host and point your domain at that service. In that case leave `VITE_API_URL` empty.

### MongoDB Atlas
1. Create a cluster and database user.
2. Allow your server IP or `0.0.0.0/0` temporarily during setup.
3. Copy the connection string into `MONGODB_URI`.
4. Run `npm run seed -- --force` once to populate initial content.

### Cloudinary
Add all three `CLOUDINARY_*` values to enable remote uploads. Uploads automatically use Cloudinary when the credentials are present; otherwise they fall back to local storage.

## Useful commands

```powershell
npm run dev                 # API + client with hot reload
npm run build               # Production client build
npm start                   # Production API + static site
npm run seed                # Seed demo content if database is empty
npm run seed -- --force     # Replace all content with demo content
npm audit --omit=dev        # Production dependency audit
```

Run `npm audit --omit=dev` from the repository root to check production dependencies.

## Security notes

- Change the seeded admin and editor passwords immediately after first login.
- Use a long random `JWT_SECRET` in production.
- Restrict `CORS_ORIGIN` to your actual site origin.
- Use MongoDB Atlas or a managed database with authentication and backups.
- Enable Cloudinary (or another persistent object store) for uploads in production.
- Prayer requests and contact messages are intentionally admin-only and are never exposed through public endpoints.

## Production deployment

Fixed architecture: **React + Vite on Vercel** → **Express on Render** → **MongoDB Atlas**, with **Cloudinary** for media. The backend also works as a single-origin deployment (it serves `client/dist` when present), but the documented setup is the split deployment below.

### 1. MongoDB Atlas

1. Create a free cluster and a database user with read/write access.
2. Network Access → allow Render. Render free instances have no fixed egress IP, so use `0.0.0.0/0` or a narrower Atlas CIDR you control.
3. Copy the connection string and set the database name:

```text
MONGODB_URI=mongodb+srv://USERNAME:PASSWORD@CLUSTER.mongodb.net/church_db?retryWrites=true&w=majority
```

The API connects with Mongoose, creates the collections and indexes on first use, and stores every collection listed below. `NODE_ENV=production` **requires** `MONGODB_URI`; the server refuses to start against a local database and never falls back to `server/.data`. If Atlas is unreachable, startup logs the failure and database routes return `503` with a clear message instead of using local data.

Collections: `users`, `settings`, `themes`, `events`, `announcements`, `sermons`, `ministries`, `albums`, `gallerys`, `prayerrequests`, `services`, `verses`, `pastors`, `pages`, `testimonials`, `messages`, `sections`, `sociallinks`, `notifications`, `activities`, `media`.

### 2. Cloudinary

1. Create a Cloudinary account and copy the cloud name, API key and API secret from the dashboard.
2. Set `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` on Render.
3. Uploads go through `POST /api/upload` (JWT + `admin`/`editor` role), are limited to 30 MB and to image/video/audio MIME types, and are stored in the `grace-church` folder.
4. Every upload is recorded in the `media` collection with its Cloudinary URL and `publicId`. Removing media in the admin UI (or `DELETE /api/upload?url=…`, `DELETE /api/upload/:id`) deletes the Cloudinary asset and its database record. Production never writes uploads to the Render filesystem; without Cloudinary credentials uploads return `503`.

### 3. Backend on Render

Create the service from `render.yaml` (Blueprint) or manually with:

| Setting | Value |
| --- | --- |
| Root Directory | `server` |
| Build Command | `npm install` (or `npm ci`) |
| Start Command | `npm start` |
| Health Check Path | `/api/health/live` |

`server/package.json` production scripts: `start` → `node server.js`, `seed` → `node scripts/seed.js`, `create-admin` → `node scripts/create-admin.js`. The server listens on `process.env.PORT` and binds `0.0.0.0`.

> The API service must have **Root Directory `server`**. With an empty root directory Render runs the repository-root build (`npm run build`) and tries to build the frontend instead of starting the API.

Build tools (`vite`, `@vitejs/plugin-react`, `tailwindcss`, `@tailwindcss/vite`) are listed in `client/package.json` under `dependencies`, not `devDependencies`. Render sets `NODE_ENV=production`, so `npm install` omits dev dependencies; with them as dev dependencies the build fails with `Cannot find package '@tailwindcss/vite'`.

Set these environment variables on Render:

| Variable | Required | Notes |
| --- | --- | --- |
| `NODE_ENV` | yes | `production` |
| `MONGODB_URI` | yes | Atlas connection string |
| `JWT_SECRET` | yes | random string, at least 32 characters; startup fails without it |
| `JWT_EXPIRES_IN` | no | default `7d` |
| `CORS_ORIGIN` | yes | comma-separated allowed origins, e.g. `https://your-site.vercel.app,https://www.yourdomain.com` |
| `CLIENT_URL` | yes | Vercel site origin, used in password-reset emails |
| `PUBLIC_SITE_URL` | no | absolute site origin for sitemap/robots output |
| `CLOUDINARY_*` | yes | media uploads |
| `SMTP_*`, `MAIL_FROM` | no | password-reset and reply emails |
| `ADMIN_EMAIL` | yes | initial admin address |
| `ADMIN_SETUP_TOKEN` | no | enables one-time `/api/auth/setup` |
| `MEMBER_JWT_EXPIRES_IN` | no | member session length, default `30d` |
| `MEMBER_SESSION_DAYS` | no | how long a stored member session record is kept, default `30` |
| `GOOGLE_CLIENT_ID` | no | enables the real **Continue with Google** button; the server verifies every Google ID token |
| `DONATION_CURRENCY` | no | giving currency, default `usd` |
| `STRIPE_SECRET_KEY` | no | enables card giving; payments are verified on the server |
| `AI_API_KEY` | no | enables the Bible assistant, summaries and transcription |
| `AI_BASE_URL`, `AI_MODEL`, `AI_TRANSCRIBE_MODEL` | no | OpenAI-compatible AI endpoint and models |
| `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_ID`, `ADMIN_WHATSAPP` | no | WhatsApp Cloud API alerts to the church office |
| `YOUTUBE_CHANNEL_ID` or `YOUTUBE_VIDEO_ID` | no | live service embed on the Services page |

CORS is an explicit allowlist (`CORS_ORIGIN`, comma separated, `*` wildcards supported); unlisted origins receive `403`. Requests without an `Origin` header (health checks, server-to-server) are allowed. Credentials are disabled because authentication uses `Authorization: Bearer` tokens.

Endpoints: `GET /api/health` returns `200` with database state when connected, `503` otherwise; unmatched `/api/*` routes return JSON `404`; all errors go through one handler that never exposes stack traces or credentials in production.

#### The API returns 503 "The database is unavailable"

This means the server is running but cannot reach MongoDB. Open `/api/health` in a browser. The `db` object shows the connection state and the last error, for example `Server selection timed out`. Check in this order:

1. **Atlas IP allowlist.** In MongoDB Atlas open **Network Access → Add IP Address → Allow access from anywhere (`0.0.0.0/0`)**. Render's outbound addresses change, so a fixed IP entry stops working after a deploy. A blocked address gives `Could not connect to any servers in your MongoDB Atlas cluster`.
2. **`MONGODB_URI` on Render.** It must be the full `mongodb+srv://user:password@cluster/...` string, with no quotes or spaces. If the variable is missing, health shows `MONGODB_URI is not set on this server.`
3. **Database name in the URI.** Without a name after the host (`...mongodb.net/?retryWrites=true`) MongoDB uses a database called `test`. Use `...mongodb.net/grace_church?retryWrites=true` for a clear name.
4. **Cluster paused or deleted.** Free Atlas clusters pause when idle; open Atlas and resume the cluster.

The server keeps retrying in the background with backoff, so it recovers without a new deploy once the allowlist or URI is correct. Do not use `/api/health` as the Render health check path — a database outage would make Render restart the service in a loop. Use `/api/health/live`, which returns `200` while the process is up.

### 4. Frontend on Vercel

1. Import the repository with **Root Directory: repository root** (the root `package.json` workspaces build the client).
2. Framework preset: Vite. Build: `npm run build` → output `client/dist` (matches `vercel.json`).
3. Add the environment variable:

```text
VITE_API_BASE_URL=https://YOUR-RENDER-BACKEND.onrender.com/api
```

`VITE_API_URL` is still accepted for older deployments; the value may include or omit `/api`. Localhost is never hardcoded in production builds. `client/.env.production` contains the current Render URL as a fallback; Vercel project variables override it.
4. `vercel.json` rewrites every route to `index.html`, so `/admin` and `/admin/reset` survive a refresh, and adds basic security headers plus immutable caching for `/assets`.

Only `VITE_*` values are embedded in the bundle — never put database, JWT, Cloudinary or SMTP secrets in `client/` or in Vercel variables prefixed with `VITE_`.

### 5. Admin initialization (production)

Never use the sample credentials in production.

Option A — protected seed script (Render Shell or locally with Atlas):

```bash
cd server
ADMIN_EMAIL=you@example.com ADMIN_PASSWORD='a-long-unique-password' npm run create-admin
# rotate an existing admin password
ADMIN_EMAIL=you@example.com ADMIN_PASSWORD='new-long-password' npm run create-admin -- --reset-password
```

The script hashes with bcrypt (cost 12), never prints the password, never deletes content, and refuses the sample password.

Option B — one-time HTTP setup (no shell access): set `ADMIN_SETUP_TOKEN` on Render, then call once while no users exist:

```bash
curl -X POST https://YOUR-API.onrender.com/api/auth/setup \
  -H "Content-Type: application/json" \
  -H "x-setup-token: YOUR_SETUP_TOKEN" \
  -d "{\"name\":\"Admin\",\"email\":\"you@example.com\",\"password\":\"a-long-unique-password\"}"
```

Once any user exists the endpoint returns `409`; unset `ADMIN_SETUP_TOKEN` afterwards.

Demo content for a new production database is optional and deliberately gated:

```bash
cd server
NODE_ENV=production ALLOW_PROD_SEED=1 FORCE_SEED=1 \
  ADMIN_EMAIL=you@example.com ADMIN_PASSWORD='a-long-unique-password' npm run seed
```

`npm run seed` aborts in production unless `ALLOW_PROD_SEED=1` is set, and it never runs automatically during deploy — the production database is never reset implicitly.

### 6. Member portal, giving, attendance, reports and AI

**Member portal** (`/member`)

- Members register and sign in with their own JWT (`POST /api/member/register`, `/login`). Staff tokens are rejected on member routes and member tokens on staff routes.
- `GET /api/member/dashboard` returns the member, attendance, event registrations, verified giving and upcoming events. `GET /api/member/card` returns the membership number and QR check-in URL.
- Passwords are hashed with bcrypt (cost 12). Email and password resets need `SMTP_*`, member reset links use `CLIENT_URL`.

**Attendance**

- The digital card QR encodes `CLIENT_URL/check-in/<token>`. A welcome-team member signs in to the admin portal first, opens the link (phone camera), and confirms the check-in. The same token can be pasted in **Admin → Attendance**.
- Duplicate check-ins for the same service and day return `409`.

**Giving**

- Bank-transfer pledges create a pending donation with a reference. The church office confirms it in **Admin → Donations**, which issues a receipt number and a PDF at `/api/public/donations/<reference>/receipt`.
- Card gifts use Stripe Checkout when `STRIPE_SECRET_KEY` is set. The success page calls the server, which retrieves the Checkout Session and checks `payment_status`, amount and currency before marking the gift verified. No client-side value is trusted.
- Card giving stays hidden until Stripe is configured. Use Stripe test mode before going live and remove test records.

**AI tools** (`/bible` and **Admin → AI Tools**)

- Works with any OpenAI-compatible API: set `AI_API_KEY`, `AI_BASE_URL`, `AI_MODEL` and `AI_TRANSCRIBE_MODEL`.
- The Bible assistant answers with scripture references and a disclaimer. Sermon summaries are saved to the sermon record. Transcription reads a public audio URL (under 24 MB) and can save the transcript.
- Without a key every AI route returns `503`. The app never invents answers.

**Reports**

- `GET /api/admin/reports/summary` returns live counts and six-month attendance/giving series.
- `GET /api/admin/reports/<type>.csv` exports members, attendance, donations, registrations, volunteers, prayers and events. CSV files carry a UTF-8 BOM for Excel and neutralise formula injection.
- The print button in **Admin → Reports** opens a clean summary for “Save as PDF”.

**Notifications**

- New members, prayer requests, pledges and verified gifts create dashboard notifications. With SMTP or the WhatsApp Cloud API configured (`WHATSAPP_TOKEN`, `WHATSAPP_PHONE_ID`, `ADMIN_WHATSAPP`) the church office also gets an email or WhatsApp alert.

**Live service**

- Set `YOUTUBE_CHANNEL_ID` (live stream embed) or `YOUTUBE_VIDEO_ID` (one video) to show worship on `/services`.

### 7. Theme Studio, Google sign-in and splash screen

**Theme Studio** (`/theme-studio`, linked in the main navigation)

- Built-in themes: Light, Dark, Midnight Blue, Royal Gold, Ocean Blue, Forest Green, Purple Elegance, Sunset, Minimal White, Warm Beige, Christmas, Easter and Modern Glass, plus New Year, Thanksgiving, Harvest Festival and Special Church Events.
- Members can create a theme (12 colour controls, header, footer, cards, border, shadow, fonts, radius, background image), edit, duplicate, delete, favourite, save, export JSON and reset to the website default. The active theme is stored as a validated snapshot on the member account, so it survives sign-out and sign-in on another device.
- Import accepts a `.json` theme file, a `.css` file with `--primary` style variables, and an image (palette extraction in the browser). Files are read as text or pixels only — no JavaScript or HTML is executed. ZIP packages are refused by design.
- Theme tokens are validated on the server: colours must be hex values, fonts must be from the supported list, image links must be `https`, and the payload is size-limited. A member can only change or delete themes they own.

**Member accounts and Google sign-in**

- Email/password registration and sign-in, show/hide password, *Keep me signed in*, profile photo upload, password change and reset. Each member has a unique ID, membership number, login method and preferences.
- `GOOGLE_CLIENT_ID` enables **Continue with Google** using Google Identity Services. The browser receives a Google ID token and the server verifies it with `https://oauth2.googleapis.com/tokeninfo` (issuer, audience, expiry and verified email) before creating or linking an account. An existing email account is linked, never duplicated, and password sign-in keeps working.
- Without `GOOGLE_CLIENT_ID` the button is not rendered, and `POST /api/member/google` returns `503`.
- Member sessions are recorded in the `authsessions` collection and revoked on sign-out. Member roles (`member`, `volunteer`, `leader`) are managed by staff; members can never grant themselves a staff role.

**Google OAuth setup**

1. Open Google Cloud Console → **APIs & Services → Credentials → Create credentials → OAuth client ID → Web application**.
2. Authorized JavaScript origins: `https://your-site.vercel.app`, `https://yourdomain.com` and `http://localhost:5173` for development.
3. Copy the client ID (not the secret) to `GOOGLE_CLIENT_ID` on Render and restart the API.
4. Open `/member` and confirm the official Google button appears. Google shows a project warning until the OAuth consent screen is published.

**Splash screen** (Admin → Theme Manager)

- Upload the GIF, image, MP4 or WebM. The media is stored in Cloudinary, with its original quality.
- Set the title, subtitle, duration (1–20 s), skip availability, once-per-session playback and replay availability. The API exposes only these fields at `GET /api/public/splash`.
- The intro plays on the public website only, never in the admin portal, and respects `prefers-reduced-motion`. Visitors can replay it from the footer, and members can switch it off in **Member → Theme Studio**.
- Without media the intro shows the animated gold cross and church name, so a missing file never blocks the site.

### 8. Local development

```bash
npm install
npm run dev          # API on :5000, Vite on :5173
```

Leave `MONGODB_URI` empty in `server/.env` to use the bundled local MongoDB on `127.0.0.1:27018` (`server/.data`). `NODE_ENV` must be `development` for this fallback — `production` requires Atlas and refuses to start against a local database. Copy `.env.example` to `server/.env` and set `JWT_SECRET`. Local uploads are written to `server/uploads` and served from `/uploads`; both are development-only and are never used in production. `npm run seed` loads demo content locally.

### 9. Deployment verification checklist

- [ ] `npm run build` succeeds (client bundle in `client/dist`).
- [ ] `node --check` passes for every server file.
- [ ] Render deploy succeeds; logs show `[db] connected to MongoDB Atlas`.
- [ ] `GET https://YOUR-API.onrender.com/api/health` → `200` with `"connected": true`.
- [ ] `POST /api/auth/login` with the production admin returns a token; `/api/auth/me` works with it.
- [ ] Admin can create, edit and delete an event; the public Events page shows the change.
- [ ] Admin can upload an image; the `media` record has a Cloudinary `publicId`; deleting it removes the asset.
- [ ] Theme activation and settings changes persist in MongoDB and appear on the public site.
- [ ] `/admin` and `/admin/reset?token=…` load after a page refresh.
- [ ] Requests from the Vercel origin succeed; requests from an unlisted origin get `403`.
- [ ] No `localhost` URL in the production bundle or environment; no secrets in `client/`.
- [ ] `POST /api/member/register` returns a member token; `/api/member/dashboard` works with it and rejects a staff token.
- [ ] A member card QR opens `/check-in/<token>`; staff sign in and the check-in is saved.
- [ ] A bank pledge shows in **Admin → Donations**; verifying it produces a receipt number and a PDF download.
- [ ] Card giving is tested in Stripe test mode before going live; delete test donations afterwards.
- [ ] `GET /api/admin/reports/summary` returns real counts; CSV exports download and open in Excel.
- [ ] AI tools show “not configured” until `AI_API_KEY` is set, then answer once.
