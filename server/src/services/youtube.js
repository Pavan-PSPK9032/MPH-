import { YouTubeVideo, IntegrationSetting, SyncLog } from '../models/index.js';

/**
 * Official MPH YouTube channel integration.
 *
 * Handle: @mphsubhashnagar5999 (resolved channel ID below).
 * - With YOUTUBE_API_KEY set, the YouTube Data API v3 is used.
 * - Without a key, YouTube's public channel RSS feed is used (latest 15 uploads).
 * Both paths are real and keyless-optional; nothing is fabricated.
 */
export const DEFAULT_YOUTUBE_HANDLE = '@mphsubhashnagar5999';
export const DEFAULT_YOUTUBE_CHANNEL_ID = 'UC3AhNqHSm2MvBymaxbyvVKg';

export const VIDEO_CATEGORIES = [
  { key: 'sunday', label: 'Sunday Services' },
  { key: 'worship', label: 'Worship Songs' },
  { key: 'special', label: 'Special Meetings' },
  { key: 'prayer', label: 'Prayer Meetings' },
  { key: 'bible', label: 'Bible Messages' },
  { key: 'live', label: 'Live Streams' },
  { key: 'other', label: 'Other Videos' }
];
const CATEGORY_KEYS = new Set(VIDEO_CATEGORIES.map((c) => c.key));

export function classifyVideo(title = '') {
  const t = String(title).toLowerCase();
  if (/\blive\b|stream/.test(t)) return 'live';
  if (/song|worship|praise|keerthan|bhajan/.test(t)) return 'worship';
  if (/prayer|fasting|intercession/.test(t)) return 'prayer';
  if (/sunday/.test(t)) return 'sunday';
  if (/bible|message|sermon|word of god|word/.test(t)) return 'bible';
  if (/christmas|easter|good friday|special|meeting|convention|youth/.test(t)) return 'special';
  return 'other';
}

const decodeXml = (value = '') => String(value)
  .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"').replace(/&apos;/g, "'")
  .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
  .replace(/&amp;/g, '&');

const tag = (block, name) => {
  const match = block.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`));
  return match ? decodeXml(match[1].trim()) : '';
};

export async function getYouTubeSetting() {
  const existing = await IntegrationSetting.findOne({ key: 'youtube' }).lean();
  const channelId = process.env.YOUTUBE_CHANNEL_ID
    || existing?.externalId
    || DEFAULT_YOUTUBE_CHANNEL_ID;
  return {
    key: 'youtube',
    enabled: existing?.enabled !== false,
    status: existing?.status || 'not_configured',
    externalId: channelId,
    handle: existing?.handle || DEFAULT_YOUTUBE_HANDLE,
    lastSyncAt: existing?.lastSyncAt || null,
    lastSuccessAt: existing?.lastSuccessAt || null,
    lastError: existing?.lastError || '',
    details: existing?.details || {}
  };
}

function parseRss(xml) {
  const entries = [];
  const blocks = xml.match(/<entry>[\s\S]*?<\/entry>/g) || [];
  for (const block of blocks) {
    const videoId = tag(block, 'yt:videoId');
    if (!videoId) continue;
    const thumbMatch = block.match(/<media:thumbnail\s+url="([^"]+)"/);
    const description = tag(block, 'media:description');
    const published = tag(block, 'published');
    entries.push({
      videoId,
      title: tag(block, 'title') || 'Untitled video',
      description,
      thumbnail: thumbMatch?.[1] || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
      publishedAt: published ? new Date(published) : new Date(),
      url: `https://www.youtube.com/watch?v=${videoId}`,
      duration: '',
      source: 'rss'
    });
  }
  return entries;
}

function parseDuration(iso = '') {
  const m = String(iso).match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
  if (!m) return '';
  const [h, min, s] = [Number(m[1] || 0), Number(m[2] || 0), Number(m[3] || 0)];
  return h ? `${h}:${String(min).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${min}:${String(s).padStart(2, '0')}`;
}

