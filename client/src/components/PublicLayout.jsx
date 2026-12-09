import { useEffect, useMemo, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import Icon from './Icon';
import { useSite } from '../context/SiteContext';
import { api } from '../lib/api';

const NAV = [
  { label: 'Home', to: '/' },
  { label: 'About', to: '/about' },
  { label: 'Services', to: '/services' },
  { label: 'Events', to: '/events' },
  { label: 'Sermons', to: '/sermons' },
  { label: 'Ministries', to: '/ministries' },
  { label: 'Gallery', to: '/gallery' },
  { label: 'Give', to: '/donations' },
  { label: 'Contact', to: '/contact' },
  { label: 'Theme Studio', to: '/theme-studio' }
];

function Logo({ compact = false }) {
  const { settings } = useSite();
  return (
    <Link to="/" className="group flex items-center gap-3">
      <span className="relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-primary to-accent text-white shadow-lg shadow-primary/25">
        {settings.logo ? <img src={settings.logo} alt="Logo" className="h-full w-full object-contain p-1" /> : <Icon name="Cross" size={24} className="glow-cross" />}
      </span>
      {!compact && (
        <span className="hidden leading-tight sm:block">
          <span className="block max-w-[10rem] truncate font-display text-lg font-semibold tracking-wide lg:max-w-none sm:text-xl">{settings.churchName}</span>
          <span className="block max-w-[10rem] truncate text-[0.62rem] uppercase tracking-[0.2em] text-muted lg:max-w-none">{settings.tagline}</span>
        </span>
      )}
    </Link>
  );
}

function SearchOverlay({ open, onClose }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!query.trim()) { setResults([]); return; }
    const t = setTimeout(async () => {
      setLoading(true);
      try {
        const [events, sermons, pages] = await Promise.all([
          api.get(`/public/events?search=${encodeURIComponent(query)}&limit=4`),
          api.get(`/public/sermons?search=${encodeURIComponent(query)}&limit=4`),
          api.get(`/public/pages?search=${encodeURIComponent(query)}&limit=4`)
        ]);
        setResults([
          ...events.data.map((d) => ({ label: d.title, meta: 'Event', to: `/events/${d.slug}` })),
          ...sermons.data.map((d) => ({ label: d.title, meta: 'Sermon', to: `/sermons/${d.slug}` })),
          ...pages.data.map((d) => ({ label: d.title, meta: 'Page', to: `/pages/${d.slug}` }))
        ]);
      } catch { setResults([]); } finally { setLoading(false); }
    }, 250);
    return () => clearTimeout(t);
  }, [query]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[180] bg-slate-950/70 backdrop-blur-md" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          <motion.div className="mx-auto mt-[12vh] w-[min(620px,92vw)] overflow-hidden rounded-2xl bg-surface shadow-2xl" initial={{ y: -20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-3 border-b border-[color-mix(in_srgb,var(--muted)_15%,transparent)] px-5 py-4">
              <Icon name="Search" size={20} className="text-primary" />
              <input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search events, sermons, pages..." className="w-full bg-transparent text-sm outline-none" />
              <button onClick={onClose} className="text-muted hover:text-ink"><Icon name="X" size={18} /></button>
            </div>
            <div className="max-h-[55vh] overflow-y-auto p-3">
              {loading && <p className="p-4 text-center text-sm text-muted">Searching...</p>}
              {!loading && query && !results.length && <p className="p-6 text-center text-sm text-muted">No results found.</p>}
              {!query && <p className="p-6 text-center text-sm text-muted">Start typing to search the website.</p>}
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
  const { settings, socialLinks, menuPages, dailyVerse } = useSite();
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
  useEffect(() => { setMenuOpen(false); window.scrollTo({ top: 0, behavior: 'instant' }); }, [location.pathname]);

  const links = useMemo(() => [
    ...NAV,
    ...menuPages.filter((p) => !NAV.some((n) => n.to === `/pages/${p.slug}`)).map((p) => ({ label: p.title, to: `/pages/${p.slug}` }))
  ], [menuPages]);

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <header className={`site-header fixed inset-x-0 top-0 z-[100] transition-all duration-500 ${scrolled ? 'py-2' : 'py-4'}`}>
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className={`flex items-center justify-between gap-4 rounded-2xl px-4 py-3 transition-all duration-500 ${scrolled ? 'shadow-xl shadow-black/5' : 'bg-transparent'}`}
            style={scrolled ? { background: 'color-mix(in srgb, var(--header-bg) 88%, transparent)', backdropFilter: 'blur(18px)' } : undefined}>
            <Logo />
            <nav className="hidden items-center gap-0.5 xl:flex">
              {links.slice(0, 10).map((item) => (
                <NavLink key={item.to} to={item.to} className={({ isActive }) => `rounded-full px-3 py-2 text-[0.82rem] font-medium transition ${isActive ? 'text-primary' : 'text-muted hover:text-ink'}`}>
                  {item.label}
                </NavLink>
              ))}
            </nav>
            <div className="flex items-center gap-1.5">
              <button onClick={() => setSearchOpen(true)} className="rounded-full p-2.5 text-muted transition hover:bg-[color-mix(in_srgb,var(--primary)_10%,transparent)] hover:text-primary" aria-label="Search"><Icon name="Search" size={19} /></button>
              <Link to="/theme-studio" className="rounded-full p-2.5 text-muted transition hover:bg-[color-mix(in_srgb,var(--primary)_10%,transparent)] hover:text-primary" aria-label="Theme Studio" title="Theme Studio">
                <Icon name="Palette" size={19} />
              </Link>
              <Link to="/member" className="rounded-full p-2.5 text-muted transition hover:bg-[color-mix(in_srgb,var(--primary)_10%,transparent)] hover:text-primary" aria-label="Member portal" title="Member portal"><Icon name="Users" size={19} /></Link>
              <div className="hidden sm:block"><Link to="/prayer" className="btn btn-primary !px-4 !py-2.5 text-xs"><Icon name="Heart" size={15} /> Pray With Us</Link></div>
              <button onClick={() => setMenuOpen((v) => !v)} className="rounded-full p-2.5 text-ink xl:hidden" aria-label="Menu">
                <Icon name={menuOpen ? 'X' : 'Menu'} size={22} />
              </button>
            </div>
          </div>
        </div>
      </header>

      <AnimatePresence>
        {menuOpen && (
          <motion.div className="fixed inset-0 z-[90] xl:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm" onClick={() => setMenuOpen(false)} />
            <motion.nav className="glass absolute right-3 top-20 flex w-[min(320px,calc(100vw-1.5rem))] flex-col gap-1 rounded-2xl p-3 shadow-2xl"
              initial={{ x: 30, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 30, opacity: 0 }}>
              {links.map((item) => (
                <NavLink key={item.to} to={item.to} className={({ isActive }) => `rounded-xl px-4 py-3 text-sm font-medium transition ${isActive ? 'bg-primary/10 text-primary' : 'hover:bg-primary/5'}`}>
                  {item.label}
                </NavLink>
              ))}
              <Link to="/member" className="btn btn-ghost mt-2 !justify-start"><Icon name="Users" size={16} /> Member portal</Link>
              <Link to="/admin" className="btn btn-outline mt-1 !justify-start">Admin</Link>
            </motion.nav>
          </motion.div>
        )}
      </AnimatePresence>

      <main><Outlet /></main>

      <footer className="site-footer relative overflow-hidden">
        <div className="ornament -left-24 top-0 h-72 w-72 bg-primary/40" />
        <div className="relative mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-20">
          <div className="grid gap-12 md:grid-cols-2 lg:grid-cols-4">
            <div>
              <div className="rounded-xl bg-white/5 p-3 text-white"><Logo /></div>
              <p className="mt-5 text-sm leading-relaxed text-white/60">{settings.tagline}</p>
              <p className="mt-3 font-display text-lg italic text-amber-200/80">{dailyVerse ? `“${dailyVerse.text}” — ${dailyVerse.reference}` : ''}</p>
            </div>
            <div>
              <h3 className="mb-5 font-display text-lg text-white">Explore</h3>
              <ul className="space-y-3 text-sm">
                {links.map((l) => <li key={l.to}><Link className="transition hover:text-amber-200" to={l.to}>{l.label}</Link></li>)}
                <li><Link className="transition hover:text-amber-200" to="/prayer">Prayer Request</Link></li>
                <li><Link className="transition hover:text-amber-200" to="/member">Member Portal</Link></li>
                <li><Link className="transition hover:text-amber-200" to="/bible">Bible Assistant</Link></li>
                <li><Link className="transition hover:text-amber-200" to="/reading-plan">Reading Plan</Link></li>
              </ul>
            </div>
            <div>
              <h3 className="mb-5 font-display text-lg text-white">Connect</h3>
              <ul className="space-y-3 text-sm">
                {settings.address && <li className="flex gap-3"><Icon name="MapPin" size={17} className="mt-0.5 shrink-0 text-amber-200" />{settings.address}</li>}
                {settings.phone && <li className="flex gap-3"><Icon name="Phone" size={17} className="shrink-0 text-amber-200" /><a href={`tel:${settings.phone}`}>{settings.phone}</a></li>}
                {settings.email && <li className="flex gap-3"><Icon name="Mail" size={17} className="shrink-0 text-amber-200" /><a href={`mailto:${settings.email}`}>{settings.email}</a></li>}
              </ul>
              <div className="mt-5 flex gap-2">
                {socialLinks.map((s) => (
                  <a key={s._id} href={s.url} target="_blank" rel="noreferrer" aria-label={s.platform}
                    className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white/70 transition hover:border-amber-200/60 hover:text-amber-200">
                    <Icon name={s.icon || 'Share2'} size={17} />
                  </a>
                ))}
              </div>
            </div>
            <div>
              <h3 className="mb-5 font-display text-lg text-white">Service Times</h3>
              <p className="text-sm leading-relaxed text-white/60">{settings.serviceTimes || 'Join us this Sunday.'}</p>
              <Link to="/contact" className="btn btn-outline mt-6 !border-white/30 !text-white hover:!bg-white hover:!text-slate-900">Get in touch</Link>
            </div>
          </div>
          <div className="mt-14 flex flex-col gap-3 border-t border-white/10 pt-6 text-xs text-white/45 sm:flex-row sm:items-center sm:justify-between">
            <p>© {new Date().getFullYear()} {settings.churchName}. All rights reserved.</p>
            <div className="flex items-center gap-4">
              <button onClick={() => window.dispatchEvent(new Event('gcc:replay-intro'))} className="transition hover:opacity-80">Replay intro</button>
              <Link to="/theme-studio" className="transition hover:opacity-80">Theme Studio</Link>
              <Link to="/admin" className="transition hover:opacity-80">Website preview & admin</Link>
            </div>
          </div>
        </div>
      </footer>
      <SearchOverlay open={searchOpen} onClose={() => setSearchOpen(false)} />
    </div>
  );
}
