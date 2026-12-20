import 'dotenv/config';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { connectDB, closeDB, isDbConnected, dbStatus } from './src/db.js';
import { asyncHandler, errorHandler, assertAuthConfig, siteSession, protect, role } from './src/middleware.js';
import { provisionSuperAdmin } from './src/provision.js';
import { Event, Page, Sermon } from './src/models/index.js';
import { adminCrud, publicCrud } from './src/crud.js';
import { authRoutes } from './src/routes-auth.js';
import { extraRoutes } from './src/routes-extra.js';
import { memberRoutes } from './src/routes-members.js';
import { themeRoutes } from './src/routes-themes.js';
import { donationRoutes } from './src/routes-donations.js';
import { adminExtraRoutes, publicAiRoutes } from './src/routes-admin.js';
import { uploadRoutes, uploadDir } from './src/upload.js';
import { applyBranding } from './src/branding.js';
import { digitalRoutes, startIntegrationJobs } from './src/routes-digital.js';

const app = express();
const production = process.env.NODE_ENV === 'production';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
app.set('trust proxy', 1);
app.disable('x-powered-by');

/* ------------------------------- CORS ------------------------------- */
const normaliseOrigin = (value) => value.trim().replace(/\/+$/, '');
const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const configuredOrigins = Array.from(new Set([
  ...(process.env.CORS_ORIGIN || '').split(','),
  ...(process.env.CLIENT_URL || '').split(','),
  ...(process.env.PUBLIC_SITE_URL || '').split(',')
].map(normaliseOrigin).filter(Boolean)));
const devOrigins = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:4173',
  'http://127.0.0.1:4173'
];
const allowedOrigins = production
  ? configuredOrigins
  : Array.from(new Set([...configuredOrigins, ...devOrigins]));

const originAllowed = (origin) => allowedOrigins.some((pattern) => {
  if (pattern === origin) return true;
  if (!pattern.includes('*')) return false;
  return new RegExp(`^${pattern.split('*').map(escapeRegex).join('.*')}$`).test(origin);
});

if (production && !allowedOrigins.length) {
  console.warn('[cors] CORS_ORIGIN is not set — only same-origin requests will be accepted.');
}

app.use(helmet({ contentSecurityPolicy: false, crossOriginResourcePolicy: false }));
app.use(cors({
  origin(origin, callback) {
    // Same-origin, server-to-server and health probes send no Origin header.
    if (!origin || originAllowed(normaliseOrigin(origin))) return callback(null, true);
    console.warn(`[cors] blocked request from ${origin}`);
    return callback(Object.assign(new Error('Origin is not allowed by CORS'), { status: 403 }));
  },
  credentials: false,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  maxAge: 86400
}));

app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));

if (!production) app.use('/uploads', express.static(uploadDir, { maxAge: '7d' }));

app.use('/api', rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 2000,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => req.path === '/health'
}));
app.use('/api/auth', rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many attempts. Please try again later.' }
}));

const attemptLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many attempts. Please try again later.' }
});
for (const path of ['/member/login', '/member/register', '/member/forgot', '/member/reset', '/member/google']) {
  app.use(`/api${path}`, attemptLimiter);
}

app.use('/api/member/themes', rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many theme changes. Please slow down.' }
}));

app.use('/api/public/donations', rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many donation attempts. Please try again later.' }
}));

app.use('/api/public/ai', rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many questions. Please try again in a few minutes.' }
}));

app.use('/api/public/bible', rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 400,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many Bible requests. Please slow down.' }
}));

app.use('/api/member/studio', rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many studio actions. Please slow down.' }
}));

/* ----------------------------- Health ------------------------------- */
const healthHandler = (req, res) => {
  const connected = isDbConnected();
  res.status(connected ? 200 : 503).json({
    ok: connected,
    service: 'grace-church-api',
    version: '1.0.0',
    environment: process.env.NODE_ENV || 'development',
    uptime: Math.round(process.uptime()),
    db: { ...dbStatus(), connected },
    hint: connected ? undefined : 'Check MONGODB_URI and the Atlas Network Access IP allowlist.',
    time: new Date().toISOString()
  });
};

app.get('/api/health', healthHandler);
app.get('/api/public/health', healthHandler);

// Liveness only: the process is up even while the database is unreachable.
// Use this as the Render health check so a database problem does not make
// Render restart the service in a loop.
app.get('/api/health/live', (req, res) => {
  res.status(200).json({ ok: true, service: 'grace-church-api', uptime: Math.round(process.uptime()) });
});

