import {
  BibleTranslation, BibleBook, BibleChapter, BibleVerse,
  DailyVerseSchedule, IntegrationSetting, SyncLog
} from '../models/index.js';

/**
 * Digital Bible service.
 *
 * Real source: Midvash free Bible API (https://api.midvash.com/v1).
 * Translations:
 *   English - World English Bible (web), public domain.
 *   Telugu  - Indian Revised Version (irv-te), CC BY-SA 4.0.
 *   Hindi   - Indian Revised Version (irv-hi), CC BY-SA 4.0.
 * Chapters are fetched on demand and cached in MongoDB. Verses are never
 * generated or translated by this server.
 */
export const BIBLE_API_BASE = (process.env.BIBLE_API_BASE || 'https://api.midvash.com/v1').replace(/\/+$/, '');

export const DEFAULT_TRANSLATIONS = [
  {
    code: 'en', name: 'World English Bible', language: 'English', versionSlug: 'web', shortName: 'WEB',
    license: 'Public Domain (CC0)', copyright: 'World English Bible (WEB). Public Domain.', order: 0
  },
  {
    code: 'te', name: 'ఇండియన్ రివైజ్డ్ వెర్షన్ (IRV) తెలుగు', language: 'Telugu', versionSlug: 'irv-te', shortName: 'IRV-TE',
    license: 'CC BY-SA 4.0',
    copyright: 'ఇండియన్ రివైజ్డ్ వెర్షన్ (IRV-TE). Copyright © 2017, 2019 Bridge Connectivity Solutions. CC BY-SA 4.0. Source: eBible.org.',
    order: 1
  },
  {
    code: 'hi', name: 'इंडियन रिवाइज्ड वर्जन (IRV) हिंदी', language: 'Hindi', versionSlug: 'irv-hi', shortName: 'IRV-HI',
    license: 'CC BY-SA 4.0',
    copyright: 'इंडियन रिवाइज्ड वर्जन हिंदी (IRV-HI). Copyright © 2017, 2018, 2019 Bridge Connectivity Solutions. CC BY-SA 4.0. Source: eBible.org.',
    order: 2
  }
];

