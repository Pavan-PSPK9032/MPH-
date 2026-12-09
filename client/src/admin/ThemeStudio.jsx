import { useEffect, useState } from 'react';
import Icon from '../components/Icon';
import { ConfirmDialog, Modal, Spinner } from '../components/ui';
import { useSite } from '../context/SiteContext';
import { useToast } from '../store/toast';
import { api } from '../lib/api';

const COLOR_FIELDS = [['primary', 'Primary'], ['secondary', 'Secondary'], ['accent', 'Accent'], ['background', 'Background'], ['surface', 'Surface'], ['text', 'Text'], ['muted', 'Muted'], ['button', 'Button']];
const FONT_OPTIONS = ['Cormorant Garamond', 'Playfair Display', 'DM Sans', 'Lora', 'Montserrat', 'Cinzel', 'Inter', 'Nunito Sans', 'Source Sans 3'];
const STYLE_SELECTS = [
  ['header', 'Header style', ['floating', 'solid']], ['footer', 'Footer style', ['classic', 'minimal']],
  ['card', 'Card design', ['elevated', 'glass', 'flat']], ['hero', 'Hero design', ['fullscreen', 'split']],
  ['navbar', 'Navbar design', ['glass', 'solid']], ['animation', 'Animation style', ['smooth', 'minimal', 'cinematic']],
  ['mode', 'Default mode', ['light', 'dark']]
];

function blankTheme() {
  return {
    name: '', slug: '', description: '',
    colors: { primary: '#b8860b', secondary: '#f5efe1', accent: '#d4af37', background: '#fffdf8', surface: '#ffffff', text: '#2c2a26', muted: '#6f6a60', button: '#b8860b' },
    fonts: { heading: 'Cormorant Garamond', body: 'Inter' },
    style: { header: 'floating', footer: 'classic', card: 'elevated', radius: 18, hero: 'fullscreen', navbar: 'glass', animation: 'smooth', mode: 'light' }
  };
}

function Preview({ theme }) {
  const c = theme.colors || {};
  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 dark:border-white/10" style={{ background: c.background, color: c.text, fontFamily: `'${theme.fonts?.body || 'Inter'}', sans-serif` }}>
      <div className="flex items-center justify-between px-5 py-4" style={{ background: c.surface }}>
        <span style={{ fontFamily: `'${theme.fonts?.heading || 'serif'}', serif` }} className="text-sm font-bold">Maranatha Prayer House</span>
        <div className="flex gap-3 text-[0.6rem] opacity-70"><span>Home</span><span>About</span><span>Events</span></div>
      </div>
      <div className="relative px-6 py-10 text-center" style={{ background: `linear-gradient(135deg, ${c.secondary}, ${c.surface})` }}>
        <div className="pointer-events-none absolute inset-0 opacity-30" style={{ background: `radial-gradient(circle at 50% 0%, ${c.accent}, transparent 65%)` }} />
        <p className="relative text-[0.6rem] uppercase tracking-[0.3em]" style={{ color: c.primary }}>Welcome</p>
        <h3 className="relative mt-2 text-3xl" style={{ fontFamily: `'${theme.fonts?.heading || 'serif'}', serif` }}>A place to belong</h3>
        <button className="relative mt-5 rounded-full px-5 py-2 text-xs font-semibold" style={{ background: c.button, color: '#fff' }}>Join Us</button>
      </div>
      <div className="grid grid-cols-3 gap-3 p-5">
        {[1, 2, 3].map((n) => <div key={n} className="p-3" style={{ background: c.surface, borderRadius: theme.style?.radius || 18 }}><div className="mb-2 h-10 rounded" style={{ background: c.secondary }} /><div className="h-2 w-3/4 rounded" style={{ background: c.muted, opacity: 0.4 }} /></div>)}
      </div>
    </div>
  );
}

