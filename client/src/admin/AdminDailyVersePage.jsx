import { useCallback, useEffect, useState } from 'react';
import Icon from '../components/Icon';
import { Spinner } from '../components/ui';
import { api } from '../lib/api';
import { useToast } from '../store/toast';

const todayISO = () => new Date().toISOString().slice(0, 10);

export default function AdminDailyVersePage() {
  const push = useToast((s) => s.push);
  const [data, setData] = useState(null);
  const [books, setBooks] = useState([]);
  const [busy, setBusy] = useState('');
  const [preview, setPreview] = useState(null);
  const [form, setForm] = useState({
    dateKey: todayISO(), book: 'john', chapter: 3, verse: 16,
    note: { en: '', te: '', hi: '' }, background: '', featured: false, published: true
  });

  const load = useCallback(async () => {
    try {
      const [schedule, bookRes] = await Promise.all([api.get('/admin/daily-verses'), api.get('/public/bible/books')]);
      setData(schedule);
      setBooks(bookRes.data || []);
      if (schedule.today) setForm((f) => ({ ...f, dateKey: f.dateKey || schedule.today }));
    } catch (err) { push(err.message, 'error'); }
  }, [push]);
  useEffect(() => { load(); }, [load]);

  const chapters = books.find((b) => b.slug === form.book)?.chapters || 1;

  const runPreview = async () => {
    setBusy('preview');
    try {
      const res = await api.get(`/admin/integrations/bible/preview?book=${form.book}&chapter=${form.chapter}&verse=${form.verse}`);
      setPreview(res);
    } catch (err) { push(err.message, 'error'); setPreview(null); }
    finally { setBusy(''); }
  };

  const save = async (e) => {
    e.preventDefault();
    setBusy('save');
    try {
      await api.post('/admin/daily-verses', form);
      push(`Daily verse scheduled for ${form.dateKey}`);
      setPreview(null);
      await load();
    } catch (err) { push(err.message, 'error'); }
    finally { setBusy(''); }
  };

  const patch = async (row, changes) => {
    try { await api.patch(`/admin/daily-verses/${row._id}`, changes); await load(); }
    catch (err) { push(err.message, 'error'); }
  };
  const remove = async (row) => {
    if (!window.confirm(`Delete the scheduled verse for ${row.dateKey}?`)) return;
    try { await api.del(`/admin/daily-verses/${row._id}`); push('Scheduled verse deleted'); await load(); }
    catch (err) { push(err.message, 'error'); }
  };

  if (!data) return <div className="flex h-96 items-center justify-center"><Spinner size={28} /></div>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl">Daily Bible Verse</h1>
        <p className="mt-1 text-xs text-slate-500">Schedule verses by date. Times use the church timezone: <strong>{data.timezone}</strong>. Today is {data.today}. The verse changes at midnight. Automatic selection is {data.autoDaily ? 'on' : 'off'}.</p>
      </div>

      <div className="grid gap-5 xl:grid-cols-[1fr_1.15fr]">
        {/* Create form */}
        <form onSubmit={save} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-[#151d2e]">
          <h2 className="font-semibold">Schedule or edit a verse</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <label><span className="admin-label">Date ({data.timezone})</span><input type="date" required value={form.dateKey} onChange={(e) => setForm({ ...form, dateKey: e.target.value })} className="admin-input" /></label>
            <label><span className="admin-label">Book</span>
              <select value={form.book} onChange={(e) => setForm({ ...form, book: e.target.value, chapter: 1, verse: 1 })} className="admin-input">
                {books.map((b) => <option key={b.slug} value={b.slug}>{b.name}</option>)}
              </select>
            </label>
            <label><span className="admin-label">Chapter</span><input type="number" min={1} max={chapters} value={form.chapter} onChange={(e) => setForm({ ...form, chapter: Math.max(1, Math.min(chapters, Number(e.target.value) || 1)) })} className="admin-input" /></label>
            <label><span className="admin-label">Verse</span><input type="number" min={1} value={form.verse} onChange={(e) => setForm({ ...form, verse: Math.max(1, Number(e.target.value) || 1) })} className="admin-input" /></label>
          </div>
          <div>
            <span className="admin-label">Note / description per language (optional, reviewed by you)</span>
            <div className="grid gap-2 sm:grid-cols-3">
              {[['en', 'English'], ['te', 'తెలుగు'], ['hi', 'हिन्दी']].map(([code, label]) => (
                <textarea key={code} rows={2} maxLength={400} placeholder={label} value={form.note[code]} onChange={(e) => setForm({ ...form, note: { ...form.note, [code]: e.target.value } })} className="admin-input text-xs" />
              ))}
            </div>
          </div>
          <label className="block"><span className="admin-label">Background image URL (optional, https)</span><input value={form.background} onChange={(e) => setForm({ ...form, background: e.target.value })} className="admin-input" placeholder="https://…" /></label>
          <div className="flex flex-wrap gap-4 text-xs">
            <label className="flex items-center gap-2"><input type="checkbox" checked={form.featured} onChange={(e) => setForm({ ...form, featured: e.target.checked })} /> Featured verse</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={form.published} onChange={(e) => setForm({ ...form, published: e.target.checked })} /> Published</label>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={runPreview} disabled={busy === 'preview'} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold dark:border-white/10">{busy === 'preview' ? <Spinner size={14} /> : <Icon name="Eye" size={15} />} Preview all 3 translations</button>
            <button disabled={busy === 'save'} className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-slate-900">{busy === 'save' ? <Spinner size={14} /> : <Icon name="Save" size={15} />} Save scheduled verse</button>
          </div>
          {preview && (
            <div className="space-y-3 rounded-xl bg-slate-50 p-3 dark:bg-white/5">
              <p className="text-sm font-bold text-amber-700">{preview.displayReference}</p>
              {preview.versions.map((v) => (
                <div key={v.lang} className="rounded-lg bg-white p-2.5 text-xs dark:bg-black/20">
                  <p className="text-[0.62rem] font-bold uppercase tracking-widest text-slate-400">{v.lang}</p>
                  {v.text ? <p className="mt-1 leading-relaxed" lang={v.lang}>{v.text}</p> : <p className="mt-1 text-red-600">{v.error}</p>}
                </div>
              ))}
              <p className="text-[0.65rem] text-slate-400">{preview.versions.find((v) => v.copyright)?.copyright}</p>
            </div>
          )}
        </form>

        {/* Schedule list */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-[#151d2e]">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-semibold">Scheduled verses</h2>
            <span className="text-xs text-slate-500">{data.data.length} entries</span>
          </div>
          <div className="mt-3 max-h-[70vh] space-y-2 overflow-y-auto pr-1">
            {data.data.map((row) => (
              <div key={row._id} className={`rounded-xl border p-3 ${row.featured ? 'border-amber-400' : 'border-slate-200 dark:border-white/10'}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="rounded-lg bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-800">{row.dateKey}</span>
                    <span className="text-sm font-semibold">{row.displayReference || row.translations?.en?.reference}</span>
                    {row.auto && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[0.6rem] font-bold uppercase text-slate-500">auto</span>}
                    {row.featured && <span className="rounded-full bg-amber-500 px-2 py-0.5 text-[0.6rem] font-bold uppercase text-white">featured</span>}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button onClick={() => patch(row, { published: !row.published })} className={`rounded-lg px-2.5 py-1 text-[0.68rem] font-semibold ${row.published ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>{row.published ? 'Published' : 'Draft'}</button>
                    <button onClick={() => patch(row, { featured: !row.featured })} title="Toggle featured" className={`rounded-lg p-1.5 ${row.featured ? 'text-amber-600' : 'text-slate-400 hover:text-amber-600'}`}><Icon name="Star" size={15} /></button>
                    <button onClick={() => remove(row)} title="Delete" className="rounded-lg p-1.5 text-red-500 hover:bg-red-50"><Icon name="Trash2" size={15} /></button>
                  </div>
                </div>
                {row.translations?.en?.text && <p className="mt-1.5 line-clamp-2 text-xs text-slate-500">{row.translations.en.text}</p>}
                {row.translations?.te?.text && <p className="mt-1 line-clamp-1 text-xs text-slate-500" lang="te">{row.translations.te.text}</p>}
                {row.translations?.hi?.text && <p className="mt-1 line-clamp-1 text-xs text-slate-500" lang="hi">{row.translations.hi.text}</p>}
              </div>
            ))}
            {!data.data.length && <p className="py-8 text-center text-xs text-slate-500">No scheduled verses yet. The automatic verse for today is created from the verified Bible source when a visitor opens the home page.</p>}
          </div>
        </section>
      </div>
    </div>
  );
}