export const DEFAULT_TIMEZONE = 'Asia/Kolkata';
const BOOK_NAMES = {
  te: {
    genesis: 'ఆదికాండము', exodus: 'నిర్గమకాండము', leviticus: 'లేవీయకాండము', numbers: 'సంఖ్యాకాండము', deuteronomy: 'ద్వితీయోపదేశకాండము',
    joshua: 'యెహోషువ', judges: 'న్యాయాధిపతులు', ruth: 'రూతు', '1 samuel': '1 సమూయేలు', '2 samuel': '2 సమూయేలు',
    '1 kings': '1 రాజులు', '2 kings': '2 రాజులు', '1 chronicles': '1 దినవృత్తాంతములు', '2 chronicles': '2 దినవృత్తాంతములు',
    ezra: 'ఎజ్రా', nehemiah: 'నెహెమ్యా', esther: 'ఎస్తేరు', job: 'యోబు', psalms: 'కీర్తనలు', psalm: 'కీర్తనలు',
    proverbs: 'సామెతలు', ecclesiastes: 'ప్రసంగి', 'song of solomon': 'పరమగీతము', isaiah: 'యెషయా', jeremiah: 'యిర్మీయా',
    lamentations: 'విలాపవాక్యములు', ezekiel: 'యెహెజ్కేలు', daniel: 'దానియేలు', hosea: 'హోషేయ', joel: 'యోవేలు',
    amos: 'ఆమోసు', obadiah: 'ఓబద్యా', jonah: 'యోనా', micah: 'మీకా', nahum: 'నహూము', habakkuk: 'హబక్కూకు',
    zephaniah: 'జెఫన్యా', haggai: 'హగ్గయి', zechariah: 'జెకర్యా', malachi: 'మలాకీ',
    matthew: 'మత్తయి', mark: 'మార్కు', luke: 'లూకా', john: 'యోహాను', acts: 'అపోస్తలుల కార్యములు',
    romans: 'రోమీయులకు', '1 corinthians': '1 కొరింథీయులకు', '2 corinthians': '2 కొరింథీయులకు', galatians: 'గలతీయులకు',
    ephesians: 'ఎఫెసీయులకు', philippians: 'ఫిలిప్పీయులకు', colossians: 'కొలస్సీయులకు', '1 thessalonians': '1 థెస్సలొనీకయులకు',
    '2 thessalonians': '2 థెస్సలొనీకయులకు', '1 timothy': '1 తిమోతికి', '2 timothy': '2 తిమోతికి', titus: 'తీతుకు',
    philemon: 'ఫిలేమోనుకు', hebrews: 'హెబ్రీయులకు', james: 'యాకోబు', '1 peter': '1 పేతురు', '2 peter': '2 పేతురు',
    '1 john': '1 యోహాను', '2 john': '2 యోహాను', '3 john': '3 యోహాను', jude: 'యూదా', revelation: 'ప్రకటన'
  },
  hi: {
    genesis: 'उत्पत्ति', exodus: 'निर्गमन', leviticus: 'लैव्यव्यवस्था', numbers: 'गिनती', deuteronomy: 'व्यवस्थाविवरण',
    joshua: 'यहोशू', judges: 'न्यायियों', ruth: 'रूत', '1 samuel': '1 शमूएल', '2 samuel': '2 शमूएल',
    '1 kings': '1 राजाओं', '2 kings': '2 राजाओं', '1 chronicles': '1 इतिहास', '2 chronicles': '2 इतिहास',
    ezra: 'एज्रा', nehemiah: 'नहेम्याह', esther: 'एस्तेर', job: 'अय्यूब', psalms: 'भजन संहिता', psalm: 'भजन संहिता',
    proverbs: 'नीतिवचन', ecclesiastes: 'सभोपदेशक', 'song of solomon': 'श्रेष्ठगीत', isaiah: 'यशायाह', jeremiah: 'यिर्मयाह',
    lamentations: 'विलापगीत', ezekiel: 'यहेजकेल', daniel: 'दानिय्येल', hosea: 'होशे', joel: 'योएल',
    amos: 'आमोस', obadiah: 'ओबद्याह', jonah: 'योना', micah: 'मीका', nahum: 'नहूम', habakkuk: 'हबक्कूक',
    zephaniah: 'सपन्याह', haggai: 'हाग्गै', zechariah: 'जकर्याह', malachi: 'मलाकी',
    matthew: 'मत्ती', mark: 'मरकुस', luke: 'लूका', john: 'यूहन्ना', acts: 'प्रेरितों के काम',
    romans: 'रोमियों', '1 corinthians': '1 कुरिन्थियों', '2 corinthians': '2 कुरिन्थियों', galatians: 'गलातियों',
    ephesians: 'इफिसियों', philippians: 'फिलिप्पियों', colossians: 'कुलुस्सियों', '1 thessalonians': '1 थिस्सलुनीकियों',
    '2 thessalonians': '2 थिस्सलुनीकियों', '1 timothy': '1 तीमुथियुस', '2 timothy': '2 तीमुथियुस', titus: 'तीतुस',
    philemon: 'फिलेमोन', hebrews: 'इब्रानियों', james: 'याकूब', '1 peter': '1 पतरस', '2 peter': '2 पतरस',
    '1 john': '1 यूहन्ना', '2 john': '2 यूहन्ना', '3 john': '3 यूहन्ना', jude: 'यहूदा', revelation: 'प्रकाशितवाक्य'
  }
};

const BOOK_ORDER = [
  'genesis', 'exodus', 'leviticus', 'numbers', 'deuteronomy', 'joshua', 'judges', 'ruth',
  '1 samuel', '2 samuel', '1 kings', '2 kings', '1 chronicles', '2 chronicles', 'ezra', 'nehemiah',
  'esther', 'job', 'psalms', 'proverbs', 'ecclesiastes', 'song of solomon', 'isaiah', 'jeremiah',
  'lamentations', 'ezekiel', 'daniel', 'hosea', 'joel', 'amos', 'obadiah', 'jonah', 'micah',
  'nahum', 'habakkuk', 'zephaniah', 'haggai', 'zechariah', 'malachi',
  'matthew', 'mark', 'luke', 'john', 'acts', 'romans', '1 corinthians', '2 corinthians', 'galatians',
  'ephesians', 'philippians', 'colossians', '1 thessalonians', '2 thessalonians', '1 timothy',
  '2 timothy', 'titus', 'philemon', 'hebrews', 'james', '1 peter', '2 peter', '1 john', '2 john',
  '3 john', 'jude', 'revelation'
];

