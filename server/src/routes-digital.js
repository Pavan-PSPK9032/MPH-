import {
  BibleBook, BibleChapter, BibleTranslation, BibleVerse, DailyVerseSchedule,
  PosterBackground, BiblePosterDesign, YouTubeVideo, Song, SongCategory,
  IntegrationSetting, SyncLog, Member, Verse, Settings
} from './models/index.js';
import { protect, protectMember, role, asyncHandler } from './middleware.js';
import { upload, storeFile } from './upload.js';
import {
  ensureBibleMetadata, getTranslations, getChapter, compareVerse, searchVerses,
  getDailyVerse, buildScheduleRow, startBibleImport, getBibleSetting,
  DEFAULT_TIMEZONE, DAILY_POOL, dateKeyInTimeZone, bookDisplayName
} from './services/bible.js';
import {
  syncYouTube, getYouTubeSetting, updateVideoCategory, VIDEO_CATEGORIES,
  DEFAULT_YOUTUBE_HANDLE, DEFAULT_YOUTUBE_CHANNEL_ID
} from './services/youtube.js';
import {
  ensureSongCategories, getSongsSetting, importSongs, syncSongs, SONGS_SOURCE_URL
} from './services/songs.js';

/* Built-in poster backgrounds live in the client bundle (client/public/backgrounds). */
export const BUILTIN_BACKGROUNDS = [
  { id: 'nature', title: 'Green Valley', category: 'nature', url: '/backgrounds/nature.svg', custom: false },
  { id: 'mountains', title: 'Mountain Peaks', category: 'mountains', url: '/backgrounds/mountains.svg', custom: false },
  { id: 'sunrise', title: 'Golden Sunrise', category: 'sunrise', url: '/backgrounds/sunrise.svg', custom: false },
  { id: 'clouds', title: 'Open Sky', category: 'clouds', url: '/backgrounds/clouds.svg', custom: false },
  { id: 'cross', title: 'Cross on the Hill', category: 'cross', url: '/backgrounds/cross.svg', custom: false },
  { id: 'bible', title: 'Open Bible', category: 'bible', url: '/backgrounds/bible.svg', custom: false },
  { id: 'worship', title: 'Worship Lights', category: 'worship', url: '/backgrounds/worship.svg', custom: false },
  { id: 'ocean', title: 'Ocean Shore', category: 'ocean', url: '/backgrounds/ocean.svg', custom: false },
  { id: 'flowers', title: 'Wild Flowers', category: 'flowers', url: '/backgrounds/flowers.svg', custom: false },
  { id: 'gradient', title: 'Gold Gradient', category: 'gradient', url: '/backgrounds/gradient.svg', custom: false },
  { id: 'christmas', title: 'Christmas Glow', category: 'christmas', url: '/backgrounds/christmas.svg', custom: false },
  { id: 'easter', title: 'Easter Morning', category: 'easter', url: '/backgrounds/easter.svg', custom: false }
];

export const POSTER_FORMATS = {
  portrait: { width: 1080, height: 1350, label: 'Instagram Portrait (4:5)' },
  square: { width: 1080, height: 1080, label: 'Instagram Square (1:1)' },
  story: { width: 1080, height: 1920, label: 'Instagram Story (9:16)' },
  facebook: { width: 1200, height: 630, label: 'Facebook Landscape' },
  youtube: { width: 1280, height: 720, label: 'YouTube Thumbnail' },
  landscape: { width: 1350, height: 1080, label: 'Landscape (5:4)' },
  custom: { width: 1080, height: 1350, label: 'Custom Size' }
};
const POSTER_FORMAT_KEYS = Object.keys(POSTER_FORMATS);

const clean = (v, max = 120) => String(v ?? '').trim().slice(0, max);
const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function prefsOf(member) {
  return member.preferences?.toObject ? member.preferences.toObject() : { ...(member.preferences || {}) };
}

async function savePrefs(member, prefs) {
  member.preferences = prefs;
  await member.save({ validateBeforeSave: false });
}

async function settingsSafe() {
  const settings = await Settings.getSite();
  return { logo: settings.logo || '', churchName: settings.churchName || 'Maranatha Prayer House' };
}

