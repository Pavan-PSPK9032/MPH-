import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Icon from '../components/Icon';
import { Spinner } from '../components/ui';
import { api } from '../lib/api';
import { useI18n } from '../i18n';
import { useMember } from '../store/member';
import { useToast } from '../store/toast';
import { useSite } from '../context/SiteContext';
import {
  POSTER_FORMATS, FONT_STACK, loadImage, ensureFonts, drawCover, wrapLines, drawCross, drawLogoMark, downloadCanvas, stripOuterQuotes
} from '../lib/poster';

const FONTS = ['Inter', 'Noto Sans Telugu', 'Noto Sans Devanagari', 'Playfair Display', 'Cormorant Garamond', 'Georgia', 'Merriweather', 'Poppins'];
const LANGS = [['en', 'English'], ['te', 'తెలుగు'], ['hi', 'हिन्दी']];
const STORAGE_KEY = 'mph_studio_state';

const DEFAULT_STATE = {
  format: 'portrait',
  background: '/backgrounds/sunrise.svg',
  overlay: 42,
  brightness: 100,
  gradient: true,
  texts: { en: '', te: '', hi: '' },
  refs: { en: '', te: '', hi: '' },
  langs: ['en'],
  font: 'auto',
  fontSize: 46,
  color: '#ffffff',
  align: 'center',
  x: 0.5,
  y: 0.52,
  lineHeight: 1.45,
  shadow: true,
  cross: true,
  frame: true,
  logoShow: true,
  logoSize: 112,
  logoX: 0.5,
  logoY: 0.12,
  logoUrl: ''
};

function familyFor(lang, font) {
  return font === 'auto' ? FONT_STACK[lang] : `"${font}", ${FONT_STACK[lang]}`;
}

function drawPoster(ctx, w, h, state, images) {
  ctx.save();
  ctx.clearRect(0, 0, w, h);
  const unit = w / 1080;
  if ('filter' in ctx && state.brightness !== 100) ctx.filter = `brightness(${state.brightness}%)`;
  if (images.bg) drawCover(ctx, images.bg, w, h);
  else {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#1b2a4a'); grad.addColorStop(1, '#0c1020');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
  }
  ctx.filter = 'none';
  ctx.fillStyle = `rgba(5, 9, 18, ${Math.max(0, Math.min(85, state.overlay)) / 100})`;
  ctx.fillRect(0, 0, w, h);
  if (state.gradient) {
    const g = ctx.createLinearGradient(0, h * 0.45, 0, h);
    g.addColorStop(0, 'rgba(4,8,18,0)');
    g.addColorStop(1, 'rgba(4,8,18,0.86)');
    ctx.fillStyle = g; ctx.fillRect(0, h * 0.45, w, h * 0.55);
  }
  if (state.frame) {
    ctx.strokeStyle = 'rgba(243, 210, 122, 0.75)';
    ctx.lineWidth = Math.max(2, 2.4 * unit);
    ctx.strokeRect(24 * unit, 24 * unit, w - 48 * unit, h - 48 * unit);
  }
  if (state.cross) drawCross(ctx, w - 64 * unit, 64 * unit, 34 * unit, 'rgba(243, 210, 122, 0.85)');
  if (state.logoShow) drawLogoMark(ctx, images.logo, state.logoX * w, state.logoY * h, state.logoSize * unit);

  const blocks = state.langs
    .map((code) => ({ code, text: (state.texts[code] || '').trim(), ref: (state.refs[code] || '').trim() }))
    .filter((b) => b.text);
  if (blocks.length) {
    const fontSize = state.fontSize * unit;
    const refSize = Math.max(15, fontSize * 0.5);
    const maxWidth = w * 0.82;
    const gap = fontSize * 0.7;
    const measured = blocks.map((block) => {
      ctx.font = `600 ${fontSize}px ${familyFor(block.code, state.font)}`;
      const lines = wrapLines(ctx, `“${stripOuterQuotes(block.text)}”`, maxWidth);
      return { ...block, lines, height: lines.length * fontSize * state.lineHeight + refSize * 2.1 };
    });
    const total = measured.reduce((sum, b) => sum + b.height, 0) + gap * (measured.length - 1);
    let y = Math.max(h * 0.12, Math.min(h * 0.88 - total, state.y * h - total / 2));
    const align = state.align;
    const anchorX = state.x * w;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    for (const block of measured) {
      ctx.font = `600 ${fontSize}px ${familyFor(block.code, state.font)}`;
      if (state.shadow) {
        ctx.shadowColor = 'rgba(0,0,0,0.65)';
        ctx.shadowBlur = 18 * unit;
        ctx.shadowOffsetY = 5 * unit;
      } else {
        ctx.shadowColor = 'transparent';
        ctx.shadowBlur = 0;
        ctx.shadowOffsetY = 0;
      }
      ctx.fillStyle = state.color;
      let lineY = y + (fontSize * state.lineHeight) / 2;
      for (const line of block.lines) {
        ctx.fillText(line, anchorX, lineY);
        lineY += fontSize * state.lineHeight;
      }
      ctx.fillStyle = '#f3d27a';
      ctx.font = `600 ${refSize}px "Inter", "Noto Sans Telugu", "Noto Sans Devanagari", sans-serif`;
      ctx.fillText(block.ref || '', anchorX, lineY + refSize * 0.55);
      y += block.height + gap;
    }
  }
  ctx.restore();
}