// Well-known references used for automatic daily verses. The text is always
// read from the verified Bible API, never written by hand.
export const DAILY_POOL = [
  ['john', 3, 16], ['psalms', 23, 1], ['philippians', 4, 13], ['jeremiah', 29, 11], ['isaiah', 41, 10],
  ['proverbs', 3, 5], ['romans', 8, 28], ['matthew', 11, 28], ['joshua', 1, 9], ['psalms', 46, 1],
  ['2 corinthians', 12, 9], ['isaiah', 40, 31], ['psalms', 119, 105], ['romans', 5, 8], ['ephesians', 2, 8],
  ['1 peter', 5, 7], ['matthew', 6, 33], ['psalms', 27, 1], ['hebrews', 11, 1], ['john', 14, 6],
  ['romans', 10, 9], ['galatians', 5, 22], ['psalms', 91, 1], ['isaiah', 43, 2], ['matthew', 28, 19],
  ['john', 14, 27], ['philippians', 4, 6], ['psalms', 34, 8], ['colossians', 3, 23], ['1 corinthians', 13, 4]
];

const bad = (message, status = 400) => Object.assign(new Error(message), { status });
const cleanSlug = (value) => String(value || '').trim().toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export async function getBibleSetting() {
  const existing = await IntegrationSetting.findOne({ key: 'bible' }).lean();
  return {
    key: 'bible',
    enabled: existing?.enabled !== false,
    status: existing?.status || 'not_configured',
    lastSyncAt: existing?.lastSyncAt || null,
    lastSuccessAt: existing?.lastSuccessAt || null,
    lastError: existing?.lastError || '',
    details: existing?.details || {}
  };
}

/** Load or fetch the translation list and the 66 book records. */
export async function ensureBibleMetadata() {
  let translations = await BibleTranslation.find().sort('order').lean();
  if (!translations.length) {
    for (const item of DEFAULT_TRANSLATIONS) {
      await BibleTranslation.updateOne({ code: item.code }, { $set: item }, { upsert: true });
    }
    translations = await BibleTranslation.find().sort('order').lean();
  }
  let books = await BibleBook.find().sort('order').lean();
  if (books.length < 66) {
    try {
      const res = await fetch(`${BIBLE_API_BASE}/books`, { headers: { 'User-Agent': 'MPHWebsite/1.0' } });
      if (!res.ok) throw new Error(`Bible book list failed (${res.status})`);
      const json = await res.json();
      const data = Array.isArray(json.data) ? json.data : [];
      for (const item of data) {
        const slug = typeof item.slug === 'string' ? item.slug : item.slug?.en;
        const name = typeof item.name === 'string' ? item.name : item.name?.en;
        if (!slug || !name) continue;
        await BibleBook.updateOne({ slug }, {
          $set: {
            slug, bookId: item.id || 0, name,
            testament: item.testament === 'new' ? 'new' : 'old',
            category: item.category || '',
            chapters: item.chapters || 0,
            order: item.id || BOOK_ORDER.indexOf(slug) + 1
          }
        }, { upsert: true });
      }
      books = await BibleBook.find().sort('order').lean();
    } catch (err) {
      console.warn('[bible] book metadata fetch failed:', err.message);
    }
  }
  return { translations, books };
}

export async function getTranslations() {
  let list = await BibleTranslation.find({ enabled: true }).sort('order').lean();
  if (!list.length) {
    await ensureBibleMetadata();
    list = await BibleTranslation.find({ enabled: true }).sort('order').lean();
  }
  return list;
}

export function bookDisplayName(book, code, fallback) {
  const key = String(book || '').toLowerCase();
  return BOOK_NAMES[code]?.[key] || fallback || String(book || '').replace(/\b\w/g, (c) => c.toUpperCase());
}

