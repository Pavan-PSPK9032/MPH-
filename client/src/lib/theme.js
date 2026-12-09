import { ALL_BUILTIN_THEMES, DEFAULT_TOKENS, FONT_OPTIONS } from '../themes/catalog';

/**
 * Shared theme helpers: validate tokens, apply them as CSS variables, build a
 * theme from an image palette, and read theme data from CSS or JSON files.
 * No imported file is ever executed: only colours, font names and numbers are
 * read from text.
 */

const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const HTTPS_URL = /^https:\/\/[^\s"'<>]+$/i;
const SHADOWS = ['none', 'soft', 'medium', 'strong'];
const HEADERS = ['glass', 'solid', 'transparent'];
const FOOTERS = ['classic', 'minimal', 'tinted'];
const CARDS = ['elevated', 'flat', 'glass'];

const safeHex = (value, fallback) => (HEX.test(String(value || '').trim()) ? String(value).trim().toLowerCase() : fallback);
const safeFont = (value, fallback) => {
  const v = String(value || '').trim();
  return FONT_OPTIONS.includes(v) ? v : fallback;
};

export function normaliseTokens(input = {}) {
  const source = input && typeof input === 'object' ? input : {};
  const colors = source.colors && typeof source.colors === 'object' ? source.colors : {};
  const fonts = source.fonts && typeof source.fonts === 'object' ? source.fonts : {};
  const radius = Number(source.radius);
  const backgroundImage = String(source.backgroundImage || '').trim();
  return {
    colors: {
      primary: safeHex(colors.primary, DEFAULT_TOKENS.colors.primary),
      secondary: safeHex(colors.secondary, DEFAULT_TOKENS.colors.secondary),
      accent: safeHex(colors.accent, DEFAULT_TOKENS.colors.accent),
      background: safeHex(colors.background, DEFAULT_TOKENS.colors.background),
      surface: safeHex(colors.surface, DEFAULT_TOKENS.colors.surface),
      text: safeHex(colors.text, DEFAULT_TOKENS.colors.text),
      muted: safeHex(colors.muted, DEFAULT_TOKENS.colors.muted),
      button: safeHex(colors.button, colors.primary || DEFAULT_TOKENS.colors.button),
      header: safeHex(colors.header, colors.surface || DEFAULT_TOKENS.colors.header),
      footer: safeHex(colors.footer, DEFAULT_TOKENS.colors.footer),
      card: safeHex(colors.card, colors.surface || DEFAULT_TOKENS.colors.card),
      border: safeHex(colors.border, DEFAULT_TOKENS.colors.border)
    },
    fonts: {
      heading: safeFont(fonts.heading, DEFAULT_TOKENS.fonts.heading),
      body: safeFont(fonts.body, DEFAULT_TOKENS.fonts.body)
    },
    radius: Number.isFinite(radius) ? Math.max(0, Math.min(40, Math.round(radius))) : DEFAULT_TOKENS.radius,
    shadow: SHADOWS.includes(source.shadow) ? source.shadow : DEFAULT_TOKENS.shadow,
    header: HEADERS.includes(source.header) ? source.header : DEFAULT_TOKENS.header,
    footer: FOOTERS.includes(source.footer) ? source.footer : DEFAULT_TOKENS.footer,
    card: CARDS.includes(source.card) ? source.card : DEFAULT_TOKENS.card,
    backgroundImage: HTTPS_URL.test(backgroundImage) ? backgroundImage : ''
  };
}

/* ------------------------------ colours ------------------------------ */
export const hexToRgb = (hex) => {
  let value = String(hex || '').replace('#', '');
  if (value.length === 3) value = value.split('').map((c) => c + c).join('');
  const int = parseInt(value.slice(0, 6), 16);
  if (Number.isNaN(int)) return { r: 0, g: 0, b: 0 };
  return { r: (int >> 16) & 255, g: (int >> 8) & 255, b: int & 255 };
};
export const rgbToHex = ({ r, g, b }) => `#${[r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')}`;
const mix = (a, b, weight = 0.5) => {
  const x = hexToRgb(a); const y = hexToRgb(b);
  return rgbToHex({ r: x.r + (y.r - x.r) * weight, g: x.g + (y.g - x.g) * weight, b: x.b + (y.b - x.b) * weight });
};
export const luminance = (hex) => {
  const { r, g, b } = hexToRgb(hex);
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
};
const saturation = (hex) => {
  const { r, g, b } = hexToRgb(hex);
  const max = Math.max(r, g, b); const min = Math.min(r, g, b);
  return max === 0 ? 0 : (max - min) / max;
};
export const isDarkColour = (hex) => luminance(hex) < 0.5;
export const readableOn = (hex) => (isDarkColour(hex) ? '#ffffff' : '#101418');

/* ----------------------------- apply tokens ---------------------------- */
const SHADOW_VALUES = {
  none: 'none',
  soft: '0 18px 40px -28px rgba(16, 18, 28, 0.45)',
  medium: '0 24px 60px -30px rgba(16, 18, 28, 0.55)',
  strong: '0 32px 80px -34px rgba(16, 18, 28, 0.7)'
};

export function applyTokens(input) {
  const tokens = normaliseTokens(input);
  const root = document.documentElement;
  const c = tokens.colors;
  const set = (name, value) => root.style.setProperty(name, value);

  set('--primary', c.primary);
  set('--secondary', c.secondary);
  set('--accent', c.accent);
  set('--bg', c.background);
  set('--surface', c.surface);
  set('--text', c.text);
  set('--muted', c.muted);
  set('--button', c.button);
  set('--header-bg', c.header);
  set('--footer-bg', c.footer);
  set('--card-bg', c.card);
  set('--border-color', c.border);
  set('--radius', `${tokens.radius}px`);
  set('--font-heading', `'${tokens.fonts.heading}', Georgia, serif`);
  set('--font-body', `'${tokens.fonts.body}', system-ui, sans-serif`);
  set('--shadow-card', SHADOW_VALUES[tokens.shadow]);
  set('--bg-image', tokens.backgroundImage ? `url("${tokens.backgroundImage}")` : 'none');
  set('--header-text', readableOn(c.header));
  set('--footer-text', readableOn(c.footer));
  set('--card-text', readableOn(c.card));

  root.dataset.themeHeader = tokens.header;
  root.dataset.themeFooter = tokens.footer;
  root.dataset.themeCard = tokens.card;
  root.dataset.themeMode = isDarkColour(c.background) ? 'dark' : 'light';
  return tokens;
}

/** Read the design tokens from an old-style site theme document. */
export function tokensFromSiteTheme(theme) {
  if (!theme) return DEFAULT_TOKENS;
  return normaliseTokens({
    colors: {
      ...theme.colors,
      background: theme.colors?.background,
      header: theme.colors?.header || theme.colors?.surface,
      footer: theme.colors?.footer,
      card: theme.colors?.card || theme.colors?.surface,
      border: theme.colors?.border
    },
    fonts: theme.fonts,
    radius: theme.style?.radius,
    header: theme.style?.header,
    footer: theme.style?.footer,
    card: theme.style?.card,
    backgroundImage: theme.backgroundImage
  });
}

/* --------------------------- palette from image ------------------------ */
/** Reduce an image to the most common six colours, in a canvas. */
export async function extractPalette(source, count = 6) {
  const image = await loadImage(source);
  const canvas = document.createElement('canvas');
  const size = 120;
  const scale = Math.min(size / image.width, size / image.height, 1);
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const buckets = new Map();
  for (let i = 0; i < data.length; i += 4) {
    const alpha = data[i + 3];
    if (alpha < 128) continue;
    const r = data[i] & 0xf0; const g = data[i + 1] & 0xf0; const b = data[i + 2] & 0xf0;
    const key = `${r},${g},${b}`;
    buckets.set(key, (buckets.get(key) || 0) + 1);
  }
  const sorted = [...buckets.entries()].sort((a, b) => b[1] - a[1]);
  const picked = [];
  for (const [key] of sorted) {
    const [r, g, b] = key.split(',').map(Number);
    const hex = rgbToHex({ r, g, b });
    if (picked.every((existing) => distance(existing, hex) > 40)) picked.push(hex);
    if (picked.length >= count) break;
  }
  return picked;
}

const distance = (a, b) => {
  const x = hexToRgb(a); const y = hexToRgb(b);
  return Math.sqrt((x.r - y.r) ** 2 + (x.g - y.g) ** 2 + (x.b - y.b) ** 2);
};

function loadImage(source) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('That image could not be loaded. Use a direct https image link.'));
    img.src = typeof source === 'string' ? source : URL.createObjectURL(source);
  });
}

