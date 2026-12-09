import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../components/Icon';
import ThemePreview from '../components/ThemePreview';
import { EmptyState, Modal, Spinner } from '../components/ui';
import { api } from '../lib/api';
import { useMember } from '../store/member';
import { useTheme } from '../store/theme';
import { useToast } from '../store/toast';
import {
  ALL_BUILTIN_THEMES, BUILTIN_THEMES, SEASONAL_THEMES, CATEGORIES, FONT_OPTIONS
} from '../themes/catalog';
import {
  normaliseTokens, DEFAULT_TOKENS, downloadThemeJson, themeFromJson, parseCssTheme,
  extractPalette, buildThemeFromPalette
} from '../lib/theme';

const COLOR_FIELDS = [
  ['primary', 'Primary'], ['secondary', 'Secondary'], ['accent', 'Accent'],
  ['background', 'Background'], ['text', 'Text'], ['header', 'Header'],
  ['footer', 'Footer'], ['button', 'Button'], ['card', 'Card background'],
  ['border', 'Border']
];
const EXTRA_FIELDS = [['surface', 'Surface']];
const SHADOWS = [['none', 'None'], ['soft', 'Soft'], ['medium', 'Medium'], ['strong', 'Strong']];
const blankDraft = () => ({
  name: '', description: '', category: 'classic',
  tokens: normaliseTokens(DEFAULT_TOKENS)
});

const serverTheme = (t) => ({ ...t, tokens: normaliseTokens(t.tokens || { colors: t.colors, fonts: t.fonts, radius: t.style?.radius }) });