/** Fetch a chapter from the API, cache it and index its verses. */
export async function getChapter(code, bookSlug, chapterNumber, { refresh = false } = {}) {
  const codeKey = String(code || 'en').toLowerCase();
  const book = cleanSlug(bookSlug);
  const chapter = Number(chapterNumber);
  if (!book || !Number.isInteger(chapter) || chapter < 1) throw bad('Choose a valid book and chapter.');
  const translation = await BibleTranslation.findOne({ code: codeKey, enabled: true }).lean();
  if (!translation) throw bad('That Bible translation is not available.');
  const cacheKey = { translation: codeKey, book, chapter };
  if (!refresh) {
    const cached = await BibleChapter.findOne(cacheKey).lean();
    if (cached) return { ...cached, translationInfo: translation };
  }
  const url = `${BIBLE_API_BASE}/${encodeURIComponent(translation.versionSlug)}/${encodeURIComponent(book)}/${chapter}`;
  const res = await fetch(url, { headers: { 'User-Agent': 'MPHWebsite/1.0' } });
  if (res.status === 404) throw bad('That chapter was not found.', 404);
  if (!res.ok) throw bad(`The Bible source did not respond (${res.status}). Try again later.`, 502);
  const json = await res.json();
  const data = json.data || {};
  const list = Array.isArray(data.verses) ? data.verses : [];
  const start = Number(data.verse) || 1;
  const verses = list.map((text, index) => ({ number: start + index, text: String(text || '').trim() })).filter((v) => v.text);
  if (!verses.length) throw bad('This chapter has no verses in the selected translation.', 404);
  const meta = json.meta || {};
  const doc = {
    ...cacheKey,
    verses,
    reference: meta.reference || `${book} ${chapter}`,
    fetchedAt: new Date()
  };
  await BibleChapter.updateOne(cacheKey, { $set: doc }, { upsert: true });
  if (verses.length) {
    await BibleVerse.bulkWrite(verses.map((v) => ({
      updateOne: {
        filter: { translation: codeKey, book, chapter, verse: v.number },
        update: { $set: { text: v.text } },
        upsert: true
      }
    })), { ordered: false });
  }
  await IntegrationSetting.findOneAndUpdate({ key: 'bible' }, {
    $set: {
      status: 'connected',
      lastSuccessAt: new Date(),
      lastError: '',
      'details.cachedChapters': await BibleChapter.countDocuments(),
      'details.license': `${translation.shortName || translation.name} - ${translation.license || ''}`
    }
  }, { upsert: true }).catch(() => {});
  return { ...doc, translationInfo: translation };
}

/** Return the same verse in the requested languages (default: all three). */
export async function compareVerse(bookSlug, chapterNumber, verseNumber, langs = ['en', 'te', 'hi']) {
  const book = cleanSlug(bookSlug);
  const chapter = Number(chapterNumber);
  const verse = Number(verseNumber);
  if (!book || !Number.isInteger(chapter) || !Number.isInteger(verse) || verse < 1) throw bad('Choose a valid verse reference.');
  const results = [];
  for (const code of langs) {
    try {
      const ch = await getChapter(code, book, chapter);
      const found = ch.verses.find((v) => v.number === verse);
      if (found) {
        results.push({
          lang: code, text: found.text,
          reference: `${bookDisplayName(book, code, ch.reference?.replace(/\s\d+$/, '') || book)} ${chapter}:${verse}`,
          translation: ch.translationInfo?.name || '', license: ch.translationInfo?.license || '', copyright: ch.translationInfo?.copyright || ''
        });
      }
    } catch (err) {
      results.push({ lang: code, error: err.message });
    }
  }
  if (!results.some((r) => r.text)) throw bad('This verse is not available in the selected translations.', 404);
  return {
    book, chapter, verse,
    displayReference: `${bookDisplayName(book, 'en')} ${chapter}:${verse}`,
    versions: results
  };
}

