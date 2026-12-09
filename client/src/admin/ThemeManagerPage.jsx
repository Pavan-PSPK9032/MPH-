import { useEffect, useRef, useState } from 'react';
import Icon from '../components/Icon';
import ThemePreview from '../components/ThemePreview';
import { EmptyState, Modal, Spinner } from '../components/ui';
import { useToast } from '../store/toast';
import { api } from '../lib/api';
import { normaliseTokens, DEFAULT_TOKENS } from '../lib/theme';

/**
 * Admin theme management: publish global themes, choose the website default,
 * and control the splash screen media.
 */

const COLOR_FIELDS = [['primary', 'Primary'], ['accent', 'Accent'], ['background', 'Background'], ['text', 'Text'], ['button', 'Button']];

function blank() {
  return {
    name: '', description: '', category: 'classic',
    slug: '', tokens: normaliseTokens(DEFAULT_TOKENS)
  };
}

export default function ThemeManagerPage() {
  const [themes, setThemes] = useState([]);
  const [splash, setSplash] = useState(null);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState(null);
  const [busy, setBusy] = useState(false);
  const mediaInput = useRef(null);
  const push = useToast((s) => s.push);

  const load = async () => {
    setLoading(true);
    try {
      const [list, splashDoc] = await Promise.all([
        api.get('/admin/themes?limit=60&sort=order'),
        api.get('/admin/splash')
      ]);
      setThemes((list.data || []).map((t) => ({ ...t, tokens: normaliseTokens(t.tokens || { colors: t.colors, fonts: t.fonts, radius: t.style?.radius }) })));
      setSplash(splashDoc);
    } catch (err) { push(err.message, 'error'); } finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const saveTheme = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const payload = {
        name: draft.name,
        description: draft.description,
        category: draft.category,
        slug: draft.slug || draft.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        tokens: draft.tokens,
        palette: [draft.tokens.colors.primary, draft.tokens.colors.secondary, draft.tokens.colors.accent],
        colors: {
          primary: draft.tokens.colors.primary, secondary: draft.tokens.colors.secondary,
          accent: draft.tokens.colors.accent, background: draft.tokens.colors.background,
          surface: draft.tokens.colors.surface, text: draft.tokens.colors.text,
          muted: draft.tokens.colors.muted, button: draft.tokens.colors.button
        },
        fonts: draft.tokens.fonts,
        style: { header: draft.tokens.header, footer: draft.tokens.footer, card: draft.tokens.card, radius: draft.tokens.radius },
        custom: true,
        preset: false
      };
      if (draft._id) await api.patch(`/admin/themes/${draft._id}`, payload);
      else await api.post('/admin/themes', payload);
      push('Global theme saved');
      setDraft(null); load();
    } catch (err) { push(err.message, 'error'); } finally { setBusy(false); }
  };

  const publish = async (theme) => {
    try {
      await api.post(`/admin/themes/${theme._id}/publish`, { published: !theme.published });
      push(theme.published ? 'Theme unpublished' : 'Theme published for everyone');
      load();
    } catch (err) { push(err.message, 'error'); }
  };

  const makeDefault = async (theme) => {
    try { await api.post(`/admin/themes/${theme._id}/default`); push(`${theme.name} is now the website default`); load(); }
    catch (err) { push(err.message, 'error'); }
  };

  const remove = async (theme) => {
    if (!window.confirm(`Delete "${theme.name}"?`)) return;
    try { await api.del(`/admin/themes/${theme._id}`); push('Theme deleted'); load(); }
    catch (err) { push(err.message, 'error'); }
  };

  const updateSplash = (patch) => setSplash((s) => ({ ...s, ...patch }));

  const saveSplash = async () => {
    setBusy(true);
    try {
      const saved = await api.put('/admin/splash', {
        enabled: splash.enabled, mediaUrl: splash.mediaUrl, poster: splash.poster,
        title: splash.title, subtitle: splash.subtitle, durationMs: splash.durationMs,
        skippable: splash.skippable, showOncePerSession: splash.showOncePerSession, allowReplay: splash.allowReplay
      });
      setSplash(saved);
      push('Splash screen saved');
    } catch (err) { push(err.message, 'error'); } finally { setBusy(false); }
  };

  const uploadSplashMedia = async (file) => {
    if (!file) return;
    setBusy(true);
    try {
      const res = await api.upload([file]);
      updateSplash({ mediaUrl: res.urls?.[0] || '' });
      push('Media uploaded. Save to apply it.');
    } catch (err) { push(err.message, 'error'); } finally { setBusy(false); }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-3xl">Theme management</h1>
          <p className="mt-1 text-xs text-slate-500">Publish themes for every visitor and choose the website default.</p>
        </div>
        <button onClick={() => setDraft(blank())} className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-slate-900 hover:bg-amber-400">
          <Icon name="Plus" size={18} /> New global theme
        </button>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div>
          {loading ? <div className="grid gap-4 sm:grid-cols-2">{Array.from({ length: 4 }, (_, i) => <div key={i} className="skeleton h-72" />)}</div> : themes.length ? (
            <div className="grid gap-4 sm:grid-cols-2">
              {themes.map((theme) => (
                <div key={theme._id} className={`overflow-hidden rounded-2xl border bg-white shadow-sm dark:bg-[#151d2e] ${theme.active ? 'border-amber-400 ring-2 ring-amber-400/30' : 'border-slate-200 dark:border-white/10'}`}>
                  <div className="p-3"><ThemePreview theme={theme} /></div>
                  <div className="px-4 pb-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0"><h3 className="truncate font-display text-lg">{theme.name}</h3><p className="text-xs capitalize text-slate-500">{theme.category}{theme.season ? ` · ${theme.season}` : ''}</p></div>
                      <div className="flex shrink-0 flex-col items-end gap-1">
                        {theme.active && <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[0.55rem] font-bold uppercase text-emerald-600">Default</span>}
                        <span className={`rounded-full px-2 py-0.5 text-[0.55rem] font-bold uppercase ${theme.published ? 'bg-amber-500/15 text-amber-700' : 'bg-slate-200 text-slate-500'}`}>{theme.published ? 'Published' : 'Draft'}</span>
                      </div>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      <button onClick={() => publish(theme)} className="rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white dark:bg-white dark:text-slate-900">{theme.published ? 'Unpublish' : 'Publish'}</button>
                      <button onClick={() => makeDefault(theme)} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium dark:border-white/10">Set default</button>
                      <button onClick={() => setDraft({ ...theme })} className="rounded-lg border border-slate-200 px-2.5 py-2 text-slate-500 dark:border-white/10" title="Edit" aria-label="Edit"><Icon name="Edit" size={14} /></button>
                      <button onClick={() => remove(theme)} className="rounded-lg border border-red-200 px-2.5 py-2 text-red-500 dark:border-red-500/20" title="Delete" aria-label="Delete"><Icon name="Trash2" size={14} /></button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : <EmptyState title="No themes yet" message="Create a global theme or use the built-in Theme Studio themes." icon="Palette" />}
        </div>

        <div className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-[#151d2e]">
            <h2 className="font-display text-xl">Splash screen</h2>
            <p className="text-xs text-slate-500">The intro visitors see on their first visit.</p>
            {!splash ? <div className="skeleton mt-4 h-40" /> : (
              <div className="mt-4 space-y-3">
                <label className="flex items-center justify-between text-sm"><span>Enabled</span><input type="checkbox" checked={splash.enabled !== false} onChange={(e) => updateSplash({ enabled: e.target.checked })} /></label>
                <div>
                  <span className="admin-label">GIF, image or MP4/WebM</span>
                  <div className="flex gap-2">
                    <input value={splash.mediaUrl || ''} onChange={(e) => updateSplash({ mediaUrl: e.target.value })} className="admin-input text-xs" placeholder="https://res.cloudinary.com/..." />
                    <input ref={mediaInput} type="file" accept="image/*,video/mp4,video/webm" className="hidden" onChange={(e) => uploadSplashMedia(e.target.files?.[0])} />
                    <button type="button" onClick={() => mediaInput.current?.click()} className="rounded-lg border border-slate-200 px-3 text-xs dark:border-white/10">Upload</button>
                  </div>
                  {splash.mediaUrl && (
                    <div className="mt-2 overflow-hidden rounded-lg border border-slate-200 dark:border-white/10">
                      {/\.(mp4|webm|mov)(\?|$)/i.test(splash.mediaUrl)
                        ? <video src={splash.mediaUrl} muted loop autoPlay playsInline className="h-28 w-full object-cover" />
                        : <img src={splash.mediaUrl} alt="Splash preview" className="h-28 w-full object-cover" />}
                    </div>
                  )}
                </div>
                <label><span className="admin-label">Title</span><input value={splash.title || ''} onChange={(e) => updateSplash({ title: e.target.value })} className="admin-input" maxLength={120} /></label>
                <label><span className="admin-label">Subtitle</span><input value={splash.subtitle || ''} onChange={(e) => updateSplash({ subtitle: e.target.value })} className="admin-input" maxLength={200} /></label>
                <label><span className="admin-label">Duration: {Math.round((splash.durationMs || 4200) / 100) / 10}s</span><input type="range" min="1000" max="20000" step="500" value={splash.durationMs || 4200} onChange={(e) => updateSplash({ durationMs: Number(e.target.value) })} className="w-full accent-amber-500" /></label>
                <label className="flex items-center justify-between text-sm"><span>Allow skip</span><input type="checkbox" checked={splash.skippable !== false} onChange={(e) => updateSplash({ skippable: e.target.checked })} /></label>
                <label className="flex items-center justify-between text-sm"><span>Show once per session</span><input type="checkbox" checked={splash.showOncePerSession !== false} onChange={(e) => updateSplash({ showOncePerSession: e.target.checked })} /></label>
                <label className="flex items-center justify-between text-sm"><span>Allow replay</span><input type="checkbox" checked={splash.allowReplay !== false} onChange={(e) => updateSplash({ allowReplay: e.target.checked })} /></label>
                <button onClick={saveSplash} disabled={busy} className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-semibold text-slate-900">{busy ? <Spinner size={16} /> : <Icon name="Check" size={16} />} Save splash</button>
              </div>
            )}
          </div>
          <p className="text-[0.7rem] text-slate-500">Seasonal themes are controlled by publishing or unpublishing them. A published seasonal theme appears in the public Theme Studio collection.</p>
        </div>
      </div>

      <Modal open={Boolean(draft)} onClose={() => setDraft(null)} title={draft?._id ? 'Edit global theme' : 'Create global theme'} size="lg">
        {draft && (
          <form onSubmit={saveTheme} className="grid gap-5 lg:grid-cols-2">
            <div className="space-y-3">
              <label><span className="admin-label">Theme name</span><input required value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value, slug: draft._id ? draft.slug : e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, '-') })} className="admin-input" /></label>
              <label><span className="admin-label">Description</span><input value={draft.description || ''} onChange={(e) => setDraft({ ...draft, description: e.target.value })} className="admin-input" /></label>
              <label><span className="admin-label">Category</span>
                <select value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })} className="admin-input">
                  <option value="classic">Classic</option><option value="light">Light</option><option value="dark">Dark</option><option value="seasonal">Seasonal</option><option value="community">Community</option>
                </select>
              </label>
              <div className="grid grid-cols-2 gap-2">
                {COLOR_FIELDS.map(([key, label]) => (
                  <label key={key} className="flex items-center gap-2 rounded-lg border border-slate-200 px-2 py-1.5 dark:border-white/10">
                    <input type="color" value={draft.tokens.colors[key]} onChange={(e) => setDraft({ ...draft, tokens: { ...draft.tokens, colors: { ...draft.tokens.colors, [key]: e.target.value } } })} className="h-7 w-7 cursor-pointer rounded border-0 bg-transparent p-0" aria-label={label} />
                    <span className="text-xs">{label}</span>
                  </label>
                ))}
              </div>
              <label><span className="admin-label">Border radius: {draft.tokens.radius}px</span><input type="range" min="0" max="40" value={draft.tokens.radius} onChange={(e) => setDraft({ ...draft, tokens: { ...draft.tokens, radius: Number(e.target.value) } })} className="w-full accent-amber-500" /></label>
            </div>
            <div className="space-y-3">
              <p className="text-xs font-semibold uppercase tracking-widest text-slate-400">Preview</p>
              <ThemePreview theme={draft} />
              <button disabled={busy} className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-semibold text-slate-900">{busy ? <Spinner size={16} /> : <Icon name="Check" size={16} />} Save theme</button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
