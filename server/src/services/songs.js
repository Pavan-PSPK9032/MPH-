import { Song, SongCategory, IntegrationSetting, SyncLog } from '../models/index.js';

/**
 * MPH Digital Songbook integration.
 *
 * Source application: https://mph-songs.vercel.app/
 * The public source app currently keeps songs in the browser (localStorage)
 * and exposes no authorised API or export endpoint. This service therefore:
 *  - connects to SONGS_API_URL when the Songs owner provides an authorised API
 *  - imports songs from an authorised JSON export in the admin panel
 * It never scrapes private pages or bypasses access controls.
 */
export const SONGS_SOURCE_URL = process.env.SONGS_SOURCE_URL || 'https://mph-songs.vercel.app/';
export const SONGS_API_URL = (process.env.SONGS_API_URL || '').replace(/\/+$/, '');

export const DEFAULT_SONG_CATEGORIES = [
  { key: 'songs', name: 'Songs', order: 0 },
  { key: 'choir', name: 'Choir Practice', order: 1 },
  { key: 'gf', name: 'Good Friday (GF)', order: 2 },
  { key: 'christmas', name: 'Christmas Songs', order: 3 },
  { key: 'youth', name: 'Church Youth', order: 4 },
  { key: 'sunday-school', name: 'Sunday School', order: 5 }
];

export async function ensureSongCategories() {
  const count = await SongCategory.countDocuments();
  if (!count) {
    for (const cat of DEFAULT_SONG_CATEGORIES) {
      await SongCategory.updateOne({ key: cat.key }, { $set: cat }, { upsert: true });
    }
  }
  return SongCategory.find().sort('order').lean();
}

export async function getSongsSetting() {
  const existing = await IntegrationSetting.findOne({ key: 'songs' }).lean();
  return {
    key: 'songs',
    enabled: existing?.enabled !== false,
    status: existing?.status || 'not_configured',
    externalId: existing?.externalId || '',
    handle: existing?.handle || SONGS_SOURCE_URL,
    lastSyncAt: existing?.lastSyncAt || null,
    lastSuccessAt: existing?.lastSuccessAt || null,
    lastError: existing?.lastError || '',
    details: existing?.details || { reason: 'The Songs app has no public API. Import an authorised JSON export or set SONGS_API_URL.' },
    hasApi: Boolean(SONGS_API_URL)
  };
}

const cleanCategory = (value) => {
  const slug = String(value || 'songs').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return slug || 'songs';
};

export function normaliseSong(raw = {}, source = 'import') {
  const title = String(raw.title || raw.name || '').trim();
  if (!title) return null;
  const lyricsRaw = raw.lyrics ?? raw.content ?? raw.text ?? '';
  const lyrics = typeof lyricsRaw === 'string'
    ? lyricsRaw
    : Object.values(lyricsRaw || {}).filter(Boolean).join('\n\n');
  const canonical = raw.canonical || raw.songNumber || raw.number || '';
  const sourceId = String(raw.sourceId || raw.id || raw._id || raw.slug || `${cleanCategory(raw.category)}-${canonical || title}`)
    .trim().toLowerCase().replace(/\s+/g, '-').slice(0, 160);
  const updated = raw.updatedAt || raw.lastUpdated || raw.updated_at;
  return {
    sourceId,
    number: String(canonical).slice(0, 20),
    title: title.slice(0, 200),
    lyrics: String(lyrics || '').slice(0, 30000),
    language: ['en', 'te', 'hi'].includes(String(raw.language || '').toLowerCase()) ? String(raw.language).toLowerCase() : 'te',
    category: cleanCategory(raw.category),
    source,
    updatedAtSource: updated && !Number.isNaN(new Date(updated).getTime()) ? new Date(updated) : undefined,
    active: raw.active !== false && raw.published !== false
  };
}

/** Import songs from an authorised JSON array (admin upload/paste). */
export async function importSongs(list, source = 'import') {
  if (!Array.isArray(list)) throw Object.assign(new Error('Send a JSON array of songs.'), { status: 400 });
  if (list.length > 5000) throw Object.assign(new Error('Import at most 5000 songs at a time.'), { status: 400 });
  await ensureSongCategories();
  let imported = 0;
  let skipped = 0;
  for (const raw of list) {
    const song = normaliseSong(raw, source);
    if (!song) { skipped += 1; continue; }
    await Song.updateOne({ sourceId: song.sourceId }, { $set: song }, { upsert: true });
    await SongCategory.updateOne({ key: song.category }, { $setOnInsert: { key: song.category, name: song.category } }, { upsert: true });
    imported += 1;
  }
  const finishedAt = new Date();
  await IntegrationSetting.findOneAndUpdate({ key: 'songs' }, {
    $set: {
      status: 'connected',
      externalId: source,
      lastSyncAt: finishedAt,
      lastSuccessAt: finishedAt,
      lastError: '',
      details: { lastImport: source, imported, skipped, mode: 'authorised import' }
    }
  }, { upsert: true });
  await SyncLog.create({ integration: 'songs', action: 'import', status: 'success', message: `Imported ${imported} songs (${skipped} skipped)`, counts: { imported, skipped }, finishedAt });
  return { imported, skipped, total: await Song.countDocuments({ active: true }) };
}

/** Synchronise from an authorised Songs API endpoint, when configured. */
export async function syncSongs({ trigger = 'manual' } = {}) {
  const startedAt = new Date();
  const log = { integration: 'songs', action: trigger, status: 'info', startedAt };
  try {
    if (!SONGS_API_URL) {
      throw Object.assign(
        new Error('The Songs app does not provide an authorised API. Import an authorised JSON export, or set SONGS_API_URL and SONGS_API_TOKEN on the server.'),
        { status: 400 }
      );
    }
    const res = await fetch(SONGS_API_URL, {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'MPHWebsite/1.0',
        ...(process.env.SONGS_API_TOKEN ? { Authorization: `Bearer ${process.env.SONGS_API_TOKEN}` } : {})
      }
    });
    if (!res.ok) throw new Error(`Songs API error ${res.status}`);
    const json = await res.json();
    const list = Array.isArray(json) ? json : json.songs || json.data || [];
    if (!Array.isArray(list)) throw new Error('Songs API returned an unexpected format.');
    const result = await importSongs(list, 'api');
    const finishedAt = new Date();
    Object.assign(log, { status: 'success', message: `Synced ${result.imported} songs from the Songs API`, counts: result, finishedAt });
    await SyncLog.create(log);
    return result;
  } catch (err) {
    const finishedAt = new Date();
    await IntegrationSetting.findOneAndUpdate({ key: 'songs' }, {
      $set: { status: 'not_configured', lastSyncAt: finishedAt, lastError: err.message }
    }, { upsert: true });
    Object.assign(log, { status: 'error', message: err.message, finishedAt });
    await SyncLog.create(log);
    throw Object.assign(err, { status: err.status || 502 });
  }
}
