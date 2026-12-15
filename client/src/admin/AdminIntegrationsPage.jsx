import { useCallback, useEffect, useState } from 'react';
import Icon from '../components/Icon';
import { Spinner } from '../components/ui';
import { api } from '../lib/api';
import { useToast } from '../store/toast';

const STATUS_STYLE = {
  connected: 'bg-emerald-100 text-emerald-700',
  error: 'bg-red-100 text-red-700',
  not_configured: 'bg-amber-100 text-amber-800',
  syncing: 'bg-blue-100 text-blue-700'
};
const fmt = (value) => (value ? new Date(value).toLocaleString() : 'Never');

function StatusBadge({ status }) {
  return <span className={`rounded-full px-2.5 py-1 text-[0.68rem] font-bold uppercase tracking-wide ${STATUS_STYLE[status] || 'bg-slate-100 text-slate-600'}`}>{String(status || 'unknown').replace(/_/g, ' ')}</span>;
}

export default function AdminIntegrationsPage() {
  const push = useToast((s) => s.push);
  const [data, setData] = useState(null);
  const [videos, setVideos] = useState([]);
  const [busy, setBusy] = useState('');
  const [channelId, setChannelId] = useState('');
  const [songsJson, setSongsJson] = useState('');
  const [bibleForm, setBibleForm] = useState({ timezone: 'Asia/Kolkata', autoDaily: true });

  const load = useCallback(async (quiet = false) => {
    try {
      const res = await api.get('/admin/integrations');
      setData(res);
      setChannelId(res.youtube.channelId || '');
      setBibleForm({ timezone: res.bible.details?.timezone || 'Asia/Kolkata', autoDaily: res.bible.details?.autoDaily !== false });
      if (!quiet) {
        const list = await api.get('/public/videos?limit=48').catch(() => ({ data: [] }));
        setVideos(list.data || []);
      }
    } catch (err) { if (!quiet) push(err.message, 'error'); }
  }, [push]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const timer = setInterval(() => load(true), 6000);
    return () => clearInterval(timer);
  }, [load]);

  const action = async (key, fn, success) => {
    setBusy(key);
    try { const res = await fn(); push(typeof success === 'function' ? success(res) : success); await load(true); if (key.startsWith('yt')) { const list = await api.get('/public/videos?limit=48').catch(() => ({ data: [] })); setVideos(list.data || []); } }
    catch (err) { push(err.message, 'error'); }
    finally { setBusy(''); }
  };

  if (!data) return <div className="flex h-96 items-center justify-center"><Spinner size={28} /></div>;
  const job = data.bible.details?.importJob;
  const progress = job?.total ? Math.min(100, Math.round((job.done / job.total) * 100)) : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-3xl">Integrations</h1>
          <p className="mt-1 text-xs text-slate-500">Live connection status for YouTube, the Digital Bible and the Songbook. Secret keys stay on the server.</p>
        </div>
        <button onClick={() => load()} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm dark:border-white/10"><Icon name="RotateCcw" size={15} /> Refresh</button>
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        {/* YouTube */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-[#151d2e]">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-50 text-red-600"><Icon name="Youtube" size={21} /></span><div><h2 className="font-semibold">YouTube</h2><p className="text-[0.7rem] text-slate-500">{data.youtube.handle}</p></div></div>
            <StatusBadge status={data.youtube.status} />
          </div>
          <dl className="mt-4 space-y-1.5 text-xs text-slate-500">
            <div className="flex justify-between gap-3"><dt>Videos stored</dt><dd className="font-semibold text-slate-700 dark:text-slate-200">{data.youtube.videos}</dd></div>
            <div className="flex justify-between gap-3"><dt>Last success</dt><dd className="font-semibold text-slate-700 dark:text-slate-200">{fmt(data.youtube.lastSuccessAt)}</dd></div>
            <div className="flex justify-between gap-3"><dt>Sync mode</dt><dd className="font-semibold text-slate-700 dark:text-slate-200">{data.youtube.apiKeyConfigured ? 'YouTube Data API v3' : 'Channel RSS feed'}</dd></div>
            {data.youtube.lastError && <p className="mt-2 rounded-lg bg-red-50 p-2 text-red-700">{data.youtube.lastError}</p>}
          </dl>
          <label className="mt-4 block"><span className="admin-label">Channel ID</span><input value={channelId} onChange={(e) => setChannelId(e.target.value)} className="admin-input" placeholder="UC…" /></label>
          <div className="mt-3 flex flex-wrap gap-2">
            <button disabled={busy === 'yt-save'} onClick={() => action('yt-save', () => api.put('/admin/integrations/youtube', { channelId, handle: data.youtube.handle }), 'YouTube channel saved')} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold dark:border-white/10">{busy === 'yt-save' ? <Spinner size={13} /> : <Icon name="Save" size={14} />} Save channel</button>
            <button disabled={busy === 'yt-sync'} onClick={() => action('yt-sync', () => api.post('/admin/integrations/youtube/sync'), (res) => `YouTube synced: ${res.created} new, ${res.updated} updated`)} className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-semibold text-slate-900">{busy === 'yt-sync' ? <Spinner size={13} /> : <Icon name="RotateCcw" size={14} />} Sync now</button>
          </div>
          <p className="mt-3 text-[0.68rem] leading-relaxed text-slate-500">Automatic sync runs every 30 minutes and at server start. Set <code>YOUTUBE_API_KEY</code> on the server for descriptions and durations beyond the latest 15 uploads. Duplicate video IDs are ignored.</p>
        </section>

        {/* Bible */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-[#151d2e]">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-700"><Icon name="BookOpen" size={21} /></span><div><h2 className="font-semibold">Digital Bible</h2><p className="text-[0.7rem] text-slate-500">Midvash Bible API · IRV + WEB</p></div></div>
            <StatusBadge status={data.bible.status} />
          </div>
          <dl className="mt-4 space-y-1.5 text-xs text-slate-500">
            <div className="flex justify-between gap-3"><dt>Chapters cached</dt><dd className="font-semibold text-slate-700 dark:text-slate-200">{data.bible.chapters}</dd></div>
            <div className="flex justify-between gap-3"><dt>Verses indexed</dt><dd className="font-semibold text-slate-700 dark:text-slate-200">{data.bible.verses}</dd></div>
            <div className="flex justify-between gap-3"><dt>Last success</dt><dd className="font-semibold text-slate-700 dark:text-slate-200">{fmt(data.bible.lastSuccessAt)}</dd></div>
            {data.bible.lastError && <p className="mt-2 rounded-lg bg-red-50 p-2 text-red-700">{data.bible.lastError}</p>}
          </dl>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <label><span className="admin-label">Church timezone</span><input value={bibleForm.timezone} onChange={(e) => setBibleForm({ ...bibleForm, timezone: e.target.value })} className="admin-input" placeholder="Asia/Kolkata" /></label>
            <label className="flex items-end gap-2 pb-2 text-xs"><input type="checkbox" checked={bibleForm.autoDaily} onChange={(e) => setBibleForm({ ...bibleForm, autoDaily: e.target.checked })} /> Automatic daily verse</label>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button disabled={busy === 'bible-save'} onClick={() => action('bible-save', () => api.put('/admin/integrations/bible', bibleForm), 'Bible settings saved')} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold dark:border-white/10">{busy === 'bible-save' ? <Spinner size={13} /> : <Icon name="Save" size={14} />} Save settings</button>
            <button disabled={busy === 'bible-nt' || job?.running} onClick={() => action('bible-nt', () => api.post('/admin/integrations/bible/import', { scope: 'new' }), 'Import started: New Testament')} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold dark:border-white/10">Import New Testament</button>
            <button disabled={busy === 'bible-all' || job?.running} onClick={() => action('bible-all', () => api.post('/admin/integrations/bible/import', { scope: 'all' }), 'Import started: whole Bible (all 3 languages)')} className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-semibold text-slate-900">Import whole Bible</button>
          </div>
          {job && (
            <div className="mt-3 rounded-xl bg-slate-50 p-3 text-xs dark:bg-white/5">
              <p className="font-semibold">{job.running ? 'Import running…' : 'Last import'} <span className="font-normal text-slate-500">({job.done}/{job.total})</span></p>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10"><div className="h-full rounded-full bg-amber-500 transition-all" style={{ width: `${progress}%` }} /></div>
              <p className="mt-1.5 text-[0.68rem] text-slate-500">{job.message}</p>
            </div>
          )}
          <p className="mt-3 text-[0.68rem] leading-relaxed text-slate-500">Reading chapters works on demand and caches them. Keyword search uses cached verses, so import the Bible text to make search cover every book. Text is fetched from the live source, never generated.</p>
          <div className="mt-3 space-y-1 text-[0.65rem] leading-relaxed text-slate-400">
            {data.bible.translations.map((tr) => <p key={tr.code}><span className="font-semibold text-slate-500">{tr.code.toUpperCase()}</span> · {tr.name} · {tr.license}</p>)}
          </div>
        </section>

        {/* Songs */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-[#151d2e]">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-50 text-violet-700"><Icon name="Music" size={21} /></span><div><h2 className="font-semibold">MPH Songbook</h2><p className="text-[0.7rem] text-slate-500">mph-songs.vercel.app</p></div></div>
            <StatusBadge status={data.songs.status} />
          </div>
          <dl className="mt-4 space-y-1.5 text-xs text-slate-500">
            <div className="flex justify-between gap-3"><dt>Songs stored</dt><dd className="font-semibold text-slate-700 dark:text-slate-200">{data.songs.songs}</dd></div>
            <div className="flex justify-between gap-3"><dt>Last success</dt><dd className="font-semibold text-slate-700 dark:text-slate-200">{fmt(data.songs.lastSuccessAt)}</dd></div>
            <div className="flex justify-between gap-3"><dt>Authorised API</dt><dd className="font-semibold text-slate-700 dark:text-slate-200">{data.songs.hasApi ? 'Configured' : 'Not provided'}</dd></div>
            {data.songs.lastError && <p className="mt-2 rounded-lg bg-amber-50 p-2 text-amber-900">{data.songs.lastError}</p>}
          </dl>
          <div className="mt-3 flex flex-wrap gap-2">
            <button disabled={busy === 'songs-sync'} onClick={() => action('songs-sync', () => api.post('/admin/integrations/songs/sync'), (res) => `Songs synced: ${res.imported} imported`)} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold dark:border-white/10">{busy === 'songs-sync' ? <Spinner size={13} /> : <Icon name="RotateCcw" size={14} />} Sync from API</button>
            <a href="https://mph-songs.vercel.app/" target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold dark:border-white/10"><Icon name="ExternalLink" size={14} /> Open source app</a>
          </div>
          <label className="mt-4 block"><span className="admin-label">Import from an authorised JSON export</span>
            <textarea rows={4} value={songsJson} onChange={(e) => setSongsJson(e.target.value)} className="admin-input font-mono text-xs" placeholder='[{"title":"Song title","number":"1","lyrics":"…","language":"te","category":"songs"}]' />
          </label>
          <button disabled={busy === 'songs-import' || !songsJson.trim()} onClick={() => {
            try {
              const parsed = JSON.parse(songsJson);
              const list = Array.isArray(parsed) ? parsed : parsed.songs;
              if (!Array.isArray(list)) throw new Error('JSON must be an array or { "songs": [...] }');
              action('songs-import', () => api.post('/admin/integrations/songs/import', { songs: list }), (res) => `Imported ${res.imported} songs (${res.skipped} skipped)`).then(() => setSongsJson(''));
            } catch (err) { push(err.message, 'error'); }
          }} className="mt-2 inline-flex items-center gap-2 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-semibold text-slate-900 disabled:opacity-50">{busy === 'songs-import' ? <Spinner size={13} /> : <Icon name="Upload" size={14} />} Import songs</button>
          <p className="mt-3 text-[0.68rem] leading-relaxed text-slate-500">The public Songs app stores songs in the browser and exposes no public API. Ask the Songs owner for an authorised export or API. Then paste the export here, or set <code>SONGS_API_URL</code> and <code>SONGS_API_TOKEN</code> on the server. No private data is scraped.</p>
        </section>
      </div>

      {/* Video categories */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-[#151d2e]">
        <h2 className="font-semibold">YouTube videos & categories</h2>
        <p className="mt-1 text-xs text-slate-500">Choose a category for each video. Admin choices are kept after each sync.</p>
        <div className="mt-4 max-h-96 overflow-y-auto">
          <table className="admin-table w-full">
            <thead><tr><th>Video</th><th>Published</th><th>Category</th></tr></thead>
            <tbody>
              {videos.map((v) => (
                <tr key={v._id}>
                  <td><div className="flex items-center gap-3"><img src={v.thumbnail} alt="" loading="lazy" className="h-10 w-16 rounded object-cover" /><span className="line-clamp-2 max-w-sm text-xs font-medium">{v.title}</span></div></td>
                  <td className="whitespace-nowrap text-xs text-slate-500">{v.publishedAt ? new Date(v.publishedAt).toLocaleDateString() : ''}</td>
                  <td>
                    <select value={v.category} onChange={(e) => action(`video-${v._id}`, () => api.patch(`/admin/integrations/videos/${v._id}`, { category: e.target.value }), 'Video category updated')} className="admin-input !py-1.5 !text-xs">
                      {data.youtube.categories.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
                    </select>
                  </td>
                </tr>
              ))}
              {!videos.length && <tr><td colSpan={3} className="py-6 text-center text-xs text-slate-500">No videos yet. Press “Sync now”.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      {/* Sync logs */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-[#151d2e]">
        <h2 className="font-semibold">Synchronisation log</h2>
        <div className="mt-3 max-h-72 overflow-y-auto">
          <table className="admin-table w-full">
            <thead><tr><th>Time</th><th>Integration</th><th>Status</th><th>Message</th></tr></thead>
            <tbody>
              {data.logs.map((log) => (
                <tr key={log._id}>
                  <td className="whitespace-nowrap text-xs text-slate-500">{fmt(log.createdAt)}</td>
                  <td className="text-xs capitalize">{log.integration}</td>
                  <td><span className={`rounded-full px-2 py-0.5 text-[0.65rem] font-bold ${log.status === 'success' ? 'bg-emerald-100 text-emerald-700' : log.status === 'error' ? 'bg-red-100 text-red-700' : 'bg-slate-100 text-slate-600'}`}>{log.status}</span></td>
                  <td className="text-xs">{log.message}</td>
                </tr>
              ))}
              {!data.logs.length && <tr><td colSpan={4} className="py-6 text-center text-xs text-slate-500">No sync activity yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
