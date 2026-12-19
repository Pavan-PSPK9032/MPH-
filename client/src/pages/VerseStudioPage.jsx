import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../components/Icon';
import { Spinner } from '../components/ui';
import { api } from '../lib/api';
import { useI18n } from '../i18n';
import { useMember } from '../store/member';
import { useToast } from '../store/toast';
import { useSite } from '../context/SiteContext';
import {
  POSTER_FORMATS, FONT_STACK, loadImage, ensureFonts, drawCover, wrapLines,
  roundRect, drawCross, drawLogoMark, downloadCanvas, stripOuterQuotes
} from '../lib/poster';

const LANGS = [['en', 'English'], ['te', 'తెలుగు'], ['hi', 'हिन्दी']];
const FONTS = ['Inter', 'Noto Sans Telugu', 'Noto Sans Devanagari', 'Playfair Display', 'Cormorant Garamond', 'Georgia', 'Merriweather', 'Poppins'];
const STORAGE_KEY = 'mph_studio_state_v3';
const uid = () => `el_${Math.random().toString(36).slice(2, 10)}`;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const asList = (value) => {
  if (Array.isArray(value)) return value.map(String).map((v) => v.trim()).filter(Boolean);
  if (typeof value === 'string') return value.split(/[,\n]+/).map((v) => v.trim()).filter(Boolean);
  return [];
};

const PRESETS = {
  minimal: { name: 'Minimal Bible Verse', bg: '/backgrounds/gradient.svg', overlay: 32, font: 'Inter', color: '#ffffff', accent: '#f3d27a' },
  premium: { name: 'Premium Gold', bg: '/backgrounds/worship.svg', overlay: 50, font: 'Playfair Display', color: '#fff8e7', accent: '#f3d27a' },
  nature: { name: 'Nature Scripture', bg: '/backgrounds/nature.svg', overlay: 38, font: 'Merriweather', color: '#ffffff', accent: '#f7e7a1' },
  cross: { name: 'Cross and Light', bg: '/backgrounds/cross.svg', overlay: 44, font: 'Cormorant Garamond', color: '#ffffff', accent: '#f3d27a' },
  sunrise: { name: 'Sunrise Inspiration', bg: '/backgrounds/sunrise.svg', overlay: 28, font: 'Poppins', color: '#ffffff', accent: '#ffe7a3' },
  dark: { name: 'Dark Cinematic', bg: '/backgrounds/clouds.svg', overlay: 62, font: 'Playfair Display', color: '#f5f0e6', accent: '#d4af37' },
  modern: { name: 'Modern Typography', bg: '/backgrounds/mountains.svg', overlay: 46, font: 'Poppins', color: '#ffffff', accent: '#f3d27a' },
  multilingual: { name: 'Multilingual Scripture', bg: '/backgrounds/bible.svg', overlay: 42, font: 'auto', color: '#ffffff', accent: '#f3d27a', langs: ['en', 'te'] }
};

function familyFor(lang, font) {
  const fallback = FONT_STACK[lang] || FONT_STACK.en;
  return font && font !== 'auto' ? `"${font}", ${fallback}` : fallback;
}
function fontCss(el, size) {
  return `${el.weight || 600} ${size}px ${familyFor(el.lang || 'en', el.font || 'auto')}`;
}

function studioOptions(settings) {
  const p = settings?.posterStudio || {};
  return {
    fontSize: Number(p.defaultFontSize) || 46,
    font: p.defaultFont || 'auto',
    logoPosition: p.logoPosition || 'center',
    logoVertical: p.logoVertical || 'top',
    logoSize: Number(p.logoSize) || 12,
    showLogo: p.showLogo !== false,
    showChurchName: p.showChurchName !== false
  };
}

function defaultElements(texts, refs, langs, churchName, options = {}) {
  const active = (langs && langs.length ? langs : ['en']).filter((l) => (texts?.[l] || '').trim() || l === 'en');
  const use = active.length ? active : ['en'];
  const logoX = options.logoPosition === 'left' ? 0.16 : options.logoPosition === 'right' ? 0.84 : 0.5;
  const logoY = options.logoVertical === 'bottom' ? 0.88 : 0.12;
  const logoW = clamp((options.logoSize || 12) / 100, 0.06, 0.3);
  const els = [];
  const baseY = 0.48 - (use.length - 1) * 0.075;
  use.forEach((lang, i) => {
    els.push({ id: uid(), type: 'verse', lang, x: 0.5, y: baseY + i * 0.17, w: 0.82, fontSize: options.fontSize || 46, font: options.font || 'auto', weight: 600, color: '#ffffff', align: 'center', lineHeight: 1.45, shadow: true, outline: false, opacity: 1, rotation: 0, locked: false, visible: true, z: 10 + i, text: texts?.[lang] || '' });
    els.push({ id: uid(), type: 'reference', lang, x: 0.5, y: baseY + i * 0.17 + 0.09, w: 0.7, fontSize: 24, font: 'Inter', weight: 600, color: '#f3d27a', align: 'center', lineHeight: 1.2, shadow: true, outline: false, opacity: 1, rotation: 0, locked: false, visible: true, z: 20 + i, text: refs?.[lang] || '' });
  });
  els.push({ id: uid(), type: 'logo', x: logoX, y: logoY, w: logoW, h: logoW, opacity: 1, rotation: 0, locked: false, visible: options.showLogo !== false, z: 50 });
  els.push({ id: uid(), type: 'churchName', x: 0.5, y: 0.9, w: 0.7, fontSize: 24, font: 'Inter', weight: 600, color: '#f3d27a', align: 'center', lineHeight: 1.2, shadow: true, outline: false, opacity: 1, rotation: 0, locked: false, visible: options.showChurchName !== false, z: 40, text: churchName || 'Maranatha Prayer House' });
  return els;
}

const DEFAULT_STATE = {
  version: 3,
  format: 'portrait',
  customWidth: 1080,
  customHeight: 1350,
  background: '/backgrounds/sunrise.svg',
  bgZoom: 1,
  bgX: 0,
  bgY: 0,
  bgContrast: 100,
  bgOpacity: 100,
  overlay: 42,
  brightness: 100,
  gradient: true,
  frame: true,
  safeMargin: true,
  texts: { en: '“For God so loved the world, that he gave his only Son.”', te: '', hi: '' },
  refs: { en: 'John 3:16', te: '', hi: '' },
  langs: ['en'],
  elements: null,
  template: 'minimal'
};

function defaultsFromStudio(settings) {
  const p = settings?.posterStudio || {};
  return {
    format: p.defaultFormat || 'portrait',
    background: p.defaultBackground || '',
    bgZoom: Number(p.defaultBgZoom) || 1,
    overlay: Number.isFinite(Number(p.defaultOverlay)) ? Number(p.defaultOverlay) : DEFAULT_STATE.overlay
  };
}

function migrateState(raw, churchName, settings) {
  const base = { ...DEFAULT_STATE, ...defaultsFromStudio(settings), ...(raw || {}) };
  base.texts = { ...DEFAULT_STATE.texts, ...(raw?.texts || {}) };
  base.refs = { ...DEFAULT_STATE.refs, ...(raw?.refs || {}) };
  base.langs = Array.isArray(base.langs) && base.langs.length ? base.langs : ['en'];
  if (!Array.isArray(base.elements) || !base.elements.length) {
    base.elements = defaultElements(base.texts, base.refs, base.langs, churchName, studioOptions(settings));
  } else {
    base.elements = base.elements.map((el) => ({ weight: 600, lineHeight: 1.4, opacity: 1, rotation: 0, locked: false, visible: true, ...el }));
  }
  return base;
}

function logoMetrics(el, W, images) {
  const width = clamp(Number(el.w) || 0.12, 0.03, 0.6) * W;
  const img = images?.logo;
  const ratio = img?.naturalWidth ? (img.naturalHeight / img.naturalWidth) : (el.w && el.h ? el.h / el.w : 1);
  return { w: width, h: width * ratio };
}

function measureElement(ctx, el, W, H, images) {
  if (el.type === 'logo') return { ...logoMetrics(el, W, images), lines: [] };
  if (el.type === 'shape' || el.type === 'decoration') {
    return { w: (el.w || 0.4) * W, h: (el.h || 0.15) * H, lines: [] };
  }
  const fontSize = (el.fontSize || 40) * (W / 1080);
  ctx.font = fontCss(el, fontSize);
  const maxW = (el.w || 0.8) * W;
  const text = el.type === 'verse' ? `“${stripOuterQuotes(el.text || '')}”` : (el.text || '');
  const lines = wrapLines(ctx, text || ' ', maxW);
  const h = lines.length * fontSize * (el.lineHeight || 1.4);
  return { w: maxW, h: Math.max(fontSize, h), lines, fontSize, maxW };
}

function drawDecoration(ctx, el, m, W) {
  const color = el.color || '#f3d27a';
  const size = Math.min(m.w, m.h);
  if (el.kind === 'divider') {
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1, (el.strokeWidth || 3) * (W / 1080));
    ctx.beginPath(); ctx.moveTo(-m.w / 2, 0); ctx.lineTo(m.w / 2, 0); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, Math.max(2, size * 0.05), 0, Math.PI * 2); ctx.fillStyle = color; ctx.fill();
    return;
  }
  if (el.kind === 'star') {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, -size / 2); ctx.quadraticCurveTo(size * 0.08, -size * 0.08, size / 2, 0);
    ctx.quadraticCurveTo(size * 0.08, size * 0.08, 0, size / 2);
    ctx.quadraticCurveTo(-size * 0.08, size * 0.08, -size / 2, 0);
    ctx.quadraticCurveTo(-size * 0.08, -size * 0.08, 0, -size / 2);
    ctx.closePath(); ctx.fill();
    return;
  }
  drawCross(ctx, 0, 0, size, color);
}

