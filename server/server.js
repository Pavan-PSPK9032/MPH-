import 'dotenv/config';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { connectDB } from './src/db.js';
import { asyncHandler, errorHandler } from './src/middleware.js';
import { Event, Page, Sermon } from './src/models/index.js';
import { adminCrud, publicCrud } from './src/crud.js';
import { authRoutes } from './src/routes-auth.js';
import { extraRoutes } from './src/routes-extra.js';
import { uploadRoutes, uploadDir } from './src/upload.js';

const app = express();
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
app.set('trust proxy', 1);

app.use(helmet({ contentSecurityPolicy: false, crossOriginResourcePolicy: false }));
app.use(cors({ origin: process.env.CORS_ORIGIN?.split(',') || true, credentials: true }));
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static(uploadDir, { maxAge: '7d' }));

app.use('/api', rateLimit({ windowMs: 15 * 60 * 1000, limit: 2000, standardHeaders: true, legacyHeaders: false }));
app.use('/api/auth', rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, message: { message: 'Too many attempts. Please try again later.' } }));

const api = express.Router();
authRoutes(api);
extraRoutes(api);
adminCrud(api);
publicCrud(api);
uploadRoutes(api);
app.use('/api', api);

const baseUrl = (req) => `${req.protocol}://${req.get('host')}`;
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
    '/', '/about', '/events', '/sermons', '/ministries', '/gallery', '/prayer', '/contact',
    ...events.filter((d) => d.slug).map((d) => `/events/${d.slug}`),
    ...sermons.filter((d) => d.slug).map((d) => `/sermons/${d.slug}`),
    ...pages.filter((d) => d.slug).map((d) => `/pages/${d.slug}`)
  ];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${paths.map((p) => `  <url><loc>${escapeXml(baseUrl(req) + p)}</loc></url>`).join('\n')}\n</urlset>\n`;
  res.type('application/xml').send(xml);
}));

const dist = path.join(root, 'client', 'dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get(/.*/, (req, res, next) => req.path.startsWith('/api') ? next() : res.sendFile(path.join(dist, 'index.html')));
}

app.use(errorHandler);

const port = Number(process.env.PORT) || 5000;
connectDB()
  .then(() => app.listen(port, () => console.log(`[api] http://localhost:${port}`)))
  .catch((err) => {
    console.error('[db] failed to connect', err);
    process.exit(1);
  });
