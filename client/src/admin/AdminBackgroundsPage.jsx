import { useCallback, useEffect, useState } from 'react';
import Icon from '../components/Icon';
import { Spinner } from '../components/ui';
import { api } from '../lib/api';
import { useToast } from '../store/toast';

const CATEGORY_LABEL = {
  nature: 'Nature & Landscapes', mountains: 'Mountains', sunrise: 'Sunrise & Sunset', clouds: 'Sky & Clouds',
  cross: 'Cross & Worship', bible: 'Open Bible', worship: 'Worship', church: 'Church Interiors', ocean: 'Ocean & Water',
  flowers: 'Flowers & Gardens', abstract: 'Abstract Backgrounds', gradient: 'Gradients', christmas: 'Christmas', easter: 'Easter'
};

export default function AdminBackgroundsPage() {
  const push = useToast((s) => s.push);
  const [data, setData] = useState(null);
  const [form, setForm] = useState({ title: '', category: 'nature' });
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try { setData(await api.get('/admin/studio/backgrounds')); }
    catch (err) { push(err.message, 'error'); }
  }, [push]);
  useEffect(() => { load(); }, [load]);

  const upload = async (e) => {
    e.preventDefault();
    if (!file) { push('Choose an image first', 'error'); return; }
    if (!form.title.trim()) { push('Give the background a title', 'error'); return; }
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('title', form.title.trim());
      fd.append('category', form.category);
      await api.post('/admin/studio/backgrounds', fd);
      push('Background uploaded');
      setForm({ title: '', category: form.category });
      setFile(null);
      e.target.reset();
      await load();
    } catch (err) { push(err.message, 'error'); }
    finally { setBusy(false); }
  };

  const remove = async (b) => {
    if (!window.confirm(`Delete "${b.title}"?`)) return;
    try { await api.del(`/admin/studio/backgrounds/${b._id}`); push('Background deleted'); await load(); }
    catch (err) { push(err.message, 'error'); }
  };
  const toggle = async (b) => {
    try { await api.patch(`/admin/studio/backgrounds/${b._id}`, { enabled: !b.enabled }); await load(); }
    catch (err) { push(err.message, 'error'); }
  };

  if (!data) return <div className="flex h-96 items-center justify-center"><Spinner size={28} /></div>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl">Poster Backgrounds</h1>
        <p className="mt-1 text-xs text-slate-500">Background library for the Bible Verse Studio. Built-in backgrounds ship with the site; upload your own to add more. Images go to Cloudinary in production.</p>
      </div>

      <form onSubmit={upload} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-[#151d2e]">
        <h2 className="font-semibold">Upload a new background</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-4">
          <label><span className="admin-label">Title</span><input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} maxLength={80} className="admin-input" placeholder="Morning hills" /></label>
          <label><span className="admin-label">Category</span>
            <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="admin-input">
              {Object.entries(CATEGORY_LABEL).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
          </label>
          <label><span className="admin-label">Image (JPG, PNG, WebP, AVIF)</span><input type="file" accept="image/jpeg,image/png,image/webp,image/avif" onChange={(e) => setFile(e.target.files?.[0] || null)} className="admin-input !py-1.5 text-xs" /></label>
          <div className="flex items-end"><button disabled={busy} className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-slate-900">{busy ? <Spinner size={15} /> : <Icon name="Upload" size={15} />} Upload</button></div>
        </div>
      </form>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-[#151d2e]">
        <h2 className="font-semibold">Uploaded backgrounds <span className="font-normal text-slate-400">({data.custom.length})</span></h2>
        {data.custom.length ? (
          <div className="mt-3 grid gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {data.custom.map((b) => (
              <div key={b._id} className={`overflow-hidden rounded-xl border ${b.enabled ? 'border-slate-200 dark:border-white/10' : 'border-dashed border-slate-300 opacity-60'}`}>
                <img src={b.url} alt={b.title} loading="lazy" className="aspect-[3/4] w-full object-cover" />
                <div className="p-2.5">
                  <p className="truncate text-xs font-semibold">{b.title}</p>
                  <p className="text-[0.65rem] text-slate-500">{CATEGORY_LABEL[b.category] || b.category}</p>
                  <div className="mt-2 flex gap-1.5">
                    <button onClick={() => toggle(b)} className={`flex-1 rounded-lg px-2 py-1 text-[0.65rem] font-semibold ${b.enabled ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>{b.enabled ? 'Enabled' : 'Disabled'}</button>
                    <button onClick={() => remove(b)} className="rounded-lg bg-red-50 p-1.5 text-red-500" title="Delete"><Icon name="Trash2" size={13} /></button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : <p className="mt-3 text-xs text-slate-500">No custom backgrounds yet.</p>}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-[#151d2e]">
        <h2 className="font-semibold">Built-in backgrounds <span className="font-normal text-slate-400">({data.builtin.length})</span></h2>
        <div className="mt-3 grid gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {data.builtin.map((b) => (
            <div key={b.id} className="overflow-hidden rounded-xl border border-slate-200 dark:border-white/10">
              <img src={b.url} alt={b.title} loading="lazy" className="aspect-[3/4] w-full object-cover" />
              <div className="p-2.5"><p className="truncate text-xs font-semibold">{b.title}</p><p className="text-[0.65rem] text-slate-500">{CATEGORY_LABEL[b.category] || b.category}</p></div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
