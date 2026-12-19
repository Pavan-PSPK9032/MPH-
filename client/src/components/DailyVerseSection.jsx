import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from './Icon';
import { Spinner } from './ui';
import { api } from '../lib/api';
import { useSite } from '../context/SiteContext';
import { useI18n } from '../i18n';
import { useToast } from '../store/toast';
import { drawSimpleVersePoster, downloadCanvas, stripOuterQuotes, POSTER_FORMATS } from '../lib/poster';

const BACKGROUNDS = ['/backgrounds/sunrise.svg', '/backgrounds/cross.svg', '/backgrounds/mountains.svg', '/backgrounds/clouds.svg', '/backgrounds/ocean.svg'];
const LANGUAGE_FONT = { en: '600 34px "Inter", sans-serif', te: '600 32px "Noto Sans Telugu", sans-serif', hi: '600 32px "Noto Sans Devanagari", sans-serif' };

export default function DailyVerseSection() {
  const { t, lang } = useI18n();
  const { settings } = useSite();
  const push = useToast((s) => s.push);
  const [state, setState] = useState({ loading: true, daily: null, logo: '', backgroundImage: '', churchName: '' });
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setState((s) => ({ ...s, loading: !s.daily }));
    api.get(`/public/daily-verse?lang=${lang}`)
      .then((res) => { if (!cancelled) setState({ loading: false, daily: res.data || null, logo: res.logo || '', backgroundImage: res.backgroundImage || '', churchName: res.churchName || '' }); })
      .catch(() => { if (!cancelled) setState((s) => ({ ...s, loading: false })); });
    return () => { cancelled = true; };
  }, [lang]);

  const { daily } = state;
  const background = useMemo(() => {
    if (daily?.background) return daily.background;
    if (state.backgroundImage) return state.backgroundImage;
    const key = daily?.dateKey || '';
    let hash = 0;
    for (const c of key) hash = (hash * 31 + c.charCodeAt(0)) >>> 0;
    return BACKGROUNDS[hash % BACKGROUNDS.length];
  }, [daily, state.backgroundImage]);

  if (state.loading) {
    return (
      <section className="relative overflow-hidden py-20">
        <div className="mx-auto flex max-w-7xl justify-center px-5"><Spinner size={28} /></div>
      </section>
    );
  }
  if (!daily?.text) return null;

  const logo = settings.logo || state.logo || '';
  const reference = daily.referenceText || daily.displayReference || '';
  const verseText = stripOuterQuotes(daily.text);
  const verseUrl = daily.reference?.book
    ? `/digital-bible?book=${daily.reference.book}&chapter=${daily.reference.chapter}&verse=${daily.reference.verse}`
    : '/digital-bible';
  const share = async () => {
    const payload = { title: t('daily.eyebrow'), text: `“${verseText}” — ${reference}`, url: window.location.origin + verseUrl };
    try {
      if (navigator.share) { await navigator.share(payload); return; }
      await navigator.clipboard.writeText(`${payload.text}\n${payload.url}`);
      push(t('daily.copied'));
    } catch { /* cancelled */ }
  };
  const download = async () => {
    setDownloading(true);
    try {
      const size = POSTER_FORMATS.portrait;
      const canvas = await drawSimpleVersePoster({
        width: size.width, height: size.height,
        background, logo: state.churchName || t('brand.name'), logoUrl: logo,
        text: verseText, reference, note: daily.note || ''
      });
      await downloadCanvas(canvas, `daily-verse-${daily.dateKey || 'today'}.png`, 'image/png');
      push(t('daily.imageSaved'));
    } catch (err) { push(err.message || t('daily.imageError'), 'error'); }
    finally { setDownloading(false); }
  };

  return (
    <section id="daily-verse" className="relative scroll-mt-24 overflow-hidden" aria-labelledby="daily-verse-title">
      <img src={background} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full object-cover" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
      <div className="absolute inset-0 bg-gradient-to-b from-slate-950/70 via-slate-950/45 to-slate-950/85" />
      <div className="relative mx-auto max-w-5xl px-5 py-16 text-center text-white sm:px-8 sm:py-20">
        <div className="mx-auto flex h-16 w-16 items-center justify-center overflow-hidden rounded-full border border-amber-200/50 bg-slate-950/40 shadow-lg backdrop-blur">
          {logo ? <img src={logo} alt={t('brand.name')} className="h-full w-full object-contain p-1.5" /> : <Icon name="Cross" size={28} className="text-amber-200" />}
        </div>
        <span className="mt-5 inline-flex items-center gap-3 text-[0.68rem] font-bold uppercase tracking-[0.28em] text-amber-200">
          <span className="h-px w-7 bg-amber-200/70" /> {t('daily.eyebrow')} <span className="h-px w-7 bg-amber-200/70" />
        </span>
        <h2 id="daily-verse-title" className="sr-only">{t('daily.eyebrow')}</h2>
        <blockquote className="mx-auto mt-6 max-w-3xl">
          <p lang={lang} className="font-display text-2xl leading-relaxed drop-shadow-[0_6px_20px_rgba(0,0,0,0.55)] sm:text-4xl" style={{ lineHeight: lang === 'en' ? 1.35 : 1.6 }}>
            “{verseText}”
          </p>
          <footer className="mt-5 text-sm font-semibold uppercase tracking-[0.2em] text-amber-200">— {reference}</footer>
          {daily.note && <p className="mx-auto mt-3 max-w-2xl text-sm text-white/80">{daily.note}</p>}
        </blockquote>
        <p className="mt-4 text-[0.7rem] font-semibold uppercase tracking-[0.22em] text-white/55">{state.churchName || t('brand.name')}</p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-2.5">
          <button onClick={share} className="btn bg-white/10 !px-4 !py-2.5 text-xs text-white backdrop-blur transition hover:bg-white/20"><Icon name="Share2" size={15} /> {t('daily.share')}</button>
          <button onClick={download} disabled={downloading} className="btn bg-white/10 !px-4 !py-2.5 text-xs text-white backdrop-blur transition hover:bg-white/20 disabled:opacity-60">{downloading ? <Spinner size={14} /> : <Icon name="Download" size={15} />} {t('daily.download')}</button>
          <Link to={verseUrl} className="btn btn-primary !px-4 !py-2.5 text-xs"><Icon name="BookOpen" size={15} /> {t('daily.viewInBible')}</Link>
        </div>
      </div>
    </section>
  );
}
