import {
  Theme, ThemeAsset, SplashScreen, Member, Settings
} from './models/index.js';
import { protectMember, protect, role, asyncHandler } from './middleware.js';
import { uniqueSlug } from './utils.js';
import { upload, storeFile } from './upload.js';

/**
 * Theme Studio API.
 *
 * Custom themes belong to one member (owner). Global themes are created by
 * staff. A member's active theme is stored as a validated snapshot, so the
 * built-in themes do not need a database row and keep working offline.
 */

const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const HTTPS_URL = /^https:\/\/[^\s"'<>]+$/i;
const FONT_NAMES = new Set([
  'Cormorant Garamond', 'Playfair Display', 'DM Sans', 'Lora', 'Montserrat',
  'Cinzel', 'Inter', 'Nunito Sans', 'Source Sans 3', 'Georgia', 'Merriweather',
  'Poppins', 'Raleway', 'Libre Baskerville', 'Crimson Text', 'Open Sans'
]);
const SHADOWS = ['none', 'soft', 'medium', 'strong'];
const HEADERS = ['glass', 'solid', 'transparent'];
const FOOTERS = ['classic', 'minimal', 'tinted'];
const CARDS = ['elevated', 'flat', 'glass'];
const MAX_CUSTOM_THEMES = 30;

const text = (value, max) => String(value ?? '').trim().slice(0, max);

function bad(message) {
  const error = new Error(message);
  error.status = 400;
  return error;
}

const colour = (value, fallback) => {
  if (value === undefined || value === null || value === '') return fallback;
  const v = String(value).trim();
  if (!HEX.test(v)) throw bad('Colours must be hex values such as #b8860b.');
  return v.toLowerCase();
};

const font = (value, fallback) => {
  const v = text(value, 40) || fallback;
  if (!FONT_NAMES.has(v)) throw bad(`Font "${v}" is not supported.`);
  return v;
};

const url = (value) => {
  const v = text(value, 800);
  if (v && !HTTPS_URL.test(v)) throw bad('Image links must start with https://');
  return v;
};

/** Validate and normalise a full theme token set. Unknown keys are dropped. */
export function validateTokens(input = {}) {
  const source = input && typeof input === 'object' ? input : {};
  const colors = source.colors && typeof source.colors === 'object' ? source.colors : {};
  const fonts = source.fonts && typeof source.fonts === 'object' ? source.fonts : {};
  const radius = Number(source.radius);
  return {
    colors: {
      primary: colour(colors.primary, '#b8860b'),
      secondary: colour(colors.secondary, '#f5efe1'),
      accent: colour(colors.accent, '#d4af37'),
      background: colour(colors.background, '#fffdf8'),
      surface: colour(colors.surface, '#ffffff'),
      text: colour(colors.text, '#2c2a26'),
      muted: colour(colors.muted, '#6f6a60'),
      button: colour(colors.button, colors.primary || '#b8860b'),
      header: colour(colors.header, colors.surface || '#ffffff'),
      footer: colour(colors.footer, '#0c1020'),
      card: colour(colors.card, colors.surface || '#ffffff'),
      border: colour(colors.border, '#e2ddd2')
    },
    fonts: {
      heading: font(fonts.heading, 'Cormorant Garamond'),
      body: font(fonts.body, 'Inter')
    },
    radius: Number.isFinite(radius) ? Math.max(0, Math.min(40, Math.round(radius))) : 18,
    shadow: SHADOWS.includes(source.shadow) ? source.shadow : 'soft',
    header: HEADERS.includes(source.header) ? source.header : 'glass',
    footer: FOOTERS.includes(source.footer) ? source.footer : 'classic',
    card: CARDS.includes(source.card) ? source.card : 'elevated',
    backgroundImage: url(source.backgroundImage)
  };
}

function themePayload(body = {}) {
  const name = text(body.name, 80);
  if (!name) throw bad('Give the theme a name.');
  const tokens = validateTokens(body.tokens || body);
  return {
    name,
    description: text(body.description, 300),
    tokens,
    palette: [tokens.colors.primary, tokens.colors.secondary, tokens.colors.accent, tokens.colors.surface],
    category: ['classic', 'light', 'dark', 'seasonal', 'community'].includes(body.category) ? body.category : 'classic',
    season: text(body.season, 40),
    previewImage: url(body.previewImage),
    backgroundImage: tokens.backgroundImage,
    // Legacy fields keep the old admin editor and site theme in sync.
    colors: {
      primary: tokens.colors.primary, secondary: tokens.colors.secondary, accent: tokens.colors.accent,
      background: tokens.colors.background, surface: tokens.colors.surface, text: tokens.colors.text,
      muted: tokens.colors.muted, button: tokens.colors.button
    },
    fonts: tokens.fonts,
    style: { header: tokens.header, footer: tokens.footer, card: tokens.card, radius: tokens.radius, mode: isDark(tokens.colors.background) ? 'dark' : 'light' }
  };
}

function isDark(hex) {
  const value = String(hex || '').replace('#', '');
  if (value.length < 6) return false;
  const r = parseInt(value.slice(0, 2), 16);
  const g = parseInt(value.slice(2, 4), 16);
  const b = parseInt(value.slice(4, 6), 16);
  return (0.299 * r + 0.587 * g + 0.114 * b) < 128;
}

const publicTheme = (theme) => ({
  _id: theme._id, name: theme.name, slug: theme.slug, description: theme.description,
  tokens: theme.tokens || {}, colors: theme.colors, fonts: theme.fonts, style: theme.style,
  palette: theme.palette, previewImage: theme.previewImage,
  category: theme.category, season: theme.season, published: theme.published,
  owner: theme.owner || null, source: theme.source
});

const memberTheme = (theme) => ({ ...publicTheme(theme), createdAt: theme.createdAt, updatedAt: theme.updatedAt });

async function recentFor(member) {
  return (member.preferences?.recentThemes || []).slice(0, 6).map((r) => ({
    slug: r.slug, name: r.name, appliedAt: r.appliedAt
  }));
}

function snapshotFrom(themeDoc) {
  return {
    themeId: themeDoc._id,
    slug: themeDoc.slug,
    name: themeDoc.name,
    tokens: validateTokens(themeDoc.tokens || { colors: themeDoc.colors, fonts: themeDoc.fonts, radius: themeDoc.style?.radius })
  };
}

function pushRecent(member, snapshot) {
  const entry = { slug: snapshot.slug, name: snapshot.name, appliedAt: new Date() };
  const rest = (member.preferences?.recentThemes || []).filter((r) => r.slug !== snapshot.slug);
  member.preferences = {
    ...(member.preferences?.toObject ? member.preferences.toObject() : (member.preferences || {})),
    recentThemes: [entry, ...rest].slice(0, 8)
  };
}

export function themeRoutes(router) {
  /* ------------------------------ Public ------------------------------ */
  router.get('/public/splash', asyncHandler(async (req, res) => {
    const [splash, settings] = await Promise.all([SplashScreen.getSite(), Settings.getSite()]);
    res.json({
      logo: settings.logo || '',
      enabled: splash.enabled !== false,
      mediaUrl: splash.mediaUrl || '',
      mediaType: splash.mediaType || 'none',
      poster: splash.poster || '',
      title: splash.title || '',
      subtitle: splash.subtitle || '',
      durationMs: Math.min(20000, Math.max(1000, Number(splash.durationMs) || 4200)),
      skippable: splash.skippable !== false,
      showOncePerSession: splash.showOncePerSession !== false,
      allowReplay: splash.allowReplay !== false
    });
  }));

  router.get('/public/themes', asyncHandler(async (req, res) => {
    const filter = { visibility: 'global', published: true };
    if (req.query.category) filter.category = String(req.query.category).slice(0, 20);
    if (req.query.season) filter.season = String(req.query.season).slice(0, 40);
    const themes = await Theme.find(filter).sort('order name').limit(60).lean();
    res.json({ data: themes.map(publicTheme) });
  }));

  /* --------------------------- Member themes -------------------------- */
  router.get('/member/theme-studio', protectMember, asyncHandler(async (req, res) => {
    const member = req.member;
    const prefs = member.preferences || {};
    const ids = [...(prefs.savedThemes || []), ...(prefs.favouriteThemes || [])];
    const [custom, linked] = await Promise.all([
      Theme.find({ owner: member._id }).sort('-updatedAt').limit(MAX_CUSTOM_THEMES).lean(),
      ids.length ? Theme.find({ _id: { $in: ids } }).lean() : []
    ]);
    res.json({
      active: prefs.activeTheme || null,
      custom: custom.map(memberTheme),
      saved: linked.filter((t) => (prefs.savedThemes || []).some((id) => String(id) === String(t._id))).map(memberTheme),
      favourites: linked.filter((t) => (prefs.favouriteThemes || []).some((id) => String(id) === String(t._id))).map(memberTheme),
      recent: await recentFor(member),
      introEnabled: prefs.introEnabled !== false,
      limits: { custom: MAX_CUSTOM_THEMES }
    });
  }));

  router.post('/member/themes', protectMember, asyncHandler(async (req, res) => {
    const count = await Theme.countDocuments({ owner: req.member._id });
    if (count >= MAX_CUSTOM_THEMES) {
      return res.status(400).json({ message: `You can keep up to ${MAX_CUSTOM_THEMES} custom themes. Delete one first.` });
    }
    const payload = themePayload(req.body);
    const doc = await Theme.create({
      ...payload,
      slug: await uniqueSlug(Theme, `${req.member._id}-${payload.name}`),
      owner: req.member._id,
      visibility: 'private',
      source: 'custom',
      custom: true,
      preset: false,
      published: false
    });
    res.status(201).json(memberTheme(doc.toObject()));
  }));

  async function ownTheme(req) {
    const theme = await Theme.findById(req.params.id);
    if (!theme) {
      const error = new Error('Theme not found');
      error.status = 404;
      throw error;
    }
    if (!theme.owner || String(theme.owner) !== String(req.member._id)) {
      const error = new Error('You can only change themes you created.');
      error.status = 403;
      throw error;
    }
    return theme;
  }

  router.patch('/member/themes/:id', protectMember, asyncHandler(async (req, res) => {
    const theme = await ownTheme(req);
    const payload = themePayload({ ...req.body, name: req.body?.name || theme.name });
    Object.assign(theme, payload);
    await theme.save();
    res.json(memberTheme(theme.toObject()));
  }));

  router.delete('/member/themes/:id', protectMember, asyncHandler(async (req, res) => {
    const theme = await ownTheme(req);
    const prefs = req.member.preferences || {};
    if (String(prefs.activeTheme?.themeId || '') === String(theme._id)) {
      req.member.preferences = { ...(prefs.toObject ? prefs.toObject() : prefs), activeTheme: null };
      await req.member.save({ validateBeforeSave: false });
    }
    await ThemeAsset.deleteMany({ theme: theme._id });
    await theme.deleteOne();
    res.json({ message: 'Theme deleted' });
  }));

  router.post('/member/themes/:id/duplicate', protectMember, asyncHandler(async (req, res) => {
    const source = await Theme.findOne({
      _id: req.params.id,
      $or: [{ owner: req.member._id }, { visibility: 'global', published: true }]
    }).lean();
    if (!source) return res.status(404).json({ message: 'Theme not found' });
    const count = await Theme.countDocuments({ owner: req.member._id });
    if (count >= MAX_CUSTOM_THEMES) return res.status(400).json({ message: `You can keep up to ${MAX_CUSTOM_THEMES} custom themes.` });
    const name = text(req.body?.name, 80) || `${source.name} copy`;
    const doc = await Theme.create({
      name,
      description: source.description,
      tokens: source.tokens,
      colors: source.colors,
      fonts: source.fonts,
      style: source.style,
      palette: source.palette,
      backgroundImage: source.backgroundImage,
      previewImage: source.previewImage,
      category: source.category,
      season: source.season,
      slug: await uniqueSlug(Theme, `${req.member._id}-${name}`),
      owner: req.member._id,
      visibility: 'private',
      source: 'custom',
      custom: true,
      published: false
    });
    res.status(201).json(memberTheme(doc.toObject()));
  }));

  router.post('/member/themes/:id/favourite', protectMember, asyncHandler(async (req, res) => {
    const theme = await Theme.findOne({
      _id: req.params.id,
      $or: [{ owner: req.member._id }, { visibility: 'global', published: true }]
    }).lean();
    if (!theme) return res.status(404).json({ message: 'Theme not found' });
    const prefs = req.member.preferences?.toObject ? req.member.preferences.toObject() : { ...(req.member.preferences || {}) };
    const list = (prefs.favouriteThemes || []).map(String);
    const has = list.includes(String(theme._id));
    prefs.favouriteThemes = has
      ? list.filter((id) => id !== String(theme._id))
      : [...list, String(theme._id)];
    req.member.preferences = prefs;
    await req.member.save({ validateBeforeSave: false });
    res.json({ favourite: !has });
  }));

  router.post('/member/themes/:id/save', protectMember, asyncHandler(async (req, res) => {
    const theme = await Theme.findOne({
      _id: req.params.id,
      $or: [{ owner: req.member._id }, { visibility: 'global', published: true }]
    }).lean();
    if (!theme) return res.status(404).json({ message: 'Theme not found' });
    const prefs = req.member.preferences?.toObject ? req.member.preferences.toObject() : { ...(req.member.preferences || {}) };
    const list = (prefs.savedThemes || []).map(String);
    const has = list.includes(String(theme._id));
    prefs.savedThemes = has ? list.filter((id) => id !== String(theme._id)) : [...list, String(theme._id)];
    req.member.preferences = prefs;
    await req.member.save({ validateBeforeSave: false });
    res.json({ saved: !has });
  }));

  // Apply a theme: either a stored theme id, or a validated snapshot (built-in).
  router.post('/member/themes/active', protectMember, asyncHandler(async (req, res) => {
    let snapshot;
    if (req.body?.themeId) {
      const theme = await Theme.findOne({
        _id: req.body.themeId,
        $or: [{ owner: req.member._id }, { visibility: 'global', published: true }]
      }).lean();
      if (!theme) return res.status(404).json({ message: 'That theme is not available to you.' });
      snapshot = snapshotFrom(theme);
    } else {
      const source = req.body?.theme || {};
      const name = text(source.name, 80);
      if (!name) return res.status(400).json({ message: 'Theme name is required.' });
      snapshot = {
        slug: text(source.slug, 80).toLowerCase().replace(/[^a-z0-9-]/g, '-') || 'custom-snapshot',
        name,
        tokens: validateTokens(source.tokens || source)
      };
    }
    const prefs = req.member.preferences?.toObject ? req.member.preferences.toObject() : { ...(req.member.preferences || {}) };
    prefs.activeTheme = snapshot;
    req.member.preferences = prefs;
    pushRecent(req.member, snapshot);
    await req.member.save({ validateBeforeSave: false });
    res.json({ active: req.member.preferences.activeTheme, recent: await recentFor(req.member) });
  }));

  router.post('/member/themes/reset', protectMember, asyncHandler(async (req, res) => {
    const prefs = req.member.preferences?.toObject ? req.member.preferences.toObject() : { ...(req.member.preferences || {}) };
    prefs.activeTheme = null;
    req.member.preferences = prefs;
    await req.member.save({ validateBeforeSave: false });
    res.json({ message: 'Default website theme restored', active: null });
  }));

  // Import: accept a JSON theme body (already parsed on the client) and keep it.
  router.post('/member/themes/import', protectMember, asyncHandler(async (req, res) => {
    const raw = req.body?.theme ?? req.body;
    if (!raw || typeof raw !== 'object') return res.status(400).json({ message: 'Send a theme JSON object.' });
    if (JSON.stringify(raw).length > 20000) return res.status(400).json({ message: 'That theme file is too large.' });
    const count = await Theme.countDocuments({ owner: req.member._id });
    if (count >= MAX_CUSTOM_THEMES) return res.status(400).json({ message: `You can keep up to ${MAX_CUSTOM_THEMES} custom themes.` });
    const payload = themePayload({
      ...raw,
      name: text(raw.name, 80) || 'Imported theme',
      description: text(raw.description || 'Imported theme', 300)
    });
    const doc = await Theme.create({
      ...payload,
      slug: await uniqueSlug(Theme, `${req.member._id}-import-${payload.name}`),
      owner: req.member._id,
      visibility: 'private',
      source: 'import',
      custom: true,
      published: false
    });
    res.status(201).json(memberTheme(doc.toObject()));
  }));

  /* --------------------------- Member media --------------------------- */
  router.post('/member/photo', protectMember, upload.single('file'), asyncHandler(async (req, res) => {
    if (!req.file) return res.status(400).json({ message: 'Choose a profile picture.' });
    if (!/^image\//.test(req.file.mimetype)) return res.status(400).json({ message: 'Profile pictures must be images.' });
    const media = await storeFile(req.file, req);
    req.member.photo = media.url;
    await req.member.save({ validateBeforeSave: false });
    res.status(201).json({ photo: media.url });
  }));

  router.post('/member/themes/assets', protectMember, upload.single('file'), asyncHandler(async (req, res) => {
    if (!req.file) return res.status(400).json({ message: 'Choose an image.' });
    if (!/^image\//.test(req.file.mimetype)) return res.status(400).json({ message: 'Theme assets must be images.' });
    const media = await storeFile(req.file, req);
    const asset = await ThemeAsset.create({
      owner: req.member._id,
      url: media.url,
      publicId: media.publicId,
      kind: 'import',
      mime: media.mime,
      bytes: media.bytes
    });
    res.status(201).json({ url: asset.url, publicId: asset.publicId });
  }));

  router.patch('/member/preferences', protectMember, asyncHandler(async (req, res) => {
    const prefs = req.member.preferences?.toObject ? req.member.preferences.toObject() : { ...(req.member.preferences || {}) };
    if (typeof req.body?.introEnabled === 'boolean') prefs.introEnabled = req.body.introEnabled;
    // The website language follows the member to every device.
    if (typeof req.body?.language === 'string' && ['en', 'te', 'hi'].includes(req.body.language)) {
      prefs.language = req.body.language;
    }
    req.member.preferences = prefs;
    await req.member.save({ validateBeforeSave: false });
    res.json({ preferences: req.member.preferences });
  }));

  /* ---------------------------- Admin splash -------------------------- */
  router.get('/admin/splash', protect, asyncHandler(async (req, res) => res.json(await SplashScreen.getSite())));

  router.put('/admin/splash', protect, role('admin', 'editor'), asyncHandler(async (req, res) => {
    const body = req.body || {};
    const update = {};
    const allowed = ['enabled', 'poster', 'title', 'subtitle', 'durationMs', 'skippable', 'showOncePerSession', 'allowReplay', 'mediaUrl'];
    for (const key of allowed) if (body[key] !== undefined) update[key] = body[key];
    if (update.mediaUrl !== undefined) {
      const mediaUrl = url(update.mediaUrl);
      update.mediaUrl = mediaUrl;
      update.mediaType = !mediaUrl ? 'none'
        : /\.(mp4|webm|mov)(\?|$)/i.test(mediaUrl) ? 'video'
          : /\.gif(\?|$)/i.test(mediaUrl) ? 'gif' : 'image';
    }
    if (update.poster !== undefined) update.poster = url(update.poster);
    if (update.title !== undefined) update.title = text(update.title, 120);
    if (update.subtitle !== undefined) update.subtitle = text(update.subtitle, 200);
    if (update.durationMs !== undefined) update.durationMs = Math.min(20000, Math.max(1000, Number(update.durationMs) || 4200));
    for (const key of ['enabled', 'skippable', 'showOncePerSession', 'allowReplay']) {
      if (update[key] !== undefined) update[key] = Boolean(update[key]);
    }
    update.updatedBy = req.user._id;
    const doc = await SplashScreen.findOneAndUpdate({ key: 'site' }, { $set: update }, { new: true, upsert: true, runValidators: true });
    res.json(doc);
  }));

  /* --------------------------- Admin themes --------------------------- */
  router.post('/admin/themes/:id/publish', protect, role('admin', 'editor'), asyncHandler(async (req, res) => {
    const theme = await Theme.findById(req.params.id);
    if (!theme) return res.status(404).json({ message: 'Theme not found' });
    theme.published = req.body?.published !== false;
    theme.visibility = theme.published ? 'global' : 'private';
    await theme.save();
    res.json(memberTheme(theme.toObject()));
  }));

  router.post('/admin/themes/:id/default', protect, role('admin'), asyncHandler(async (req, res) => {
    const theme = await Theme.findById(req.params.id);
    if (!theme) return res.status(404).json({ message: 'Theme not found' });
    await Theme.updateMany({}, { $set: { active: false } });
    theme.active = true;
    theme.visibility = 'global';
    theme.published = true;
    await theme.save();
    res.json({ message: `${theme.name} is now the default website theme.` });
  }));

  // Admins can remove any theme that belongs to a member (moderation).
  router.delete('/admin/themes/:id/member', protect, role('admin'), asyncHandler(async (req, res) => {
    const theme = await Theme.findById(req.params.id);
    if (!theme) return res.status(404).json({ message: 'Theme not found' });
    await ThemeAsset.deleteMany({ theme: theme._id });
    await theme.deleteOne();
    await Member.updateMany({}, {
      $pull: { 'preferences.savedThemes': theme._id, 'preferences.favouriteThemes': theme._id }
    });
    res.json({ message: 'Theme removed' });
  }));
}