// Every other API route needs the database. Fail with a clear message instead
// of hanging or leaking connection details.
app.use('/api', (req, res, next) => {
  if (isDbConnected()) return next();
  res.status(503).json({
    message: 'The database is unavailable. Please try again shortly.',
    detail: 'The API could not connect to MongoDB.'
  });
});

// Mandatory website authentication: every non-public API route requires a
// verified member or staff session. The allowlist is defined in middleware.
app.use('/api', asyncHandler(siteSession));

const api = express.Router();
// Mandatory website authentication: every API route not listed as public
// (login, registration, password recovery, health, site branding) needs a
// valid member or staff session.
app.use('/api', siteSession);
// Every admin endpoint requires an authenticated admin or superadmin session.
api.use('/admin', protect, role('admin'));
authRoutes(api);
extraRoutes(api);
adminExtraRoutes(api);
publicAiRoutes(api);
memberRoutes(api);
themeRoutes(api);
donationRoutes(api);
digitalRoutes(api);
adminCrud(api);
publicCrud(api);
uploadRoutes(api);
app.use('/api', api);

/* --------------------------- SEO endpoints -------------------------- */
const baseUrl = (req) => process.env.PUBLIC_SITE_URL?.replace(/\/+$/, '') || `${req.protocol}://${req.get('host')}`;
const escapeXml = (value) => String(value).replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' })[c]);

app.get('/robots.txt', (req, res) => {
  res.type('text/plain').send(`User-agent: *\nAllow: /\nSitemap: ${baseUrl(req)}/sitemap.xml\n`);
});

app.get('/sitemap.xml', asyncHandler(async (req, res) => {
  const [events, sermons, pages] = await Promise.all([
    Event.find({ published: true }).select('slug').limit(1000).lean(),
    Sermon.find({ published: true }).select('slug').limit(1000).lean(),
    Page.find({ published: true }).select('slug').limit(1000).lean()
  ]);
  const paths = [
    '/', '/about', '/services', '/events', '/sermons', '/videos', '/digital-bible', '/verse-studio', '/songbook', '/songs', '/ministries', '/gallery', '/prayer', '/donations', '/contact', '/bible', '/member', '/theme-studio', '/privacy', '/terms',
    ...events.filter((d) => d.slug).map((d) => `/events/${d.slug}`),
    ...sermons.filter((d) => d.slug).map((d) => `/sermons/${d.slug}`),
    ...pages.filter((d) => d.slug).map((d) => `/pages/${d.slug}`)
  ];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${paths.map((p) => `  <url><loc>${escapeXml(baseUrl(req) + p)}</loc></url>`).join('\n')}\n</urlset>\n`;
  res.type('application/xml').send(xml);
}));

/* --------------------------- Static client -------------------------- */
const dist = path.join(root, 'client', 'dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist, { maxAge: '1h', index: false }));
  app.get(/.*/, (req, res, next) => req.path.startsWith('/api') ? next() : res.sendFile(path.join(dist, 'index.html')));
}

app.use('/api', (req, res) => {
  res.status(404).json({ message: `Route not found: ${req.method} ${req.originalUrl}` });
});

app.use(errorHandler);

/* ------------------------------ Startup ----------------------------- */
const port = Number(process.env.PORT) || 5000;

assertAuthConfig();
if (production && !(process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET)) {
  console.warn('[media] Cloudinary is not configured — uploads will be rejected in production.');
}

const server = app.listen(port, '0.0.0.0', () => {
  console.log(`[api] listening on port ${port} (${process.env.NODE_ENV || 'development'})`);
});

// Keep trying in the background. A cold start or a database that is briefly
// unreachable must not leave the API returning 503 until the next deploy.
async function connectWithRetry() {
  let delay = 5000;
  for (;;) {
    try {
      await connectDB();
      console.log('[api] database ready');
      try { await provisionSuperAdmin(); } catch (err) { console.error('[admin] provisioning failed:', err.message); }
      await applyBranding();
      startIntegrationJobs();
      return;
    } catch (err) {
      console.error('[db] could not connect to MongoDB:', err.message);
      console.error(`[db] database routes return 503 — retrying in ${Math.round(delay / 1000)}s`);
      await new Promise((resolve) => setTimeout(resolve, delay));
      delay = Math.min(delay * 2, 60000);
    }
  }
}
connectWithRetry();

let shuttingDown = false;
async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`[api] ${signal} received — shutting down`);
  const timer = setTimeout(() => process.exit(1), 10000);
  timer.unref();
  server.close(async () => {
    try { await closeDB(); } catch (err) { console.error('[db] close failed:', err.message); }
    process.exit(0);
  });
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('unhandledRejection', (reason) => console.error('[api] unhandled rejection:', reason));