function drawElement(ctx, el, W, H, images) {
  if (el.visible === false) return;
  const m = measureElement(ctx, el, W, H, images);
  const cx = el.x * W;
  const cy = el.y * H;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(((el.rotation || 0) * Math.PI) / 180);
  ctx.globalAlpha = el.opacity ?? 1;

  if (el.type === 'logo') {
    drawLogoMark(ctx, images.logo, 0, 0, m.w, m.h);
  } else if (el.type === 'shape') {
    const x = -m.w / 2; const y = -m.h / 2;
    ctx.fillStyle = el.color || '#f3d27a';
    ctx.strokeStyle = el.stroke || el.color || '#f3d27a';
    ctx.lineWidth = Math.max(1, (el.strokeWidth || 2) * (W / 1080));
    if (el.fill !== false) {
      ctx.globalAlpha = (el.opacity ?? 1) * (el.fillOpacity ?? 0.28);
      roundRect(ctx, x, y, m.w, m.h, Math.max(2, (el.radius || 14) * (W / 1080)));
      ctx.fill();
      ctx.globalAlpha = el.opacity ?? 1;
    }
    roundRect(ctx, x, y, m.w, m.h, Math.max(2, (el.radius || 14) * (W / 1080)));
    ctx.stroke();
  } else if (el.type === 'decoration') {
    drawDecoration(ctx, el, m, W);
  } else {
    const lines = m.lines || [''];
    const lineH = m.fontSize * (el.lineHeight || 1.4);
    const totalH = lines.length * lineH;
    const align = el.align || 'center';
    const tx = align === 'left' ? -m.maxW / 2 : align === 'right' ? m.maxW / 2 : 0;
    ctx.font = fontCss(el, m.fontSize);
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    if (el.shadow) {
      ctx.shadowColor = 'rgba(0,0,0,0.65)';
      ctx.shadowBlur = 18 * (W / 1080);
      ctx.shadowOffsetY = 5 * (W / 1080);
    } else {
      ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
    }
    if (el.outline) {
      ctx.strokeStyle = 'rgba(0,0,0,0.7)';
      ctx.lineWidth = Math.max(1, m.fontSize * 0.06);
    }
    ctx.fillStyle = el.color || '#ffffff';
    let y = -totalH / 2 + lineH / 2;
    for (const line of lines) {
      if (el.outline) ctx.strokeText(line, tx, y);
      ctx.fillText(line, tx, y);
      y += lineH;
    }
  }
  ctx.restore();
}