/** Build a complete theme from an extracted palette. */
export function buildThemeFromPalette(name, palette) {
  const colors = palette.filter(Boolean);
  const dark = colors.reduce((sum, c) => sum + luminance(c), 0) / Math.max(colors.length, 1) < 0.48;
  const ranked = [...colors].sort((a, b) => saturation(b) - saturation(a));
  const primary = ranked[0] || DEFAULT_TOKENS.colors.primary;
  const accent = ranked.find((c) => distance(c, primary) > 40) || DEFAULT_TOKENS.colors.accent;
  const lightest = [...colors].sort((a, b) => luminance(b) - luminance(a))[0] || '#ffffff';
  const darkest = [...colors].sort((a, b) => luminance(a) - luminance(b))[0] || '#111111';
  const background = dark ? mix(darkest, '#05070d', 0.55) : mix(lightest, '#ffffff', 0.7);
  const surface = dark ? mix(background, '#ffffff', 0.08) : mix(background, '#ffffff', 0.85);
  const card = surface;
  const text = dark ? mix(lightest, '#ffffff', 0.65) : mix(darkest, '#000000', 0.15);
  const muted = dark ? mix(text, background, 0.45) : mix(text, background, 0.4);
  return {
    name: name || 'Custom palette',
    description: 'Generated from an image palette',
    tokens: normaliseTokens({
      colors: {
        primary,
        accent,
        background,
        surface,
        text,
        muted,
        secondary: mix(primary, background, dark ? 0.75 : 0.85),
        button: primary,
        header: background,
        footer: mix(background, '#000000', dark ? 0.25 : 0.85),
        card,
        border: mix(surface, text, 0.18)
      },
      fonts: DEFAULT_TOKENS.fonts,
      radius: 18,
      shadow: 'soft',
      header: 'glass',
      footer: 'classic',
      card: 'elevated'
    }),
    palette: colors.slice(0, 6)
  };
}

