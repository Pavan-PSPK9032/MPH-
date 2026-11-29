import { createContext, useContext, useEffect, useMemo, useState, useCallback } from 'react';
import { api } from '../lib/api';

const SiteContext = createContext(null);

function applyTheme(theme) {
  if (!theme) return;
  const root = document.documentElement;
  const map = { background: 'bg', text: 'text' };
  Object.entries(theme.colors || {}).forEach(([key, value]) => {
    if (value) root.style.setProperty(`--${map[key] || key}`, value);
  });
  if (theme.fonts?.heading) root.style.setProperty('--font-heading', `'${theme.fonts.heading}', Georgia, serif`);
  if (theme.fonts?.body) root.style.setProperty('--font-body', `'${theme.fonts.body}', system-ui, sans-serif`);
  if (theme.style?.radius) root.style.setProperty('--radius', `${theme.style.radius}px`);
  if (theme.style?.mode) root.dataset.baseMode = theme.style.mode;
}

export function SiteProvider({ children }) {
  const [site, setSite] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [mode, setMode] = useState(() => localStorage.getItem('gcc_mode') || '');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.get('/public/site');
      setSite(data);
      setError('');
      applyTheme(data.theme);
      document.title = data.settings?.siteTitle || data.settings?.churchName || 'Church';
      const desc = document.querySelector('meta[name="description"]');
      if (desc) desc.content = data.settings?.description || '';
      const icon = document.querySelector('link[rel="icon"]');
      if (icon && data.settings?.favicon) icon.href = data.settings.favicon;
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (mode) document.documentElement.dataset.userMode = mode;
    else delete document.documentElement.dataset.userMode;
    localStorage.setItem('gcc_mode', mode);
  }, [mode]);

  const toggleMode = useCallback(() => {
    setMode((current) => {
      const base = site?.theme?.style?.mode === 'dark' ? 'dark' : 'light';
      return current ? '' : base === 'dark' ? 'light' : 'dark';
    });
  }, [site]);

  const value = useMemo(() => ({
    site, loading, error, reload: load, mode, toggleMode,
    settings: site?.settings || {}, theme: site?.theme || null,
    sections: site?.sections || [], socialLinks: site?.socialLinks || [],
    menuPages: site?.menuPages || [], dailyVerse: site?.dailyVerse || null
  }), [site, loading, error, load, mode, toggleMode]);

  return <SiteContext.Provider value={value}>{children}</SiteContext.Provider>;
}

export const useSite = () => useContext(SiteContext);
