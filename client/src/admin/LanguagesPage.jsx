import { useEffect, useMemo, useState } from 'react';
import Icon from '../components/Icon';
import { Spinner } from '../components/ui';
import { useToast } from '../store/toast';
import { api } from '../lib/api';
import en from '../i18n/messages/en';

/**
 * Admin language management.
 *
 * - Enable or disable Telugu and Hindi (English is the fallback and stays on).
 * - Edit any interface string for a language. Empty fields keep the built-in
 *   text, so a half-finished translation never shows blank labels.
 */
const LANGS = [
  { code: 'en', label: 'English' },
  { code: 'te', label: 'తెలుగు (Telugu)' },
  { code: 'hi', label: 'हिन्दी (Hindi)' }
];

const KEYS = Object.keys(en);

export default function LanguagesPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [enabled, setEnabled] = useState(['en', 'te', 'hi']);
  const [translations, setTranslations] = useState({});
  const [active, setActive] = useState('te');
  const [search, setSearch] = useState('');
  const push = useToast((s) => s.push);

  useEffect(() => {
    api.get('/admin/settings').then((settings) => {
      const list = Array.isArray(settings?.languages?.enabled) && settings.languages.enabled.length
        ? settings.languages.enabled
        : ['en', 'te', 'hi'];
      setEnabled(list.includes('en') ? list : ['en', ...list]);
      setTranslations(settings?.translations && typeof settings.translations === 'object' ? settings.translations : {});
    }).catch((err) => push(err.message, 'error')).finally(() => setLoading(false));
  }, [push]);

  const rows = useMemo(() => {
    const needle = search.trim().toLowerCase();
    if (!needle) return KEYS;
    return KEYS.filter((key) => key.toLowerCase().includes(needle) || String(en[key]).toLowerCase().includes(needle) || String(translations?.[active]?.[key] || '').toLowerCase().includes(needle));
  }, [search, translations, active]);

  const toggle = (code) => {
    if (code === 'en') return;
    setEnabled((list) => (list.includes(code) ? list.filter((c) => c !== code) : [...list, code]));
  };

  const setValue = (key, value) => {
    setTranslations((all) => {
      const table = { ...(all[active] || {}) };
      if (value.trim()) table[key] = value;
      else delete table[key];
      return { ...all, [active]: table };
    });
  };

  const save = async () => {
    setSaving(true);
    try {
      await api.put('/admin/settings', { languages: { enabled: enabled.includes('en') ? enabled : ['en', ...enabled], default: 'en' }, translations });
      push('admin.saved');
    } catch (err) { push(err.message, 'error'); } finally { setSaving(false); }
  };

  if (loading) return <div className="flex h-60 items-center justify-center"><Spinner size={26} /></div>;

  const filled = Object.keys(translations?.[active] || {}).length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold text-slate-900 dark:text-white">Language settings</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Enable website languages and edit any visible interface string. English is the fallback and cannot be disabled.</p>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-[#151d2e]">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Enabled languages</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {LANGS.map((lang) => {
            const on = enabled.includes(lang.code);
            return (
              <label key={lang.code} className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${on ? 'border-amber-400 bg-amber-50 dark:bg-amber-400/10' : 'border-slate-200 dark:border-white/10'} ${lang.code === 'en' ? 'opacity-70' : 'cursor-pointer'}`}>
                <span className="font-medium text-slate-800 dark:text-slate-100">{lang.label}</span>
                <input type="checkbox" checked={on} disabled={lang.code === 'en'} onChange={() => toggle(lang.code)} className="h-4 w-4 accent-amber-500" />
              </label>
            );
          })}
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-[#151d2e]">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Edit translations</h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Leave a field empty to keep the built-in text. {filled} custom string(s) for this language.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-lg border border-slate-200 p-1 dark:border-white/10">
              {LANGS.filter((l) => l.code !== 'en').map((lang) => (
                <button key={lang.code} type="button" onClick={() => setActive(lang.code)} className={`rounded-md px-3 py-1.5 text-xs font-semibold ${active === lang.code ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900' : 'text-slate-500'}`}>{lang.label}</button>
              ))}
            </div>
            <div className="relative">
              <Icon name="Search" size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search text…" className="admin-input !pl-9 sm:w-56" />
            </div>
          </div>
        </div>

        <div className="mt-5 max-h-[60vh] space-y-4 overflow-y-auto pr-1">
          {rows.map((key) => (
            <div key={key} className={`grid gap-2 rounded-xl border p-3 sm:grid-cols-2 ${enabled.includes(active) ? 'border-slate-200 dark:border-white/10' : 'border-slate-200 bg-slate-50 opacity-60 dark:border-white/10 dark:bg-white/5'}`}>
              <div>
                <p className="font-mono text-[0.65rem] text-slate-400">{key}</p>
                <p className="mt-1 text-sm text-slate-700 dark:text-slate-200">{en[key]}</p>
              </div>
              <input
                value={translations?.[active]?.[key] || ''}
                onChange={(e) => setValue(key, e.target.value)}
                placeholder={en[key]}
                lang={active}
                className="admin-input"
              />
            </div>
          ))}
          {!rows.length && <p className="py-10 text-center text-sm text-slate-500">No text matches your search.</p>}
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={save} disabled={saving} className="btn btn-primary">
            {saving ? <Spinner size={16} /> : <><Icon name="Check" size={16} /> Save translations</>}
          </button>
        </div>
      </section>
    </div>
  );
}
