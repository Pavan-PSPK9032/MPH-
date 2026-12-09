import { createContext, useContext, useEffect, useMemo, useState, useCallback } from 'react';
import { api } from '../lib/api';
import { applyTokens, tokensFromSiteTheme } from '../lib/theme';
import { useTheme } from '../store/theme';

const SiteContext = createContext(null);

function applyTheme(theme) {
  if (!theme) return;
  const tokens = tokensFromSiteTheme(theme);
  useTheme.getState().setSiteTokens(tokens);
  if (!useTheme.getState().active) applyTokens(tokens);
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