async function fetchViaApi(channelId, key) {
  const base = 'https://www.googleapis.com/youtube/v3';
  const chRes = await fetch(`${base}/channels?part=contentDetails&id=${encodeURIComponent(channelId)}&key=${key}`);
  if (!chRes.ok) throw new Error(`YouTube Data API error ${chRes.status}`);
  const ch = await chRes.json();
  const uploads = ch.items?.[0]?.contentDetails?.relatedPlaylists?.uploads;
  if (!uploads) throw new Error('YouTube channel has no uploads playlist');
  const plRes = await fetch(`${base}/playlistItems?part=snippet,contentDetails&playlistId=${uploads}&maxResults=50&key=${key}`);
  if (!plRes.ok) throw new Error(`YouTube playlist error ${plRes.status}`);
  const pl = await plRes.json();
  const ids = (pl.items || []).map((i) => i.contentDetails?.videoId).filter(Boolean);
  const details = new Map();
  for (let i = 0; i < ids.length; i += 50) {
    const chunk = ids.slice(i, i + 50);
    const vRes = await fetch(`${base}/videos?part=snippet,contentDetails&id=${chunk.join(',')}&key=${key}`);
    if (!vRes.ok) continue;
    const v = await vRes.json();
    for (const item of v.items || []) details.set(item.id, item);
  }
  return (pl.items || []).map((item) => {
    const id = item.contentDetails?.videoId;
    if (!id) return null;
    const sn = item.snippet || {};
    const d = details.get(id);
    const thumb = sn.thumbnails?.high?.url || sn.thumbnails?.medium?.url || sn.thumbnails?.default?.url || `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
    return {
      videoId: id,
      title: sn.title || 'Untitled video',
      description: sn.description || '',
      thumbnail: thumb,
      publishedAt: new Date(sn.publishedAt || item.contentDetails?.videoPublishedAt || Date.now()),
      url: `https://www.youtube.com/watch?v=${id}`,
      duration: parseDuration(d?.contentDetails?.duration),
      source: 'api'
    };
  }).filter(Boolean);
}

async function fetchViaRss(channelId) {
  const res = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(channelId)}`, {
    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; MPHWebsite/1.0)' }
  });
  if (!res.ok) throw new Error(`YouTube feed error ${res.status}`);
  return parseRss(await res.text());
}

/**
 * Fetch uploads and upsert them. Duplicate video IDs update the same record.
 * Admin category choices (categoryManual) are never overwritten.
 */
export async function syncYouTube({ trigger = 'manual' } = {}) {
  const setting = await getYouTubeSetting();
  const startedAt = new Date();
  const log = { integration: 'youtube', action: trigger, status: 'info', startedAt };
  try {
    if (!setting.enabled) throw new Error('YouTube integration is disabled');
    const channelId = setting.externalId;
    const key = process.env.YOUTUBE_API_KEY || '';
    let items = [];
    let mode = 'rss';
    if (key) {
      try {
        items = await fetchViaApi(channelId, key);
        mode = 'api';
      } catch (err) {
        console.warn('[youtube] Data API failed, falling back to RSS:', err.message);
      }
    }
    if (!items.length) items = await fetchViaRss(channelId);
    if (!items.length) throw new Error('No videos were returned by YouTube');

    let created = 0;
    let updated = 0;
    for (const item of items) {
      const existing = await YouTubeVideo.findOne({ videoId: item.videoId }).lean();
      if (existing) {
        await YouTubeVideo.updateOne({ videoId: item.videoId }, {
          $set: {
            title: item.title,
            description: item.description,
            thumbnail: item.thumbnail,
            publishedAt: item.publishedAt,
            url: item.url,
            channelId,
            duration: item.duration || existing.duration || '',
            source: item.source,
            syncedAt: new Date()
          }
        });
        updated += 1;
      } else {
        await YouTubeVideo.create({
          ...item,
          channelId,
          category: classifyVideo(item.title),
          categoryManual: false,
          syncedAt: new Date()
        });
        created += 1;
      }
    }
    const finishedAt = new Date();
    await IntegrationSetting.findOneAndUpdate({ key: 'youtube' }, {
      $set: {
        enabled: true,
        status: 'connected',
        externalId: channelId,
        handle: setting.handle,
        lastSyncAt: finishedAt,
        lastSuccessAt: finishedAt,
        lastError: '',
        details: { mode: key ? (mode === 'api' ? 'YouTube Data API v3' : 'RSS fallback') : 'YouTube channel RSS feed', fetched: items.length }
      }
    }, { upsert: true });
    Object.assign(log, { status: 'success', message: `Synced ${items.length} videos (${created} new, ${updated} updated)`, counts: { created, updated, fetched: items.length }, finishedAt });
    await SyncLog.create(log);
    return { ok: true, created, updated, fetched: items.length, mode: key ? mode : 'rss' };
  } catch (err) {
    const finishedAt = new Date();
    await IntegrationSetting.findOneAndUpdate({ key: 'youtube' }, {
      $set: { status: 'error', lastSyncAt: finishedAt, lastError: err.message }
    }, { upsert: true });
    Object.assign(log, { status: 'error', message: err.message, finishedAt });
    await SyncLog.create(log);
    throw err;
  }
}

export function youtubeConfigured() {
  return Boolean(process.env.YOUTUBE_API_KEY);
}

export async function updateVideoCategory(id, category) {
  if (!CATEGORY_KEYS.has(category)) {
    const error = new Error('Unknown video category');
    error.status = 400;
    throw error;
  }
  const doc = await YouTubeVideo.findByIdAndUpdate(id, { $set: { category, categoryManual: true } }, { new: true }).lean();
  if (!doc) {
    const error = new Error('Video not found');
    error.status = 404;
    throw error;
  }
  return doc;
}
