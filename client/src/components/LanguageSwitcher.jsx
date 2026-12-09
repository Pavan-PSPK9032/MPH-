import { useEffect, useRef, useState } from 'react';
import Icon from './Icon';
import { useI18n } from '../i18n';

/**
 * Globe button with the enabled languages. The page does not reload: the
 * provider swaps the strings in place.
 */
export default function LanguageSwitcher({ compact = false, align = 'right' }) {
  const { lang, languages, setLang, t } = useI18n();
  const [open, setOpen] = useState(false);
  const box = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (event) => { if (box.current && !box.current.contains(event.target)) setOpen(false); };
    const onKey = (event) => { if (event.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);

  const current = languages.find((l) => l.code === lang) || languages[0];

  return (
    <div className="relative" ref={box}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={t('nav.language')}
        title={t('nav.language')}
        className={`inline-flex items-center gap-1.5 rounded-full p-2.5 text-muted transition hover:bg-[color-mix(in_srgb,var(--primary)_10%,transparent)] hover:text-primary ${open ? 'text-primary' : ''}`}
      >
        <Icon name="Globe" size={19} />
        {!compact && <span className="text-[0.72rem] font-semibold uppercase tracking-wider">{current?.code}</span>}
      </button>
      {open && (
        <ul
          role="listbox"
          aria-label={t('nav.language')}
          className={`absolute z-[160] mt-2 w-44 overflow-hidden rounded-xl border border-[color-mix(in_srgb,var(--muted)_18%,transparent)] bg-surface p-1 shadow-2xl ${align === 'left' ? 'left-0' : 'right-0'}`}
        >
          {languages.map((item) => (
            <li key={item.code}>
              <button
                type="button"
                role="option"
                aria-selected={item.code === lang}
                onClick={() => { setLang(item.code); setOpen(false); }}
                className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition ${item.code === lang ? 'bg-[color-mix(in_srgb,var(--primary)_12%,transparent)] font-semibold text-primary' : 'hover:bg-[color-mix(in_srgb,var(--primary)_7%,transparent)]'}`}
              >
                <span>{item.native}</span>
                {item.code === lang && <Icon name="Check" size={15} />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