export async function searchVerses({ q, lang = 'en', limit = 25 } = {}) {
  const query = String(q || '').trim();
  if (query.length < 2) throw bad('Type at least two characters to search.');
  const code = ['en', 'te', 'hi'].includes(lang) ? lang : 'en';
  const cap = Math.min(50, Math.max(1, Number(limit) || 25));
  const rx = new RegExp(escapeRegex(query), 'i');
  const docs = await BibleVerse.find({ translation: code, text: rx }).limit(cap).lean();
  const [books, translations] = await Promise.all([BibleBook.find().lean(), getTranslations()]);
  const bookMap = new Map(books.map((b) => [b.slug, b]));
  const indexed = await BibleVerse.countDocuments({ translation: code });
  return {
    query, lang: code, total: docs.length, indexedVerses: indexed,
    results: docs.map((d) => {
      const book = bookMap.get(d.book);
      return {
        book: d.book, chapter: d.chapter, verse: d.verse, text: d.text,
        bookName: bookDisplayName(d.book, code, book?.name || d.book),
        reference: `${bookDisplayName(d.book, code, book?.name || d.book)} ${d.chapter}:${d.verse}`
      };
    }),
    license: translations.find((t) => t.code === code)?.copyright || ''
  };
}

/* --------------------------- Daily Bible verse -------------------------- */

/** YYYY-MM-DD in the given IANA timezone. */
export function dateKeyInTimeZone(date = new Date(), timeZone = DEFAULT_TIMEZONE) {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
  } catch {
    return new Intl.DateTimeFormat('en-CA', { timeZone: DEFAULT_TIMEZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
  }
}

function hashDateKey(dateKey) {
  let h = 0;
  for (const c of dateKey) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h;
}

async function buildTranslationsFor(reference, timezone) {
  const { book, chapter, verse } = reference;
  const translations = {};
  for (const code of ['en', 'te', 'hi']) {
    try {
      const ch = await getChapter(code, book, chapter);
      const found = ch.verses.find((v) => v.number === verse);
      if (found) {
        translations[code] = {
          text: found.text,
          reference: `${bookDisplayName(book, code, ch.reference?.replace(/\s\d+$/, '') || book)} ${chapter}:${verse}`
        };
      }
    } catch { /* leave this language empty; never invent text */ }
  }
  return {
    timezone,
    reference,
    displayReference: `${bookDisplayName(book, 'en')} ${chapter}:${verse}`,
    translations
  };
}

/**
 * Get the daily verse for a date. Order:
 * 1. An admin-scheduled, published row for that date.
 * 2. The automatic schedule row (published) for that date.
 * 3. Create an automatic row from the verified Bible API (deterministic).
 * Optional language override is not stored; the client shows the active one.
 */
export async function getDailyVerse({ language = 'en', date = new Date() } = {}) {
  const setting = await getBibleSetting();
  const timezone = setting.details?.timezone || DEFAULT_TIMEZONE;
  const dateKey = dateKeyInTimeZone(date, timezone);
  const autoEnabled = setting.details?.autoDaily !== false;

  let row = await DailyVerseSchedule.findOne({ dateKey, published: true }).lean();
  if (!row && autoEnabled) {
    const ref = DAILY_POOL[hashDateKey(dateKey) % DAILY_POOL.length];
    const built = await buildTranslationsFor({ book: ref[0], chapter: ref[1], verse: ref[2] }, timezone);
    if (Object.keys(built.translations).length) {
      row = await DailyVerseSchedule.findOneAndUpdate(
        { dateKey, published: true },
        { $setOnInsert: { ...built, dateKey, published: true, auto: true, featured: false } },
        { new: true, upsert: true }
      ).lean();
    }
  }
  if (!row) return null;
  const lang = ['en', 'te', 'hi'].includes(language) ? language : 'en';
  return {
    dateKey: row.dateKey,
    timezone: row.timezone,
    reference: row.reference,
    displayReference: row.translations?.en?.reference || row.displayReference || '',
    text: row.translations?.[lang]?.text || row.translations?.en?.text || '',
    referenceText: row.translations?.[lang]?.reference || row.translations?.en?.reference || row.displayReference || '',
    note: row.note?.[lang] || row.note?.en || '',
    language: lang,
    background: row.background || '',
    featured: Boolean(row.featured),
    published: row.published !== false,
    auto: Boolean(row.auto),
    translations: row.translations || {}
  };
}

/** Admin creation/update of a scheduled daily verse. Text comes from the API. */
export async function buildScheduleRow({ dateKey, book, chapter, verse, note, background, featured, published, createdBy }) {
  const timezone = (await getBibleSetting()).details?.timezone || DEFAULT_TIMEZONE;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dateKey || ''))) throw bad('Use a date in YYYY-MM-DD format.');
  const ref = { book: cleanSlug(book), chapter: Number(chapter), verse: Number(verse) };
  if (!ref.book || !Number.isInteger(ref.chapter) || !Number.isInteger(ref.verse)) throw bad('Book, chapter and verse are required.');
  const built = await buildTranslationsFor(ref, timezone);
  if (!built.translations.en && !built.translations.te && !built.translations.hi) {
    throw bad('That verse could not be loaded from the Bible source. Check the reference.', 404);
  }
  const update = {
    ...built,
    dateKey,
    note: note && typeof note === 'object'
      ? { en: String(note.en || '').slice(0, 400), te: String(note.te || '').slice(0, 400), hi: String(note.hi || '').slice(0, 400) }
      : {},
    background: String(background || '').slice(0, 800),
    featured: Boolean(featured),
    published: published !== false,
    auto: false
  };
  if (createdBy) update.createdBy = createdBy;
  const doc = await DailyVerseSchedule.findOneAndUpdate(
    { dateKey },
    { $set: update },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  ).lean();
  return doc;
}

