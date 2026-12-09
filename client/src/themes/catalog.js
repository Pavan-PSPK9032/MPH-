/**
 * Built-in Theme Studio catalogue.
 *
 * A theme is a set of design tokens. The same shape is stored on the server
 * for custom, imported and admin-published themes, so every theme applies
 * through the same CSS variables.
 */

export const DEFAULT_TOKENS = {
  colors: {
    primary: '#8a6508', secondary: '#f5efe1', accent: '#a67c00', background: '#fffdf8',
    surface: '#ffffff', text: '#2c2a26', muted: '#6f6a60', button: '#8a6508',
    header: '#ffffff', footer: '#0c1020', card: '#ffffff', border: '#e6dfd1'
  },
  fonts: { heading: 'Cormorant Garamond', body: 'Inter' },
  radius: 18,
  shadow: 'soft',
  header: 'glass',
  footer: 'classic',
  card: 'elevated',
  backgroundImage: ''
};

const base = (overrides) => ({
  ...DEFAULT_TOKENS,
  ...overrides,
  colors: { ...DEFAULT_TOKENS.colors, ...(overrides.colors || {}) },
  fonts: { ...DEFAULT_TOKENS.fonts, ...(overrides.fonts || {}) }
});

const theme = (id, name, description, category, overrides, extra = {}) => ({
  id,
  slug: id,
  name,
  description,
  category,
  season: '',
  tokens: base(overrides),
  ...extra
});

export const BUILTIN_THEMES = [
  theme('light', 'Light', 'Warm white, soft gold and clear typography', 'light', {
    colors: { primary: '#8a6508', accent: '#b8860b', background: '#fffdf8', surface: '#ffffff', secondary: '#f5efe1', text: '#2c2a26', muted: '#6f6a60', header: '#fffdf8', footer: '#14120d', card: '#ffffff', border: '#e8e0cf', button: '#8a6508' }
  }),
  theme('dark', 'Dark', 'Deep charcoal with calm gold highlights', 'dark', {
    colors: { primary: '#d8b45a', accent: '#f0d48a', background: '#0d1017', surface: '#161b25', secondary: '#1c2431', text: '#eef1f6', muted: '#a4adbb', header: '#0d1017', footer: '#07090d', card: '#171d28', border: '#2a3341', button: '#d8b45a' }
  }),
  theme('midnight-blue', 'Midnight Blue', 'Royal navy with luminous blue accents', 'dark', {
    colors: { primary: '#7aa7ff', accent: '#5eead4', background: '#070d1c', surface: '#0f1830', secondary: '#142246', text: '#e6edff', muted: '#9aa9c8', header: '#070d1c', footer: '#04070f', card: '#101a33', border: '#22335c', button: '#7aa7ff' }
  }),
  theme('royal-gold', 'Royal Gold', 'Black, gold leaf and ceremonial detail', 'classic', {
    colors: { primary: '#c9a227', accent: '#f3d77a', background: '#0b0a07', surface: '#15130d', secondary: '#241f12', text: '#f7f1dd', muted: '#c3b591', header: '#0b0a07', footer: '#050403', card: '#17140c', border: '#3a311a', button: '#c9a227' }
  }),
  theme('ocean-blue', 'Ocean Blue', 'Fresh coastal blue with airy surfaces', 'light', {
    colors: { primary: '#0369a1', accent: '#22d3ee', background: '#f4fbff', surface: '#ffffff', secondary: '#e0f2fe', text: '#0b2a3d', muted: '#557084', header: '#f4fbff', footer: '#062a3d', card: '#ffffff', border: '#cde6f5', button: '#0369a1' }
  }),
  theme('forest-green', 'Forest Green', 'Deep evergreen with natural light', 'light', {
    colors: { primary: '#2f6b45', accent: '#b08d4f', background: '#f5f8f2', surface: '#ffffff', secondary: '#e4eddd', text: '#1f3327', muted: '#5d6f60', header: '#f5f8f2', footer: '#14281c', card: '#ffffff', border: '#d5e2cc', button: '#2f6b45' }
  }),
  theme('purple-elegance', 'Purple Elegance', 'Rich violet, plum and soft silver', 'classic', {
    colors: { primary: '#7c3aed', accent: '#c4b5fd', background: '#faf7ff', surface: '#ffffff', secondary: '#f0e9ff', text: '#2e1065', muted: '#6b5a8a', header: '#faf7ff', footer: '#22103f', card: '#ffffff', border: '#e2d6fb', button: '#7c3aed' }
  }),
  theme('sunset', 'Sunset', 'Coral, amber and warm evening light', 'classic', {
    colors: { primary: '#c2410c', accent: '#f59e0b', background: '#fff8f1', surface: '#ffffff', secondary: '#ffe6d5', text: '#431407', muted: '#8a5a44', header: '#fff8f1', footer: '#2a1006', card: '#ffffff', border: '#f7d9c4', button: '#c2410c' }
  }),
  theme('minimal-white', 'Minimal White', 'Sharp black on white, no decoration', 'light', {
    colors: { primary: '#111111', accent: '#6b7280', background: '#ffffff', surface: '#ffffff', secondary: '#f4f4f4', text: '#111111', muted: '#6b7280', header: '#ffffff', footer: '#0a0a0a', card: '#ffffff', border: '#e5e5e5', button: '#111111' },
    fonts: { heading: 'DM Sans', body: 'DM Sans' },
    radius: 6,
    shadow: 'none',
    header: 'solid',
    footer: 'minimal',
    card: 'flat'
  }),
  theme('warm-beige', 'Warm Beige', 'Soft sand, linen and quiet comfort', 'light', {
    colors: { primary: '#8a6a45', accent: '#c2a07a', background: '#fbf6ee', surface: '#fffaf3', secondary: '#f2e6d6', text: '#3a2f26', muted: '#7a6a5a', header: '#fbf6ee', footer: '#2a2118', card: '#fffaf3', border: '#e7d8c3', button: '#8a6a45' },
    radius: 22
  }),
  theme('christmas', 'Christmas', 'Evergreen, holly red and warm gold', 'seasonal', {
    colors: { primary: '#b91c1c', accent: '#eab308', background: '#f6fbf6', surface: '#ffffff', secondary: '#e6f3e8', text: '#14281c', muted: '#5a6b5d', header: '#0f3d26', footer: '#0a2a19', card: '#ffffff', border: '#cfe4d4', button: '#b91c1c' },
    fonts: { heading: 'Cinzel', body: 'Inter' }
  }, { season: 'Christmas' }),
  theme('easter', 'Easter', 'Lilac, blossom and morning light', 'seasonal', {
    colors: { primary: '#8b5cf6', accent: '#f472b6', background: '#fdf9ff', surface: '#ffffff', secondary: '#f3e8ff', text: '#2e1065', muted: '#6b5a8a', header: '#fdf9ff', footer: '#2b1a45', card: '#ffffff', border: '#ebdcfb', button: '#8b5cf6' },
    fonts: { heading: 'Playfair Display', body: 'Nunito Sans' }
  }, { season: 'Easter' }),
  theme('modern-glass', 'Modern Glass', 'Frosted panels over a deep gradient', 'dark', {
    colors: { primary: '#93c5fd', accent: '#f9a8d4', background: '#0a1020', surface: '#141b2e', secondary: '#1b2438', text: '#eef2fb', muted: '#a6b2c9', header: '#0a1020', footer: '#070b15', card: '#151d31', border: '#2b3a5a', button: '#6366f1' },
    fonts: { heading: 'Montserrat', body: 'DM Sans' },
    radius: 26,
    card: 'glass',
    header: 'glass',
    shadow: 'strong'
  })
];

