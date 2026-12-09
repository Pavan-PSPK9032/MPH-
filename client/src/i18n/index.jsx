import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../lib/api';
import { useMember } from '../store/member';
import en from './messages/en';
import te from './messages/te';
import hi from './messages/hi';

/**
 * One translation system for the whole website.
 *
 * - English is the default and the fallback for every missing key.
 * - The choice is saved in localStorage for guests and in the member account
 *   for signed-in users. After sign-in the account value wins.
 * - Admin overrides come from GET /public/languages and replace the built-in
 *   text without a rebuild.
 */

export const LANGUAGES = [
  { code: 'en', label: 'English', native: 'English' },
  { code: 'te', label: 'Telugu', native: 'తెలుగు' },
  { code: 'hi', label: 'Hindi', native: 'हिन्दी' }
];

export const DEFAULT_LANGUAGE = 'en';
const BASE = { en, te, hi };
const STORAGE_KEY = 'mph_language';
const LOCALES = { en: 'en-US', te: 'te-IN', hi: 'hi-IN' };

const isLang = (code) => Object.prototype.hasOwnProperty.call(BASE, code);

const readStored = () => {
  try { return localStorage.getItem(STORAGE_KEY) || ''; } catch { return ''; }
};

const readUrl = () => {
  try { return new URLSearchParams(window.location.search).get('lang') || ''; } catch { return ''; }
};

export const localeFor = (code) => LOCALES[code] || LOCALES.en;

function translate(lang, overrides, key, vars) {
  const table = BASE[lang] || BASE.en;
  const value = overrides?.[lang]?.[key] || table[key] || BASE.en[key] || key;
  if (!vars) return value;
  return String(value).replace(/\{(\w+)\}/g, (match, name) => (vars[name] === undefined ? match : String(vars[name])));
}

const I18nContext = createContext(null);

export function I18nProvider({ children }) {
  const [lang, setLangState] = useState(() => {
    const candidate = readUrl() || readStored();
    return isLang(candidate) ? candidate : DEFAULT_LANGUAGE;
  });
  const [enabled, setEnabled] = useState(LANGUAGES.map((l) => l.code));
  const [overrides, setOverrides] = useState({});
  const member = useMember((s) => s.member);
  const token = useMember((s) => s.token);
  const synced = useRef('');

  // Enabled languages and admin text overrides.
  useEffect(() => {
    api.get('/public/languages')
      .then((data) => {
        if (Array.isArray(data?.enabled) && data.enabled.length) {
          const list = data.enabled.filter(isLang);
          if (list.length) setEnabled(list.includes(DEFAULT_LANGUAGE) ? list : [DEFAULT_LANGUAGE, ...list]);
        }
        if (data?.translations && typeof data.translations === 'object') setOverrides(data.translations);
      })
      .catch(() => { /* built-in text is enough when the API is offline */ });
  }, []);

  // A signed-in member carries their language to every device.
  useEffect(() => {
    const saved = member?.preferences?.language;
    if (saved && isLang(saved) && saved !== synced.current) {
      synced.current = saved;
      setLangState(saved);
    }
  }, [member]);

  // Keep <html lang>, the document title, hreflang links and the URL in sync.
  useEffect(() => {
    const root = document.documentElement;
    root.lang = lang;
    root.dataset.lang = lang;
    try { localStorage.setItem(STORAGE_KEY, lang); } catch { /* private mode */ }

    document.title = translate(lang, overrides, 'seo.title');
    const desc = document.querySelector('meta[name="description"]');
    if (desc) desc.content = translate(lang, overrides, 'seo.description');

    document.querySelectorAll('link[data-hreflang]').forEach((node) => node.remove());
    const base = `${window.location.origin}${window.location.pathname}`;
    LANGUAGES.forEach(({ code }) => {
      const link = document.createElement('link');
      link.rel = 'alternate';
      link.hreflang = code;
      link.href = code === DEFAULT_LANGUAGE ? base : `${base}?lang=${code}`;
      link.dataset.hreflang = 'true';
      document.head.appendChild(link);
    });
    const fallback = document.createElement('link');
    fallback.rel = 'alternate';
    fallback.hreflang = 'x-default';
    fallback.href = base;
    fallback.dataset.hreflang = 'true';
    document.head.appendChild(fallback);
  }, [lang, overrides]);

  const setLang = useCallback((code) => {
    if (!isLang(code) || !enabled.includes(code)) return;
    setLangState(code);
    try {
      const url = new URL(window.location.href);
      if (code === DEFAULT_LANGUAGE) url.searchParams.delete('lang');
      else url.searchParams.set('lang', code);
      window.history.replaceState({}, '', url);
    } catch { /* ignore */ }
    if (token) api.patch('/member/preferences', { language: code }).catch(() => {});
  }, [enabled, token]);

  const t = useCallback((key, vars) => translate(lang, overrides, key, vars), [lang, overrides]);

  const value = useMemo(() => ({
    lang,
    language: lang,
    locale: localeFor(lang),
    languages: LANGUAGES.filter((l) => enabled.includes(l.code)),
    setLang,
    t
  }), [lang, enabled, setLang, t]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export const useI18n = () => useContext(I18nContext) || {
  lang: DEFAULT_LANGUAGE,
  language: DEFAULT_LANGUAGE,
  locale: LOCALES.en,
  languages: LANGUAGES,
  setLang: () => {},
  t: (key) => BASE.en[key] || key
};