export default function ThemeStudioPage() {
  const token = useMember((s) => s.token);
  const applyTheme = useTheme((s) => s.apply);
  const active = useTheme((s) => s.active);
  const resetTheme = useTheme((s) => s.reset);
  const [studio, setStudio] = useState(null);
  const [globalThemes, setGlobalThemes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('gallery');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [draft, setDraft] = useState(null);
  const [importOpen, setImportOpen] = useState(false);
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);
  const push = useToast((s) => s.push);

  const load = async () => {
    setLoading(true);
    try {
      const [globals, mine] = await Promise.all([
        api.get('/public/themes').catch(() => ({ data: [] })),
        token ? api.get('/member/theme-studio').catch(() => null) : Promise.resolve(null)
      ]);
      setGlobalThemes((globals.data || []).map(serverTheme));
      setStudio(mine);
    } finally { setLoading(false); }
  };
  useEffect(() => { load(); }, [token]);

  const activeSlug = active?.slug || '';
  const custom = studio?.custom || [];
  const saved = studio?.saved || [];
  const favourites = studio?.favourites || [];

  const allThemes = useMemo(() => {
    const list = [
      ...ALL_BUILTIN_THEMES.map((t) => ({ ...t, kind: 'builtin' })),
      ...globalThemes.map((t) => ({ ...t, kind: 'global' })),
      ...custom.map((t) => ({ ...t, kind: 'custom' })),
      ...saved.filter((s) => !custom.some((c) => c._id === s._id)).map((t) => ({ ...t, kind: 'saved' })),
      ...favourites.filter((f) => !custom.some((c) => c._id === f._id) && !saved.some((s) => s._id === f._id)).map((t) => ({ ...t, kind: 'favourite' }))
    ];
    return list;
  }, [globalThemes, custom, saved, favourites]);

  const visible = useMemo(() => allThemes.filter((t) => {
    if (category !== 'all' && t.category !== category) return false;
    if (search && !`${t.name} ${t.description} ${t.season || ''}`.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  }), [allThemes, category, search]);

  const applyNow = async (theme) => {
    await applyTheme(theme);
    push(`${theme.name} applied${token ? '' : ' on this device. Sign in to keep it.'}`);
  };

  const toggleFavourite = async (theme) => {
    if (!token) return push('Sign in to save favourite themes.', 'error');
    if (!theme._id) return push('Favourite the built-in themes after saving a copy.', 'error');
    try {
      const res = await api.post(`/member/themes/${theme._id}/favourite`);
      push(res.favourite ? 'Added to favourites' : 'Removed from favourites');
      load();
    } catch (err) { push(err.message, 'error'); }
  };

  const saveToAccount = async (theme) => {
    if (!token) return push('Sign in to save this theme to your account.', 'error');
    try {
      if (theme._id) await api.post(`/member/themes/${theme._id}/save`);
      else await api.post('/member/themes/import', { theme: { name: theme.name, description: theme.description, tokens: theme.tokens } });
      push('Saved to your themes');
      load();
    } catch (err) { push(err.message, 'error'); }
  };

  const duplicate = async (theme) => {
    if (!token) return push('Sign in to duplicate a theme.', 'error');
    try {
      if (theme._id) await api.post(`/member/themes/${theme._id}/duplicate`);
      else await api.post('/member/themes', { name: `${theme.name} copy`, description: theme.description, tokens: theme.tokens, category: theme.category });
      push('Theme duplicated'); load();
    } catch (err) { push(err.message, 'error'); }
  };

  const remove = async (theme) => {
    if (!window.confirm(`Delete "${theme.name}"? This cannot be undone.`)) return;
    try { await api.del(`/member/themes/${theme._id}`); push('Theme deleted'); load(); }
    catch (err) { push(err.message, 'error'); }
  };

  const saveDraft = async (e) => {
    e.preventDefault();
    if (!token) return push('Sign in to create themes.', 'error');
    setBusy(true);
    try {
      const payload = { name: draft.name, description: draft.description, category: draft.category, tokens: draft.tokens };
      if (draft._id) await api.patch(`/member/themes/${draft._id}`, payload);
      else await api.post('/member/themes', payload);
      push(draft._id ? 'Theme updated' : 'Theme created');
      setDraft(null); load();
    } catch (err) { push(err.message, 'error'); } finally { setBusy(false); }
  };

  const reset = async () => {
    await resetTheme();
    push('Default website theme restored');
  };

  return (
    <div className="min-h-screen bg-canvas pb-16 pt-28">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <span className="eyebrow">Theme Studio</span>
            <h1 className="mt-2 font-display text-4xl sm:text-5xl">Make the website yours</h1>
            <p className="mt-2 max-w-2xl text-sm text-muted">
              Choose a designed theme, build your own from colours and fonts, or import a theme from an image or file.
              {token ? ' Your choice is saved to your account.' : ' Sign in to keep your themes on every device.'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={reset} className="btn btn-ghost !px-4 !py-2.5 text-sm"><Icon name="RotateCcw" size={16} /> Reset</button>
            <button onClick={() => setImportOpen(true)} className="btn btn-outline !px-4 !py-2.5 text-sm"><Icon name="Upload" size={16} /> Import theme</button>
            <button onClick={() => { if (!token) { push('Sign in to create themes.', 'error'); return; } setDraft(blankDraft()); }} className="btn btn-primary !px-4 !py-2.5 text-sm">
              <Icon name="Plus" size={16} /> Create new theme
            </button>
          </div>
        </div>

        {!token && (
          <div className="card mt-6 flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted"><Icon name="Lock" size={15} className="mr-2 inline" />Sign in to save themes, favourites and your active theme.</p>
            <Link to="/member" className="btn btn-outline !px-4 !py-2 text-xs">Sign in or create account</Link>
          </div>
        )}

        <div className="mt-8 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-1.5">
            {[['gallery', 'Gallery'], ['mine', `My themes${custom.length ? ` (${custom.length})` : ''}`], ['favourites', `Favourites${favourites.length ? ` (${favourites.length})` : ''}`], ['recent', 'Recently used']].map(([id, label]) => (
              <button key={id} onClick={() => setTab(id)} className={`rounded-full px-4 py-2 text-sm font-medium transition ${tab === id ? 'bg-primary text-white' : 'text-muted hover:bg-primary/10'}`}>{label}</button>
            ))}
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <label className="relative">
              <Icon name="Search" size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search themes" className="admin-input !pl-9 sm:w-56" aria-label="Search themes" />
            </label>
            <select value={category} onChange={(e) => setCategory(e.target.value)} className="admin-input sm:w-40" aria-label="Theme category">
              {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select>
          </div>
        </div>

        {active && (
          <div className="card mt-5 flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <div className="w-28"><ThemePreview theme={active} compact /></div>
              <div><p className="text-xs uppercase tracking-widest text-muted">Active theme</p><p className="font-display text-xl">{active.name}</p></div>
            </div>
            <button onClick={reset} className="btn btn-ghost !px-4 !py-2 text-xs">Use website default</button>
          </div>
        )}

        {loading ? (
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{Array.from({ length: 8 }, (_, i) => <div key={i} className="skeleton h-72" />)}</div>
        ) : tab === 'mine' ? (
          <MyThemes themes={custom} activeSlug={activeSlug} onApply={applyNow} onEdit={(t) => setDraft({ ...t, tokens: normaliseTokens(t.tokens) })} onDelete={remove} onExport={downloadThemeJson} onDuplicate={duplicate} onCreate={() => token ? setDraft(blankDraft()) : push('Sign in to create themes.', 'error')} />
        ) : tab === 'favourites' ? (
          <MyThemes themes={favourites} emptyTitle="No favourite themes yet" emptyMessage="Open a theme and tap the heart to keep it here." activeSlug={activeSlug} onApply={applyNow} onEdit={(t) => setDraft({ ...t, tokens: normaliseTokens(t.tokens) })} onDelete={remove} onExport={downloadThemeJson} onDuplicate={duplicate} onFavourite={toggleFavourite} />
        ) : tab === 'recent' ? (
          <RecentThemes recent={studio?.recent || []} themes={allThemes} onApply={applyNow} activeSlug={activeSlug} />
        ) : (
          <>
            <ThemeGrid title="Seasonal themes" subtitle="Published for church seasons and special events." themes={visible.filter((t) => t.category === 'seasonal')} activeSlug={activeSlug} onApply={applyNow} onPreview={setPreview} onFavourite={toggleFavourite} favourites={favourites} />
            <ThemeGrid title="All themes" subtitle={`${visible.length} themes to choose from.`} themes={visible.filter((t) => t.category !== 'seasonal')} activeSlug={activeSlug} onApply={applyNow} onPreview={setPreview} onFavourite={toggleFavourite} favourites={favourites} />
            {!SEASONAL_THEMES.length && null}
            {!visible.length && <div className="mt-8"><EmptyState title="No themes match" message="Try another search or category." icon="Palette" /></div>}
          </>
        )}
      </div>

      <ThemeEditor draft={draft} setDraft={setDraft} onClose={() => setDraft(null)} onSave={saveDraft} busy={busy} token={token} push={push} />
      <ImportThemeModal open={importOpen} onClose={() => setImportOpen(false)} token={token} push={push} onSaved={() => { setImportOpen(false); load(); }} onApply={applyNow} />
      <Modal open={Boolean(preview)} onClose={() => setPreview(null)} title={preview?.name} subtitle="Preview before you apply." size="md">
        {preview && (
          <div className="space-y-4">
            <ThemePreview theme={preview} />
            <div className="flex flex-wrap gap-1.5">{Object.values(preview.tokens.colors).slice(0, 8).map((c, i) => <span key={i} title={c} className="h-7 w-7 rounded-full border border-black/10" style={{ background: c }} />)}</div>
            <div className="flex gap-2">
              <button onClick={() => { applyNow(preview); setPreview(null); }} className="btn btn-primary flex-1">Apply theme</button>
              <button onClick={() => { saveToAccount(preview); setPreview(null); }} className="btn btn-outline">Save to my themes</button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

/* ------------------------------- gallery ------------------------------- */
function ThemeCard({ theme, isActive, onApply, onPreview, onFavourite, isFavourite }) {
  return (
    <div className={`card overflow-hidden transition ${isActive ? 'ring-2 ring-primary' : ''}`}>
      <div className="p-3"><ThemePreview theme={theme} /></div>
      <div className="px-4 pb-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="truncate font-display text-lg">{theme.name}</h3>
            <p className="line-clamp-2 text-xs text-muted">{theme.description || 'Custom theme'}</p>
          </div>
          {isActive && <span className="shrink-0 rounded-full bg-primary px-2 py-0.5 text-[0.55rem] font-bold uppercase text-white">Active</span>}
        </div>
        <div className="mt-3 flex items-center gap-1.5">
          <button onClick={() => onApply(theme)} className="btn btn-primary flex-1 !px-3 !py-2 text-xs">{isActive ? 'Applied' : 'Apply theme'}</button>
          <button onClick={() => onPreview(theme)} className="rounded-lg border border-[color-mix(in_srgb,var(--muted)_25%,transparent)] p-2 text-muted hover:text-primary" title="Preview" aria-label={`Preview ${theme.name}`}><Icon name="Eye" size={15} /></button>
          {onFavourite && (
            <button onClick={() => onFavourite(theme)} className={`rounded-lg border border-[color-mix(in_srgb,var(--muted)_25%,transparent)] p-2 ${isFavourite ? 'text-primary' : 'text-muted hover:text-primary'}`} title="Favourite" aria-label={`Favourite ${theme.name}`}><Icon name="Heart" size={15} /></button>
          )}
        </div>
      </div>
    </div>
  );
}

function ThemeGrid({ title, subtitle, themes, ...rest }) {
  if (!themes.length) return null;
  return (
    <section className="mt-8">
      <h2 className="font-display text-2xl">{title}</h2>
      <p className="text-sm text-muted">{subtitle}</p>
      <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {themes.map((t) => <ThemeCard key={`${t.kind}-${t._id || t.slug}`} theme={t} isActive={rest.activeSlug === t.slug} isFavourite={(rest.favourites || []).some((f) => f._id === t._id)} onApply={rest.onApply} onPreview={rest.onPreview} onFavourite={t._id ? rest.onFavourite : undefined} />)}
      </div>
    </section>
  );
}

function MyThemes({ themes, emptyTitle = 'No custom themes yet', emptyMessage = 'Create a theme or import one from an image.', onCreate, ...rest }) {
  return (
    <section className="mt-8">
      {onCreate && <button onClick={onCreate} className="btn btn-outline mb-5 !px-4 !py-2 text-sm"><Icon name="Plus" size={16} /> Create new theme</button>}
      {themes.length ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {themes.map((t) => (
            <div key={t._id} className={`card overflow-hidden ${rest.activeSlug === t.slug ? 'ring-2 ring-primary' : ''}`}>
              <div className="p-3"><ThemePreview theme={t} /></div>
              <div className="px-4 pb-4">
                <h3 className="truncate font-display text-lg">{t.name}</h3>
                <p className="text-xs capitalize text-muted">{t.source || 'custom'} · {t.category}</p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <button onClick={() => rest.onApply(t)} className="btn btn-primary !px-3 !py-2 text-xs">Apply</button>
                  <button onClick={() => rest.onEdit(t)} className="btn btn-ghost !px-3 !py-2 text-xs"><Icon name="Edit" size={14} /> Edit</button>
                  <button onClick={() => rest.onDuplicate(t)} className="rounded-lg border border-[color-mix(in_srgb,var(--muted)_25%,transparent)] p-2 text-muted" title="Duplicate" aria-label="Duplicate"><Icon name="Copy" size={14} /></button>
                  <button onClick={() => rest.onExport(t)} className="rounded-lg border border-[color-mix(in_srgb,var(--muted)_25%,transparent)] p-2 text-muted" title="Export JSON" aria-label="Export JSON"><Icon name="Download" size={14} /></button>
                  <button onClick={() => rest.onDelete(t)} className="rounded-lg border border-red-300/60 p-2 text-red-500" title="Delete" aria-label="Delete"><Icon name="Trash2" size={14} /></button>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : <EmptyState title={emptyTitle} message={emptyMessage} icon="Palette" />}
    </section>
  );
}

function RecentThemes({ recent, themes, activeSlug, onApply }) {
  const items = recent.map((r) => ({ ...r, theme: themes.find((t) => t.slug === r.slug) }));
  if (!recent.length) return <div className="mt-8"><EmptyState title="No recent themes" message="Apply a theme and it will appear here." icon="Clock" /></div>;
  return (
    <section className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((r) => (
        <div key={`${r.slug}-${r.appliedAt}`} className="card flex items-center gap-3 p-4">
          <div className="h-12 w-12 rounded-lg" style={{ background: r.theme?.tokens.colors.background || '#eee', border: `3px solid ${r.theme?.tokens.colors.primary || '#ccc'}` }} />
          <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{r.name}</p><p className="text-xs text-muted">{new Date(r.appliedAt).toLocaleDateString()}</p></div>
          {r.theme ? <button onClick={() => onApply(r.theme)} className="btn btn-ghost !px-3 !py-1.5 text-xs">{activeSlug === r.slug ? 'Active' : 'Apply'}</button> : <span className="text-xs text-muted">Unavailable</span>}
        </div>
      ))}
    </section>
  );
}

/* ----------------------------- theme editor ---------------------------- */
function ThemeEditor({ draft, setDraft, onClose, onSave, busy, token, push }) {
  const fileRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  if (!draft) return null;
  const tokens = draft.tokens || DEFAULT_TOKENS;
  const setColor = (key, value) => setDraft((d) => ({ ...d, tokens: { ...d.tokens, colors: { ...d.tokens.colors, [key]: value } } }));
  const setToken = (key, value) => setDraft((d) => ({ ...d, tokens: { ...d.tokens, [key]: value } }));
  const setFont = (key, value) => setDraft((d) => ({ ...d, tokens: { ...d.tokens, fonts: { ...d.tokens.fonts, [key]: value } } }));

  const uploadBackground = async (file) => {
    if (!file) return;
    if (!token) return push('Sign in to upload a background image.', 'error');
    setUploading(true);
    try {
      const form = new FormData();
      form.append('file', file);
      const res = await api.post('/member/themes/assets', form);
      setToken('backgroundImage', res.url);
      push('Background image uploaded');
    } catch (err) { push(err.message, 'error'); } finally { setUploading(false); }
  };

  return (
    <Modal open onClose={onClose} title={draft._id ? `Edit ${draft.name}` : 'Create a new theme'} subtitle="Every change updates the live preview." size="xl">
      <form onSubmit={onSave} className="grid gap-6 lg:grid-cols-[1.15fr_1fr]">
        <div className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-2">
            <label><span className="admin-label">Theme name</span><input required maxLength={80} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} className="admin-input" placeholder="My Sunday theme" /></label>
            <label><span className="admin-label">Category</span>
              <select value={draft.category || 'classic'} onChange={(e) => setDraft({ ...draft, category: e.target.value })} className="admin-input">
                <option value="classic">Classic</option><option value="light">Light</option><option value="dark">Dark</option><option value="seasonal">Seasonal</option>
              </select>
            </label>
            <label className="sm:col-span-2"><span className="admin-label">Description</span><input maxLength={200} value={draft.description || ''} onChange={(e) => setDraft({ ...draft, description: e.target.value })} className="admin-input" /></label>
          </div>

          <div>
            <h3 className="mb-2 text-sm font-semibold">Colours</h3>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {[...COLOR_FIELDS, ...EXTRA_FIELDS].map(([key, label]) => (
                <label key={key} className="flex items-center gap-2 rounded-lg border border-[color-mix(in_srgb,var(--muted)_20%,transparent)] px-2 py-1.5">
                  <input type="color" value={tokens.colors[key] || '#000000'} onChange={(e) => setColor(key, e.target.value)} className="h-8 w-8 cursor-pointer rounded border-0 bg-transparent p-0" aria-label={label} />
                  <span className="min-w-0 text-[0.68rem]"><span className="block font-medium">{label}</span><span className="block truncate text-muted">{tokens.colors[key]}</span></span>
                </label>
              ))}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label><span className="admin-label">Heading font</span><select value={tokens.fonts.heading} onChange={(e) => setFont('heading', e.target.value)} className="admin-input">{FONT_OPTIONS.map((f) => <option key={f}>{f}</option>)}</select></label>
            <label><span className="admin-label">Body font</span><select value={tokens.fonts.body} onChange={(e) => setFont('body', e.target.value)} className="admin-input">{FONT_OPTIONS.map((f) => <option key={f}>{f}</option>)}</select></label>
            <label><span className="admin-label">Border radius: {tokens.radius}px</span><input type="range" min="0" max="40" value={tokens.radius} onChange={(e) => setToken('radius', Number(e.target.value))} className="w-full accent-[var(--primary)]" /></label>
            <label><span className="admin-label">Shadow</span><select value={tokens.shadow} onChange={(e) => setToken('shadow', e.target.value)} className="admin-input">{SHADOWS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
            <label><span className="admin-label">Header style</span><select value={tokens.header} onChange={(e) => setToken('header', e.target.value)} className="admin-input"><option value="glass">Glass</option><option value="solid">Solid</option><option value="transparent">Transparent</option></select></label>
            <label><span className="admin-label">Footer style</span><select value={tokens.footer} onChange={(e) => setToken('footer', e.target.value)} className="admin-input"><option value="classic">Classic</option><option value="minimal">Minimal</option><option value="tinted">Tinted</option></select></label>
            <label><span className="admin-label">Card style</span><select value={tokens.card} onChange={(e) => setToken('card', e.target.value)} className="admin-input"><option value="elevated">Elevated</option><option value="flat">Flat</option><option value="glass">Glass</option></select></label>
          </div>

          <div>
            <span className="admin-label">Background image</span>
            <div className="flex gap-2">
              <input value={tokens.backgroundImage || ''} onChange={(e) => setToken('backgroundImage', e.target.value)} className="admin-input" placeholder="https://images.example.com/photo.jpg" />
              <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => uploadBackground(e.target.files?.[0])} />
              <button type="button" onClick={() => fileRef.current?.click()} className="btn btn-ghost !px-3 text-xs" disabled={uploading}>{uploading ? <Spinner size={14} /> : <Icon name="Upload" size={14} />} Upload</button>
              {tokens.backgroundImage && <button type="button" onClick={() => setToken('backgroundImage', '')} className="rounded-lg border border-[color-mix(in_srgb,var(--muted)_25%,transparent)] px-2 text-muted" title="Remove background" aria-label="Remove background image"><Icon name="X" size={14} /></button>}
            </div>
          </div>
        </div>

        <div className="space-y-3">
          <p className="text-xs font-semibold uppercase tracking-widest text-muted">Live preview</p>
          <ThemePreview tokens={tokens} />
          <div className="flex flex-wrap gap-1.5">{Object.values(tokens.colors).map((c, i) => <span key={i} title={c} className="h-6 w-6 rounded-full border border-black/10" style={{ background: c }} />)}</div>
          <div className="flex gap-2 pt-2">
            <button type="button" onClick={onClose} className="btn btn-ghost flex-1">Cancel</button>
            <button disabled={busy || !draft.name} className="btn btn-primary flex-1">{busy ? <Spinner size={16} /> : <Icon name="Check" size={16} />} Save theme</button>
          </div>
        </div>
      </form>
    </Modal>
  );
}

/* ------------------------------ import theme --------------------------- */
function ImportThemeModal({ open, onClose, token, push, onSaved, onApply }) {
  const [mode, setMode] = useState('json');
  const [text, setText] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [proposed, setProposed] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const fileRef = useRef(null);

  useEffect(() => { if (!open) { setProposed(null); setError(''); setText(''); setImageUrl(''); } }, [open]);
  const accept = (theme) => { setProposed(theme); setError(''); };

  const handleFile = async (file) => {
    if (!file) return;
    setError('');
    const lower = file.name.toLowerCase();
    if (file.size > 2 * 1024 * 1024) return setError('That file is larger than 2 MB.');
    const content = await file.text();
    try {
      if (lower.endsWith('.json')) accept(themeFromJson(content, file.name.replace(/\.[^.]+$/, '')));
      else if (lower.endsWith('.css')) accept(parseCssTheme(content, file.name.replace(/\.[^.]+$/, '')));
      else if (/\.(png|jpe?g|webp|gif)$/.test(lower)) {
        setBusy(true);
        const palette = await extractPalette(file);
        accept(buildThemeFromPalette('Theme from image', palette));
      } else setError('Use a .json theme file, a .css theme file or an image.');
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  const fromImageUrl = async () => {
    setError(''); setBusy(true);
    try {
      const palette = await extractPalette(imageUrl.trim());
      accept(buildThemeFromPalette('Theme from image link', palette));
    } catch (err) { setError(`${err.message} Some websites block image use; upload the file instead.`); }
    finally { setBusy(false); }
  };

  const save = async () => {
    if (!proposed) return;
    if (!token) return push('Sign in to save imported themes.', 'error');
    setBusy(true);
    try {
      await api.post('/member/themes/import', { theme: { name: proposed.name, description: proposed.description, tokens: proposed.tokens } });
      push('Imported theme saved');
      onSaved();
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  return (
    <Modal open={open} onClose={onClose} title="Import a theme" subtitle="JSON, CSS or an image palette. Files are read, never executed." size="lg">
      <div className="space-y-4">
        <div className="flex flex-wrap gap-1.5">
          {[['json', 'JSON'], ['css', 'CSS file'], ['image', 'Image palette']].map(([id, label]) => (
            <button key={id} onClick={() => { setMode(id); setProposed(null); setError(''); }} className={`rounded-full px-4 py-1.5 text-xs font-semibold ${mode === id ? 'bg-primary text-white' : 'text-muted hover:bg-primary/10'}`}>{label}</button>
          ))}
        </div>

        {mode === 'json' && (
          <div className="space-y-2">
            <textarea rows={7} value={text} onChange={(e) => setText(e.target.value)} className="admin-input font-mono text-xs" placeholder='{ "name": "My theme", "tokens": { "colors": { "primary": "#8a6508" } } }' />
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => { try { accept(themeFromJson(text)); } catch (err) { setError(err.message); } }} className="btn btn-outline !px-4 !py-2 text-xs">Preview JSON</button>
              <button type="button" onClick={() => fileRef.current?.click()} className="btn btn-ghost !px-4 !py-2 text-xs"><Icon name="Upload" size={14} /> Choose file</button>
            </div>
          </div>
        )}

        {mode === 'css' && (
          <div className="space-y-2">
            <textarea rows={7} value={text} onChange={(e) => setText(e.target.value)} className="admin-input font-mono text-xs" placeholder={`:root {\n  --primary: #8a6508;\n  --background: #fffdf8;\n  --text: #2c2a26;\n}`} />
            <button type="button" onClick={() => { try { accept(parseCssTheme(text)); } catch (err) { setError(err.message); } }} className="btn btn-outline !px-4 !py-2 text-xs">Preview CSS theme</button>
          </div>
        )}

        {mode === 'image' && (
          <div className="space-y-2">
            <div className="flex gap-2">
              <input value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} className="admin-input" placeholder="https://images.example.com/church.jpg" />
              <button type="button" disabled={!imageUrl || busy} onClick={fromImageUrl} className="btn btn-outline !px-4 text-xs">Generate</button>
            </div>
            <button type="button" onClick={() => fileRef.current?.click()} className="btn btn-ghost !px-4 !py-2 text-xs"><Icon name="Upload" size={14} /> Upload an image</button>
            <p className="text-[0.7rem] text-muted">The colours are read in your browser. The image is not uploaded unless you choose a background.</p>
          </div>
        )}

        <input ref={fileRef} type="file" accept=".json,.css,image/*" className="hidden" onChange={(e) => handleFile(e.target.files?.[0])} />
        {error && <p className="rounded-lg bg-red-500/10 p-3 text-sm text-red-600">{error}</p>}
        {busy && <p className="text-sm text-muted"><Spinner size={14} /> Reading the file…</p>}

        {proposed && (
          <div className="rounded-xl border border-[color-mix(in_srgb,var(--muted)_20%,transparent)] p-3">
            <div className="mb-3 flex items-center justify-between"><p className="text-sm font-semibold">{proposed.name}</p><span className="text-xs text-muted">Preview</span></div>
            <ThemePreview theme={proposed} />
            <div className="mt-3 flex flex-wrap gap-2">
              <button onClick={() => { onApply(proposed); onClose(); }} className="btn btn-primary !px-4 !py-2 text-xs">Apply now</button>
              <button onClick={save} disabled={busy} className="btn btn-outline !px-4 !py-2 text-xs">Save to my themes</button>
            </div>
          </div>
        )}
        <p className="text-[0.7rem] text-muted">ZIP theme packages are not accepted: the server stores only colour, font and image settings, so no code is ever run.</p>
      </div>
    </Modal>
  );
}