function drawSelection(ctx, el, W, H, images, guides) {
  if (guides && (guides.x !== undefined || guides.y !== undefined)) {
    ctx.save();
    ctx.strokeStyle = 'rgba(79,209,255,0.5)';
    ctx.lineWidth = Math.max(1, W * 0.0012);
    ctx.setLineDash([12 * (W / 1080), 10 * (W / 1080)]);
    if (guides.x !== undefined) { ctx.beginPath(); ctx.moveTo(guides.x * W, 0); ctx.lineTo(guides.x * W, H); ctx.stroke(); }
    if (guides.y !== undefined) { ctx.beginPath(); ctx.moveTo(0, guides.y * H); ctx.lineTo(W, guides.y * H); ctx.stroke(); }
    ctx.restore();
  }
  const m = measureElement(ctx, el, W, H, images);
  const unit = W / 1080;
  ctx.save();
  ctx.translate(el.x * W, el.y * H);
  ctx.rotate(((el.rotation || 0) * Math.PI) / 180);
  ctx.strokeStyle = '#4fd1ff';
  ctx.lineWidth = Math.max(2, 2 * unit);
  ctx.setLineDash([8 * unit, 6 * unit]);
  const hw = m.w / 2 + 14 * unit;
  const hh = m.h / 2 + 14 * unit;
  ctx.strokeRect(-hw, -hh, hw * 2, hh * 2);
  ctx.setLineDash([]);
  ctx.fillStyle = '#4fd1ff';
  const hs = 8 * unit;
  [[-hw, -hh], [hw, -hh], [-hw, hh], [hw, hh]].forEach(([x, y]) => ctx.fillRect(x - hs / 2, y - hs / 2, hs, hs));
  ctx.beginPath(); ctx.moveTo(0, -hh); ctx.lineTo(0, -hh - 26 * unit); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, -hh - 30 * unit, 6 * unit, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function renderPoster(ctx, W, H, state, images, options = {}) {
  const { exporting = false, selectedId = null, guides = null } = options;
  const unit = W / 1080;
  ctx.save();
  ctx.clearRect(0, 0, W, H);
  const filters = [];
  if (Number(state.brightness) !== 100) filters.push(`brightness(${Number(state.brightness)}%)`);
  if (Number(state.bgContrast) !== 100) filters.push(`contrast(${Number(state.bgContrast)}%)`);
  if ('filter' in ctx) ctx.filter = filters.join(' ') || 'none';
  ctx.save();
  ctx.globalAlpha = clamp((Number(state.bgOpacity) ?? 100) / 100, 0.05, 1);
  if (images.bg) {
    drawCover(ctx, images.bg, W, H, { zoom: state.bgZoom || 1, offsetX: state.bgX || 0, offsetY: state.bgY || 0 });
  } else {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#1b2a4a'); g.addColorStop(1, '#0c1020');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  ctx.restore();
  ctx.filter = 'none';

  ctx.fillStyle = `rgba(5, 9, 18, ${clamp(Number(state.overlay) || 0, 0, 85) / 100})`;
  ctx.fillRect(0, 0, W, H);
  if (state.gradient) {
    const g = ctx.createLinearGradient(0, H * 0.45, 0, H);
    g.addColorStop(0, 'rgba(4,8,18,0)'); g.addColorStop(1, 'rgba(4,8,18,0.86)');
    ctx.fillStyle = g; ctx.fillRect(0, H * 0.45, W, H * 0.55);
  }
  if (state.frame) {
    ctx.strokeStyle = 'rgba(243, 210, 122, 0.75)';
    ctx.lineWidth = Math.max(2, 2.4 * unit);
    ctx.strokeRect(24 * unit, 24 * unit, W - 48 * unit, H - 48 * unit);
  }
  if (state.safeMargin && !exporting) {
    ctx.strokeStyle = 'rgba(255,255,255,0.09)';
    ctx.lineWidth = 1;
    ctx.setLineDash([10 * unit, 10 * unit]);
    ctx.strokeRect(W * 0.07, H * 0.07, W * 0.86, H * 0.86);
    ctx.setLineDash([]);
  }
  [...(state.elements || [])].sort((a, b) => (a.z || 0) - (b.z || 0)).forEach((el) => drawElement(ctx, el, W, H, images));
  if (!exporting && selectedId) {
    const el = (state.elements || []).find((e) => e.id === selectedId);
    if (el) drawSelection(ctx, el, W, H, images, guides);
  }
  ctx.restore();
}

function hitTest(state, W, H, px, py, ctx, images) {
  const elements = [...(state.elements || [])].sort((a, b) => (b.z || 0) - (a.z || 0));
  for (const el of elements) {
    if (el.visible === false || el.locked) continue;
    const m = measureElement(ctx, el, W, H, images);
    const dx = px - el.x * W;
    const dy = py - el.y * H;
    const ang = -((el.rotation || 0) * Math.PI) / 180;
    const lx = dx * Math.cos(ang) - dy * Math.sin(ang);
    const ly = dx * Math.sin(ang) + dy * Math.cos(ang);
    const unit = W / 1080;
    const hw = m.w / 2 + 14 * unit;
    const hh = m.h / 2 + 14 * unit;
    if (Math.hypot(lx, ly + hh + 30 * unit) <= 14 * unit) return { id: el.id, mode: 'rotate' };
    for (const [cx, cy] of [[-hw, -hh], [hw, -hh], [-hw, hh], [hw, hh]]) {
      if (Math.hypot(lx - cx, ly - cy) <= 14 * unit) return { id: el.id, mode: 'resize' };
    }
    if (Math.abs(lx) <= hw && Math.abs(ly) <= hh) return { id: el.id, mode: 'move' };
  }
  return null;
}

export default function VerseStudioPage() {
  const { locale } = useI18n();
  const token = useMember((s) => s.token);
  const { settings } = useSite();
  const push = useToast((s) => s.push);
  const canvasRef = useRef(null);
  const imagesRef = useRef({ bg: null, logo: null });
  const dragRef = useRef(null);
  const guidesRef = useRef({});
  const historyRef = useRef([]);
  const redoRef = useRef([]);
  const studio = settings?.posterStudio || {};
  const churchName = settings?.churchName || 'Maranatha Prayer House';
  const logoUrl = settings?.logo || '/branding/logo.png';

  const [mode, setMode] = useState('manual');
  const [state, setState] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (saved) return migrateState(saved, churchName, settings);
    } catch { /* use defaults */ }
    return migrateState(DEFAULT_STATE, churchName, settings);
  });
  const stateRef = useRef(state); // single source of truth for synchronous history/undo updates
  const defaultsApplied = useRef(Boolean(localStorage.getItem(STORAGE_KEY)));
  const [selectedId, setSelectedId] = useState(null);
  const [bgData, setBgData] = useState({ list: [], categories: [], loading: true });
  const [bgCategory, setBgCategory] = useState('all');
  const [source, setSource] = useState('daily');
  const [books, setBooks] = useState([]);
  const [pick, setPick] = useState({ book: 'john', chapter: 3, verse: 16 });
  const [busy, setBusy] = useState('');
  const [designs, setDesigns] = useState([]);
  const [designId, setDesignId] = useState(null);
  const [designName, setDesignName] = useState('');
  const [bgUrlInput, setBgUrlInput] = useState('');
  const [autoSource, setAutoSource] = useState('daily');
  const [autoTemplate, setAutoTemplate] = useState('premium');
  const [autoFormat, setAutoFormat] = useState('portrait');
  const fileRef = useRef(null);

  const presets = useMemo(() => {
    const merged = { ...PRESETS };
    const custom = Array.isArray(studio.templates) ? studio.templates : [];
    custom.forEach((t) => {
      if (!t || !t.key) return;
      merged[String(t.key)] = {
        name: t.name || String(t.key),
        bg: t.bg || t.background || '/backgrounds/gradient.svg',
        overlay: Number(t.overlay) || 40,
        brightness: Number(t.brightness) || 100,
        font: t.font || 'auto',
        color: t.color || '#ffffff',
        accent: t.accent || '#f3d27a',
        langs: t.langs ? (Array.isArray(t.langs) ? t.langs : String(t.langs).split(',').map((v) => v.trim())) : undefined
      };
    });
    return merged;
  }, [studio.templates]);

  const fonts = useMemo(() => {
    const extra = asList(studio.fonts);
    return [...new Set([...FONTS, ...extra])];
  }, [studio.fonts]);

  const featured = useMemo(() => asList(studio.featuredDesigns), [studio.featuredDesigns]);

  const fmt = useMemo(() => {
    if (state.format === 'custom') {
      return {
        width: clamp(Number(state.customWidth) || 1080, 320, 4000),
        height: clamp(Number(state.customHeight) || 1350, 320, 4000),
        label: 'Custom Size'
      };
    }
    return POSTER_FORMATS[state.format] || POSTER_FORMATS.portrait;
  }, [state.format, state.customWidth, state.customHeight]);

  const selected = (state.elements || []).find((e) => e.id === selectedId) || null;

  // React StrictMode can invoke functional state updaters twice. Keep the
  // snapshot and history bookkeeping outside the updater so it stays correct.
  const applyState = useCallback((value) => {
    const next = typeof value === 'function' ? value(stateRef.current) : value;
    stateRef.current = next;
    setState(next);
    return next;
  }, []);

  const commit = useCallback((updater, pushHistory = true) => {
    const prev = stateRef.current;
    if (pushHistory) {
      historyRef.current = [...historyRef.current.slice(-40), prev];
      redoRef.current = [];
    }
    return applyState(typeof updater === 'function' ? updater(prev) : { ...prev, ...updater });
  }, [applyState]);

  const undo = () => {
    const last = historyRef.current[historyRef.current.length - 1];
    if (!last) return;
    historyRef.current = historyRef.current.slice(0, -1);
    redoRef.current = [...redoRef.current.slice(-40), stateRef.current];
    applyState(last);
  };
  const redo = () => {
    const next = redoRef.current[redoRef.current.length - 1];
    if (!next) return;
    redoRef.current = redoRef.current.slice(0, -1);
    historyRef.current = [...historyRef.current.slice(-40), stateRef.current];
    applyState(next);
  };

  useEffect(() => { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch { /* storage unavailable */ } }, [state]);

  useEffect(() => {
    if (defaultsApplied.current || !studio || !Object.keys(studio).length) return;
    defaultsApplied.current = true;
    applyState(migrateState(DEFAULT_STATE, churchName, settings));
  }, [studio, churchName, settings, applyState]);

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

  const render = useCallback(async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (canvas.width !== fmt.width) canvas.width = fmt.width;
    if (canvas.height !== fmt.height) canvas.height = fmt.height;
    const [bg, logo] = await Promise.all([loadImage(state.background), loadImage(logoUrl)]);
    imagesRef.current = { bg, logo };
    await ensureFonts();
    const ctx = canvas.getContext('2d');
    renderPoster(ctx, fmt.width, fmt.height, state, imagesRef.current, { selectedId, guides: guidesRef.current });
  }, [state, fmt.width, fmt.height, logoUrl, selectedId]);
  useEffect(() => { render(); }, [render]);

  // Keep the church name element in sync when the admin renames the church.
  useEffect(() => {
    applyState((prev) => {
      let changed = false;
      const elements = (prev.elements || []).map((el) => {
        if (el.type === 'churchName' && (!el.text || el.text === 'Maranatha Prayer House' || el.text === settings?.churchName)) {
          if (el.text !== churchName) { changed = true; return { ...el, text: churchName }; }
        }
        return el;
      });
      return changed ? { ...prev, elements } : prev;
    });
  }, [churchName, settings?.churchName, applyState]);

  const applyVerseToElements = useCallback((texts, refs, langs) => {
    commit((prev) => {
      const keepLogo = (prev.elements || []).find((e) => e.type === 'logo');
      const keepName = (prev.elements || []).find((e) => e.type === 'churchName');
      const extras = (prev.elements || []).filter((e) => !['verse', 'reference', 'logo', 'churchName'].includes(e.type));
      const next = defaultElements(texts, refs, langs, churchName, studioOptions(settings));
      if (keepLogo) {
        const n = next.find((e) => e.type === 'logo');
        if (n) Object.assign(n, { x: keepLogo.x, y: keepLogo.y, w: keepLogo.w, h: keepLogo.h, opacity: keepLogo.opacity, visible: keepLogo.visible, rotation: keepLogo.rotation });
      }
      if (keepName) {
        const n = next.find((e) => e.type === 'churchName');
        if (n) Object.assign(n, { x: keepName.x, y: keepName.y, w: keepName.w, fontSize: keepName.fontSize, color: keepName.color, visible: keepName.visible, rotation: keepName.rotation, opacity: keepName.opacity });
      }
      const oldVerse = (prev.elements || []).find((e) => e.type === 'verse');
      if (oldVerse) next.filter((e) => e.type === 'verse' || e.type === 'reference').forEach((e) => {
        e.font = oldVerse.font; e.color = oldVerse.color; e.align = oldVerse.align;
        e.shadow = oldVerse.shadow; e.outline = oldVerse.outline; e.weight = oldVerse.weight || 600;
        if (e.type === 'verse') e.fontSize = oldVerse.fontSize;
      });
      return { ...prev, texts, refs, langs, elements: [...next, ...extras.map((e, i) => ({ ...e, z: 60 + i }))] };
    });
  }, [commit, churchName, settings]);

  const loadDaily = useCallback(async () => {
    setBusy('verse');
    try {
      const res = await api.get('/public/daily-verse?lang=en');
      const daily = res.data;
      if (!daily) { push('No verse is scheduled for today.', 'error'); return; }
      const texts = { en: '', te: '', hi: '' };
      const refs = { en: '', te: '', hi: '' };
      for (const code of ['en', 'te', 'hi']) {
        const item = daily.translations?.[code];
        if (item?.text) { texts[code] = item.text; refs[code] = item.reference || ''; }
      }
      if (!texts.en && daily.text) {
        const code = daily.language || 'en';
        texts[code] = daily.text;
        refs[code] = daily.referenceText || daily.displayReference || '';
      }
      const langs = state.langs.filter((c) => texts[c]);
      applyVerseToElements(texts, refs, langs.length ? langs : ['en']);
      if (daily.background && !state.background) commit((p) => ({ ...p, background: daily.background }));
      else if (res.backgroundImage && !state.background) commit((p) => ({ ...p, background: res.backgroundImage }));
    } catch (err) { push(err.message || 'Could not load the daily verse.', 'error'); }
    finally { setBusy(''); }
  }, [applyVerseToElements, commit, push, state.background, state.langs]);

  const loadRefs = useCallback(async (selection = pick) => {
    setBusy('verse');
    try {
      const res = await api.get(`/public/bible/compare?book=${selection.book}&chapter=${selection.chapter}&verse=${selection.verse}&langs=en,te,hi`);
      const texts = { en: '', te: '', hi: '' };
      const refs = { en: '', te: '', hi: '' };
      for (const v of res.versions || []) {
        if (v.text) { texts[v.lang] = v.text; refs[v.lang] = v.reference || res.displayReference || ''; }
      }
      const langs = state.langs.filter((c) => texts[c]);
      applyVerseToElements(texts, refs, langs.length ? langs : Object.keys(texts).filter((c) => texts[c]));
    } catch (err) { push(err.message || 'Could not load that verse.', 'error'); }
    finally { setBusy(''); }
  }, [applyVerseToElements, pick, push, state.langs]);

  useEffect(() => { if (!localStorage.getItem(STORAGE_KEY)) loadDaily(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const applyTemplate = useCallback((key) => {
    const preset = presets[key];
    if (!preset) return;
    commit((prev) => {
      const next = {
        ...prev,
        background: preset.bg || prev.background,
        overlay: preset.overlay ?? prev.overlay,
        brightness: preset.brightness ?? prev.brightness,
        bgZoom: preset.bgZoom ?? prev.bgZoom,
        template: key
      };
      next.elements = (prev.elements || []).map((el) => {
        if (['verse', 'reference', 'churchName', 'text'].includes(el.type)) {
          return {
            ...el,
            font: el.type === 'reference' || el.type === 'churchName' ? (el.font || 'Inter') : (preset.font || el.font),
            color: ['reference', 'churchName'].includes(el.type) ? (preset.accent || el.color) : (preset.color || el.color),
            shadow: true
          };
        }
        return el;
      });
      if (preset.langs?.length) {
        const langs = preset.langs.filter((l) => (prev.texts?.[l] || '').trim());
        if (langs.length) {
          const keepOthers = (next.elements || []).filter((e) => !['verse', 'reference'].includes(e.type));
          const verseStyle = (next.elements || []).find((e) => e.type === 'verse') || {};
          const refStyle = (next.elements || []).find((e) => e.type === 'reference') || {};
          const built = [];
          const baseY = 0.48 - (langs.length - 1) * 0.075;
          langs.forEach((lang, i) => {
            built.push({ ...verseStyle, id: uid(), type: 'verse', lang, x: 0.5, y: baseY + i * 0.17, w: 0.82, font: preset.font || 'auto', color: preset.color || '#fff', shadow: true, z: 10 + i, text: (prev.texts || {})[lang] || '' });
            built.push({ ...refStyle, id: uid(), type: 'reference', lang, x: 0.5, y: baseY + i * 0.17 + 0.09, w: 0.7, font: 'Inter', color: preset.accent || '#f3d27a', shadow: true, z: 20 + i, text: (prev.refs || {})[lang] || '' });
          });
          next.elements = [...keepOthers, ...built];
          next.langs = langs;
        }
      }
      return next;
    });
    push(`Template applied: ${preset.name}`);
  }, [commit, presets, push]);

  const generatePoster = async () => {
    setBusy('generate');
    try {
      if (autoSource === 'daily') await loadDaily();
      else if (autoSource === 'bible') await loadRefs(pick);
      applyTemplate(autoTemplate);
      commit((p) => ({ ...p, format: autoFormat }));
      push('Poster generated. Switch to Manual Poster Editor for fine control.');
    } catch (err) { push(err.message || 'Could not generate a poster.', 'error'); }
    finally { setBusy(''); }
  };

  const updateElement = (id, patch, pushHistory = false) => {
    commit((prev) => ({
      ...prev,
      elements: (prev.elements || []).map((el) => el.id === id ? { ...el, ...(typeof patch === 'function' ? patch(el) : patch) } : el)
    }), pushHistory);
  };

  const getPointer = (e) => {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * fmt.width,
      y: ((e.clientY - rect.top) / rect.height) * fmt.height
    };
  };

  const onPointerDownWrap = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { x, y } = getPointer(e);
    const hit = hitTest(state, fmt.width, fmt.height, x, y, canvas.getContext('2d'), imagesRef.current);
    if (!hit) { setSelectedId(null); guidesRef.current = {}; return; }
    const el = (state.elements || []).find((it) => it.id === hit.id);
    if (!el) return;
    setSelectedId(hit.id);
    dragRef.current = {
      ...hit, startX: x, startY: y,
      origX: el.x, origY: el.y, origW: el.w, origFont: el.fontSize, origRot: el.rotation || 0,
      snapshot: JSON.stringify(state), changed: false
    };
    try { canvas.setPointerCapture(e.pointerId); } catch { /* capture unsupported */ }
  };

  const onPointerMove = (e) => {
    const drag = dragRef.current;
    if (!drag) return;
    const { x, y } = getPointer(e);
    const dx = x - drag.startX;
    const dy = y - drag.startY;
    const el = (state.elements || []).find((it) => it.id === drag.id);
    if (!el) return;
    drag.changed = true;
    if (drag.mode === 'move') {
      let nx = clamp(drag.origX + dx / fmt.width, 0.04, 0.96);
      let ny = clamp(drag.origY + dy / fmt.height, 0.04, 0.96);
      const snapPoints = [0.07, 0.15, 0.5, 0.85, 0.93];
      const sx = snapPoints.find((p) => Math.abs(nx - p) < 0.012);
      const sy = snapPoints.find((p) => Math.abs(ny - p) < 0.012);
      if (sx !== undefined) { nx = sx; guidesRef.current = { ...guidesRef.current, x: sx }; }
      else guidesRef.current = { ...guidesRef.current, x: undefined };
      if (sy !== undefined) { ny = sy; guidesRef.current = { ...guidesRef.current, y: sy }; }
      else guidesRef.current = { ...guidesRef.current, y: undefined };
      updateElement(drag.id, { x: nx, y: ny }, false);
    } else if (drag.mode === 'resize') {
      const delta = (Math.abs(dx) > Math.abs(dy) ? dx : dy) / fmt.width;
      if (el.type === 'logo') {
        const w = clamp(drag.origW + delta, 0.06, 0.35);
        updateElement(drag.id, { w, h: w }, false);
      } else if (['shape', 'decoration'].includes(el.type)) {
        updateElement(drag.id, { w: clamp(drag.origW + dx / fmt.width, 0.08, 0.96) }, false);
      } else {
        updateElement(drag.id, { w: clamp(drag.origW + (dx / fmt.width) * 1.2, 0.25, 0.96) }, false);
      }
    } else if (drag.mode === 'rotate') {
      const cx = el.x * fmt.width;
      const cy = el.y * fmt.height;
      const angle = Math.atan2(y - cy, x - cx) * 180 / Math.PI + 90;
      updateElement(drag.id, { rotation: Math.round(angle) }, false);
    }
  };

  const onPointerUpWrap = () => {
    if (dragRef.current?.changed) {
      historyRef.current = [...historyRef.current.slice(-40), JSON.parse(dragRef.current.snapshot)];
      redoRef.current = [];
    }
    dragRef.current = null;
    guidesRef.current = {};
  };

  const uploadBackground = async (file) => {
    if (!file) return;
    if (!/^image\/(jpeg|png|webp)$/i.test(file.type)) { push('Use a JPG, JPEG, PNG or WebP image.', 'error'); return; }
    const form = new FormData();
    form.append('file', file);
    try {
      setBusy('upload');
      if (token) {
        const res = await api.post('/member/studio/upload', form);
        commit((p) => ({ ...p, background: res.url }));
        push('Background uploaded to your account.');
      } else {
        const reader = new FileReader();
        reader.onload = () => commit((p) => ({ ...p, background: String(reader.result) }));
        reader.readAsDataURL(file);
        push('Guest upload used locally. Sign in to save it with your designs.', 'info');
      }
    } catch (err) { push(err.message, 'error'); }
    finally { setBusy(''); }
  };

  const useBackgroundUrl = () => {
    const url = bgUrlInput.trim();
    if (!url) return;
    if (!/^(https?:\/\/|data:image\/|blob:)/i.test(url)) { push('Enter a valid https:// image URL.', 'error'); return; }
    commit((p) => ({ ...p, background: url }));
    setBgUrlInput('');
  };

  const addTextElement = () => {
    const el = { id: uid(), type: 'text', lang: 'en', x: 0.5, y: 0.76, w: 0.7, fontSize: 28, font: 'Inter', weight: 600, color: '#ffffff', align: 'center', lineHeight: 1.3, shadow: true, outline: false, opacity: 1, rotation: 0, locked: false, visible: true, z: 70 + (state.elements || []).length, text: 'New text' };
    commit((p) => ({ ...p, elements: [...(p.elements || []), el] }));
    setSelectedId(el.id);
  };
  const addShape = () => {
    const el = { id: uid(), type: 'shape', x: 0.5, y: 0.5, w: 0.8, h: 0.12, color: '#f3d27a', opacity: 1, fillOpacity: 0.28, strokeWidth: 2, rotation: 0, locked: false, visible: true, z: 5 };
    commit((p) => ({ ...p, elements: [...(p.elements || []), el] }));
    setSelectedId(el.id);
  };
  const addDecoration = (kind) => {
    const el = kind === 'divider'
      ? { id: uid(), type: 'decoration', kind, x: 0.5, y: 0.78, w: 0.32, h: 0.03, color: '#f3d27a', strokeWidth: 3, opacity: 1, rotation: 0, locked: false, visible: true, z: 6 }
      : { id: uid(), type: 'decoration', kind, x: 0.82, y: 0.2, w: 0.07, h: 0.07, color: '#f3d27a', opacity: 1, rotation: 0, locked: false, visible: true, z: 6 };
    commit((p) => ({ ...p, elements: [...(p.elements || []), el] }));
    setSelectedId(el.id);
  };
  const duplicateSelected = () => {
    if (!selected) return;
    const copy = { ...selected, id: uid(), x: clamp(selected.x + 0.03, 0.05, 0.95), y: clamp(selected.y + 0.03, 0.05, 0.95), z: (selected.z || 0) + 1, locked: false };
    commit((p) => ({ ...p, elements: [...(p.elements || []), copy] }));
    setSelectedId(copy.id);
  };
  const deleteSelected = () => {
    if (!selected || ['logo', 'churchName'].includes(selected.type)) return;
    commit((p) => ({ ...p, elements: (p.elements || []).filter((e) => e.id !== selected.id) }));
    setSelectedId(null);
  };
  const bringForward = () => selected && updateElement(selected.id, { z: (selected.z || 0) + 1 }, true);
  const sendBack = () => selected && updateElement(selected.id, { z: (selected.z || 0) - 1 }, true);
  const toggleLock = () => selected && updateElement(selected.id, { locked: !selected.locked }, true);
  const toggleVisible = () => selected && updateElement(selected.id, { visible: selected.visible === false }, true);

  const setLangs = (nextLangs) => {
    if (!nextLangs.length) return;
    commit((prev) => {
      const keepOthers = (prev.elements || []).filter((e) => !['verse', 'reference'].includes(e.type));
      const verseStyle = (prev.elements || []).find((e) => e.type === 'verse') || {};
      const refStyle = (prev.elements || []).find((e) => e.type === 'reference') || {};
      const built = [];
      const baseY = 0.48 - (nextLangs.length - 1) * 0.075;
      nextLangs.forEach((lang, i) => {
        built.push({ ...verseStyle, id: uid(), type: 'verse', lang, x: 0.5, y: baseY + i * 0.17, w: verseStyle.w || 0.82, text: (prev.texts || {})[lang] || '', z: 10 + i });
        built.push({ ...refStyle, id: uid(), type: 'reference', lang, x: 0.5, y: baseY + i * 0.17 + 0.09, w: refStyle.w || 0.7, text: (prev.refs || {})[lang] || '', z: 20 + i });
      });
      return { ...prev, langs: nextLangs, elements: [...keepOthers, ...built] };
    });
  };

  const updateVerseText = (lang, field, value) => {
    commit((prev) => {
      const texts = { ...(prev.texts || {}), ...(field === 'text' ? { [lang]: value } : {}) };
      const refs = { ...(prev.refs || {}), ...(field === 'ref' ? { [lang]: value } : {}) };
      const elements = (prev.elements || []).map((el) => {
        if (el.type === 'verse' && el.lang === lang && field === 'text') return { ...el, text: value };
        if (el.type === 'reference' && el.lang === lang && field === 'ref') return { ...el, text: value };
        return el;
      });
      return { ...prev, texts, refs, elements };
    });
  };

  const exportImage = async (type) => {
    const canvas = document.createElement('canvas');
    canvas.width = fmt.width;
    canvas.height = fmt.height;
    const ctx = canvas.getContext('2d');
    const [bg, logo] = await Promise.all([loadImage(state.background), loadImage(logoUrl)]);
    await ensureFonts();
    renderPoster(ctx, fmt.width, fmt.height, state, { bg, logo }, { exporting: true });
    const ext = type === 'image/jpeg' ? 'jpg' : 'png';
    try {
      await downloadCanvas(canvas, `mph-verse-poster-${state.format}.${ext}`, type, 0.95);
      push('Poster downloaded.');
    } catch (err) { push(err.message || 'Could not export the poster.', 'error'); }
  };

  const saveDesign = async () => {
    if (!token) { push('Sign in to save designs.', 'error'); return; }
    const name = designName.trim() || `Verse Poster ${new Date().toLocaleDateString(locale)}`;
    try {
      setBusy('save');
      const thumbCanvas = document.createElement('canvas');
      thumbCanvas.width = 360;
      thumbCanvas.height = Math.round(360 * (fmt.height / fmt.width));
      const tctx = thumbCanvas.getContext('2d');
      const [bg, logo] = await Promise.all([loadImage(state.background), loadImage(logoUrl)]);
      await ensureFonts();
      tctx.save();
      tctx.scale(360 / fmt.width, 360 / fmt.width);
      renderPoster(tctx, fmt.width, fmt.height, state, { bg, logo }, { exporting: true });
      tctx.restore();
      let thumbnail = '';
      try { thumbnail = thumbCanvas.toDataURL('image/jpeg', 0.55); } catch { /* ignore */ }
      const payload = { name, format: state.format, data: state, thumbnail };
      if (designId) await api.patch(`/member/studio/designs/${designId}`, payload);
      else { const created = await api.post('/member/studio/designs', payload); setDesignId(created._id); }
      setDesignName(name);
      push('Design saved.');
      loadDesigns();
    } catch (err) { push(err.message, 'error'); }
    finally { setBusy(''); }
  };

  const loadDesign = (design) => {
    historyRef.current = []; redoRef.current = [];
    applyState(migrateState(design.data || {}, churchName, settings));
    setDesignId(design._id); setDesignName(design.name || ''); setSelectedId(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const deleteDesign = async (design) => {
    try {
      await api.del(`/member/studio/designs/${design._id}`);
      if (designId === design._id) setDesignId(null);
      loadDesigns(); push('Design removed.');
    } catch (err) { push(err.message, 'error'); }
  };
  const duplicateDesign = async (design) => {
    if (!token) return;
    try {
      await api.post('/member/studio/designs', { name: `${design.name || 'Design'} Copy`, format: design.format || 'portrait', data: design.data || {}, thumbnail: design.thumbnail || '' });
      loadDesigns(); push('Design duplicated.');
    } catch (err) { push(err.message, 'error'); }
  };

  const visibleBackgrounds = useMemo(
    () => bgCategory === 'all' ? bgData.list : bgData.list.filter((b) => b.category === bgCategory),
    [bgData, bgCategory]
  );
  const chapterCount = books.find((b) => b.slug === pick.book)?.chapters || 1;
  const logoEl = (state.elements || []).find((e) => e.type === 'logo');
  const nameEl = (state.elements || []).find((e) => e.type === 'churchName');
  const selectedLabel = selected
    ? selected.type === 'churchName' ? 'Church Name'
      : selected.type === 'verse' ? `Verse (${String(selected.lang || 'en').toUpperCase()})`
        : selected.type === 'reference' ? `Reference (${String(selected.lang || 'en').toUpperCase()})`
          : selected.type === 'logo' ? 'Logo'
            : selected.type === 'decoration' ? 'Decoration'
              : selected.type === 'shape' ? 'Shape' : 'Text'
    : '';

  const langButtons = (
    <div className="flex flex-wrap gap-2">
      {LANGS.map(([code, label]) => {
        const on = state.langs.includes(code);
        return (
          <button key={code} onClick={() => setLangs(on ? state.langs.filter((c) => c !== code) : [...state.langs, code])}
            className={`rounded-full px-3 py-1.5 text-[0.68rem] font-semibold ${on ? 'bg-primary text-white' : 'border border-[color-mix(in_srgb,var(--muted)_25%,transparent)] text-muted'}`}>
            {label}
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="min-h-screen bg-canvas pb-16 pt-28">
      <div className="mx-auto max-w-[1600px] px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <span className="eyebrow">Digital Bible</span>
            <h1 className="mt-2 font-display text-4xl sm:text-5xl">Bible Verse Poster Studio</h1>
            <p className="mt-2 max-w-3xl text-sm text-muted">Create, customize and download Bible verse posters for {churchName}. Drag elements, edit text, switch languages and export in HD.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={undo} className="btn btn-ghost !px-3 !py-2 text-xs" title="Undo"><Icon name="Undo2" size={15} /> Undo</button>
            <button onClick={redo} className="btn btn-ghost !px-3 !py-2 text-xs" title="Redo"><Icon name="Redo2" size={15} /> Redo</button>
            <button onClick={() => { setDesignId(null); setDesignName(''); historyRef.current = []; redoRef.current = []; setSelectedId(null); applyState(migrateState(DEFAULT_STATE, churchName, settings)); }} className="btn btn-ghost !px-3 !py-2 text-xs"><Icon name="RotateCcw" size={15} /> New</button>
            <button onClick={saveDesign} disabled={busy === 'save'} className="btn btn-outline !px-4 !py-2.5 text-xs">{busy === 'save' ? <Spinner size={14} /> : <Icon name="Save" size={15} />} Save</button>
            <button onClick={() => exportImage('image/png')} className="btn btn-primary !px-4 !py-2.5 text-xs"><Icon name="Download" size={15} /> Download PNG</button>
            <button onClick={() => exportImage('image/jpeg')} className="btn btn-outline !px-4 !py-2.5 text-xs"><Icon name="Download" size={15} /> Download JPG</button>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-2">
          <Link to="/digital-bible" className="inline-flex items-center gap-2 rounded-full border border-[color-mix(in_srgb,var(--muted)_25%,transparent)] px-4 py-2 text-xs font-semibold text-muted hover:text-primary"><Icon name="BookOpen" size={14} /> Read Bible</Link>
          <Link to="/#daily-verse" className="inline-flex items-center gap-2 rounded-full border border-[color-mix(in_srgb,var(--muted)_25%,transparent)] px-4 py-2 text-xs font-semibold text-muted hover:text-primary"><Icon name="Sun" size={14} /> Daily Bible Verse</Link>
          <span className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-xs font-semibold text-white"><Icon name="Image" size={14} /> Bible Verse Poster Studio</span>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <button onClick={() => setMode('auto')} className={`rounded-full px-4 py-2 text-xs font-semibold ${mode === 'auto' ? 'bg-ink text-canvas' : 'bg-[color-mix(in_srgb,var(--muted)_10%,transparent)] text-muted'}`}>Automatic Poster Generator</button>
          <button onClick={() => setMode('manual')} className={`rounded-full px-4 py-2 text-xs font-semibold ${mode === 'manual' ? 'bg-ink text-canvas' : 'bg-[color-mix(in_srgb,var(--muted)_10%,transparent)] text-muted'}`}>Manual Poster Editor</button>
        </div>

        <div className="mt-6 grid gap-6 xl:grid-cols-[320px_minmax(0,1fr)_340px]">
          {/* Left column */}
          <div className="space-y-4">
            {mode === 'auto' ? (
              <div className="card space-y-4 p-4">
                <div>
                  <h2 className="font-display text-lg">Automatic Poster Generator</h2>
                  <p className="mt-1 text-xs text-muted">Pick a source, a ready-made style and a size. We build the poster; you can still fine-tune it afterwards.</p>
                </div>
                <label className="block"><span className="admin-label">Verse source</span>
                  <select value={autoSource} onChange={(e) => setAutoSource(e.target.value)} className="admin-input">
                    <option value="daily">Today&apos;s Daily Bible Verse</option>
                    <option value="bible">Choose a Bible verse</option>
                    <option value="current">Use current poster text</option>
                  </select>
                </label>
                {autoSource === 'bible' && (
                  <div className="grid grid-cols-3 gap-2">
                    <select value={pick.book} onChange={(e) => setPick({ ...pick, book: e.target.value, chapter: 1, verse: 1 })} className="admin-input col-span-3">{books.map((b) => <option key={b.slug} value={b.slug}>{b.name}</option>)}</select>
                    <label><span className="admin-label">Chapter</span><input type="number" min={1} max={chapterCount} value={pick.chapter} onChange={(e) => setPick({ ...pick, chapter: clamp(Number(e.target.value) || 1, 1, chapterCount) })} className="admin-input" /></label>
                    <label><span className="admin-label">Verse</span><input type="number" min={1} value={pick.verse} onChange={(e) => setPick({ ...pick, verse: Math.max(1, Number(e.target.value) || 1) })} className="admin-input" /></label>
                    <div className="flex items-end"><button onClick={() => loadRefs(pick)} disabled={busy === 'verse'} className="btn btn-ghost w-full !px-2 !py-2 text-xs">Load</button></div>
                  </div>
                )}
                {autoSource === 'current' && <p className="text-xs text-muted">The current verse text and reference on the poster will be kept.</p>}
                <label className="block"><span className="admin-label">Style template</span>
                  <select value={autoTemplate} onChange={(e) => setAutoTemplate(e.target.value)} className="admin-input">
                    {Object.entries(presets).map(([key, p]) => <option key={key} value={key}>{p.name}</option>)}
                  </select>
                </label>
                <label className="block"><span className="admin-label">Output size</span>
                  <select value={autoFormat} onChange={(e) => setAutoFormat(e.target.value)} className="admin-input">
                    {Object.entries(POSTER_FORMATS).map(([id, f]) => <option key={id} value={id}>{f.label || id}{f.width ? ` · ${f.width}×${f.height}` : ''}</option>)}
                  </select>
                </label>
                <div><span className="admin-label">Languages on poster</span>{langButtons}</div>
                <button onClick={generatePoster} disabled={busy === 'generate'} className="btn btn-primary w-full !py-2.5 text-xs">
                  {busy === 'generate' ? <Spinner size={14} /> : <Icon name="Sparkles" size={14} />} Generate Poster
                </button>
                <button onClick={() => setMode('manual')} className="btn btn-ghost w-full !py-2 text-xs">Open Manual Poster Editor</button>
              </div>
            ) : (
              <>
                <div className="card p-4">
                  <h2 className="font-display text-lg">Verse Source</h2>
                  <div className="mt-3 grid grid-cols-3 gap-1.5">
                    {[['daily', 'Daily Verse'], ['bible', 'From Bible'], ['manual', 'Manual']].map(([id, label]) => (
                      <button key={id} onClick={() => setSource(id)} className={`rounded-xl px-2 py-2 text-[0.7rem] font-semibold ${source === id ? 'bg-primary text-white' : 'bg-[color-mix(in_srgb,var(--muted)_10%,transparent)] text-muted'}`}>{label}</button>
                    ))}
                  </div>
                  {source === 'daily' && <button onClick={loadDaily} disabled={busy === 'verse'} className="btn btn-outline mt-3 w-full !py-2 text-xs">{busy === 'verse' ? <Spinner size={14} /> : <Icon name="Sparkles" size={14} />} Load Daily Verse</button>}
                  {source === 'bible' && (
                    <div className="mt-3 space-y-2">
                      <select value={pick.book} onChange={(e) => setPick({ ...pick, book: e.target.value, chapter: 1, verse: 1 })} className="admin-input">{books.map((b) => <option key={b.slug} value={b.slug}>{b.name}</option>)}</select>
                      <div className="grid grid-cols-3 gap-2">
                        <label><span className="admin-label">Chapter</span><input type="number" min={1} max={chapterCount} value={pick.chapter} onChange={(e) => setPick({ ...pick, chapter: clamp(Number(e.target.value) || 1, 1, chapterCount) })} className="admin-input" /></label>
                        <label><span className="admin-label">Verse</span><input type="number" min={1} value={pick.verse} onChange={(e) => setPick({ ...pick, verse: Math.max(1, Number(e.target.value) || 1) })} className="admin-input" /></label>
                        <div className="flex items-end"><button onClick={() => loadRefs(pick)} disabled={busy === 'verse'} className="btn btn-primary w-full !px-2 !py-2.5 text-xs">{busy === 'verse' ? <Spinner size={14} /> : 'Load'}</button></div>
                      </div>
                    </div>
                  )}
                  <div className="mt-3"><span className="admin-label">Languages on poster</span>{langButtons}</div>
                  {source === 'manual' && (
                    <div className="mt-3 space-y-3">
                      {LANGS.filter(([c]) => state.langs.includes(c)).map(([code, label]) => (
                        <div key={code}>
                          <label className="block"><span className="admin-label">{label} verse</span><textarea rows={2} value={state.texts?.[code] || ''} onChange={(e) => updateVerseText(code, 'text', e.target.value)} className="admin-input" /></label>
                          <input value={state.refs?.[code] || ''} onChange={(e) => updateVerseText(code, 'ref', e.target.value)} placeholder="Reference" className="admin-input mt-1 !py-1.5 text-xs" />
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="card p-4">
                  <h2 className="font-display text-lg">Background Library</h2>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <button onClick={() => setBgCategory('all')} className={`rounded-full px-2.5 py-1 text-[0.65rem] font-semibold ${bgCategory === 'all' ? 'bg-ink text-canvas' : 'bg-[color-mix(in_srgb,var(--muted)_10%,transparent)] text-muted'}`}>All</button>
                    {(bgData.categories || []).map(([key, label]) => <button key={key} onClick={() => setBgCategory(key)} className={`rounded-full px-2.5 py-1 text-[0.65rem] font-semibold ${bgCategory === key ? 'bg-ink text-canvas' : 'bg-[color-mix(in_srgb,var(--muted)_10%,transparent)] text-muted'}`}>{label}</button>)}
                  </div>
                  <div className="mt-3 flex items-center gap-3 rounded-xl border border-[color-mix(in_srgb,var(--muted)_18%,transparent)] p-2">
                    <img src={state.background} alt="Current background preview" className="h-14 w-12 rounded-lg object-cover" />
                    <div className="min-w-0 flex-1"><p className="text-[0.68rem] font-semibold">Current background</p><p className="truncate text-[0.62rem] text-muted">{state.background || 'None'}</p></div>
                    <button onClick={() => fileRef.current?.click()} disabled={busy === 'upload'} className="btn btn-ghost !px-2 !py-1.5 text-[0.65rem]">Replace</button>
                  </div>
                  <div className="mt-3 grid max-h-52 grid-cols-4 gap-2 overflow-y-auto pr-1">
                    {bgData.loading && <div className="col-span-4 flex justify-center py-6"><Spinner size={20} /></div>}
                    {!bgData.loading && visibleBackgrounds.map((b) => (
                      <button key={b.id} onClick={() => commit((p) => ({ ...p, background: b.url }))} title={b.title} className={`overflow-hidden rounded-lg border-2 ${state.background === b.url ? 'border-primary' : 'border-transparent hover:border-primary/40'}`}>
                        <img src={b.url} alt={b.title} loading="lazy" className="aspect-[3/4] w-full object-cover" />
                      </button>
                    ))}
                  </div>
                  <div className="mt-3 flex gap-2">
                    <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => { uploadBackground(e.target.files?.[0]); e.target.value = ''; }} />
                    <button onClick={() => fileRef.current?.click()} disabled={busy === 'upload'} className="btn btn-outline !px-3 !py-2 text-xs">{busy === 'upload' ? <Spinner size={14} /> : <Icon name="Upload" size={14} />} Upload</button>
                  </div>
                  <div className="mt-2 flex gap-2">
                    <input value={bgUrlInput} onChange={(e) => setBgUrlInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && useBackgroundUrl()} placeholder="Image URL (https://...)" className="admin-input !py-2 text-xs" />
                    <button onClick={useBackgroundUrl} className="btn btn-ghost !px-3 !py-2 text-xs">Use</button>
                  </div>
                </div>

                <div className="card p-4">
                  <h2 className="font-display text-lg">Templates</h2>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    {Object.entries(presets).map(([key, p]) => (
                      <button key={key} onClick={() => applyTemplate(key)} className={`rounded-xl border px-3 py-3 text-left text-xs font-semibold transition ${state.template === key ? 'border-primary bg-primary/5 text-primary' : 'border-[color-mix(in_srgb,var(--muted)_20%,transparent)] text-muted hover:border-primary/40'}`}>{p.name}</button>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Center */}
          <div className="space-y-4">
            <div className="card p-4 sm:p-5">
              <div className="mx-auto w-full" style={{ maxWidth: fmt.width > fmt.height ? '860px' : fmt.height > fmt.width * 1.5 ? '460px' : '620px' }}>
                <canvas
                  ref={canvasRef}
                  onPointerDown={onPointerDownWrap}
                  onPointerMove={onPointerMove}
                  onPointerUp={onPointerUpWrap}
                  onPointerLeave={onPointerUpWrap}
                  className="h-auto w-full cursor-grab select-none touch-none rounded-[var(--radius)] shadow-2xl active:cursor-grabbing"
                  style={{ aspectRatio: `${fmt.width} / ${fmt.height}` }}
                />
              </div>
              <p className="mt-3 text-center text-xs text-muted"><Icon name="Move" size={13} className="mr-1 inline" />Drag to move. Corner handles resize, the top handle rotates. Lines snap to centre and safe margins.</p>
              <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                <button onClick={addTextElement} className="btn btn-ghost !px-3 !py-2 text-xs"><Icon name="Type" size={14} /> Add Text</button>
                <button onClick={addShape} className="btn btn-ghost !px-3 !py-2 text-xs"><Icon name="Square" size={14} /> Shape</button>
                <button onClick={() => addDecoration('cross')} className="btn btn-ghost !px-3 !py-2 text-xs">Cross</button>
                <button onClick={() => addDecoration('star')} className="btn btn-ghost !px-3 !py-2 text-xs">Star</button>
                <button onClick={() => addDecoration('divider')} className="btn btn-ghost !px-3 !py-2 text-xs">Divider</button>
                <button onClick={duplicateSelected} disabled={!selected} className="btn btn-ghost !px-3 !py-2 text-xs disabled:opacity-40"><Icon name="Copy" size={14} /> Duplicate</button>
                <button onClick={deleteSelected} disabled={!selected || ['logo', 'churchName'].includes(selected?.type)} className="btn btn-ghost !px-3 !py-2 text-xs disabled:opacity-40"><Icon name="Trash2" size={14} /> Delete</button>
                <button onClick={bringForward} disabled={!selected} className="btn btn-ghost !px-3 !py-2 text-xs disabled:opacity-40">Bring Forward</button>
                <button onClick={sendBack} disabled={!selected} className="btn btn-ghost !px-3 !py-2 text-xs disabled:opacity-40">Send Back</button>
                <button onClick={toggleLock} disabled={!selected} className="btn btn-ghost !px-3 !py-2 text-xs disabled:opacity-40"><Icon name={selected?.locked ? 'Unlock' : 'Lock'} size={14} /> {selected?.locked ? 'Unlock' : 'Lock'}</button>
                <button onClick={toggleVisible} disabled={!selected} className="btn btn-ghost !px-3 !py-2 text-xs disabled:opacity-40"><Icon name={selected?.visible === false ? 'EyeOff' : 'Eye'} size={14} /> {selected?.visible === false ? 'Show' : 'Hide'}</button>
              </div>
            </div>

            {featured.length > 0 && (
              <div className="card p-4">
                <h2 className="font-display text-lg">Featured Designs</h2>
                <div className="mt-3 flex flex-wrap gap-2">
                  {featured.map((item) => {
                    const isUrl = /^https?:\/\//i.test(item);
                    return <a key={item} href={isUrl ? item : '/verse-studio'} target={isUrl ? '_blank' : undefined} rel="noreferrer" className="rounded-full border border-[color-mix(in_srgb,var(--muted)_25%,transparent)] px-3 py-1.5 text-xs text-muted hover:text-primary">{item}</a>;
                  })}
                </div>
              </div>
            )}

            {token && (
              <div className="card p-4">
                <div className="flex items-center justify-between gap-3"><h2 className="font-display text-xl">My Saved Designs</h2><span className="text-xs text-muted">{designs.length}</span></div>
                {designs.length ? (
                  <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {designs.map((d) => (
                      <div key={d._id} className={`overflow-hidden rounded-xl border ${designId === d._id ? 'border-primary' : 'border-[color-mix(in_srgb,var(--muted)_18%,transparent)]'}`}>
                        <button onClick={() => loadDesign(d)} className="block w-full text-left">
                          {d.thumbnail ? <img src={d.thumbnail} alt={d.name} className="aspect-[4/5] w-full object-cover" loading="lazy" /> : <div className="flex aspect-[4/5] items-center justify-center bg-secondary"><Icon name="Image" size={20} className="text-muted" /></div>}
                          <span className="block truncate px-2 py-1.5 text-[0.68rem] font-medium">{d.name}</span>
                        </button>
                        <div className="flex border-t border-[color-mix(in_srgb,var(--muted)_15%,transparent)]">
                          <button onClick={() => duplicateDesign(d)} className="flex-1 px-2 py-1 text-[0.62rem] text-muted hover:text-primary">Duplicate</button>
                          <button onClick={() => deleteDesign(d)} className="flex-1 px-2 py-1 text-[0.62rem] text-red-500 hover:bg-red-50">Delete</button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : <p className="mt-2 text-xs text-muted">No saved designs yet. Sign in and click Save.</p>}
              </div>
            )}
          </div>

          {/* Right */}
          <div className="space-y-4">
            <div className="card p-4">
              <h2 className="font-display text-lg">Poster Size</h2>
              <div className="mt-2 grid grid-cols-2 gap-1.5">
                {Object.entries(POSTER_FORMATS).map(([id, f]) => (
                  <button key={id} onClick={() => commit((p) => ({ ...p, format: id }))} className={`rounded-xl px-2 py-2 text-[0.68rem] font-semibold ${state.format === id ? 'bg-primary text-white' : 'bg-[color-mix(in_srgb,var(--muted)_10%,transparent)] text-muted'}`}>{f.label || id}</button>
                ))}
              </div>
              {state.format === 'custom' && (
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <label><span className="admin-label">Width (px)</span><input type="number" min={320} max={4000} value={state.customWidth} onChange={(e) => commit((p) => ({ ...p, customWidth: clamp(Number(e.target.value) || 1080, 320, 4000) }))} className="admin-input" /></label>
                  <label><span className="admin-label">Height (px)</span><input type="number" min={320} max={4000} value={state.customHeight} onChange={(e) => commit((p) => ({ ...p, customHeight: clamp(Number(e.target.value) || 1350, 320, 4000) }))} className="admin-input" /></label>
                </div>
              )}
            </div>

            <div className="card p-4">
              <h2 className="font-display text-lg">Background Controls</h2>
              <div className="mt-3 space-y-3">
                <label className="block"><span className="admin-label">Zoom / crop: {Math.round((state.bgZoom || 1) * 100)}%</span><input type="range" min={100} max={250} value={Math.round((state.bgZoom || 1) * 100)} onChange={(e) => commit((p) => ({ ...p, bgZoom: Number(e.target.value) / 100 }))} className="w-full accent-[var(--primary)]" /></label>
                <label className="block"><span className="admin-label">Crop X: {Math.round((state.bgX || 0) * 100)}%</span><input type="range" min={-35} max={35} value={Math.round((state.bgX || 0) * 100)} onChange={(e) => commit((p) => ({ ...p, bgX: Number(e.target.value) / 100 }))} className="w-full accent-[var(--primary)]" /></label>
                <label className="block"><span className="admin-label">Crop Y: {Math.round((state.bgY || 0) * 100)}%</span><input type="range" min={-35} max={35} value={Math.round((state.bgY || 0) * 100)} onChange={(e) => commit((p) => ({ ...p, bgY: Number(e.target.value) / 100 }))} className="w-full accent-[var(--primary)]" /></label>
                <label className="block"><span className="admin-label">Brightness: {state.brightness}%</span><input type="range" min={40} max={140} value={state.brightness} onChange={(e) => commit((p) => ({ ...p, brightness: Number(e.target.value) }))} className="w-full accent-[var(--primary)]" /></label>
                <label className="block"><span className="admin-label">Contrast: {state.bgContrast}%</span><input type="range" min={50} max={160} value={state.bgContrast} onChange={(e) => commit((p) => ({ ...p, bgContrast: Number(e.target.value) }))} className="w-full accent-[var(--primary)]" /></label>
                <label className="block"><span className="admin-label">Transparency: {state.bgOpacity}%</span><input type="range" min={5} max={100} value={state.bgOpacity} onChange={(e) => commit((p) => ({ ...p, bgOpacity: Number(e.target.value) }))} className="w-full accent-[var(--primary)]" /></label>
                <label className="block"><span className="admin-label">Dark overlay: {state.overlay}%</span><input type="range" min={0} max={85} value={state.overlay} onChange={(e) => commit((p) => ({ ...p, overlay: Number(e.target.value) }))} className="w-full accent-[var(--primary)]" /></label>
                <div className="flex flex-wrap gap-3 text-xs">
                  <label className="flex items-center gap-2"><input type="checkbox" checked={state.gradient} onChange={(e) => commit((p) => ({ ...p, gradient: e.target.checked }))} /> Gradient</label>
                  <label className="flex items-center gap-2"><input type="checkbox" checked={state.frame} onChange={(e) => commit((p) => ({ ...p, frame: e.target.checked }))} /> Border</label>
                  <label className="flex items-center gap-2"><input type="checkbox" checked={state.safeMargin} onChange={(e) => commit((p) => ({ ...p, safeMargin: e.target.checked }))} /> Safe margin</label>
                </div>
                <button onClick={() => commit((p) => ({ ...p, bgZoom: 1, bgX: 0, bgY: 0, bgContrast: 100, bgOpacity: 100, brightness: 100 }))} className="btn btn-ghost w-full !py-2 text-xs">Reset adjustments</button>
              </div>
            </div>

            <div className="card p-4">
              <h2 className="font-display text-lg">Logo &amp; Church Name</h2>
              <div className="mt-3 space-y-3">
                <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={logoEl?.visible !== false} onChange={(e) => logoEl && updateElement(logoEl.id, { visible: e.target.checked }, true)} /> Show official MPH logo</label>
                <label className="block"><span className="admin-label">Logo size: {Math.round((logoEl?.w || 0.12) * 100)}%</span><input type="range" min={6} max={30} value={Math.round((logoEl?.w || 0.12) * 100)} onChange={(e) => logoEl && updateElement(logoEl.id, { w: Number(e.target.value) / 100, h: Number(e.target.value) / 100 })} className="w-full accent-[var(--primary)]" /></label>
                <label className="block"><span className="admin-label">Logo opacity: {Math.round((logoEl?.opacity ?? 1) * 100)}%</span><input type="range" min={20} max={100} value={Math.round((logoEl?.opacity ?? 1) * 100)} onChange={(e) => logoEl && updateElement(logoEl.id, { opacity: Number(e.target.value) / 100 })} className="w-full accent-[var(--primary)]" /></label>
                <div className="flex flex-wrap gap-1.5">
                  <button onClick={() => logoEl && updateElement(logoEl.id, { y: 0.12 }, true)} className="rounded-lg border border-[color-mix(in_srgb,var(--muted)_25%,transparent)] px-2 py-1 text-[0.65rem]">Top</button>
                  <button onClick={() => logoEl && updateElement(logoEl.id, { y: 0.88 }, true)} className="rounded-lg border border-[color-mix(in_srgb,var(--muted)_25%,transparent)] px-2 py-1 text-[0.65rem]">Bottom</button>
                  <button onClick={() => logoEl && updateElement(logoEl.id, { x: 0.16 }, true)} className="rounded-lg border border-[color-mix(in_srgb,var(--muted)_25%,transparent)] px-2 py-1 text-[0.65rem]">Left</button>
                  <button onClick={() => logoEl && updateElement(logoEl.id, { x: 0.5 }, true)} className="rounded-lg border border-[color-mix(in_srgb,var(--muted)_25%,transparent)] px-2 py-1 text-[0.65rem]">Center</button>
                  <button onClick={() => logoEl && updateElement(logoEl.id, { x: 0.84 }, true)} className="rounded-lg border border-[color-mix(in_srgb,var(--muted)_25%,transparent)] px-2 py-1 text-[0.65rem]">Right</button>
                  <button onClick={() => logoEl && updateElement(logoEl.id, { x: 0.5, y: 0.12, w: 0.12, h: 0.12, opacity: 1, rotation: 0 }, true)} className="rounded-lg border border-[color-mix(in_srgb,var(--muted)_25%,transparent)] px-2 py-1 text-[0.65rem]">Reset</button>
                </div>
                <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={nameEl?.visible !== false} onChange={(e) => nameEl && updateElement(nameEl.id, { visible: e.target.checked }, true)} /> Show church name</label>
                {nameEl && <input value={nameEl.text || ''} onChange={(e) => updateElement(nameEl.id, { text: e.target.value })} className="admin-input !py-2 text-xs" placeholder="Church name" />}
                <p className="text-[0.65rem] text-muted">The official transparent MPH PNG is used by default. Change the global logo in Admin → Settings → Branding.</p>
              </div>
            </div>

            <div className="card p-4">
              <h2 className="font-display text-lg">Selected Element {selectedLabel ? <span className="text-primary">· {selectedLabel}</span> : ''}</h2>
              {!selected ? <p className="mt-2 text-xs text-muted">Click an element on the canvas to move, resize, rotate and style it.</p> : (
                <div className="mt-3 space-y-3">
                  {['verse', 'reference', 'text', 'churchName'].includes(selected.type) && (
                    <>
                      <label className="block"><span className="admin-label">Text</span><textarea rows={3} value={selected.text || ''} onChange={(e) => {
                        const v = e.target.value;
                        updateElement(selected.id, { text: v });
                        if (selected.type === 'verse') updateVerseText(selected.lang, 'text', v);
                        if (selected.type === 'reference') updateVerseText(selected.lang, 'ref', v);
                      }} className="admin-input" /></label>
                      <label className="block"><span className="admin-label">Font</span>
                        <select value={selected.font || 'auto'} onChange={(e) => updateElement(selected.id, { font: e.target.value }, true)} className="admin-input">
                          <option value="auto">Auto (Inter / Noto)</option>
                          {fonts.map((f) => <option key={f} value={f}>{f}</option>)}
                        </select>
                      </label>
                      <label className="block"><span className="admin-label">Font weight</span>
                        <select value={selected.weight || 600} onChange={(e) => updateElement(selected.id, { weight: Number(e.target.value) }, true)} className="admin-input">
                          <option value={400}>Regular</option><option value={600}>Semibold</option><option value={700}>Bold</option><option value={800}>Extra bold</option>
                        </select>
                      </label>
                      <label className="block"><span className="admin-label">Font size: {selected.fontSize}</span><input type="range" min={14} max={120} value={selected.fontSize || 40} onChange={(e) => updateElement(selected.id, { fontSize: Number(e.target.value) })} className="w-full accent-[var(--primary)]" /></label>
                      <div className="flex items-center gap-3">
                        <label className="block"><span className="admin-label">Color</span><input type="color" value={selected.color || '#ffffff'} onChange={(e) => updateElement(selected.id, { color: e.target.value })} className="h-9 w-14 cursor-pointer rounded border-0 bg-transparent p-0" /></label>
                        <div className="flex-1"><span className="admin-label">Align</span><div className="flex gap-1.5">{['left', 'center', 'right'].map((a) => <button key={a} onClick={() => updateElement(selected.id, { align: a }, true)} className={`flex-1 rounded-lg border px-2 py-2 text-xs ${selected.align === a ? 'border-primary bg-primary/10 text-primary' : 'border-[color-mix(in_srgb,var(--muted)_25%,transparent)] text-muted'}`}>{a}</button>)}</div></div>
                      </div>
                      <label className="block"><span className="admin-label">Line spacing: {(selected.lineHeight || 1.4).toFixed(2)}</span><input type="range" min={1} max={2.2} step={0.05} value={selected.lineHeight || 1.4} onChange={(e) => updateElement(selected.id, { lineHeight: Number(e.target.value) })} className="w-full accent-[var(--primary)]" /></label>
                      <div className="flex flex-wrap gap-3 text-xs">
                        <label className="flex items-center gap-2"><input type="checkbox" checked={selected.shadow !== false} onChange={(e) => updateElement(selected.id, { shadow: e.target.checked }, true)} /> Shadow</label>
                        <label className="flex items-center gap-2"><input type="checkbox" checked={!!selected.outline} onChange={(e) => updateElement(selected.id, { outline: e.target.checked }, true)} /> Outline</label>
                      </div>
                    </>
                  )}
                  {['shape', 'decoration'].includes(selected.type) && (
                    <>
                      <label className="block"><span className="admin-label">Color</span><input type="color" value={selected.color || '#f3d27a'} onChange={(e) => updateElement(selected.id, { color: e.target.value, stroke: e.target.value })} className="h-9 w-14 cursor-pointer rounded border-0 bg-transparent p-0" /></label>
                      <label className="block"><span className="admin-label">Element opacity: {Math.round((selected.opacity ?? 1) * 100)}%</span><input type="range" min={5} max={100} value={Math.round((selected.opacity ?? 1) * 100)} onChange={(e) => updateElement(selected.id, { opacity: Number(e.target.value) / 100 })} className="w-full accent-[var(--primary)]" /></label>
                    </>
                  )}
                  <label className="block"><span className="admin-label">Rotation: {Math.round(selected.rotation || 0)}°</span><input type="range" min={-180} max={180} value={selected.rotation || 0} onChange={(e) => updateElement(selected.id, { rotation: Number(e.target.value) })} className="w-full accent-[var(--primary)]" /></label>
                  <label className="block"><span className="admin-label">Opacity: {Math.round((selected.opacity ?? 1) * 100)}%</span><input type="range" min={5} max={100} value={Math.round((selected.opacity ?? 1) * 100)} onChange={(e) => updateElement(selected.id, { opacity: Number(e.target.value) / 100 })} className="w-full accent-[var(--primary)]" /></label>
                </div>
              )}
            </div>

            <div className="card p-4">
              <h2 className="font-display text-lg">Layers</h2>
              <div className="mt-3 max-h-56 space-y-1.5 overflow-y-auto pr-1">
                {[...(state.elements || [])].sort((a, b) => (b.z || 0) - (a.z || 0)).map((el) => (
                  <button key={el.id} onClick={() => setSelectedId(el.id)} className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs ${selectedId === el.id ? 'bg-primary/10 text-primary' : 'hover:bg-[color-mix(in_srgb,var(--muted)_8%,transparent)]'}`}>
                    <span className="truncate">{el.type === 'verse' ? `Verse (${String(el.lang || 'en').toUpperCase()})` : el.type === 'reference' ? `Ref (${String(el.lang || 'en').toUpperCase()})` : el.type === 'churchName' ? 'Church name' : el.type === 'logo' ? 'Logo' : el.type === 'decoration' ? 'Decoration' : el.type === 'shape' ? 'Shape' : 'Text'}</span>
                    <span className="ml-2 text-[0.62rem] text-muted">{el.locked ? 'locked' : el.visible === false ? 'hidden' : ''}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="card p-4">
              <h2 className="font-display text-lg">Save Design</h2>
              <label className="mt-2 block"><span className="admin-label">Design name</span><input value={designName} onChange={(e) => setDesignName(e.target.value)} className="admin-input" placeholder="Sunday verse poster" /></label>
              <button onClick={saveDesign} disabled={busy === 'save'} className="btn btn-primary mt-3 w-full !py-2.5 text-xs">{busy === 'save' ? <Spinner size={14} /> : <Icon name="Save" size={14} />} {designId ? 'Update Design' : 'Save Design'}</button>
              {!token && <p className="mt-2 text-[0.68rem] text-muted">Guests can download posters. Sign in as a member to save and reopen designs.</p>}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