export default function VerseStudioPage() {
  const { t, locale } = useI18n();
  const token = useMember((s) => s.token);
  const { settings } = useSite();
  const push = useToast((s) => s.push);
  const canvasRef = useRef(null);
  const dragRef = useRef(null);
  const imagesRef = useRef({ bg: null, logo: null });
  const [state, setState] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (saved && typeof saved === 'object') return { ...DEFAULT_STATE, ...saved, texts: { ...DEFAULT_STATE.texts, ...(saved.texts || {}) }, refs: { ...DEFAULT_STATE.refs, ...(saved.refs || {}) } };
    } catch { /* ignore */ }
    return DEFAULT_STATE;
  });
  const [bgData, setBgData] = useState({ list: [], categories: [], loading: true });
  const [bgCategory, setBgCategory] = useState('all');
  const [source, setSource] = useState('daily');
  const [books, setBooks] = useState([]);
  const [pick, setPick] = useState({ book: 'john', chapter: 3, verse: 16 });
  const [busy, setBusy] = useState('');
  const [designs, setDesigns] = useState([]);
  const [designId, setDesignId] = useState(null);
  const [designName, setDesignName] = useState('');
  const [hd, setHd] = useState(false);
  const fileRef = useRef(null);
  const canvasReady = useRef(false);

  const set = (patch) => setState((s) => ({ ...s, ...(typeof patch === 'function' ? patch(s) : patch) }));
  const setText = (code, value) => setState((s) => ({ ...s, texts: { ...s.texts, [code]: value } }));
  const setRef = (code, value) => setState((s) => ({ ...s, refs: { ...s.refs, [code]: value } }));

  useEffect(() => { try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...state, thumbnail: undefined })); } catch { /* storage full */ } }, [state]);

  // Backgrounds + books.
  useEffect(() => {
    api.get('/public/studio/backgrounds')
      .then((res) => setBgData({ list: res.data || [], categories: res.categories || [], loading: false }))
      .catch(() => setBgData((d) => ({ ...d, loading: false })));
    api.get('/public/bible/books').then((res) => setBooks(res.data || [])).catch(() => {});
  }, []);

  const loadDesigns = useCallback(() => {
    if (!token) { setDesigns([]); return; }
    api.get('/member/studio/designs').then((res) => setDesigns(res.data || [])).catch(() => {});
  }, [token]);
  useEffect(() => { loadDesigns(); }, [loadDesigns]);

  // Load real verses into the editor.
  const loadRefs = useCallback(async ({ book, chapter, verse }) => {
    setBusy('verse');
    try {
      const res = await api.get(`/public/bible/compare?book=${book}&chapter=${chapter}&verse=${verse}&langs=en,te,hi`);
      const texts = { en: '', te: '', hi: '' };
      const refs = { en: '', te: '', hi: '' };
      for (const v of res.versions || []) {
        if (v.text) { texts[v.lang] = v.text; refs[v.lang] = v.reference || res.displayReference; }
      }
      setState((s) => {
        const keep = s.langs.filter((c) => texts[c]);
        return { ...s, texts, refs, langs: keep.length ? keep : Object.keys(texts).filter((c) => texts[c]) };
      });
    } catch (err) { push(err.message || t('studio.verseError'), 'error'); }
    finally { setBusy(''); }
  }, [push, t]);

  const loadDaily = useCallback(async () => {
    setBusy('verse');
    try {
      const res = await api.get('/public/daily-verse?lang=en');
      const daily = res.data;
      if (!daily) { push(t('studio.verseError'), 'error'); return; }
      const texts = { en: '', te: '', hi: '' };
      const refs = { en: '', te: '', hi: '' };
      for (const code of ['en', 'te', 'hi']) {
        const item = daily.translations?.[code];
        if (item?.text) { texts[code] = item.text; refs[code] = item.reference || ''; }
      }
      if (!texts.en && daily.text) { texts[daily.language || 'en'] = daily.text; refs[daily.language || 'en'] = daily.referenceText || daily.displayReference || ''; }
      setState((s) => {
        const keep = s.langs.filter((c) => texts[c]);
        return { ...s, texts, refs, langs: keep.length ? keep : Object.keys(texts).filter((c) => texts[c]) };
      });
      if (daily.reference) setPick(daily.reference);
      if (res.backgroundImage && !savedHasBg) set({ background: daily.background || res.backgroundImage });
    } catch (err) { push(err.message || t('studio.verseError'), 'error'); }
    finally { setBusy(''); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [push, t]);

  const savedHasBg = useRef(Boolean(localStorage.getItem(STORAGE_KEY)));
  useEffect(() => {
    if (!savedHasBg.current || !state.texts.en) loadDaily();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Draw the preview whenever state or images change.
  const renderPreview = useCallback(async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const fmt = POSTER_FORMATS[state.format] || POSTER_FORMATS.portrait;
    canvas.width = fmt.width;
    canvas.height = fmt.height;
    const logoUrl = state.logoUrl || settings.logo || '';
    const [bg, logo] = await Promise.all([loadImage(state.background), loadImage(logoUrl)]);
    imagesRef.current = { bg, logo };
    await ensureFonts();
    drawPoster(canvas.getContext('2d'), fmt.width, fmt.height, state, imagesRef.current);
    canvasReady.current = true;
  }, [state, settings.logo]);

  useEffect(() => { renderPreview(); }, [renderPreview]);

  const onPointerDown = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const fmt = POSTER_FORMATS[state.format] || POSTER_FORMATS.portrait;
    const unit = fmt.width / 1080;
    const dx = (px - state.logoX) * fmt.width;
    const dy = (py - state.logoY) * fmt.height;
    const onLogo = state.logoShow && Math.hypot(dx, dy) <= state.logoSize * unit * 0.75;
    dragRef.current = {
      type: onLogo ? 'logo' : 'text', px, py,
      origX: onLogo ? state.logoX : state.x, origY: onLogo ? state.logoY : state.y
    };
    try { canvas.setPointerCapture(e.pointerId); } catch { /* ignore */ }
  };
  const onPointerMove = (e) => {
    const drag = dragRef.current;
    const canvas = canvasRef.current;
    if (!drag || !canvas) return;
    const rect = canvas.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const nx = Math.max(0.05, Math.min(0.95, drag.origX + (px - drag.px)));
    const ny = Math.max(0.05, Math.min(0.95, drag.origY + (py - drag.py)));
    if (drag.type === 'logo') set({ logoX: nx, logoY: ny });
    else set({ x: nx, y: ny });
  };
  const onPointerUp = () => { dragRef.current = null; };

  const uploadBackground = async (file) => {
    if (!file) return;
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) { push('Use a JPG, PNG or WebP image.', 'error'); return; }
    if (token) {
      const form = new FormData();
      form.append('file', file);
      try {
        setBusy('upload');
        const res = await api.post('/member/studio/upload', form);
        set({ background: res.url });
        push(t('studio.upload'));
      } catch (err) { push(err.message, 'error'); }
      finally { setBusy(''); }
    } else {
      const reader = new FileReader();
      reader.onload = () => set({ background: String(reader.result) });
      reader.readAsDataURL(file);
      push(t('studio.signIn'));
    }
  };

  const exportImage = async (type) => {
    if (!Object.values(state.texts).some((v) => v.trim())) { push(t('studio.noText'), 'error'); return; }
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      const fmt = POSTER_FORMATS[state.format] || POSTER_FORMATS.portrait;
      let target = canvas;
      if (hd) {
        target = document.createElement('canvas');
        target.width = fmt.width * 2;
        target.height = fmt.height * 2;
        const ctx = target.getContext('2d');
        ctx.scale(2, 2);
        await ensureFonts();
        drawPoster(ctx, fmt.width, fmt.height, state, imagesRef.current);
      }
      const ext = type === 'image/jpeg' ? 'jpg' : 'png';
      await downloadCanvas(target, `mph-verse-${state.format}-${Date.now()}.${ext}`, type, 0.95);
    } catch (err) { push(err.message || t('studio.exportError'), 'error'); }
  };

  const saveDesign = async () => {
    if (!token) { push(t('studio.signIn'), 'error'); return; }
    if (!Object.values(state.texts).some((v) => v.trim())) { push(t('studio.noText'), 'error'); return; }
    const name = designName.trim() || `${state.refs[state.langs[0]] || t('studio.title')} ${new Date().toLocaleDateString(locale)}`;
    const payloadState = { ...state };
    try {
      let thumbnail = '';
      try { thumbnail = canvasRef.current.toDataURL('image/jpeg', 0.45); } catch { /* ignore */ }
      setBusy('save');
      if (designId) await api.patch(`/member/studio/designs/${designId}`, { name, format: state.format, data: payloadState, thumbnail });
      else {
        const created = await api.post('/member/studio/designs', { name, format: state.format, data: payloadState, thumbnail });
        setDesignId(created._id);
      }
      setDesignName(name);
      push(t('studio.saved'));
      loadDesigns();
    } catch (err) { push(err.message, 'error'); }
    finally { setBusy(''); }
  };

  const loadDesign = (design) => {
    setState({ ...DEFAULT_STATE, ...(design.data || {}), texts: { ...DEFAULT_STATE.texts, ...(design.data?.texts || {}) }, refs: { ...DEFAULT_STATE.refs, ...(design.data?.refs || {}) } });
    setDesignId(design._id);
    setDesignName(design.name);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const deleteDesign = async (design) => {
    try { await api.del(`/member/studio/designs/${design._id}`); if (designId === design._id) setDesignId(null); loadDesigns(); push(t('studio.remove')); }
    catch (err) { push(err.message, 'error'); }
  };

  const visibleBackgrounds = useMemo(() => {
    return bgCategory === 'all' ? bgData.list : bgData.list.filter((b) => b.category === bgCategory);
  }, [bgData, bgCategory]);
  const chapterCount = books.find((b) => b.slug === pick.book)?.chapters || 1;
  const fmt = POSTER_FORMATS[state.format] || POSTER_FORMATS.portrait;

  return (
    <div className="min-h-screen bg-canvas pb-16 pt-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <span className="eyebrow">{t('studio.title')}</span>
            <h1 className="mt-2 font-display text-4xl sm:text-5xl">{t('studio.title')}</h1>
            <p className="mt-2 max-w-2xl text-sm text-muted">{t('studio.subtitle')}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => setState(DEFAULT_STATE)} className="btn btn-ghost !px-4 !py-2.5 text-xs"><Icon name="RotateCcw" size={15} /> {t('studio.reset')}</button>
            <button onClick={saveDesign} disabled={busy === 'save'} className="btn btn-outline !px-4 !py-2.5 text-xs">{busy === 'save' ? <Spinner size={14} /> : <Icon name="Save" size={15} />} {t('studio.save')}</button>
          </div>
        </div>

        <div className="mt-8 grid gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
          {/* Canvas + export */}
          <div>
            <div className="card p-4 sm:p-6">
              <div className="mx-auto w-full" style={{ maxWidth: state.format === 'landscape' ? '720px' : state.format === 'portrait' ? '560px' : '600px' }}>
                <canvas
                  ref={canvasRef}
                  onPointerDown={onPointerDown}
                  onPointerMove={onPointerMove}
                  onPointerUp={onPointerUp}
                  onPointerCancel={onPointerUp}
                  className="h-auto w-full cursor-grab select-none touch-none rounded-[var(--radius)] shadow-2xl active:cursor-grabbing"
                  style={{ aspectRatio: `${fmt.width} / ${fmt.height}` }}
                  aria-label={t('studio.title')}
                />
              </div>
              <p className="mt-3 text-center text-xs text-muted"><Icon name="Move" size={13} className="mr-1 inline" />{t('studio.dragHint')}</p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
                <button onClick={() => exportImage('image/png')} className="btn btn-primary !px-4 !py-2.5 text-xs"><Icon name="Download" size={15} /> {t('studio.downloadPng')}</button>
                <button onClick={() => exportImage('image/jpeg')} className="btn btn-outline !px-4 !py-2.5 text-xs"><Icon name="Download" size={15} /> {t('studio.downloadJpg')}</button>
                <label className="flex items-center gap-2 rounded-full border border-[color-mix(in_srgb,var(--muted)_25%,transparent)] px-3 py-2 text-xs font-semibold text-muted">
                  <input type="checkbox" checked={hd} onChange={(e) => setHd(e.target.checked)} /> 2× HD
                </label>
              </div>
            </div>

            {token && (
              <div className="card mt-4 p-5">
                <h2 className="font-display text-xl">{t('studio.loadSaved')} · {t('studio.myDesigns')}</h2>
                {designs.length ? (
                  <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {designs.map((d) => (
                      <div key={d._id} className={`overflow-hidden rounded-xl border ${designId === d._id ? 'border-primary' : 'border-[color-mix(in_srgb,var(--muted)_18%,transparent)]'}`}>
                        <button onClick={() => loadDesign(d)} className="block w-full text-left">
                          {d.thumbnail ? <img src={d.thumbnail} alt={d.name} className="aspect-[4/5] w-full object-cover" /> : <div className="flex aspect-[4/5] items-center justify-center bg-secondary"><Icon name="Image" size={22} className="text-muted" /></div>}
                          <span className="block truncate px-2 py-1.5 text-[0.7rem] font-medium">{d.name}</span>
                        </button>
                        <button onClick={() => deleteDesign(d)} className="w-full border-t border-[color-mix(in_srgb,var(--muted)_15%,transparent)] px-2 py-1 text-[0.65rem] text-red-500 hover:bg-red-50">{t('studio.remove')}</button>
                      </div>
                    ))}
                  </div>
                ) : <p className="mt-2 text-xs text-muted">{t('studio.signIn')}</p>}
                <label className="mt-4 block"><span className="admin-label">{t('studio.designName')}</span><input value={designName} onChange={(e) => setDesignName(e.target.value)} maxLength={80} className="admin-input" /></label>
              </div>
            )}
          </div>

          {/* Controls */}
          <div className="space-y-4">
            <div className="card p-5">
              <h2 className="font-display text-xl">{t('studio.source')}</h2>
              <div className="mt-3 grid grid-cols-3 gap-1.5">
                {[['daily', t('studio.daily')], ['bible', t('studio.fromBible')], ['manual', t('studio.manual')]].map(([id, label]) => (
                  <button key={id} onClick={() => setSource(id)} className={`rounded-xl px-2 py-2 text-[0.72rem] font-semibold transition ${source === id ? 'bg-primary text-white' : 'bg-[color-mix(in_srgb,var(--muted)_10%,transparent)] text-muted hover:text-ink'}`}>{label}</button>
                ))}
              </div>
              {source === 'daily' && (
                <button onClick={loadDaily} disabled={busy === 'verse'} className="btn btn-outline mt-3 w-full !py-2.5 text-xs">{busy === 'verse' ? <Spinner size={14} /> : <Icon name="Sparkles" size={14} />} {t('daily.eyebrow')}</button>
              )}
              {source === 'bible' && (
                <div className="mt-3 space-y-3">
                  <div className="grid grid-cols-3 gap-2">
                    <label className="col-span-3"><span className="admin-label">{t('studio.book')}</span>
                      <select value={pick.book} onChange={(e) => setPick({ ...pick, book: e.target.value, chapter: 1, verse: 1 })} className="admin-input">
                        {books.map((b) => <option key={b.slug} value={b.slug}>{b.name}</option>)}
                      </select>
                    </label>
                    <label><span className="admin-label">{t('studio.chapter')}</span>
                      <input type="number" min={1} max={chapterCount} value={pick.chapter} onChange={(e) => setPick({ ...pick, chapter: Math.max(1, Math.min(chapterCount, Number(e.target.value) || 1)) })} className="admin-input" />
                    </label>
                    <label><span className="admin-label">{t('studio.verse')}</span>
                      <input type="number" min={1} value={pick.verse} onChange={(e) => setPick({ ...pick, verse: Math.max(1, Number(e.target.value) || 1) })} className="admin-input" />
                    </label>
                    <div className="flex items-end"><button onClick={() => loadRefs(pick)} disabled={busy === 'verse'} className="btn btn-primary w-full !px-2 !py-2.5 text-xs">{busy === 'verse' ? <Spinner size={14} /> : t('studio.loadVerse')}</button></div>
                  </div>
                </div>
              )}
              {source === 'manual' && (
                <div className="mt-3 space-y-3">
                  {LANGS.map(([code, label]) => (
                    <div key={code}>
                      <label className="block"><span className="admin-label">{label} · {t('studio.manualText')}</span><textarea rows={2} value={state.texts[code]} onChange={(e) => setText(code, e.target.value)} className="admin-input" /></label>
                      <input value={state.refs[code]} onChange={(e) => setRef(code, e.target.value)} placeholder={t('studio.reference')} className="admin-input mt-1.5 !py-1.5 text-xs" />
                    </div>
                  ))}
                </div>
              )}
              <div className="mt-4">
                <span className="admin-label">{t('studio.languages')}</span>
                <div className="flex flex-wrap gap-2">
                  {LANGS.map(([code, label]) => {
                    const on = state.langs.includes(code);
                    const has = Boolean((state.texts[code] || '').trim());
                    return (
                      <button key={code} disabled={!has && !on} onClick={() => set((s) => ({ ...s, langs: on ? s.langs.filter((c) => c !== code) : [...s.langs, code] }))} className={`rounded-full px-3 py-1.5 text-xs font-semibold transition disabled:opacity-35 ${on ? 'bg-primary text-white' : 'border border-[color-mix(in_srgb,var(--muted)_25%,transparent)] text-muted'}`}>{label}</button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="card p-5">
              <h2 className="font-display text-xl">{t('studio.background')}</h2>
              <div className="mt-3 flex flex-wrap gap-1.5">
                <button onClick={() => setBgCategory('all')} className={`rounded-full px-3 py-1.5 text-[0.7rem] font-semibold ${bgCategory === 'all' ? 'bg-ink text-canvas' : 'bg-[color-mix(in_srgb,var(--muted)_10%,transparent)] text-muted'}`}>{t('common.all')}</button>
                {bgData.categories.map(([key, label]) => (
                  <button key={key} onClick={() => setBgCategory(key)} className={`rounded-full px-3 py-1.5 text-[0.7rem] font-semibold ${bgCategory === key ? 'bg-ink text-canvas' : 'bg-[color-mix(in_srgb,var(--muted)_10%,transparent)] text-muted'}`}>{label}</button>
                ))}
              </div>
              <div className="mt-3 grid max-h-56 grid-cols-4 gap-2 overflow-y-auto pr-1">
                {bgData.loading && <div className="col-span-4 flex justify-center py-6"><Spinner size={20} /></div>}
                {!bgData.loading && visibleBackgrounds.map((b) => (
                  <button key={b.id} onClick={() => set({ background: b.url })} title={b.title} className={`overflow-hidden rounded-lg border-2 transition ${state.background === b.url ? 'border-primary' : 'border-transparent hover:border-primary/40'}`}>
                    <img src={b.url} alt={b.title} loading="lazy" className="aspect-[3/4] w-full object-cover" />
                  </button>
                ))}
              </div>
              <div className="mt-3 flex items-center gap-2">
                <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => { uploadBackground(e.target.files?.[0]); e.target.value = ''; }} />
                <button onClick={() => fileRef.current?.click()} disabled={busy === 'upload'} className="btn btn-outline !px-4 !py-2 text-xs">{busy === 'upload' ? <Spinner size={14} /> : <Icon name="Upload" size={14} />} {t('studio.upload')}</button>
                {!token && <span className="text-[0.68rem] text-muted">{t('studio.signIn')}</span>}
              </div>
            </div>

            <div className="card p-5">
              <h2 className="font-display text-xl">{t('studio.format')}</h2>
              <div className="mt-2 flex gap-1.5">
                {Object.entries(POSTER_FORMATS).map(([id, f]) => (
                  <button key={id} onClick={() => set({ format: id })} className={`flex-1 rounded-xl px-2 py-2 text-xs font-semibold ${state.format === id ? 'bg-primary text-white' : 'bg-[color-mix(in_srgb,var(--muted)_10%,transparent)] text-muted'}`}>{t(`studio.${id}`)}</button>
                ))}
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <label><span className="admin-label">{t('studio.font')}</span>
                  <select value={state.font} onChange={(e) => set({ font: e.target.value })} className="admin-input">
                    <option value="auto">Auto (Noto / Inter)</option>
                    {FONTS.map((f) => <option key={f} value={f}>{f}</option>)}
                  </select>
                </label>
                <label><span className="admin-label">{t('studio.fontSize')}: {state.fontSize}</span><input type="range" min={24} max={90} value={state.fontSize} onChange={(e) => set({ fontSize: Number(e.target.value) })} className="w-full accent-[var(--primary)]" /></label>
                <label><span className="admin-label">{t('studio.color')}</span>
                  <span className="flex items-center gap-2"><input type="color" value={state.color} onChange={(e) => set({ color: e.target.value })} className="h-9 w-12 cursor-pointer rounded border-0 bg-transparent p-0" /><span className="text-xs text-muted">{state.color}</span></span>
                </label>
                <div><span className="admin-label">{t('studio.align')}</span>
                  <div className="flex gap-1.5">{[['left', 'AlignLeft'], ['center', 'AlignCenter'], ['right', 'AlignRight']].map(([id, icon]) => (
                    <button key={id} onClick={() => set({ align: id })} title={t(`studio.${id}`)} className={`flex-1 rounded-lg border px-2 py-2 ${state.align === id ? 'border-primary bg-primary/10 text-primary' : 'border-[color-mix(in_srgb,var(--muted)_25%,transparent)] text-muted'}`}><Icon name={icon} size={16} /></button>
                  ))}</div>
                </div>
                <label><span className="admin-label">{t('studio.lineSpacing')}: {state.lineHeight.toFixed(2)}</span><input type="range" min={1.1} max={2.1} step={0.05} value={state.lineHeight} onChange={(e) => set({ lineHeight: Number(e.target.value) })} className="w-full accent-[var(--primary)]" /></label>
                <label className="flex items-center gap-2 pt-6 text-xs"><input type="checkbox" checked={state.shadow} onChange={(e) => set({ shadow: e.target.checked })} /> {t('studio.shadow')}</label>
              </div>
            </div>

            <div className="card p-5">
              <h2 className="font-display text-xl">{t('studio.overlay')} & {t('studio.decorations')}</h2>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <label><span className="admin-label">{t('studio.overlay')}: {state.overlay}%</span><input type="range" min={0} max={85} value={state.overlay} onChange={(e) => set({ overlay: Number(e.target.value) })} className="w-full accent-[var(--primary)]" /></label>
                <label><span className="admin-label">{t('studio.brightness')}: {state.brightness}%</span><input type="range" min={40} max={130} value={state.brightness} onChange={(e) => set({ brightness: Number(e.target.value) })} className="w-full accent-[var(--primary)]" /></label>
                <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={state.gradient} onChange={(e) => set({ gradient: e.target.checked })} /> {t('studio.gradient')}</label>
                <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={state.cross} onChange={(e) => set({ cross: e.target.checked })} /> {t('studio.cross')}</label>
                <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={state.frame} onChange={(e) => set({ frame: e.target.checked })} /> {t('studio.frame')}</label>
                <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={state.logoShow} onChange={(e) => set({ logoShow: e.target.checked })} /> {t('studio.logo')}</label>
                <label><span className="admin-label">{t('studio.logoSize')}: {state.logoSize}</span><input type="range" min={60} max={220} value={state.logoSize} onChange={(e) => set({ logoSize: Number(e.target.value) })} className="w-full accent-[var(--primary)]" /></label>
              </div>
              {!settings.logo && <p className="mt-3 rounded-lg bg-[color-mix(in_srgb,var(--primary)_8%,transparent)] p-3 text-[0.68rem] text-muted">Official logo: upload it in Admin → Settings → Branding. A gold cross is used until then.</p>}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
