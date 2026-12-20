import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Icon from '../components/Icon';
import { EmptyState, Modal, Reveal, Spinner } from '../components/ui';
import { useI18n } from '../i18n';
import { api } from '../lib/api';
import { useMember } from '../store/member';
import { useToast } from '../store/toast';

const LANG_LABEL = { en: 'English', te: 'తెలుగు', hi: 'हिन्दी' };
const fmtDate = (locale, value) => {
  if (!value) return '';
  try { return new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(new Date(value)); } catch { return ''; }
};
const copyText = async (text) => {
  try { await navigator.clipboard.writeText(text); return true; } catch { return false; }
};

/* ============================== Digital Bible ============================== */
export function DigitalBible() {
  const { t, lang, locale, setLang } = useI18n();
  const push = useToast((s) => s.push);
  const token = useMember((s) => s.token);
  const [params, setParams] = useSearchParams();
  const book = params.get('book') || '';
  const chapter = Math.max(1, Number(params.get('chapter') || 1));
  const targetVerse = params.get('verse') ? Number(params.get('verse')) : null;

  const [books, setBooks] = useState([]);
  const [translations, setTranslations] = useState([]);
  const [chapterData, setChapterData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [fontSize, setFontSize] = useState(() => Number(localStorage.getItem('mph_bible_font')) || 19);
  const [mode, setMode] = useState(() => localStorage.getItem('mph_bible_mode') || 'light');
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState(null);
  const [library, setLibrary] = useState(null);
  const [showLibrary, setShowLibrary] = useState(false);
  const [selected, setSelected] = useState(targetVerse || null);
  const [compare, setCompare] = useState(null);
  const [compareLoading, setCompareLoading] = useState(false);
  const [showBooks, setShowBooks] = useState(false);
  const lastReadingKey = useRef('');

  const translationCode = useMemo(() => {
    return translations.some((item) => item.code === lang) ? lang : 'en';
  }, [translations, lang]);

  const setLocation = useCallback((nextBook, nextChapter, verse = null) => {
    const next = { book: nextBook, chapter: String(nextChapter) };
    if (verse) next.verse = String(verse);
    // Keep the language in the URL so a refresh or shared link stays in that language.
    const keepLang = params.get('lang');
    if (keepLang) next.lang = keepLang;
    setParams(next, { replace: false });
  }, [setParams, params]);

  useEffect(() => {
    api.get('/public/bible/books')
      .then((res) => {
        setBooks(res.data || []);
        setTranslations(res.translations || []);
        if (!book && res.data?.length) {
          const john = res.data.find((b) => b.slug === 'john') || res.data[0];
          setLocation(john.slug, 1);
        }
      })
      .catch((err) => setError(err.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadLibrary = useCallback(() => {
    if (!token) { setLibrary(null); return; }
    api.get('/member/bible/library').then(setLibrary).catch(() => {});
  }, [token]);
  useEffect(() => { loadLibrary(); }, [loadLibrary]);

  useEffect(() => {
    if (!book || !translations.length) return undefined;
    let cancelled = false;
    setLoading(true);
    setError('');
    api.get(`/public/bible/chapter/${translationCode}/${book}/${chapter}`)
      .then((data) => {
        if (cancelled) return;
        setChapterData(data);
        setLoading(false);
        if (token) {
          const key = `${book}:${chapter}:${translationCode}`;
          if (lastReadingKey.current !== key) {
            lastReadingKey.current = key;
            api.post('/member/bible/reading', { book, chapter }).then(() => loadLibrary()).catch(() => {});
          }
        }
      })
      .catch((err) => { if (!cancelled) { setError(err.message); setLoading(false); } });
    return () => { cancelled = true; };
  }, [book, chapter, translationCode, translations.length, token, loadLibrary]);

  useEffect(() => {
    localStorage.setItem('mph_bible_font', String(fontSize));
  }, [fontSize]);
  useEffect(() => {
    localStorage.setItem('mph_bible_mode', mode);
  }, [mode]);

  const bookName = useCallback((b) => b?.names?.[lang] || b?.name || (b?.slug === book ? chapterData?.bookName : '') || '', [lang, book, chapterData]);
  const currentBook = books.find((b) => b.slug === book);
  const totalChapters = currentBook?.chapters || 0;
  const bookProgress = library?.readingProgress?.[book];
  const readChapter = typeof bookProgress === 'number' ? bookProgress : Number(bookProgress?.chapter || 0);

  const runSearch = async (e) => {
    e?.preventDefault();
    if (!query.trim()) return;
    setSearching(true);
    try {
      const res = await api.get(`/public/bible/search?q=${encodeURIComponent(query.trim())}&lang=${translationCode}&limit=40`);
      setResults(res);
    } catch (err) { push(err.message, 'error'); setResults(null); }
    finally { setSearching(false); }
  };

  const openVerse = (v) => {
    setSelected(v);
    setCompare(null);
    if (v.book && v.chapter) {
      setLocation(v.book, v.chapter, v.verse);
      setSearchOpen(false);
    }
  };

  const loadCompare = async (verse) => {
    setSelected(verse);
    setCompareLoading(true);
    try {
      const res = await api.get(`/public/bible/compare?book=${book}&chapter=${chapter}&verse=${verse}&langs=en,te,hi`);
      setCompare(res);
    } catch (err) { push(err.message, 'error'); }
    finally { setCompareLoading(false); }
  };

  const toggleFavourite = async (verse) => {
    if (!token) { push(t('bible.memberOnly'), 'error'); return; }
    const reference = `${book}:${chapter}:${verse}`;
    try {
      const res = await api.post('/member/bible/favourite', { reference });
      setLibrary((lib) => ({ ...(lib || {}), favouriteVerses: res.favouriteVerses }));
      push(res.favourite ? t('bible.favourited') : t('bible.favourite'));
    } catch (err) { push(err.message, 'error'); }
  };

  const verseText = (verse) => chapterData?.verses?.find((v) => v.number === verse)?.text || '';
  const referenceOf = (verse) => `${chapterData?.bookName || bookName(currentBook) || book} ${chapter}:${verse}`;
  const isFav = (verse) => (library?.favouriteVerses || []).includes(`${book}:${chapter}:${verse}`);

  const shareVerse = async (verse) => {
    const text = `“${verseText(verse)}” — ${referenceOf(verse)}`;
    const url = `${window.location.origin}/digital-bible?book=${book}&chapter=${chapter}&verse=${verse}`;
    try {
      if (navigator.share) { await navigator.share({ title: referenceOf(verse), text, url }); return; }
      if (await copyText(`${text}\n${url}`)) push(t('bible.copied'));
    } catch { /* user cancelled share */ }
  };

  const modeClass = mode === 'dark' ? 'bg-[#131722] text-slate-100 border-white/10' : mode === 'sepia' ? 'bg-[#f6ecd7] text-[#3a2f22] border-[#e2d3b4]' : 'bg-surface text-ink';

  return (
    <div className="min-h-screen bg-canvas pb-16 pt-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <span className="eyebrow">{t('bible.title')}</span>
            <h1 className="mt-2 font-display text-4xl sm:text-5xl">{t('bible.title')}</h1>
            <p className="mt-2 max-w-2xl text-sm text-muted">{t('bible.subtitle')}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => setSearchOpen((v) => !v)} className="btn btn-outline !px-4 !py-2.5 text-sm"><Icon name="Search" size={16} /> {t('bible.search')}</button>
            <button onClick={() => setShowBooks((v) => !v)} className="btn btn-ghost !px-4 !py-2.5 text-sm xl:hidden"><Icon name="BookOpen" size={16} /> {t('bible.books')}</button>
            <button onClick={() => setShowLibrary((v) => !v)} className="btn btn-ghost !px-4 !py-2.5 text-sm"><Icon name="Bookmark" size={16} /> {t('bible.library')}</button>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-2">
          <span className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-xs font-semibold text-white"><Icon name="BookOpen" size={14} /> Read Bible</span>
          <Link to="/#daily-verse" className="inline-flex items-center gap-2 rounded-full border border-[color-mix(in_srgb,var(--muted)_25%,transparent)] px-4 py-2 text-xs font-semibold text-muted transition hover:border-primary/40 hover:text-primary"><Icon name="Sun" size={14} /> Daily Bible Verse</Link>
          <Link to="/verse-studio" className="inline-flex items-center gap-2 rounded-full border border-[color-mix(in_srgb,var(--muted)_25%,transparent)] px-4 py-2 text-xs font-semibold text-muted transition hover:border-primary/40 hover:text-primary"><Icon name="Image" size={14} /> Bible Verse Poster Studio</Link>
        </div>

        {/* Toolbar */}
        <div className="card mt-6 flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-full bg-[color-mix(in_srgb,var(--muted)_10%,transparent)] p-0.5" role="group" aria-label={t('nav.language')}>
              {translations.map((tr) => (
                <button key={tr.code} onClick={() => setLang(tr.code)} className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${translationCode === tr.code ? 'bg-primary text-white' : 'text-muted hover:text-ink'}`}>{LANG_LABEL[tr.code] || tr.language}</button>
              ))}
            </div>
            <label className="flex items-center gap-2 text-xs font-semibold text-muted">
              <span>{t('bible.book')}</span>
              <select value={book} onChange={(e) => setLocation(e.target.value, 1)} className="admin-input !w-auto !py-2 !text-sm" aria-label={t('bible.book')}>
                {!book && <option value="">{t('bible.selectBook')}</option>}
                {['old', 'new'].map((testament) => (
                  <optgroup key={testament} label={testament === 'old' ? t('bible.oldTestament') : t('bible.newTestament')}>
                    {books.filter((b) => b.testament === testament).map((b) => <option key={b.slug} value={b.slug}>{bookName(b)} ({b.chapters})</option>)}
                  </optgroup>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-2 text-xs font-semibold text-muted">
              <span>{t('bible.chapter')}</span>
              <select value={chapter} onChange={(e) => setLocation(book, Number(e.target.value))} className="admin-input !w-auto !py-2 !text-sm" aria-label={t('bible.chapter')} disabled={!totalChapters}>
                {totalChapters ? Array.from({ length: totalChapters }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}</option>) : <option value={chapter}>{chapter}</option>}
              </select>
            </label>
            <div className="flex gap-1">
              <button disabled={chapter <= 1} onClick={() => setLocation(book, chapter - 1)} className="rounded-lg border border-[color-mix(in_srgb,var(--muted)_25%,transparent)] p-2 text-muted transition hover:text-primary disabled:opacity-40" title={t('bible.previous')} aria-label={t('bible.previous')}><Icon name="ChevronLeft" size={16} /></button>
              <button disabled={!totalChapters || chapter >= totalChapters} onClick={() => setLocation(book, chapter + 1)} className="rounded-lg border border-[color-mix(in_srgb,var(--muted)_25%,transparent)] p-2 text-muted transition hover:text-primary disabled:opacity-40" title={t('bible.next')} aria-label={t('bible.next')}><Icon name="ChevronRight" size={16} /></button>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button onClick={() => setFontSize((s) => Math.max(15, s - 1))} className="rounded-lg border border-[color-mix(in_srgb,var(--muted)_25%,transparent)] px-3 py-1.5 text-xs font-bold text-muted hover:text-primary" title={t('bible.fontSmaller')} aria-label={t('bible.fontSmaller')}>A−</button>
            <button onClick={() => setFontSize((s) => Math.min(30, s + 1))} className="rounded-lg border border-[color-mix(in_srgb,var(--muted)_25%,transparent)] px-3 py-1.5 text-sm font-bold text-muted hover:text-primary" title={t('bible.fontLarger')} aria-label={t('bible.fontLarger')}>A+</button>
            <button onClick={() => setMode(mode === 'light' ? 'sepia' : mode === 'sepia' ? 'dark' : 'light')} className="rounded-lg border border-[color-mix(in_srgb,var(--muted)_25%,transparent)] px-3 py-1.5 text-xs font-medium text-muted hover:text-primary" title={t('bible.readingMode')}><Icon name={mode === 'dark' ? 'Moon' : mode === 'sepia' ? 'Sun' : 'BookOpen'} size={14} className="mr-1 inline" />{t('bible.readingMode')}</button>
          </div>
        </div>

        {/* Search panel */}
        {searchOpen && (
          <form onSubmit={runSearch} className="card mt-4 p-4">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Icon name="Search" size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
                <input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('bible.searchPlaceholder')} className="admin-input !pl-10" aria-label={t('bible.search')} />
              </div>
              <button disabled={searching || !query.trim()} className="btn btn-primary !px-5 !py-2.5 text-sm">{searching ? <Spinner size={15} /> : t('bible.search')}</button>
            </div>
            {!results && !searching && <p className="mt-3 text-xs text-muted">{t('bible.searchHint')}</p>}
            {results && (
              <div className="mt-4 max-h-80 space-y-2 overflow-y-auto pr-1">
                {results.results.length ? results.results.map((r, i) => (
                  <button key={`${r.book}-${r.chapter}-${r.verse}-${i}`} onClick={() => openVerse(r)} className="block w-full rounded-xl border border-[color-mix(in_srgb,var(--muted)_15%,transparent)] p-3 text-left transition hover:border-primary/40">
                    <span className="text-xs font-bold text-primary">{r.reference}</span>
                    <span className="mt-1 block text-sm text-muted">{r.text}</span>
                  </button>
                )) : <p className="py-4 text-center text-sm text-muted">{t('bible.searchEmpty')}</p>}
                {results.results.length > 0 && <p className="pt-1 text-[0.68rem] text-muted">{results.license}</p>}
              </div>
            )}
          </form>
        )}

        {showBooks && (
          <div className="card mt-4 p-4 xl:hidden">
            {['old', 'new'].map((testament) => (
              <div key={testament} className="mb-4 last:mb-0">
                <p className="mb-2 text-xs font-bold uppercase tracking-widest text-muted">{testament === 'old' ? t('bible.oldTestament') : t('bible.newTestament')}</p>
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                  {books.filter((b) => b.testament === testament).map((b) => (
                    <button key={b.slug} onClick={() => { setLocation(b.slug, 1); setShowBooks(false); }} className={`rounded-lg px-2.5 py-2 text-left text-xs font-medium transition ${b.slug === book ? 'bg-primary text-white' : 'bg-[color-mix(in_srgb,var(--muted)_10%,transparent)] text-muted hover:text-ink'}`}>{bookName(b)}</button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {showLibrary && (
          <div className="card mt-4 p-5">
            <div className="flex items-center justify-between"><h2 className="font-display text-2xl">{t('bible.library')}</h2><button onClick={() => setShowLibrary(false)} className="text-muted hover:text-ink" aria-label={t('common.close')}><Icon name="X" size={18} /></button></div>
            {!token ? (
              <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-muted">{t('bible.signIn')}</p>
                <Link to="/member" className="btn btn-outline !px-4 !py-2 text-xs">{t('nav.member')}</Link>
              </div>
            ) : (
              <div className="mt-4 grid gap-6 md:grid-cols-3">
                <div>
                  <p className="mb-2 text-xs font-bold uppercase tracking-widest text-muted">{t('bible.favourites')}</p>
                  {(library?.favouriteVerses || []).length ? (
                    <ul className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
                      {library.favouriteVerses.map((ref) => {
                        const [b, c, v] = ref.split(':');
                        return <li key={ref}><button onClick={() => { setLocation(b, Number(c), Number(v)); setShowLibrary(false); }} className="w-full rounded-lg px-2.5 py-2 text-left text-xs font-medium text-primary hover:bg-primary/10">{b.replace(/-/g, ' ')} {c}:{v}</button></li>;
                      })}
                    </ul>
                  ) : <p className="text-xs text-muted">{t('bible.noFavourites')}</p>}
                </div>
                <div>
                  <p className="mb-2 text-xs font-bold uppercase tracking-widest text-muted">{t('bible.history')}</p>
                  {(library?.readingHistory || []).length ? (
                    <ul className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
                      {library.readingHistory.slice(0, 12).map((h, i) => (
                        <li key={i}><button onClick={() => { setLocation(h.book, h.chapter, h.verse || null); setShowLibrary(false); }} className="w-full rounded-lg px-2.5 py-2 text-left text-xs hover:bg-primary/10"><span className="font-medium capitalize">{h.book.replace(/-/g, ' ')}</span> {h.chapter}{h.verse ? `:${h.verse}` : ''}</button></li>
                      ))}
                    </ul>
                  ) : <p className="text-xs text-muted">—</p>}
                </div>
                <div>
                  <p className="mb-2 text-xs font-bold uppercase tracking-widest text-muted">{t('bible.progress')}</p>
                  {Object.keys(library?.readingProgress || {}).length ? (
                    <ul className="max-h-56 space-y-2 overflow-y-auto pr-1">
                      {Object.entries(library.readingProgress).slice(0, 12).map(([b, p]) => {
                        const reached = typeof p === 'number' ? p : Number(p?.chapter || 0);
                        const total = books.find((x) => x.slug === b)?.chapters || 0;
                        return <li key={b}><button onClick={() => { setLocation(b, reached || 1); setShowLibrary(false); }} className="w-full text-left"><span className="text-xs font-medium capitalize">{b.replace(/-/g, ' ')}</span><span className="ml-2 text-[0.68rem] text-muted">{reached}{total ? ` / ${total}` : ''}</span></button></li>;
                      })}
                    </ul>
                  ) : <p className="text-xs text-muted">—</p>}
                </div>
              </div>
            )}
          </div>
        )}

        <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_340px]">
          <div>
            {/* Reading card */}
            <div className={`rounded-[var(--radius)] border p-5 shadow-sm sm:p-8 ${modeClass}`}>
              <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-[0.65rem] font-bold uppercase tracking-[0.2em] text-primary">{chapterData?.translation ? `${LANG_LABEL[chapterData.translation] || chapterData.translation} · ${chapterData.bookName || bookName(currentBook)} ${chapter}` : t('bible.title')}</p>
                  <h2 className="font-display text-2xl sm:text-3xl">{chapterData?.bookName || bookName(currentBook)} {chapter}</h2>
                </div>
                {token && readChapter > 0 && totalChapters > 0 && (
                  <span className="rounded-full bg-primary/10 px-3 py-1 text-[0.68rem] font-semibold text-primary">{readChapter}/{totalChapters}</span>
                )}
              </div>
              {loading ? (
                <div className="flex min-h-[40vh] items-center justify-center"><Spinner size={28} /></div>
              ) : error ? (
                <EmptyState title={t('bible.error')} message={error} icon="BookOpen" />
              ) : chapterData?.verses?.length ? (
                <div style={{ fontSize: `${fontSize}px`, lineHeight: 1.85 }} className="space-y-2">
                  {chapterData.verses.map((v) => {
                    const active = selected === v.number;
                    return (
                      <div key={v.number} id={`verse-${v.number}`} className={`group rounded-lg px-2 py-1 transition ${active ? 'bg-primary/10 ring-1 ring-primary/30' : 'hover:bg-black/[0.03]'}`}>
                        <p>
                          <button onClick={() => { setSelected(v.number); setCompare(null); setLocation(book, chapter, v.number); }} className="mr-2 align-top text-[0.62em] font-bold text-primary" aria-label={`${t('bible.verse')} ${v.number}`}>{v.number}</button>
                          <span>{v.text}</span>
                        </p>
                        {active && (
                          <div className="mt-2 flex flex-wrap gap-1.5 text-[0.72rem]">
                            <button onClick={() => toggleFavourite(v.number)} className={`rounded-full border px-3 py-1 font-medium transition ${isFav(v.number) ? 'border-primary bg-primary text-white' : 'border-[color-mix(in_srgb,var(--muted)_30%,transparent)] text-muted hover:text-primary'}`}><Icon name="Heart" size={12} className="mr-1 inline" />{t('bible.favourite')}</button>
                            <button onClick={async () => { if (await copyText(`“${v.text}” — ${referenceOf(v.number)}`)) push(t('bible.copied')); }} className="rounded-full border border-[color-mix(in_srgb,var(--muted)_30%,transparent)] px-3 py-1 font-medium text-muted hover:text-primary"><Icon name="Copy" size={12} className="mr-1 inline" />{t('bible.copy')}</button>
                            <button onClick={() => shareVerse(v.number)} className="rounded-full border border-[color-mix(in_srgb,var(--muted)_30%,transparent)] px-3 py-1 font-medium text-muted hover:text-primary"><Icon name="Share2" size={12} className="mr-1 inline" />{t('bible.share')}</button>
                            <button onClick={() => loadCompare(v.number)} className="rounded-full border border-primary px-3 py-1 font-medium text-primary hover:bg-primary hover:text-white"><Icon name="Globe" size={12} className="mr-1 inline" />{t('bible.compare')}</button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <EmptyState title={t('bible.error')} message={t('bible.selectBook')} icon="BookOpen" />
              )}
              <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-[color-mix(in_srgb,var(--muted)_18%,transparent)] pt-5">
                <button disabled={chapter <= 1} onClick={() => setLocation(book, chapter - 1)} className="btn btn-ghost !px-4 !py-2 text-xs disabled:opacity-40"><Icon name="ChevronLeft" size={15} /> {t('bible.previous')}</button>
                <button disabled={!totalChapters || chapter >= totalChapters} onClick={() => setLocation(book, chapter + 1)} className="btn btn-primary !px-4 !py-2 text-xs disabled:opacity-40">{t('bible.next')} <Icon name="ChevronRight" size={15} /></button>
              </div>
              {chapterData?.copyright && <p className="mt-4 text-[0.68rem] leading-relaxed opacity-65">{chapterData.copyright}</p>}
            </div>
          </div>

          {/* Side panel: compare / progress */}
          <aside className="space-y-4">
            <div className="card p-5">
              <h3 className="font-display text-xl">{t('bible.compare')}</h3>
              <p className="mt-1 text-xs text-muted">{t('bible.compareHint')}</p>
              {compareLoading && <div className="mt-4 flex justify-center"><Spinner size={22} /></div>}
              {compare && !compareLoading && (
                <div className="mt-4 space-y-4">
                  <p className="text-sm font-bold text-primary">{compare.displayReference}</p>
                  {compare.versions.map((v) => (
                    <div key={v.lang} className="rounded-xl bg-[color-mix(in_srgb,var(--primary)_6%,transparent)] p-3">
                      <p className="text-[0.62rem] font-bold uppercase tracking-widest text-muted">{LANG_LABEL[v.lang]}</p>
                      {v.text ? (
                        <p lang={v.lang} className="mt-1 text-sm leading-relaxed">{v.text}</p>
                      ) : (
                        <p className="mt-1 text-xs text-muted">{v.error || '—'}</p>
                      )}
                      {v.reference && <p className="mt-1 text-[0.68rem] font-semibold text-primary">{v.reference}</p>}
                    </div>
                  ))}
                  <p className="text-[0.65rem] leading-relaxed text-muted">{compare.versions.find((v) => v.copyright)?.copyright}</p>
                </div>
              )}
              {!compare && !compareLoading && selected && (
                <button onClick={() => loadCompare(selected)} className="btn btn-outline mt-4 w-full !py-2 text-xs"><Icon name="Globe" size={14} /> {t('bible.verse')} {selected}</button>
              )}
              {!compare && !compareLoading && !selected && <p className="mt-4 rounded-xl border border-dashed border-[color-mix(in_srgb,var(--muted)_25%,transparent)] p-4 text-center text-xs text-muted">{t('bible.compareHint')}</p>}
            </div>
            {token && (
              <div className="card p-5">
                <h3 className="font-display text-xl">{t('bible.continue')}</h3>
                {readChapter > 0 && currentBook ? (
                  <>
                    <p className="mt-2 text-sm text-muted">{t('bible.chapterOf', { chapter: readChapter, book: bookName(currentBook) })}</p>
                    <div className="mt-3 h-2 overflow-hidden rounded-full bg-[color-mix(in_srgb,var(--muted)_15%,transparent)]"><div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, Math.round((readChapter / (totalChapters || 1)) * 100))}%` }} /></div>
                    <button onClick={() => setLocation(book, Math.min(totalChapters || 1, readChapter + 1))} className="btn btn-primary mt-4 w-full !py-2.5 text-xs">{t('bible.continue')} <Icon name="ArrowRight" size={14} /></button>
                  </>
                ) : <p className="mt-2 text-xs text-muted">{t('bible.progress')}: 0</p>}
              </div>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
}

/* ================================ Videos ================================== */
export function Videos() {
  const { t, locale } = useI18n();
  const push = useToast((s) => s.push);
  const [videos, setVideos] = useState([]);
  const [categories, setCategories] = useState([]);
  const [category, setCategory] = useState('');
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [active, setActive] = useState(null);

  useEffect(() => {
    const timer = setTimeout(() => { setDebounced(search.trim()); setPage(1); }, 350);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    const qs = new URLSearchParams({ page: String(page), limit: '24' });
    if (category) qs.set('category', category);
    if (debounced) qs.set('search', debounced);
    api.get(`/public/videos?${qs}`)
      .then((res) => {
        if (cancelled) return;
        setVideos((prev) => (page === 1 ? res.data || [] : [...prev, ...(res.data || [])]));
        setCategories(res.categories || []);
        setPages(res.pages || 1);
        setTotal(res.total || 0);
      })
      .catch((err) => { if (!cancelled) setError(err.message); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [page, category, debounced]);

  const activeVideo = active ? videos.find((v) => v._id === active) : null;

  return (
    <div className="min-h-screen bg-canvas pb-16 pt-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <span className="eyebrow">YouTube</span>
            <h1 className="mt-2 font-display text-4xl sm:text-5xl">{t('videos.title')}</h1>
            <p className="mt-2 max-w-2xl text-sm text-muted">{t('videos.subtitle')}</p>
          {total > 0 && <p className="mt-3 inline-flex w-fit items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary"><Icon name="Youtube" size={14} /> {total} videos</p>}
          </div>
          <a href="https://www.youtube.com/@mphsubhashnagar5999" target="_blank" rel="noreferrer" className="btn btn-outline self-start !px-4 !py-2.5 text-sm"><Icon name="ExternalLink" size={15} /> {t('videos.channel')}</a>
        </div>

        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-sm">
            <Icon name="Search" size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t('videos.search')} className="admin-input !pl-10" aria-label={t('videos.search')} />
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => { setCategory(''); setPage(1); }} className={`rounded-full px-4 py-2 text-xs font-semibold transition ${!category ? 'bg-primary text-white' : 'bg-[color-mix(in_srgb,var(--muted)_10%,transparent)] text-muted hover:text-ink'}`}>{t('videos.all')}</button>
            {categories.map((c) => (
              <button key={c.key} onClick={() => { setCategory(c.key); setPage(1); }} className={`rounded-full px-4 py-2 text-xs font-semibold transition ${category === c.key ? 'bg-primary text-white' : 'bg-[color-mix(in_srgb,var(--muted)_10%,transparent)] text-muted hover:text-ink'}`}>{t(`videos.cat.${c.key}`) === `videos.cat.${c.key}` ? c.label : t(`videos.cat.${c.key}`)}</button>
            ))}
          </div>
        </div>

        {error && <div className="mt-8"><EmptyState title={t('videos.empty')} message={error} icon="Video" /></div>}
        {loading && !videos.length ? (
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 6 }, (_, i) => <div key={i} className="skeleton aspect-video" />)}</div>
        ) : !error && !videos.length && !loading ? (
          <div className="mt-8"><EmptyState title={t('videos.empty')} message={t('videos.channel')} icon="Video" /></div>
        ) : (
          <>
            <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {videos.map((v) => (
                <button key={v._id} onClick={() => setActive(v._id)} className="card group overflow-hidden text-left">
                  <div className="relative aspect-video overflow-hidden bg-slate-900">
                    {v.thumbnail && <img src={v.thumbnail} alt={v.title} loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />}
                    <span className="absolute inset-0 flex items-center justify-center bg-black/25 opacity-90 transition group-hover:bg-black/10">
                      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white/95 text-primary shadow-lg"><Icon name="Play" size={22} /></span>
                    </span>
                    {v.duration && <span className="absolute bottom-2 right-2 rounded bg-black/75 px-1.5 py-0.5 text-[0.65rem] font-semibold text-white">{v.duration}</span>}
                  </div>
                  <div className="p-4">
                    <p className="line-clamp-2 font-semibold leading-snug">{v.title}</p>
                    <p className="mt-2 flex flex-wrap items-center gap-2 text-[0.68rem] text-muted">
                      <span className="rounded-full bg-primary/10 px-2 py-0.5 font-semibold text-primary">{t(`videos.cat.${v.category}`) === `videos.cat.${v.category}` ? (categories.find((c) => c.key === v.category)?.label || v.category) : t(`videos.cat.${v.category}`)}</span>
                      {v.publishedAt && <span>{fmtDate(locale, v.publishedAt)}</span>}
                    </p>
                  </div>
                </button>
              ))}
            </div>
                        <div className="mt-10 flex flex-col items-center gap-3">
              <p className="text-sm text-muted">Showing <span className="font-semibold text-ink">{videos.length}</span> of <span className="font-semibold text-ink">{total}</span> videos</p>
              {page < pages && (
                <button disabled={loading} onClick={() => setPage((p) => p + 1)} className="btn btn-outline !px-6 !py-2.5 text-sm">{loading ? <Spinner size={15} /> : <>{t('videos.loadMore')} <Icon name="ChevronDown" size={15} /></>}</button>
              )}
            </div>
          </>
        )}
      </div>

      <Modal open={Boolean(activeVideo)} onClose={() => setActive(null)} title={activeVideo?.title || t('videos.play')} size="lg">
        {activeVideo && (
          <div className="space-y-4">
            <div className="aspect-video overflow-hidden rounded-xl bg-black">
              <iframe
                className="h-full w-full"
                src={`https://www.youtube.com/embed/${activeVideo.videoId}?autoplay=1&rel=0`}
                title={activeVideo.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-muted">{fmtDate(locale, activeVideo.publishedAt)}</p>
              <a href={activeVideo.url || `https://www.youtube.com/watch?v=${activeVideo.videoId}`} target="_blank" rel="noreferrer" className="btn btn-outline !px-4 !py-2 text-xs"><Icon name="ExternalLink" size={14} /> {t('videos.watch')}</a>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

/* ================================ Songbook ================================ */
export function Songbook() {
  const { t, locale, lang } = useI18n();
  const push = useToast((s) => s.push);
  const token = useMember((s) => s.token);
  const [songs, setSongs] = useState([]);
  const [categories, setCategories] = useState([]);
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [category, setCategory] = useState('all');
  const [language, setLanguage] = useState('');
  const [tab, setTab] = useState('all');
  const [library, setLibrary] = useState(null);
  const [active, setActive] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);

  useEffect(() => {
    const timer = setTimeout(() => { setDebounced(search.trim()); setPage(1); }, 350);
    return () => clearTimeout(timer);
  }, [search]);

  const loadLibrary = useCallback(() => {
    if (!token) { setLibrary(null); return; }
    api.get('/member/bible/library').then(setLibrary).catch(() => {});
  }, [token]);
  useEffect(() => { loadLibrary(); }, [loadLibrary]);

  useEffect(() => {
    setLoading(true);
    setError('');
    const qs = new URLSearchParams({ page: String(page), limit: '50' });
    if (debounced) qs.set('search', debounced);
    if (tab === 'all' && category !== 'all') qs.set('category', category);
    if (tab === 'all' && language) qs.set('language', language);
    api.get(`/public/songs?${qs}`)
      .then((res) => {
        setSongs(res.data || []);
        setCategories(res.categories || []);
        setPages(res.pages || 1);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [debounced, category, language, tab, page]);

  const visible = useMemo(() => {
    if (tab === 'favourites') {
      const ids = new Set(library?.favouriteSongs || []);
      return songs.filter((s) => ids.has(String(s._id)));
    }
    if (tab === 'recent') {
      const order = (library?.recentSongs || []).map((r) => String(r.songId));
      return [...songs].sort((a, b) => {
        const ai = order.indexOf(String(a._id)); const bi = order.indexOf(String(b._id));
        if (ai === -1 && bi === -1) return 0;
        if (ai === -1) return 1;
        if (bi === -1) return -1;
        return ai - bi;
      }).filter((s) => order.includes(String(s._id)));
    }
    return songs;
  }, [songs, tab, library]);

  const openSong = (song) => {
    setActive(null);
    api.get(`/public/songs/${song._id}`)
      .then((doc) => {
        setActive(doc);
        if (token) api.post(`/member/songs/${doc._id}/recent`).then(() => loadLibrary()).catch(() => {});
      })
      .catch((err) => push(err.message, 'error'));
  };

  const isFav = (id) => (library?.favouriteSongs || []).map(String).includes(String(id));
  const toggleFav = async (song) => {
    if (!token) { push(t('songs.signIn'), 'error'); return; }
    try {
      const res = await api.post(`/member/songs/${song._id}/favourite`);
      setLibrary((lib) => ({ ...(lib || {}), favouriteSongs: res.favouriteSongs }));
      push(t(res.favourite ? 'bible.favourited' : 'songs.favourites'));
    } catch (err) { push(err.message, 'error'); }
  };
  const songText = (song) => `${song.title}${song.number ? ` (${song.number})` : ''}\n\n${song.lyrics || ''}`;
  const shareSong = async (song) => {
    try {
      if (navigator.share) { await navigator.share({ title: song.title, text: song.lyrics || '' }); return; }
      if (await copyText(songText(song))) push(t('songs.copied'));
    } catch { /* cancelled */ }
  };
  const printSong = (song) => {
    const win = window.open('', '_blank', 'width=720,height=900');
    if (!win) { push(t('songs.copied'), 'error'); return; }
    const esc = (s) => String(s || '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
    win.document.write(`<!doctype html><html><head><title>${esc(song.title)}</title><meta charset="utf-8"><style>body{font-family:Georgia,serif;max-width:640px;margin:40px auto;padding:0 20px;line-height:1.8;white-space:pre-wrap}h1{font-size:24px}small{color:#666}</style></head><body><h1>${esc(song.title)}</h1><small>${esc(song.number ? `#${song.number} · ` : '')}${esc(song.category)} · ${esc(LANG_LABEL[song.language] || song.language)}</small><hr><div>${esc(song.lyrics)}</div></body></html>`);
    win.document.close();
    win.focus();
    win.print();
  };

  const updated = (v) => fmtDate(locale, v);

  return (
    <div className="min-h-screen bg-canvas pb-16 pt-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <span className="eyebrow">MPH Songs</span>
            <h1 className="mt-2 font-display text-4xl sm:text-5xl">{t('songs.title')}</h1>
            <p className="mt-2 max-w-2xl text-sm text-muted">{t('songs.subtitle')}</p>
          </div>
          <a href="https://mph-songs.vercel.app/" target="_blank" rel="noreferrer" className="btn btn-outline self-start !px-4 !py-2.5 text-sm"><Icon name="ExternalLink" size={15} /> {t('songs.source')}</a>
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-[380px_1fr]">
          <div>
            <div className="relative">
              <Icon name="Search" size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
              <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder={t('songs.search')} className="admin-input !pl-10" aria-label={t('songs.search')} />
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {[['all', t('songs.all')], ['favourites', t('songs.favourites')], ['recent', t('songs.recent')]].map(([id, label]) => (
                <button key={id} onClick={() => { setTab(id); setPage(1); }} className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${tab === id ? 'bg-primary text-white' : 'bg-[color-mix(in_srgb,var(--muted)_10%,transparent)] text-muted hover:text-ink'}`}>{label}</button>
              ))}
            </div>
            {tab === 'all' && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                <button onClick={() => { setCategory('all'); setPage(1); }} className={`rounded-full px-3 py-1.5 text-[0.72rem] font-medium ${category === 'all' ? 'bg-ink text-canvas' : 'border border-[color-mix(in_srgb,var(--muted)_25%,transparent)] text-muted'}`}>{t('songs.all')}</button>
                {categories.map((c) => (
                  <button key={c.key} onClick={() => { setCategory(c.key); setPage(1); }} className={`rounded-full px-3 py-1.5 text-[0.72rem] font-medium ${category === c.key ? 'bg-ink text-canvas' : 'border border-[color-mix(in_srgb,var(--muted)_25%,transparent)] text-muted'}`}>{c.name}</button>
                ))}
                <select value={language} onChange={(e) => { setLanguage(e.target.value); setPage(1); }} className="admin-input !w-auto !py-1.5 !text-xs" aria-label={t('songs.language')}>
                  <option value="">{t('songs.allLanguages')}</option>
                  <option value="en">English</option><option value="te">తెలుగు</option><option value="hi">हिन्दी</option>
                </select>
              </div>
            )}
            {!token && <p className="mt-3 text-xs text-muted">{t('songs.signIn')} <Link to="/member" className="font-semibold text-primary hover:underline">{t('nav.member')}</Link></p>}

            <div className="mt-4 max-h-[62vh] space-y-1.5 overflow-y-auto pr-1">
              {loading ? <div className="flex justify-center py-10"><Spinner size={24} /></div> : error ? (
                <p className="rounded-xl border border-dashed border-[color-mix(in_srgb,var(--muted)_25%,transparent)] p-4 text-center text-xs text-muted">{error}</p>
              ) : visible.length ? visible.map((s) => (
                <button key={s._id} onClick={() => openSong(s)} className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition ${active?._id === s._id ? 'border-primary bg-primary/5' : 'border-[color-mix(in_srgb,var(--muted)_15%,transparent)] hover:border-primary/40'}`}>
                  <span className="flex h-8 min-w-8 items-center justify-center rounded-lg bg-primary/10 px-1.5 text-[0.68rem] font-bold text-primary">{s.number || '♪'}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{s.title}</span>
                    <span className="block text-[0.66rem] uppercase tracking-wider text-muted">{s.category} · {LANG_LABEL[s.language] || s.language}</span>
                  </span>
                </button>
              )) : (
                <div className="rounded-xl border border-dashed border-[color-mix(in_srgb,var(--muted)_25%,transparent)] p-5 text-center text-xs text-muted">
                  {tab === 'all' ? t('songs.empty') : tab === 'favourites' ? t('bible.noFavourites') : '—'}
                </div>
              )}
              {page < pages && tab === 'all' && (
                <button onClick={() => setPage((p) => p + 1)} className="btn btn-ghost mt-2 w-full !py-2 text-xs">{t('videos.loadMore')}</button>
              )}
            </div>
          </div>

          <div className="card min-h-[50vh] p-6 sm:p-8">
            {!active ? (
              <div className="flex min-h-[40vh] flex-col items-center justify-center text-center">
                <Icon name="Music" size={34} className="text-primary" />
                <p className="mt-3 text-sm text-muted">{t('songs.select')}</p>
              </div>
            ) : (
              <div>
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="text-[0.65rem] font-bold uppercase tracking-[0.2em] text-primary">{active.number ? `#${active.number} · ` : ''}{active.category} · {LANG_LABEL[active.language] || active.language}</p>
                    <h2 className="mt-1 font-display text-3xl">{active.title}</h2>
                    {active.updatedAtSource && <p className="mt-1 text-xs text-muted">{t('songs.updated')}: {updated(active.updatedAtSource)}</p>}
                  </div>
                  <button onClick={() => toggleFav(active)} className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${isFav(active._id) ? 'border-primary bg-primary text-white' : 'border-[color-mix(in_srgb,var(--muted)_25%,transparent)] text-muted hover:text-primary'}`}><Icon name="Heart" size={13} className="mr-1 inline" />{t('songs.favourites')}</button>
                </div>
                <div className="mt-5 flex flex-wrap gap-2">
                  <button onClick={async () => { if (await copyText(songText(active))) push(t('songs.copied')); }} className="btn btn-ghost !px-3.5 !py-2 text-xs"><Icon name="Copy" size={14} /> {t('songs.copy')}</button>
                  <button onClick={() => shareSong(active)} className="btn btn-ghost !px-3.5 !py-2 text-xs"><Icon name="Share2" size={14} /> {t('songs.share')}</button>
                  <button onClick={() => printSong(active)} className="btn btn-ghost !px-3.5 !py-2 text-xs"><Icon name="Printer" size={14} /> {t('songs.print')}</button>
                </div>
                <div className="mt-6 whitespace-pre-wrap border-t border-[color-mix(in_srgb,var(--muted)_15%,transparent)] pt-6 text-[1.02rem] leading-8" lang={active.language}>{active.lyrics || '—'}</div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