export const SEASONAL_THEMES = [
  theme('new-year', 'New Year', 'Midnight sky, silver and sparkle', 'seasonal', {
    colors: { primary: '#c7d2fe', accent: '#e0e7ff', background: '#080b18', surface: '#101728', secondary: '#171f36', text: '#f4f6ff', muted: '#a4aecb', header: '#080b18', footer: '#05070f', card: '#101728', border: '#273253', button: '#818cf8' },
    fonts: { heading: 'Cinzel', body: 'Inter' },
    shadow: 'strong'
  }, { season: 'New Year' }),
  theme('thanksgiving', 'Thanksgiving', 'Harvest orange, wheat and deep brown', 'seasonal', {
    colors: { primary: '#b45309', accent: '#d97706', background: '#fffaf0', surface: '#ffffff', secondary: '#fdebd0', text: '#3d2408', muted: '#7c5a37', header: '#fffaf0', footer: '#2a1607', card: '#ffffff', border: '#f0dcc0', button: '#b45309' },
    fonts: { heading: 'Lora', body: 'Source Sans 3' }
  }, { season: 'Thanksgiving' }),
  theme('harvest', 'Harvest Festival', 'Golden fields and earthy green', 'seasonal', {
    colors: { primary: '#4d7c0f', accent: '#ca8a04', background: '#faf9ef', surface: '#ffffff', secondary: '#eef3d8', text: '#26310d', muted: '#5f6c46', header: '#faf9ef', footer: '#1c2a0c', card: '#ffffff', border: '#dde6c2', button: '#4d7c0f' },
    fonts: { heading: 'Lora', body: 'Inter' }
  }, { season: 'Harvest Festival' }),
  theme('church-events', 'Special Church Events', 'Bold crimson with ceremonial gold', 'seasonal', {
    colors: { primary: '#9f1239', accent: '#d4af37', background: '#fff8f9', surface: '#ffffff', secondary: '#ffe4e6', text: '#3f0d1c', muted: '#7f5a63', header: '#fff8f9', footer: '#2a0610', card: '#ffffff', border: '#f6d5da', button: '#9f1239' },
    fonts: { heading: 'Cinzel', body: 'Inter' }
  }, { season: 'Special Church Events' })
];

export const ALL_BUILTIN_THEMES = [...BUILTIN_THEMES, ...SEASONAL_THEMES];

export const FONT_OPTIONS = [
  'Cormorant Garamond', 'Playfair Display', 'Cinzel', 'Lora', 'Libre Baskerville',
  'Montserrat', 'DM Sans', 'Inter', 'Nunito Sans', 'Source Sans 3', 'Poppins', 'Raleway', 'Merriweather'
];

export const CATEGORIES = [
  { id: 'all', label: 'All themes' },
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
  { id: 'classic', label: 'Classic' },
  { id: 'seasonal', label: 'Seasonal' }
];

export const findBuiltin = (slug) => ALL_BUILTIN_THEMES.find((t) => t.slug === slug) || null;