/* --------------------------- text / file import ------------------------ */
/**
 * Parse a CSS theme file. Only known custom properties and a font family are
 * read; the text is never inserted into the page or executed.
 */
export function parseCssTheme(text, name = 'Imported CSS theme') {
  const css = String(text || '').slice(0, 60000);
  const read = (property) => {
    const match = css.match(new RegExp(`--${property}\\s*:\\s*([^;}{]+)`, 'i'));
    return match ? match[1].trim() : '';
  };
  const map = { primary: 'primary', secondary: 'secondary', accent: 'accent', bg: 'background', background: 'background', surface: 'surface', text: 'text', muted: 'muted', button: 'button', header: 'header', footer: 'footer', card: 'card', border: 'border' };
  const colors = {};
  for (const [property, token] of Object.entries(map)) {
    const value = read(property);
    if (HEX.test(value)) colors[token] = value;
  }
  if (!colors.primary) throw new Error('No colour variables found. Use --primary, --accent and --background.');
  const radiusMatch = css.match(/--radius\s*:\s*(\d{1,2})px/i);
  const fontMatch = css.match(/font-family\s*:\s*['"]?([^;,'"}]+)/i);
  return {
    name,
    description: 'Imported from a CSS theme file',
    tokens: normaliseTokens({
      colors,
      fonts: { heading: fontMatch?.[1], body: fontMatch?.[1] },
      radius: radiusMatch ? Number(radiusMatch[1]) : undefined
    }),
    palette: Object.values(colors).slice(0, 6)
  };
}

/** Turn any JSON payload into a safe theme draft, or throw a readable error. */
export function themeFromJson(data, fallbackName = 'Imported theme') {
  let parsed = data;
  if (typeof data === 'string') {
    try { parsed = JSON.parse(data); }
    catch { throw new Error('That file is not valid JSON.'); }
  }
  if (!parsed || typeof parsed !== 'object') throw new Error('The theme file is empty.');
  const source = parsed.tokens || parsed.theme?.tokens || parsed; // exported themes and raw token files
  const name = String(parsed.name || fallbackName).slice(0, 80);
  if (!source.colors && !source.primary) throw new Error('The theme file has no colours.');
  return {
    name,
    description: String(parsed.description || 'Imported theme').slice(0, 300),
    tokens: normaliseTokens(source.colors ? source : { colors: { primary: source.primary, accent: source.accent, background: source.background, text: source.text } }),
    palette: Array.isArray(parsed.palette) ? parsed.palette.filter((c) => HEX.test(c)).slice(0, 8) : []
  };
}

export function downloadThemeJson(theme) {
  const payload = {
    name: theme.name,
    description: theme.description || '',
    category: theme.category || 'classic',
    tokens: normaliseTokens(theme.tokens),
    palette: theme.palette || []
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${String(theme.name || 'theme').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.theme.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export { ALL_BUILTIN_THEMES, DEFAULT_TOKENS };
