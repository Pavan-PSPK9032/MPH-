import { useEffect, useMemo, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import Icon from './Icon';
import LanguageSwitcher from './LanguageSwitcher';
import { useSite } from '../context/SiteContext';
import { useI18n } from '../i18n';
import { api } from '../lib/api';

const YOUTUBE_URL = 'https://www.youtube.com/@mphsubhashnagar5999';

// Primary links: shown in the desktop header and the mobile drawer.
// Secondary links: shown in the mobile drawer, footer and inside the pages.
const NAV = [
  { key: 'nav.home', to: '/' },
  { key: 'nav.about', to: '/about' },
  { key: 'nav.services', to: '/services' },
  { key: 'nav.events', to: '/events' },
  { key: 'nav.sermons', to: '/sermons' },
  { key: 'nav.ministries', to: '/ministries' },
  { key: 'nav.gallery', to: '/gallery' },
  { key: 'nav.give', to: '/donations' },
  { key: 'nav.contact', to: '/contact' },
  { key: 'nav.themeStudio', to: '/theme-studio' },
  { key: 'nav.digitalBible', to: '/digital-bible', secondary: true },
  { key: 'nav.verseStudio', to: '/verse-studio', secondary: true },
  { key: 'nav.songbook', to: '/songs', secondary: true },
  { key: 'nav.videos', to: '/videos', secondary: true },
  { key: 'nav.prayer', to: '/prayer', secondary: true },
  { key: 'nav.bible', to: '/bible', secondary: true },
  { key: 'nav.readingPlan', to: '/reading-plan', secondary: true }
];

const QUICK_LINKS = [
  { key: 'nav.home', to: '/' },
  { key: 'footer.aboutUs', to: '/about' },
  { key: 'nav.services', to: '/services' },
  { key: 'nav.events', to: '/events' },
  { key: 'nav.sermons', to: '/sermons' },
  { key: 'nav.ministries', to: '/ministries' }
];

const RESOURCE_LINKS = [
  { key: 'nav.digitalBible', to: '/digital-bible' },
  { key: 'footer.dailyVerse', to: '/#daily-verse' },
  { key: 'nav.verseStudio', to: '/verse-studio' },
  { key: 'footer.songbook', to: '/songs' },
  { key: 'common.latestMessages', to: '/#latest-messages' },
  { key: 'nav.themeStudio', to: '/theme-studio' }
];

const iconButton = 'rounded-full p-2.5 text-muted transition hover:bg-[color-mix(in_srgb,var(--primary)_10%,transparent)] hover:text-primary';

function Logo({ footer = false }) {
  const { settings } = useSite();
  const { t } = useI18n();
  const name = settings.churchName || t('brand.name');
  return (
    <Link to="/" className="group flex shrink-0 items-center gap-3" aria-label={name}>
      <span className="relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-primary to-accent text-white shadow-lg shadow-primary/25">
        {settings.logo ? <img src={settings.logo} alt={name} className="h-full w-full object-contain p-1" /> : <Icon name="Cross" size={24} className="glow-cross" />}
      </span>
      <span className={`min-w-0 flex-col justify-center leading-tight ${footer ? 'flex' : 'hidden sm:flex'}`}>
        <span className={`whitespace-nowrap font-display font-semibold tracking-wide ${footer ? 'text-lg sm:text-xl' : 'text-[1.02rem] xl:text-[1.1rem]'}`}>{name}</span>
        <span className={`mt-0.5 whitespace-nowrap font-medium uppercase text-muted ${footer ? 'text-[0.6rem] tracking-[0.2em]' : 'text-[0.55rem] tracking-[0.16em]'}`}>{settings.tagline || t('brand.tagline')}</span>
      </span>
    </Link>
  );
}

function SearchOverlay({ open, onClose }) {
  const { t } = useI18n();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!query.trim()) { setResults([]); return undefined; }
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const [events, sermons, pages] = await Promise.all([
          api.get(`/public/events?search=${encodeURIComponent(query)}&limit=4`),
          api.get(`/public/sermons?search=${encodeURIComponent(query)}&limit=4`),
          api.get(`/public/pages?search=${encodeURIComponent(query)}&limit=4`)
        ]);
        setResults([
          ...events.data.map((d) => ({ label: d.title, meta: t('search.event'), to: `/events/${d.slug}` })),
          ...sermons.data.map((d) => ({ label: d.title, meta: t('search.sermon'), to: `/sermons/${d.slug}` })),
          ...pages.data.map((d) => ({ label: d.title, meta: t('search.page'), to: `/pages/${d.slug}` }))
        ]);
      } catch { setResults([]); } finally { setLoading(false); }
    }, 250);
    return () => clearTimeout(timer);
  }, [query, t]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[180] bg-slate-950/70 backdrop-blur-md" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          <motion.div className="mx-auto mt-[12vh] w-[min(620px,92vw)] overflow-hidden rounded-2xl bg-surface shadow-2xl" initial={{ y: -20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-3 border-b border-[color-mix(in_srgb,var(--muted)_15%,transparent)] px-5 py-4">
              <Icon name="Search" size={20} className="text-primary" />
              <input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('search.eventsPlaceholder')} className="w-full bg-transparent text-sm outline-none" />
              <button onClick={onClose} aria-label={t('common.close')} className="text-muted hover:text-ink"><Icon name="X" size={18} /></button>
            </div>
            <div className="max-h-[55vh] overflow-y-auto p-3">
              {loading && <p className="p-4 text-center text-sm text-muted">{t('common.searching')}</p>}
              {!loading && query && !results.length && <p className="p-6 text-center text-sm text-muted">{t('common.noResults')}</p>}
              {!query && <p className="p-6 text-center text-sm text-muted">{t('common.searchHint')}</p>}
              {results.map((r, i) => (
                <Link key={i} to={r.to} onClick={onClose} className="flex items-center justify-between gap-3 rounded-xl px-4 py-3 transition hover:bg-[color-mix(in_srgb,var(--primary)_8%,transparent)]">
                  <span className="text-sm font-medium">{r.label}</span>
                  <span className="rounded-full bg-[color-mix(in_srgb,var(--primary)_12%,transparent)] px-2.5 py-1 text-[0.65rem] uppercase tracking-wider text-primary">{r.meta}</span>
                </Link>
              ))}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export default function PublicLayout() {
  const { settings, socialLinks, menuPages, mode, toggleMode } = useSite();
  const { t } = useI18n();
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const location = useLocation();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  useEffect(() => { setMenuOpen(false); }, [location.key]);
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }); }, [location.pathname]);

  const links = useMemo(() => [
    ...NAV.map((item) => ({ label: t(item.key), to: item.to, secondary: Boolean(item.secondary) })),
    ...menuPages.filter((p) => !NAV.some((n) => n.to === `/pages/${p.slug}`)).map((p) => ({ label: p.title, to: `/pages/${p.slug}`, secondary: true }))
  ], [menuPages, t]);
  const primaryLinks = links.filter((item) => !item.secondary);

  // The Songs page sits directly under the header, so the header is solid there from the top.
  const solid = scrolled || location.pathname === '/songs';
  const churchName = settings.churchName || t('brand.name');
  const socials = (socialLinks || []).filter((s) => s && s.url);
  const hasYouTube = socials.some((s) => /youtube\.com|youtu\.be/i.test(s.url));
  const mapsHref = settings.mapsUrl || (settings.address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(settings.address)}` : '');
  const hasContact = Boolean(settings.address || settings.phone || settings.email || settings.serviceTimes);

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <header className={`site-header fixed inset-x-0 top-0 z-[100] transition-all duration-500 ${solid ? 'is-solid py-2' : 'py-3'}`}>
        <div className="mx-auto max-w-[88rem] px-3 sm:px-5 lg:px-8">
          <div className="flex items-center justify-between gap-3 px-1 py-2.5 sm:gap-4 sm:px-2">
            <Logo />
            <nav className="hidden min-w-0 flex-1 items-center justify-center gap-0.5 xl:flex" aria-label={t('nav.menu')}>
              {primaryLinks.map((item) => (
                <NavLink key={item.to} to={item.to} end={item.to === '/'}
                  className={({ isActive }) => `whitespace-nowrap rounded-full px-2.5 py-2 text-[0.78rem] font-medium transition ${isActive ? 'bg-[color-mix(in_srgb,var(--primary)_14%,transparent)] font-semibold' : 'hover:bg-[color-mix(in_srgb,var(--header-text)_8%,transparent)]'}`}>
                  {item.label}
                </NavLink>
              ))}
            </nav>
            <div className="flex shrink-0 items-center gap-0.5">
              <button type="button" onClick={() => setSearchOpen(true)} className={iconButton} aria-label={t('nav.search')} title={t('nav.search')}><Icon name="Search" size={19} /></button>
              <LanguageSwitcher />
              <button type="button" onClick={toggleMode} className={iconButton} aria-label={t('nav.theme')} title={t('nav.theme')}><Icon name={mode === 'dark' ? 'Sun' : 'Moon'} size={19} /></button>
              <Link to="/member" className={iconButton} aria-label={t('nav.profile')} title={t('nav.profile')}><Icon name="Users" size={19} /></Link>
              <div className="ml-1 hidden lg:block">
                <Link to="/prayer" className="btn btn-primary whitespace-nowrap !px-3.5 !py-2 text-xs"><Icon name="Heart" size={14} /> {t('footer.prayerRequest')}</Link>
              </div>
              <button type="button" onClick={() => setMenuOpen((v) => !v)} className="rounded-full p-2.5 text-ink xl:hidden" aria-label={t('nav.menu')} aria-expanded={menuOpen}>
                <Icon name={menuOpen ? 'X' : 'Menu'} size={22} />
              </button>
            </div>
          </div>
        </div>
      </header>

      <AnimatePresence>
        {menuOpen && (
          <motion.div className="fixed inset-0 z-[120] xl:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm" onClick={() => setMenuOpen(false)} />
            <motion.nav className="glass absolute right-3 top-24 flex max-h-[calc(100svh-7rem)] w-[min(330px,calc(100vw-1.5rem))] flex-col gap-1 overflow-y-auto rounded-2xl p-3 shadow-2xl"
              initial={{ x: 30, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 30, opacity: 0 }} aria-label={t('nav.menu')}>
              {links.map((item) => (
                <NavLink key={item.to} to={item.to} className={({ isActive }) => `shrink-0 rounded-xl px-4 py-2.5 text-sm font-medium transition ${isActive ? 'bg-primary/10 text-primary' : 'hover:bg-primary/5'}`}>
                  {item.label}
                </NavLink>
              ))}
              <div className="mt-2 flex shrink-0 items-center justify-between rounded-xl border border-[color-mix(in_srgb,var(--muted)_18%,transparent)] px-3 py-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-muted">{t('nav.language')}</span>
                <LanguageSwitcher compact />
              </div>
              <Link to="/prayer" className="btn btn-primary mt-2 w-full shrink-0 !py-2.5 text-sm"><Icon name="Heart" size={15} /> {t('footer.prayerRequest')}</Link>
              <Link to="/member" className="btn btn-ghost mt-1 w-full shrink-0 !justify-start"><Icon name="Users" size={16} /> {t('nav.member')}</Link>
              <Link to="/admin" className="btn btn-outline mt-1 w-full shrink-0 !justify-start">{t('nav.admin')}</Link>
            </motion.nav>
          </motion.div>
        )}
      </AnimatePresence>

      <main><Outlet /></main>

      <footer className="site-footer relative overflow-hidden">
        <div className="ornament -left-24 top-0 h-72 w-72 bg-primary/40" />
        <div className="relative mx-auto max-w-7xl px-5 pb-8 pt-16 sm:px-8 sm:pt-20">
          <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4 lg:gap-8">

            {/* Column 1: Church identity */}
            <div>
              <div className="inline-flex rounded-xl bg-white/5 p-3"><Logo footer /></div>
              <p className="mt-5 max-w-sm text-sm leading-relaxed">{settings.description || t('footer.description')}</p>
              {(socials.length > 0 || !hasYouTube) && (
                <div className="mt-6 flex flex-wrap items-center gap-2">
                  {socials.map((s) => (
                    <a key={s._id || s.url} href={s.url} target="_blank" rel="noreferrer" aria-label={`${churchName} ${s.platform}`} title={s.platform}
                      className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/5 transition hover:border-amber-200/60">
                      <Icon name={s.icon || 'Share2'} size={17} />
                    </a>
                  ))}
                  {!hasYouTube && (
                    <a href={YOUTUBE_URL} target="_blank" rel="noreferrer" aria-label={`${churchName} YouTube`} title="YouTube"
                      className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/5 transition hover:border-amber-200/60">
                      <Icon name="Youtube" size={17} />
                    </a>
                  )}
                </div>
              )}
            </div>

            {/* Column 2: Quick Links */}
            <div>
              <h3 className="mb-5 font-display text-base font-semibold uppercase tracking-[0.14em]">{t('footer.quickLinks')}</h3>
              <ul className="space-y-3 text-sm">
                {QUICK_LINKS.map((item) => (
                  <li key={item.to}>
                    <Link to={item.to} className="inline-flex items-center gap-2 transition hover:translate-x-0.5">{t(item.key)}</Link>
                  </li>
                ))}
              </ul>
            </div>

            {/* Column 3: Resources */}
            <div>
              <h3 className="mb-5 font-display text-base font-semibold uppercase tracking-[0.14em]">{t('footer.resources')}</h3>
              <ul className="space-y-3 text-sm">
                {RESOURCE_LINKS.map((item) => (
                  <li key={item.to}>
                    {item.to.startsWith('/#')
                      ? <a href={item.to} className="inline-flex items-center gap-2 transition hover:translate-x-0.5">{t(item.key)}</a>
                      : <Link to={item.to} className="inline-flex items-center gap-2 transition hover:translate-x-0.5">{t(item.key)}</Link>}
                  </li>
                ))}
              </ul>
            </div>

            {/* Column 4: Contact (settings values only, nothing invented) */}
            <div>
              <h3 className="mb-5 font-display text-base font-semibold uppercase tracking-[0.14em]">{t('footer.contact')}</h3>
              {hasContact ? (
                <ul className="space-y-3 text-sm">
                  {settings.address && (
                    <li className="flex gap-3"><Icon name="MapPin" size={17} className="mt-0.5 shrink-0 text-amber-200" /><span>{settings.address}</span></li>
                  )}
                  {settings.phone && (
                    <li className="flex gap-3"><Icon name="Phone" size={17} className="mt-0.5 shrink-0 text-amber-200" /><a href={`tel:${settings.phone}`} className="break-words">{settings.phone}</a></li>
                  )}
                  {settings.email && (
                    <li className="flex gap-3"><Icon name="Mail" size={17} className="mt-0.5 shrink-0 text-amber-200" /><a href={`mailto:${settings.email}`} className="break-all">{settings.email}</a></li>
                  )}
                  {mapsHref && (
                    <li className="flex gap-3"><Icon name="MapPin" size={17} className="mt-0.5 shrink-0 text-amber-200" /><a href={mapsHref} target="_blank" rel="noreferrer">{t('footer.maps')}</a></li>
                  )}
                  {settings.serviceTimes && (
                    <li className="flex gap-3"><Icon name="Clock" size={17} className="mt-0.5 shrink-0 text-amber-200" /><span><span className="block text-[0.65rem] font-semibold uppercase tracking-[0.14em] opacity-70">{t('footer.serviceTimes')}</span>{settings.serviceTimes}</span></li>
                  )}
                </ul>
              ) : (
                <p className="text-sm leading-relaxed"><Link to="/contact" className="inline-flex items-center gap-2 transition hover:translate-x-0.5">{t('common.getInTouch')} <Icon name="ArrowRight" size={14} /></Link></p>
              )}
            </div>
          </div>

          <div className="mt-12 flex flex-col gap-4 border-t border-white/10 pt-6 text-xs sm:flex-row sm:items-center sm:justify-between">
            <p>© {new Date().getFullYear()} {churchName}. {t('footer.rights')}</p>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              <Link to="/privacy" className="transition hover:opacity-80">{t('footer.privacy')}</Link>
              <Link to="/terms" className="transition hover:opacity-80">{t('footer.terms')}</Link>
              <button type="button" onClick={() => window.dispatchEvent(new Event('gcc:replay-intro'))} className="transition hover:opacity-80">{t('footer.replayIntro')}</button>
            </div>
          </div>
        </div>
      </footer>
      <SearchOverlay open={searchOpen} onClose={() => setSearchOpen(false)} />
    </div>
  );
}