export function digitalRoutes(router) {
  /* ============================ Public: Bible ============================ */
  router.get('/public/bible/translations', asyncHandler(async (req, res) => {
    res.json({ data: await getTranslations() });
  }));

  router.get('/public/bible/books', asyncHandler(async (req, res) => {
    const { books, translations } = await ensureBibleMetadata();
    res.json({
      data: books.map((b) => ({
        slug: b.slug, name: b.name, testament: b.testament, category: b.category, chapters: b.chapters, order: b.order,
        names: { en: b.name, te: bookDisplayName(b.slug, 'te', b.name), hi: bookDisplayName(b.slug, 'hi', b.name) }
      })),
      translations: translations.map((t) => ({ code: t.code, name: t.name, language: t.language, shortName: t.shortName, license: t.license, copyright: t.copyright }))
    });
  }));

  router.get('/public/bible/chapter/:translation/:book/:chapter', asyncHandler(async (req, res) => {
    const chapter = await getChapter(req.params.translation, req.params.book, req.params.chapter, { refresh: req.query.refresh === '1' });
    res.json({
      translation: chapter.translation,
      book: chapter.book,
      bookName: bookDisplayName(chapter.book, chapter.translation),
      chapter: chapter.chapter,
      reference: chapter.reference,
      verses: chapter.verses,
      fetchedAt: chapter.fetchedAt,
      copyright: chapter.translationInfo?.copyright || '',
      license: chapter.translationInfo?.license || ''
    });
  }));

  router.get('/public/bible/compare', asyncHandler(async (req, res) => {
    const { book, chapter, verse, langs } = req.query;
    const list = String(langs || 'en,te,hi').split(',').map((l) => l.trim()).filter((l) => ['en', 'te', 'hi'].includes(l));
    res.json(await compareVerse(book, chapter, verse, list.length ? list : ['en', 'te', 'hi']));
  }));

  router.get('/public/bible/search', asyncHandler(async (req, res) => {
    res.json(await searchVerses({ q: req.query.q, lang: req.query.lang, limit: req.query.limit }));
  }));

  /* ========================== Public: Daily verse ======================= */
  router.get('/public/daily-verse', asyncHandler(async (req, res) => {
    const lang = ['en', 'te', 'hi'].includes(req.query.lang) ? req.query.lang : 'en';
    let daily = await getDailyVerse({ language: lang });
    if (!daily) {
      // Fallback to a published admin Verse when the Bible API is unreachable.
      const verse = await Verse.findOne({ active: true, daily: true }).lean() || await Verse.findOne({ active: true }).sort('order').lean();
      if (verse) {
        daily = {
          dateKey: dateKeyInTimeZone(new Date(), DEFAULT_TIMEZONE),
          timezone: DEFAULT_TIMEZONE,
          reference: null,
          displayReference: verse.reference,
          text: verse.text,
          referenceText: verse.reference,
          note: '',
          language: lang,
          background: '',
          featured: false,
          published: true,
          auto: false,
          translations: { [lang]: { text: verse.text, reference: verse.reference } }
        };
      }
    }
    const brand = await settingsSafe();
    res.json({ data: daily, logo: brand.logo, churchName: brand.churchName, backgroundImage: (await PosterBackground.findOne({ enabled: true, category: 'nature' }).sort('order').lean())?.url || '' });
  }));

  /* ============================ Public: Videos =========================== */
  router.get('/public/videos', asyncHandler(async (req, res) => {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(48, Math.max(1, Number(req.query.limit) || 24));
    const filter = {};
    if (req.query.category && VIDEO_CATEGORIES.some((c) => c.key === req.query.category)) filter.category = req.query.category;
    const q = clean(req.query.search, 100);
    if (q) filter.$or = [
      { title: { $regex: escapeRegex(q), $options: 'i' } },
      { description: { $regex: escapeRegex(q), $options: 'i' } }
    ];
    const [total, docs] = await Promise.all([
      YouTubeVideo.countDocuments(filter),
      YouTubeVideo.find(filter).sort({ publishedAt: -1 }).skip((page - 1) * limit).limit(limit).lean()
    ]);
    res.json({
      data: docs.map(({ description, ...v }) => ({ ...v, hasDescription: Boolean(description) })),
      total, page, pages: Math.ceil(total / limit) || 1,
      categories: VIDEO_CATEGORIES
    });
  }));

  router.get('/public/videos/:id', asyncHandler(async (req, res) => {
    const doc = await YouTubeVideo.findOne({ videoId: req.params.id }).lean();
    if (!doc) return res.status(404).json({ message: 'Video not found' });
    res.json(doc);
  }));

  /* ============================ Public: Songs ============================ */
  router.get('/public/songs', asyncHandler(async (req, res) => {
    await ensureSongCategories();
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 30));
    const filter = { active: true };
    if (req.query.category && req.query.category !== 'all') filter.category = clean(req.query.category, 40);
    if (req.query.language && ['en', 'te', 'hi'].includes(req.query.language)) filter.language = req.query.language;
    const q = clean(req.query.search, 100);
    if (q) {
      const rx = new RegExp(escapeRegex(q), 'i');
      filter.$or = [{ title: rx }, { number: rx }, { lyrics: rx }];
    }
    const [total, docs, categories] = await Promise.all([
      Song.countDocuments(filter),
      Song.find(filter).sort({ number: 1, title: 1 }).skip((page - 1) * limit).limit(limit).lean(),
      SongCategory.find().sort('order').lean()
    ]);
    res.json({
      data: docs.map((s) => ({ _id: s._id, sourceId: s.sourceId, number: s.number, title: s.title, language: s.language, category: s.category, updatedAt: s.updatedAtSource || s.updatedAt })),
      total, page, pages: Math.ceil(total / limit) || 1,
      categories
    });
  }));

  router.get('/public/songs/:id', asyncHandler(async (req, res) => {
    const id = req.params.id;
    const query = /^[a-f0-9]{24}$/i.test(id) ? { $or: [{ _id: id }, { sourceId: id }] } : { sourceId: id };
    const doc = await Song.findOne({ active: true, ...query }).lean();
    if (!doc) return res.status(404).json({ message: 'Song not found' });
    res.json(doc);
  }));

  /* ========================= Public: Verse Studio ======================== */
  router.get('/public/studio/backgrounds', asyncHandler(async (req, res) => {
    const custom = await PosterBackground.find({ enabled: true }).sort('order createdAt').lean();
    res.json({
      data: [
        ...BUILTIN_BACKGROUNDS,
        ...custom.map((b) => ({ id: String(b._id), _id: b._id, title: b.title, category: b.category, url: b.url, custom: true }))
      ],
      categories: [
        ['nature', 'Nature & Landscapes'], ['mountains', 'Mountains'], ['sunrise', 'Sunrise & Sunset'], ['clouds', 'Sky & Clouds'],
        ['cross', 'Cross & Worship'], ['bible', 'Open Bible'], ['worship', 'Worship'], ['church', 'Church Interiors'], ['ocean', 'Ocean & Water'],
        ['flowers', 'Flowers & Gardens'], ['abstract', 'Abstract Backgrounds'], ['gradient', 'Gradients'], ['christmas', 'Christmas'], ['easter', 'Easter']
      ],
      formats: POSTER_FORMATS
    });
  }));

  router.get('/public/integrations', asyncHandler(async (req, res) => {
    const [youtube, songs, bible, videos, songsCount, chapters] = await Promise.all([
      getYouTubeSetting(), getSongsSetting(), getBibleSetting(),
      YouTubeVideo.countDocuments(), Song.countDocuments({ active: true }), BibleChapter.countDocuments()
    ]);
    res.json({
      youtube: { status: youtube.status, channelId: youtube.externalId, handle: youtube.handle, lastSyncAt: youtube.lastSyncAt, lastSuccessAt: youtube.lastSuccessAt, videos },
      songs: { status: songs.status, source: SONGS_SOURCE_URL, lastSyncAt: songs.lastSyncAt, songs: songsCount },
      bible: { status: bible.status, lastSyncAt: bible.lastSyncAt, chapters, timezone: bible.details?.timezone || DEFAULT_TIMEZONE }
    });
  }));

  /* ============================ Member library =========================== */
  router.get('/member/bible/library', protectMember, asyncHandler(async (req, res) => {
    const p = prefsOf(req.member);
    res.json({
      favouriteVerses: p.favouriteVerses || [],
      readingHistory: p.readingHistory || [],
      readingProgress: p.readingProgress || {},
      favouriteSongs: p.favouriteSongs || [],
      recentSongs: p.recentSongs || []
    });
  }));

  router.post('/member/bible/favourite', protectMember, asyncHandler(async (req, res) => {
    const reference = clean(req.body?.reference, 80).toLowerCase();
    if (!/^[a-z0-9 -]+:\d+:\d+$/.test(reference)) return res.status(400).json({ message: 'Send a verse reference such as john:3:16.' });
    const p = prefsOf(req.member);
    const list = (p.favouriteVerses || []).map(String);
    const has = list.includes(reference);
    p.favouriteVerses = has ? list.filter((r) => r !== reference) : [reference, ...list].slice(0, 300);
    await savePrefs(req.member, p);
    res.json({ favourite: !has, favouriteVerses: p.favouriteVerses });
  }));

  router.post('/member/bible/reading', protectMember, asyncHandler(async (req, res) => {
    const book = clean(req.body?.book, 40).toLowerCase().replace(/\s+/g, '-');
    const chapter = Number(req.body?.chapter);
    const verse = req.body?.verse ? Number(req.body.verse) : null;
    if (!book || !Number.isInteger(chapter) || chapter < 1) return res.status(400).json({ message: 'Book and chapter are required.' });
    const p = prefsOf(req.member);
    const history = (p.readingHistory || []).filter((h) => !(h.book === book && h.chapter === chapter && (h.verse || null) === verse));
    history.unshift({ book, chapter, verse: verse || null, at: new Date() });
    p.readingHistory = history.slice(0, 30);
    const progress = { ...(p.readingProgress || {}) };
    const current = progress[book];
    const latest = typeof current === 'number' ? current : Number(current?.chapter || 0);
    if (!current || chapter > latest) progress[book] = { chapter, updatedAt: new Date() };
    p.readingProgress = progress;
    await savePrefs(req.member, p);
    res.json({ readingHistory: p.readingHistory, readingProgress: p.readingProgress });
  }));

  router.post('/member/songs/:id/favourite', protectMember, asyncHandler(async (req, res) => {
    const id = req.params.id;
    const query = /^[a-f0-9]{24}$/i.test(id) ? { $or: [{ _id: id }, { sourceId: id }] } : { sourceId: id };
    const song = await Song.findOne({ active: true, ...query }).lean();
    if (!song) return res.status(404).json({ message: 'Song not found' });
    const songId = String(song._id);
    const p = prefsOf(req.member);
    const list = (p.favouriteSongs || []).map(String);
    const has = list.includes(songId);
    p.favouriteSongs = has ? list.filter((s) => s !== songId) : [songId, ...list].slice(0, 300);
    await savePrefs(req.member, p);
    res.json({ favourite: !has, favouriteSongs: p.favouriteSongs });
  }));

  router.post('/member/songs/:id/recent', protectMember, asyncHandler(async (req, res) => {
    const p = prefsOf(req.member);
    const id = clean(req.params.id, 80);
    p.recentSongs = [{ songId: id, at: new Date() }, ...(p.recentSongs || []).filter((r) => r.songId !== id)].slice(0, 20);
    await savePrefs(req.member, p);
    res.json({ recentSongs: p.recentSongs });
  }));

  /* ============================ Poster designs =========================== */
  router.get('/member/studio/designs', protectMember, asyncHandler(async (req, res) => {
    const data = await BiblePosterDesign.find({ owner: req.member._id }).sort('-updatedAt').limit(60).lean();
    res.json({ data });
  }));

  router.post('/member/studio/designs', protectMember, asyncHandler(async (req, res) => {
    const name = clean(req.body?.name, 80) || 'My Bible poster';
    const format = POSTER_FORMAT_KEYS.includes(req.body?.format) ? req.body.format : 'portrait';
    const data = req.body?.data && typeof req.body.data === 'object' ? req.body.data : {};
    if (JSON.stringify(data).length > 500000) return res.status(400).json({ message: 'This design is too large to save.' });
    const count = await BiblePosterDesign.countDocuments({ owner: req.member._id });
    if (count >= 100) return res.status(400).json({ message: 'You can keep up to 100 saved designs. Delete one first.' });
    const doc = await BiblePosterDesign.create({
      owner: req.member._id, name, format, data,
      thumbnail: clean(req.body?.thumbnail, 500000)
    });
    res.status(201).json(doc);
  }));

  router.patch('/member/studio/designs/:id', protectMember, asyncHandler(async (req, res) => {
    const doc = await BiblePosterDesign.findOne({ _id: req.params.id, owner: req.member._id });
    if (!doc) return res.status(404).json({ message: 'Design not found' });
    if (req.body?.name) doc.name = clean(req.body.name, 80);
    if (POSTER_FORMAT_KEYS.includes(req.body?.format)) doc.format = req.body.format;
    if (req.body?.data && typeof req.body.data === 'object') {
      if (JSON.stringify(req.body.data).length > 500000) return res.status(400).json({ message: 'This design is too large to save.' });
      doc.data = req.body.data;
    }
    if (req.body?.thumbnail !== undefined) doc.thumbnail = clean(req.body.thumbnail, 500000);
    await doc.save();
    res.json(doc);
  }));

  router.delete('/member/studio/designs/:id', protectMember, asyncHandler(async (req, res) => {
    const doc = await BiblePosterDesign.findOneAndDelete({ _id: req.params.id, owner: req.member._id });
    if (!doc) return res.status(404).json({ message: 'Design not found' });
    res.json({ success: true });
  }));

  router.post('/member/studio/upload', protectMember, upload.single('file'), asyncHandler(async (req, res) => {
    if (!req.file) return res.status(400).json({ message: 'Choose an image.' });
    if (!/^image\/(jpeg|png|webp)$/.test(req.file.mimetype)) return res.status(400).json({ message: 'Use a JPG, PNG or WebP image.' });
    const media = await storeFile(req.file, req);
    res.status(201).json({ url: media.url });
  }));

  /* ============================ Admin: statuses ========================== */
  const adminEditor = [protect, role('admin', 'editor')];

  router.get('/admin/integrations', protect, asyncHandler(async (req, res) => {
    const [youtube, songs, bible, videos, songsCount, chapters, verses, logs, designs] = await Promise.all([
      getYouTubeSetting(), getSongsSetting(), getBibleSetting(),
      YouTubeVideo.countDocuments(), Song.countDocuments({ active: true }), BibleChapter.countDocuments(),
      BibleVerse.countDocuments(), SyncLog.find().sort('-createdAt').limit(25).lean(),
      BiblePosterDesign.countDocuments()
    ]);
    res.json({
      youtube: { ...youtube, videos, apiKeyConfigured: Boolean(process.env.YOUTUBE_API_KEY), categories: VIDEO_CATEGORIES },
      songs: { ...songs, songs: songsCount },
      bible: { ...bible, chapters, verses, translations: await BibleTranslation.find().sort('order').lean() },
      posterDesigns: designs,
      logs
    });
  }));

  router.get('/admin/integrations/logs', protect, asyncHandler(async (req, res) => {
    const filter = {};
    if (req.query.integration) filter.integration = clean(req.query.integration, 30);
    res.json({ data: await SyncLog.find(filter).sort('-createdAt').limit(100).lean() });
  }));

  /* ============================ Admin: YouTube =========================== */
  router.post('/admin/integrations/youtube/sync', adminEditor, asyncHandler(async (req, res) => {
    try {
      res.json(await syncYouTube({ trigger: 'manual' }));
    } catch (err) {
      res.status(502).json({ message: err.message });
    }
  }));

  router.put('/admin/integrations/youtube', protect, role('admin'), asyncHandler(async (req, res) => {
    const channelId = clean(req.body?.channelId, 60) || process.env.YOUTUBE_CHANNEL_ID || DEFAULT_YOUTUBE_CHANNEL_ID;
    if (!/^UC[A-Za-z0-9_-]{20,}$/.test(channelId)) return res.status(400).json({ message: 'Enter a valid YouTube channel ID (it starts with UC).' });
    const update = {
      externalId: channelId,
      handle: clean(req.body?.handle, 80) || DEFAULT_YOUTUBE_HANDLE,
      enabled: req.body?.enabled !== false
    };
    if (req.body?.enabled === false) update.status = 'not_configured';
    const doc = await IntegrationSetting.findOneAndUpdate({ key: 'youtube' }, { $set: update }, { new: true, upsert: true }).lean();
    res.json(doc);
  }));

  router.patch('/admin/integrations/videos/:id', adminEditor, asyncHandler(async (req, res) => {
    res.json(await updateVideoCategory(req.params.id, req.body?.category));
  }));

  /* ============================= Admin: Songs ============================ */
  router.post('/admin/integrations/songs/import', adminEditor, asyncHandler(async (req, res) => {
    const list = Array.isArray(req.body?.songs) ? req.body.songs : Array.isArray(req.body) ? req.body : null;
    if (!list) return res.status(400).json({ message: 'Send { "songs": [ ... ] } with an authorised export.' });
    res.json(await importSongs(list, 'admin-import'));
  }));

  router.post('/admin/integrations/songs/sync', adminEditor, asyncHandler(async (req, res) => {
    try {
      res.json(await syncSongs({ trigger: 'manual' }));
    } catch (err) {
      res.status(err.status || 502).json({ message: err.message });
    }
  }));

  router.put('/admin/integrations/songs', protect, role('admin'), asyncHandler(async (req, res) => {
    const update = { enabled: req.body?.enabled !== false };
    const doc = await IntegrationSetting.findOneAndUpdate({ key: 'songs' }, { $set: update }, { new: true, upsert: true }).lean();
    res.json(doc);
  }));

  /* ============================= Admin: Bible ============================ */
  router.put('/admin/integrations/bible', protect, role('admin'), asyncHandler(async (req, res) => {
    const timezone = clean(req.body?.timezone, 60) || DEFAULT_TIMEZONE;
    try { new Intl.DateTimeFormat('en', { timeZone: timezone }); }
    catch { return res.status(400).json({ message: 'Use a valid timezone such as Asia/Kolkata.' }); }
    const details = {
      timezone,
      autoDaily: req.body?.autoDaily !== false
    };
    const set = { enabled: req.body?.enabled !== false, 'details.timezone': details.timezone, 'details.autoDaily': details.autoDaily };
    const doc = await IntegrationSetting.findOneAndUpdate({ key: 'bible' }, { $set: set }, { new: true, upsert: true }).lean();
    res.json(doc);
  }));

  router.post('/admin/integrations/bible/import', adminEditor, asyncHandler(async (req, res) => {
    const scope = req.body?.scope === 'all' ? 'all' : 'new';
    const job = await startBibleImport({ scope, createdBy: req.user._id });
    res.status(202).json({ message: 'Bible import started in the background.', job });
  }));

  router.get('/admin/integrations/bible/status', protect, asyncHandler(async (req, res) => {
    const setting = await getBibleSetting();
    res.json({
      status: setting.status,
      lastSyncAt: setting.lastSyncAt,
      lastSuccessAt: setting.lastSuccessAt,
      lastError: setting.lastError,
      details: setting.details,
      chapters: await BibleChapter.countDocuments(),
      verses: await BibleVerse.countDocuments(),
      books: await BibleBook.countDocuments()
    });
  }));

  router.get('/admin/integrations/bible/preview', adminEditor, asyncHandler(async (req, res) => {
    res.json(await compareVerse(req.query.book, req.query.chapter, req.query.verse, ['en', 'te', 'hi']));
  }));

  router.post('/admin/integrations/bible/chapter/refresh', adminEditor, asyncHandler(async (req, res) => {
    const { translation, book, chapter } = req.body || {};
    res.json(await getChapter(translation, book, chapter, { refresh: true }));
  }));

  /* ========================= Admin: Daily verse schedule ================= */
  router.get('/admin/daily-verses', protect, asyncHandler(async (req, res) => {
    const filter = {};
    if (req.query.from || req.query.to) {
      filter.dateKey = {};
      if (req.query.from) filter.dateKey.$gte = clean(req.query.from, 10);
      if (req.query.to) filter.dateKey.$lte = clean(req.query.to, 10);
    }
    const [data, setting] = await Promise.all([
      DailyVerseSchedule.find(filter).sort('dateKey').limit(400).lean(),
      getBibleSetting()
    ]);
    res.json({
      data,
      today: dateKeyInTimeZone(new Date(), setting.details?.timezone || DEFAULT_TIMEZONE),
      timezone: setting.details?.timezone || DEFAULT_TIMEZONE,
      autoDaily: setting.details?.autoDaily !== false,
      pool: DAILY_POOL.map(([book, chapter, verse]) => ({ book, chapter, verse }))
    });
  }));

  router.post('/admin/daily-verses', adminEditor, asyncHandler(async (req, res) => {
    const b = req.body || {};
    try {
      const doc = await buildScheduleRow({
        dateKey: clean(b.dateKey, 10), book: b.book, chapter: b.chapter, verse: b.verse,
        note: b.note, background: b.background, featured: b.featured, published: b.published,
        createdBy: req.user._id
      });
      res.status(201).json(doc);
    } catch (err) {
      res.status(err.status || 400).json({ message: err.message });
    }
  }));

  router.patch('/admin/daily-verses/:id', adminEditor, asyncHandler(async (req, res) => {
    const doc = await DailyVerseSchedule.findById(req.params.id);
    if (!doc) return res.status(404).json({ message: 'Scheduled verse not found' });
    const b = req.body || {};
    if (b.featured !== undefined) doc.featured = Boolean(b.featured);
    if (b.published !== undefined) doc.published = Boolean(b.published);
    if (b.background !== undefined) doc.background = clean(b.background, 800);
    if (b.note && typeof b.note === 'object') {
      doc.note = { en: clean(b.note.en, 400), te: clean(b.note.te, 400), hi: clean(b.note.hi, 400) };
    }
    if (b.displayReference !== undefined) doc.displayReference = clean(b.displayReference, 80);
    await doc.save();
    res.json(doc);
  }));

  router.delete('/admin/daily-verses/:id', adminEditor, asyncHandler(async (req, res) => {
    const doc = await DailyVerseSchedule.findByIdAndDelete(req.params.id);
    if (!doc) return res.status(404).json({ message: 'Scheduled verse not found' });
    res.json({ success: true });
  }));

  /* ======================== Admin: Poster backgrounds ==================== */
  router.get('/admin/studio/backgrounds', protect, asyncHandler(async (req, res) => {
    const custom = await PosterBackground.find().sort('order createdAt').lean();
    res.json({ builtin: BUILTIN_BACKGROUNDS, custom });
  }));

  router.post('/admin/studio/backgrounds', adminEditor, upload.single('file'), asyncHandler(async (req, res) => {
    if (!req.file) return res.status(400).json({ message: 'Choose a background image.' });
    if (!/^image\/(jpeg|png|webp|avif)$/.test(req.file.mimetype)) return res.status(400).json({ message: 'Use a JPG, PNG, WebP or AVIF image.' });
    const title = clean(req.body?.title, 80);
    if (!title) return res.status(400).json({ message: 'Give the background a title.' });
    const category = clean(req.body?.category, 30) || 'nature';
    if (!BUILTIN_BACKGROUNDS.some((b) => b.category === category)) return res.status(400).json({ message: 'Choose a valid background category.' });
    const media = await storeFile(req.file, req);
    const doc = await PosterBackground.create({
      title, category, url: media.url, publicId: media.publicId, custom: true,
      uploadedBy: req.user._id
    });
    res.status(201).json(doc);
  }));

  router.patch('/admin/studio/backgrounds/:id', adminEditor, asyncHandler(async (req, res) => {
    const doc = await PosterBackground.findByIdAndUpdate(req.params.id, {
      $set: {
        ...(req.body?.title ? { title: clean(req.body.title, 80) } : {}),
        ...(req.body?.category ? { category: clean(req.body.category, 30) } : {}),
        ...(req.body?.enabled !== undefined ? { enabled: Boolean(req.body.enabled) } : {}),
        ...(req.body?.order !== undefined ? { order: Number(req.body.order) || 0 } : {})
      }
    }, { new: true, runValidators: true }).lean();
    if (!doc) return res.status(404).json({ message: 'Background not found' });
    res.json(doc);
  }));

  router.delete('/admin/studio/backgrounds/:id', adminEditor, asyncHandler(async (req, res) => {
    const doc = await PosterBackground.findByIdAndDelete(req.params.id);
    if (!doc) return res.status(404).json({ message: 'Background not found' });
    res.json({ success: true });
  }));
}

/** Called once the database is ready. Starts light background sync work. */
export async function startIntegrationJobs() {
  try {
    await ensureBibleMetadata();
    await ensureSongCategories();
  } catch (err) { console.warn('[integrations] setup:', err.message); }
  setTimeout(() => { syncYouTube({ trigger: 'startup' }).catch((err) => console.warn('[youtube] startup sync:', err.message)); }, 4000);
  setInterval(() => { syncYouTube({ trigger: 'scheduled' }).catch(() => {}); }, 30 * 60 * 1000).unref();
  // Daily verse rows are created on demand, and once at start for today.
  setTimeout(() => { getDailyVerse().catch(() => {}); }, 6000);
}