/* ------------------------- Full text import job ------------------------ */
// Imports chapters (cached + indexed) in the background. Progress is saved in
// IntegrationSetting 'bible' details.importJob so admins can watch it.
let importRunning = false;

export function importStatus() {
  return { running: importRunning };
}

export async function startBibleImport({ scope = 'new', createdBy } = {}) {
  if (importRunning) throw bad('A Bible import is already running. Wait for it to finish.');
  const { books, translations } = await ensureBibleMetadata();
  const codes = translations.filter((t) => t.enabled !== false).map((t) => t.code);
  const targetBooks = books.filter((b) => scope === 'all' || b.testament === 'new');
  const total = targetBooks.reduce((sum, b) => sum + (b.chapters || 0), 0) * codes.length;
  importRunning = true;
  const job = {
    running: true, scope, codes, total, done: 0, failed: 0,
    startedAt: new Date(), finishedAt: null, message: 'Starting import', createdBy: createdBy || null
  };
  await IntegrationSetting.findOneAndUpdate({ key: 'bible' }, {
    $set: { status: 'syncing', 'details.importJob': job }
  }, { upsert: true });

  const run = async () => {
    try {
      const queue = [];
      for (const book of targetBooks) {
        for (let ch = 1; ch <= (book.chapters || 0); ch += 1) {
          for (const code of codes) queue.push({ code, book: book.slug, ch });
        }
      }
      let index = 0;
      const workerCount = 4;
      const workers = Array.from({ length: workerCount }, async () => {
        while (index < queue.length) {
          const item = queue[index++];
          try {
            await getChapter(item.code, item.book, item.ch);
            job.done += 1;
          } catch {
            job.failed += 1;
            job.done += 1;
          }
          if (job.done % 25 === 0) {
            job.message = `Imported ${job.done - job.failed} of ${job.total} chapters`;
            await IntegrationSetting.updateOne({ key: 'bible' }, { $set: { 'details.importJob': { ...job } } }).catch(() => {});
          }
        }
      });
      await Promise.all(workers);
      job.running = false;
      job.finishedAt = new Date();
      job.message = `Import finished: ${job.done - job.failed} chapters added, ${job.failed} failed`;
      await IntegrationSetting.updateOne({ key: 'bible' }, {
        $set: {
          status: job.failed && job.done === job.failed ? 'error' : 'connected',
          lastSyncAt: job.finishedAt,
          lastSuccessAt: job.failed === job.total ? undefined : job.finishedAt,
          lastError: job.failed ? `${job.failed} chapters could not be imported` : '',
          'details.importJob': { ...job },
          'details.cachedChapters': await BibleChapter.countDocuments()
        }
      }).catch(() => {});
      await SyncLog.create({ integration: 'bible', action: 'import', status: job.failed === job.total ? 'error' : 'success', message: job.message, counts: { done: job.done - job.failed, failed: job.failed }, finishedAt: job.finishedAt });
    } catch (err) {
      await IntegrationSetting.updateOne({ key: 'bible' }, {
        $set: { status: 'error', lastError: err.message, 'details.importJob': { ...job, running: false, finishedAt: new Date(), message: err.message } }
      }).catch(() => {});
    } finally {
      importRunning = false;
    }
  };
  run();
  return job;
}
