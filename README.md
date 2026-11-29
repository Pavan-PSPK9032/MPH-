# Grace Community Church — Premium Church Website & Admin CMS

A complete database-driven church website with a cinematic public experience and a full admin content management system. All site content, branding, themes, homepage sections, media and submissions are stored in MongoDB and managed from the admin panel.

## What is included

### Public website
- Cinematic intro with skip control and admin-configurable text, media, duration and enable/disable.
- Dynamic homepage sections: hero, about, services, events, sermons, ministries, gallery, Bible verse, prayer, contact, testimonials, pastors, calls to action, custom text/image/video.
- Dedicated pages for About, Events, Sermons, Ministries, Gallery, Prayer, Contact and custom database-driven pages.
- Event and sermon detail routes with SEO-friendly slugs.
- Global search, gallery lightbox, sermon video embeds, prayer request and contact forms.
- Light/dark themes, responsive layouts, animated transitions, skeleton loading and empty states.

### Admin CMS
- Secure JWT login, bcrypt password hashing, protected API routes and role-based permissions (`admin`, `editor`, `viewer`).
- Universal **+ Add** workflow on every content list, with validation, edit, view, publish/unpublish, preview, search, filters, pagination and delete confirmation.
- Manage events, announcements, sermons, ministries, albums, gallery, services, verses, pastors, pages, testimonials, prayer requests, contact messages, homepage sections, social links, notifications, themes and users.
- Image/video uploads via Cloudinary when configured, otherwise local uploads in `server/uploads`.
- Dashboard with statistics, charts, quick actions, recent activity, messages, prayer requests, events and notifications.
- Theme Studio with eight presets, live preview, activate, create, edit, duplicate, delete and reset.
- Homepage Builder with drag-and-drop section ordering, visibility toggles and add/edit/delete.
- Prayer requests and contact messages are private and only available to authenticated admins/editors.

## Tech stack

| Area | Stack |
| --- | --- |
| API | Express 5, Mongoose 8, JWT, bcryptjs, multer, helmet, cors, express-rate-limit, nodemailer |
| Database | MongoDB Atlas or local MongoDB fallback |
| Media | Cloudinary (optional) or local uploads |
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
│   │   └── upload.js       # Cloudinary/local upload handling
│   ├── uploads/            # Local uploads when Cloudinary is not configured
│   └── server.js           # API entry point; also serves built client in production
├── shared/constants.js     # Theme presets and section types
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
- Health check: `/api/health`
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