export default function ThemeStudio() {
  const { reload } = useSite();
  const [themes, setThemes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState(null);
  const [busy, setBusy] = useState(false);
  const [deleteId, setDeleteId] = useState(null);
  const push = useToast((s) => s.push);

  const load = () => { setLoading(true); api.get('/admin/themes?limit=50&sort=order').then((r) => setThemes(r.data)).catch((e) => push(e.message, 'error')).finally(() => setLoading(false)); };
  useEffect(() => { load(); }, []);

  const openEdit = (theme) => setDraft(JSON.parse(JSON.stringify(theme)));
  const save = async (e) => {
    e.preventDefault(); setBusy(true);
    try {
      if (draft.new) await api.post('/admin/themes', draft);
      else await api.patch(`/admin/themes/${draft._id}`, draft);
      push('Theme saved'); setDraft(null); load();
    } catch (err) { push(err.message, 'error'); } finally { setBusy(false); }
  };

  const activate = async (theme) => {
    try { await api.post(`/admin/themes/activate/${theme._id}`); push(`${theme.name} activated`); await reload(); load(); }
    catch (err) { push(err.message, 'error'); }
  };
  const duplicate = async (theme) => {
    try { await api.post(`/admin/themes/duplicate/${theme._id}`); push('Theme duplicated'); load(); }
    catch (err) { push(err.message, 'error'); }
  };
  const remove = async () => {
    try { await api.del(`/admin/themes/${deleteId}`); push('Theme deleted'); setDeleteId(null); load(); }
    catch (err) { push(err.message, 'error'); }
  };
  const reset = async () => {
    try { await api.post('/admin/themes/reset'); push('Themes reset to defaults'); await reload(); load(); }
    catch (err) { push(err.message, 'error'); }
  };

  const setColor = (key, value) => setDraft((d) => ({ ...d, colors: { ...d.colors, [key]: value } }));
  const setFont = (key, value) => setDraft((d) => ({ ...d, fonts: { ...d.fonts, [key]: value } }));
  const setStyle = (key, value) => setDraft((d) => ({ ...d, style: { ...d.style, [key]: value } }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div><h1 className="font-display text-3xl">Theme Studio</h1><p className="mt-1 text-xs text-slate-500">Design and activate a complete look for your church website.</p></div><div className="flex gap-2"><button onClick={reset} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium hover:border-amber-400 dark:border-white/10"><Icon name="RotateCcw" size={16} /> Reset</button><button onClick={() => setDraft({ ...blankTheme(), new: true })} className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-slate-900 hover:bg-amber-400"><Icon name="Plus" size={18} /> Add Theme</button></div></div>

      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <div>{loading ? <div className="grid gap-4 sm:grid-cols-2">{Array.from({ length: 6 }, (_, i) => <div key={i} className="skeleton h-64" />)}</div> : <div className="grid gap-4 sm:grid-cols-2">
          {themes.map((theme) => <div key={theme._id} className={`overflow-hidden rounded-2xl border bg-white shadow-sm transition dark:bg-[#151d2e] ${theme.active ? 'border-amber-400 ring-2 ring-amber-400/30' : 'border-slate-200 dark:border-white/10'}`}>
            <div className="h-2 flex">{Object.values(theme.colors || {}).slice(0, 6).map((c, i) => <span key={i} style={{ background: c }} className="flex-1" />)}</div>
            <div className="p-5"><div className="flex items-start justify-between gap-2"><div><h3 className="font-display text-xl">{theme.name}</h3><p className="text-xs text-slate-500 dark:text-slate-400">{theme.description || 'Custom theme'}</p></div>{theme.active && <span className="rounded-full bg-amber-400 px-2.5 py-1 text-[0.6rem] font-bold uppercase text-slate-900">Active</span>}</div>
              <div className="mt-4 flex gap-1.5">{theme.active ? <span className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-600"><Icon name="Check" size={14} /> In use</span> : <button onClick={() => activate(theme)} className="flex-1 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white dark:bg-white dark:text-slate-900">Activate</button>}
                <button onClick={() => openEdit(theme)} className="rounded-lg border border-slate-200 px-3 py-2 text-slate-500 dark:border-white/10" title="Edit"><Icon name="Edit" size={15} /></button>
                <button onClick={() => duplicate(theme)} className="rounded-lg border border-slate-200 px-3 py-2 text-slate-500 dark:border-white/10" title="Duplicate"><Icon name="Copy" size={15} /></button>
                {theme.custom && <button onClick={() => setDeleteId(theme._id)} className="rounded-lg border border-red-200 px-3 py-2 text-red-500 dark:border-red-500/20" title="Delete"><Icon name="Trash2" size={15} /></button>}
              </div>
            </div>
          </div>
          )}</div>}</div>
        <div className="lg:sticky lg:top-24 lg:self-start"><p className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">Live preview</p>{draft ? <Preview theme={draft} /> : <Preview theme={themes.find((t) => t.active) || themes[0] || blankTheme()} />}<p className="mt-3 text-[0.7rem] text-slate-400">Changes appear on the public website immediately after activating a theme.</p></div>
      </div>

      <Modal open={Boolean(draft)} onClose={() => setDraft(null)} title={draft?.new ? 'Create custom theme' : `Edit ${draft?.name || 'theme'}`} subtitle="Every control updates the live preview." size="lg">
        {draft && <form onSubmit={save} className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-3"><label><span className="admin-label">Theme name</span><input required value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value, ...(draft.new ? { slug: e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, '-') } : {}) })} className="admin-input" /></label><label><span className="admin-label">Slug</span><input value={draft.slug || ''} onChange={(e) => setDraft({ ...draft, slug: e.target.value })} className="admin-input" /></label><label className="sm:col-span-3"><span className="admin-label">Description</span><input value={draft.description || ''} onChange={(e) => setDraft({ ...draft, description: e.target.value })} className="admin-input" /></label></div>

          <div><h3 className="mb-3 text-sm font-semibold">Colours</h3><div className="grid grid-cols-2 gap-4 sm:grid-cols-4">{COLOR_FIELDS.map(([key, label]) => <label key={key} className="flex items-center gap-2 rounded-lg border border-slate-200 px-2 py-2 dark:border-white/10"><input type="color" value={draft.colors?.[key] || '#000000'} onChange={(e) => setColor(key, e.target.value)} className="h-8 w-8 cursor-pointer rounded border-0 bg-transparent p-0" /><span className="text-xs"><span className="block font-medium">{label}</span><span className="text-[0.62rem] text-slate-400">{draft.colors?.[key]}</span></span></label>)}</div></div>

          <div className="grid gap-4 sm:grid-cols-2"><label><span className="admin-label">Heading font</span><select value={draft.fonts?.heading || 'Cormorant Garamond'} onChange={(e) => setFont('heading', e.target.value)} className="admin-input">{FONT_OPTIONS.map((f) => <option key={f}>{f}</option>)}</select></label><label><span className="admin-label">Body font</span><select value={draft.fonts?.body || 'Inter'} onChange={(e) => setFont('body', e.target.value)} className="admin-input">{FONT_OPTIONS.map((f) => <option key={f}>{f}</option>)}</select></label></div>

          <div className="grid gap-4 sm:grid-cols-2">{STYLE_SELECTS.map(([key, label, options]) => <label key={key}><span className="admin-label">{label}</span><select value={draft.style?.[key] || options[0]} onChange={(e) => setStyle(key, e.target.value)} className="admin-input">{options.map((o) => <option key={o}>{o}</option>)}</select></label>)}<label><span className="admin-label">Border radius ({draft.style?.radius || 18}px)</span><input type="range" min="0" max="36" value={draft.style?.radius || 18} onChange={(e) => setStyle('radius', Number(e.target.value))} className="w-full accent-amber-500" /></label></div>

          <div className="flex justify-end gap-3 border-t border-slate-100 pt-4 dark:border-white/10"><button type="button" onClick={() => setDraft(null)} className="rounded-lg border border-slate-200 px-4 py-2 text-sm dark:border-white/10">Cancel</button><button disabled={busy} className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-5 py-2 text-sm font-semibold text-slate-900">{busy ? <Spinner size={16} /> : <Icon name="Check" size={16} />} Save theme</button></div>
        </form>}
      </Modal>
      <ConfirmDialog open={Boolean(deleteId)} onClose={() => setDeleteId(null)} onConfirm={remove} title="Delete custom theme?" message="Preset themes cannot be permanently deleted." />
    </div>
  );
}
