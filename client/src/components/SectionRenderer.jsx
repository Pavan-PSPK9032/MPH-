import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import Icon from './Icon';
import { Reveal, EmptyState, Spinner } from './ui';
import { useSite } from '../context/SiteContext';
import { api } from '../lib/api';
import { fallbackOnError } from '../lib/media';

const cache = new Map();
export function usePublicList(resource, params = 'limit=6') {
  const key = `${resource}?${params}`;
  const [state, setState] = useState(() => cache.has(key) ? { data: cache.get(key), loading: false } : { data: [], loading: true });
  useEffect(() => {
    if (cache.has(key)) { setState({ data: cache.get(key), loading: false }); return; }
    let alive = true;
    api.get(`/public/${resource}?${params}`)
      .then((r) => { cache.set(key, r.data); if (alive) setState({ data: r.data, loading: false }); })
      .catch(() => alive && setState({ data: [], loading: false }));
    return () => { alive = false; };
  }, [key, resource, params]);
  return state;
}

export function clearPublicCache() { cache.clear(); }

export const formatDate = (value) => value ? new Date(value).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '';
export const formatTime = (value) => value ? new Date(value).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) : '';

function SectionHead({ eyebrow, title, description, center = false, light = false }) {
  return (
    <Reveal className={`mb-12 max-w-3xl ${center ? 'mx-auto text-center' : ''}`}>
      {eyebrow && <span className={`eyebrow ${light ? '!text-amber-200' : ''}`}>{eyebrow}</span>}
      <h2 className={`mt-4 font-display text-3xl leading-tight sm:text-4xl lg:text-5xl ${light ? 'text-white' : ''}`}>{title}</h2>
      {description && <p className={`mt-4 ${light ? 'text-white/70' : 'text-muted'}`}>{description}</p>}
    </Reveal>
  );
}

/* ------------------------------- Hero -------------------------------- */
export function HeroSection({ section }) {
  const { settings } = useSite();
  const image = section.image || settings.heroImage;
  const video = settings.heroVideo;
  const buttons = section.buttons?.length ? section.buttons : [
    { label: 'Join Us', href: '#services', variant: 'primary' },
    { label: 'Upcoming Events', href: '/events', variant: 'outline' },
    { label: 'Watch Sermons', href: '/sermons', variant: 'outline' },
    { label: 'Give Online', href: '/donations', variant: 'ghost' },
    { label: 'Contact Us', href: '/contact', variant: 'ghost' }
  ];
  const internal = (href) => href?.startsWith('#') || href?.startsWith('/');
  return (
    <section className="relative flex min-h-[100svh] items-center overflow-hidden">
      {video ? <video src={video} autoPlay muted loop playsInline poster={image} className="absolute inset-0 h-full w-full object-cover" /> :
        image ? <motion.img src={image} alt="" onError={fallbackOnError} className="absolute inset-0 h-full w-full object-cover" initial={{ scale: 1.1 }} animate={{ scale: 1 }} transition={{ duration: 8, ease: 'easeOut' }} /> : null}
      <div className="hero-overlay absolute inset-0" />
      <div className="ornament -right-40 top-1/4 h-96 w-96 bg-amber-300/25" />
      <div className="relative mx-auto w-full max-w-5xl px-5 py-32 text-center text-white sm:px-8">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8 }}>
          <span className="inline-flex items-center gap-3 text-[0.7rem] font-semibold uppercase tracking-[0.32em] text-amber-200">
            <span className="h-px w-8 bg-amber-200/70" /> {settings.tagline} <span className="h-px w-8 bg-amber-200/70" />
          </span>
        </motion.div>
        <motion.h1 initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, delay: 0.15 }}
          className="mt-7 font-display text-5xl leading-[1.05] sm:text-6xl lg:text-8xl">
          {section.title || settings.churchName}
        </motion.h1>
        <motion.p initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.35 }}
          className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-white/80 sm:text-lg">
          {section.description || settings.homepage?.welcomeText}
        </motion.p>
        {settings.homepage?.verseText && (
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.6 }} className="mx-auto mt-5 max-w-2xl font-display text-lg italic text-amber-100/90">
            “{settings.homepage.verseText}” <span className="not-italic text-sm text-white/60">— {settings.homepage.verseReference}</span>
          </motion.p>
        )}
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.7 }} className="mt-10 flex flex-wrap items-center justify-center gap-3">
          {buttons.map((b, i) => internal(b.href)
            ? <Link key={i} to={b.href} className={`btn ${b.variant === 'primary' ? 'btn-primary' : b.variant === 'outline' ? 'btn-outline !border-white/50 !text-white hover:!bg-white hover:!text-slate-900' : 'btn-light'}`}>{b.label}<Icon name="ArrowRight" size={15} /></Link>
            : <a key={i} href={b.href} target="_blank" rel="noreferrer" className="btn btn-outline !border-white/50 !text-white">{b.label}</a>
          )}
        </motion.div>
      </div>
      <div className="absolute bottom-7 left-1/2 hidden -translate-x-1/2 flex-col items-center gap-2 text-white/60 sm:flex">
        <span className="text-[0.6rem] uppercase tracking-[0.3em]">Scroll</span>
        <motion.span animate={{ y: [0, 10, 0] }} transition={{ repeat: Infinity, duration: 1.8 }} className="h-9 w-5 rounded-full border border-white/40"><span className="mx-auto mt-2 h-1.5 w-1 rounded-full bg-white/80" /></motion.span>
      </div>
    </section>
  );
}

/* ------------------------------ Services ----------------------------- */
function ServicesSection({ section }) {
  const { data, loading } = usePublicList('services', 'limit=12&sort=order');
  return (
    <section id="services" className="section">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <SectionHead eyebrow="Gather Together" title={section.title || 'Join Us This Week'} description={section.description} center />
        {loading ? <SkeletonGrid count={3} /> : data.length ? (
          <div className="grid gap-6 md:grid-cols-3">
            {data.map((s, i) => (
              <Reveal key={s._id} delay={i * 0.08}>
                <div className="card h-full p-7">
                  <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary"><Icon name="CalendarDays" size={23} /></div>
                  <p className="text-[0.68rem] font-bold uppercase tracking-[0.2em] text-primary">{s.day}</p>
                  <h3 className="mt-2 font-display text-2xl">{s.name}</h3>
                  <p className="mt-1 flex items-center gap-2 text-sm text-muted"><Icon name="Clock" size={15} /> {s.time}</p>
                  {s.location && <p className="mt-1 flex items-center gap-2 text-sm text-muted"><Icon name="MapPin" size={15} /> {s.location}</p>}
                  {s.description && <p className="mt-4 text-sm leading-relaxed text-muted">{s.description}</p>}
                  {s.special && <p className="mt-4 rounded-lg bg-primary/8 px-3 py-2 text-xs text-primary">{s.special}</p>}
                </div>
              </Reveal>
            ))}
          </div>
        ) : <EmptyState title="No services scheduled" message="Services will appear here once added in the admin panel." />}
      </div>
    </section>
  );
}

/* -------------------------------- About ------------------------------ */
function AboutSection({ section }) {
  const { data: pastors } = usePublicList('pastors', 'limit=3&sort=order');
  return (
    <section className="section overflow-hidden">
      <div className="mx-auto grid max-w-7xl items-center gap-12 px-5 sm:px-8 lg:grid-cols-2">
        <Reveal>
          <div className="relative">
            <img src={section.image || '/hero-placeholder.jpg'} alt="Our church" loading="lazy" className="aspect-[4/3] w-full rounded-[var(--radius)] object-cover shadow-2xl" onError={(e) => { e.currentTarget.src = 'https://images.unsplash.com/photo-1507692049790-de05890cb463?auto=format&fit=crop&w=1200&q=80'; }} />
            <div className="absolute -bottom-6 -right-4 hidden rounded-[var(--radius)] bg-primary p-6 text-white shadow-xl sm:block">
              <p className="font-display text-4xl">18+</p><p className="text-xs uppercase tracking-widest">Years of grace</p>
            </div>
          </div>
        </Reveal>
        <Reveal delay={0.12}>
          <span className="eyebrow">Who We Are</span>
          <h2 className="mt-4 font-display text-3xl leading-tight sm:text-4xl lg:text-5xl">{section.title}</h2>
          <p className="mt-5 leading-relaxed text-muted">{section.description}</p>
          <div className="mt-8 grid gap-5 sm:grid-cols-2">
            <div><Icon name="Eye" className="text-primary" /><h3 className="mt-2 font-display text-xl">Our Vision</h3><p className="mt-1 text-sm text-muted">To be a Christ-centred community where every person can encounter God and grow in faith.</p></div>
            <div><Icon name="Heart" className="text-primary" /><h3 className="mt-2 font-display text-xl">Our Mission</h3><p className="mt-1 text-sm text-muted">To love God, love people and make a difference in our world through the gospel.</p></div>
          </div>
          {pastors[0] && (
            <div className="mt-8 flex items-center gap-4 rounded-[var(--radius)] bg-secondary/60 p-4">
              {pastors[0].image && <img src={pastors[0].image} alt={pastors[0].name} loading="lazy" className="h-16 w-16 rounded-full object-cover" />}
              <div><p className="font-display text-lg">{pastors[0].name}</p><p className="text-xs uppercase tracking-widest text-primary">{pastors[0].role}</p></div>
            </div>
          )}
          <Link to="/about" className="btn btn-outline mt-8">Learn more about our church <Icon name="ArrowRight" size={15} /></Link>
        </Reveal>
      </div>
    </section>
  );
}

/* ----------------------------- Bible verse --------------------------- */
function BibleVerseSection({ section }) {
  const { dailyVerse, settings } = useSite();
  const verse = dailyVerse || { text: settings.homepage?.verseText, reference: settings.homepage?.verseReference };
  return (
    <section className="relative overflow-hidden py-24 sm:py-32">
      <img src={section.image || settings.homepage?.verseImage || 'https://images.unsplash.com/photo-1509087369815-de01d5fcb835?auto=format&fit=crop&w=1800&q=80'} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
      <div className="absolute inset-0 bg-slate-950/70" />
      <div className="ornament left-1/3 top-0 h-64 w-64 bg-amber-300/20" />
      <Reveal className="relative mx-auto max-w-4xl px-5 text-center text-white">
        <Icon name="Quote" size={34} className="mx-auto text-amber-200" />
        <h2 className="mt-6 font-display text-3xl leading-snug sm:text-5xl">“{verse?.text}”</h2>
        <p className="mt-6 text-sm font-semibold uppercase tracking-[0.25em] text-amber-200">— {verse?.reference}</p>
        <p className="mt-3 text-xs uppercase tracking-widest text-white/50">{section.title || 'Verse of the Day'}</p>
      </Reveal>
    </section>
  );
}

/* ------------------------------- Events ------------------------------ */
export function EventCard({ event, index = 0 }) {
  const d = new Date(event.startDate);
  return (
    <Reveal delay={index * 0.08}>
      <Link to={`/events/${event.slug}`} className="card group block h-full overflow-hidden">
        <div className="relative h-52 overflow-hidden">
          {event.poster ? <img src={event.poster} alt={event.title} loading="lazy" className="h-full w-full object-cover transition duration-700 group-hover:scale-110" /> : <div className="h-full w-full bg-secondary" />}
          <div className="absolute left-4 top-4 rounded-xl bg-white/95 px-3 py-2 text-center shadow-lg">
            <span className="block font-display text-2xl leading-none text-slate-900">{d.getDate()}</span>
            <span className="text-[0.6rem] font-bold uppercase tracking-wider text-primary">{d.toLocaleString('en', { month: 'short' })}</span>
          </div>
          {event.featured && <span className="absolute right-4 top-4 rounded-full bg-primary px-3 py-1 text-[0.62rem] font-bold uppercase tracking-wider text-white">Featured</span>}
        </div>
        <div className="p-6">
          <p className="text-[0.65rem] font-bold uppercase tracking-[0.2em] text-primary">{event.category}</p>
          <h3 className="mt-2 font-display text-2xl transition group-hover:text-primary">{event.title}</h3>
          <p className="mt-2 line-clamp-2 text-sm text-muted">{event.description}</p>
          <div className="mt-4 flex flex-wrap gap-4 text-xs text-muted">
            <span className="flex items-center gap-1.5"><Icon name="Clock" size={14} /> {formatTime(event.startDate)}</span>
            {event.location && <span className="flex items-center gap-1.5"><Icon name="MapPin" size={14} /> {event.location}</span>}
          </div>
        </div>
      </Link>
    </Reveal>
  );
}

function EventsSection({ section }) {
  const { data, loading } = usePublicList('events', 'limit=3&sort=startDate');
  return (
    <section className="section bg-[color-mix(in_srgb,var(--secondary)_35%,transparent)]">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <SectionHead eyebrow="What's Coming" title={section.title || 'Upcoming Events'} description={section.description} />
          <Link to="/events" className="btn btn-outline mb-12">View all events <Icon name="ArrowRight" size={15} /></Link>
        </div>
        {loading ? <SkeletonGrid count={3} /> : data.length ? <div className="grid gap-6 md:grid-cols-3">{data.map((e, i) => <EventCard key={e._id} event={e} index={i} />)}</div> :
          <EmptyState title="No upcoming events" message="Check back soon — something wonderful is being planned." icon="Calendar" />}
      </div>
    </section>
  );
}

/* ------------------------------- Sermons ----------------------------- */
export function SermonCard({ sermon, index = 0 }) {
  const embedId = (url) => {
    const m = url?.match(/(?:v=|youtu\.be\/|embed\/)([\w-]{11})/);
    return m?.[1];
  };
  return (
    <Reveal delay={index * 0.08}>
      <article className="card group h-full overflow-hidden">
        <div className="relative h-48 overflow-hidden bg-slate-900">
          {sermon.thumbnail ? <img src={sermon.thumbnail} alt={sermon.title} loading="lazy" className="h-full w-full object-cover opacity-85 transition duration-700 group-hover:scale-110" /> : null}
          <div className="absolute inset-0 flex items-center justify-center">
            {sermon.videoUrl ? <a href={sermon.videoUrl} target="_blank" rel="noreferrer" aria-label={`Watch ${sermon.title}`} title={`Watch ${sermon.title}`} className="flex h-14 w-14 items-center justify-center rounded-full bg-white/90 text-slate-900 shadow-xl transition hover:scale-110"><Icon name="Play" size={22} className="ml-0.5" fill="currentColor" /></a> :
              sermon.audioUrl ? <a href={sermon.audioUrl} target="_blank" rel="noreferrer" aria-label={`Listen to ${sermon.title}`} title={`Listen to ${sermon.title}`} className="flex h-14 w-14 items-center justify-center rounded-full bg-white/90 text-slate-900"><Icon name="Volume2" size={22} /></a> : null}
          </div>
          {embedId(sermon.videoUrl) && <span className="absolute bottom-3 right-3 rounded-full bg-black/60 px-2.5 py-1 text-[0.6rem] uppercase tracking-wider text-white">Video</span>}
        </div>
        <div className="p-6">
          <p className="text-[0.65rem] font-bold uppercase tracking-[0.2em] text-primary">{sermon.series || sermon.category}</p>
          <h3 className="mt-2 font-display text-2xl">{sermon.title}</h3>
          <p className="mt-1 text-sm text-muted">{sermon.speaker} · {formatDate(sermon.date)}</p>
          {sermon.verse && <p className="mt-3 inline-block rounded-md bg-primary/10 px-2.5 py-1 text-xs text-primary">{sermon.verse}</p>}
          {sermon.description && <p className="mt-3 line-clamp-2 text-sm text-muted">{sermon.description}</p>}
        </div>
      </article>
    </Reveal>
  );
}

function SermonsSection({ section }) {
  const { data, loading } = usePublicList('sermons', 'limit=3&sort=-date');
  return (
    <section className="section">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <SectionHead eyebrow="From the Word" title={section.title || 'Latest Messages'} description={section.description} />
          <Link to="/sermons" className="btn btn-outline mb-12">All sermons <Icon name="ArrowRight" size={15} /></Link>
        </div>
        {loading ? <SkeletonGrid count={3} /> : data.length ? <div className="grid gap-6 md:grid-cols-3">{data.map((s, i) => <SermonCard key={s._id} sermon={s} index={i} />)}</div> : <EmptyState title="No sermons yet" message="Messages will appear here after they are published." icon="BookOpen" />}
      </div>
    </section>
  );
}

/* ----------------------------- Ministries ---------------------------- */
function MinistriesSection({ section }) {
  const { data, loading } = usePublicList('ministries', 'limit=12&sort=order');
  return (
    <section className="section bg-[color-mix(in_srgb,var(--secondary)_35%,transparent)]">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <SectionHead eyebrow="Get Involved" title={section.title || 'Find Your Place'} description={section.description} center />
        {loading ? <SkeletonGrid count={4} /> : data.length ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {data.map((m, i) => (
              <Reveal key={m._id} delay={i * 0.05}>
                <Link to={`/ministries#${m.slug}`} className="card group block h-full p-6">
                  <div className="mb-4 h-32 overflow-hidden rounded-xl">
                    {m.image ? <img src={m.image} alt={m.name} loading="lazy" className="h-full w-full object-cover transition duration-700 group-hover:scale-110" /> : <div className="flex h-full items-center justify-center bg-primary/10 text-primary"><Icon name={m.icon || 'Heart'} size={34} /></div>}
                  </div>
                  <h3 className="font-display text-xl">{m.name}</h3>
                  <p className="mt-2 line-clamp-3 text-sm text-muted">{m.description}</p>
                  {m.meetingTime && <p className="mt-4 flex items-center gap-1.5 text-xs text-primary"><Icon name="Clock" size={13} /> {m.meetingTime}</p>}
                </Link>
              </Reveal>
            ))}
          </div>
        ) : <EmptyState title="No ministries yet" message="Ministries will appear here once added." />}
      </div>
    </section>
  );
}

/* ---------------------------- Testimonials --------------------------- */
function TestimonialsSection({ section }) {
  const { data } = usePublicList('testimonials', 'limit=6&sort=order');
  return (
    <section className="section">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <SectionHead eyebrow="Stories of Grace" title={section.title || 'What Our Family Says'} description={section.description} center />
        {data.length ? <div className="grid gap-6 md:grid-cols-3">{data.map((t, i) => (
          <Reveal key={t._id} delay={i * 0.08}>
            <div className="card h-full p-7">
              <Icon name="Quote" size={28} className="text-primary/40" />
              <p className="mt-4 font-display text-lg leading-relaxed">“{t.quote}”</p>
              <div className="mt-6 flex items-center gap-3">
                {t.image && <img src={t.image} alt="" className="h-10 w-10 rounded-full object-cover" />}
                <div><p className="text-sm font-semibold">{t.name}</p><p className="text-xs text-muted">{t.role}</p></div>
              </div>
            </div>
          </Reveal>
        ))}</div> : <EmptyState title="No testimonials yet" icon="Quote" />}
      </div>
    </section>
  );
}

/* ------------------------------- Gallery ----------------------------- */
export function Lightbox({ items, index, onClose }) {
  const item = items[index];
  useEffect(() => {
    if (!item) return;
    const onKey = (e) => { if (e.key === 'Escape') onClose(); if (e.key === 'ArrowRight') onClose((index + 1) % items.length); if (e.key === 'ArrowLeft') onClose((index - 1 + items.length) % items.length); };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
  }, [item, index, items, onClose]);
  if (!item) return null;
  return (
    <div className="fixed inset-0 z-[220] flex items-center justify-center bg-slate-950/95 p-4" onClick={onClose}>
      <button className="absolute right-5 top-5 rounded-full bg-white/10 p-3 text-white hover:bg-white/20" onClick={onClose}><Icon name="X" size={22} /></button>
      {items.length > 1 && <>
        <button className="absolute left-4 rounded-full bg-white/10 p-3 text-white hover:bg-white/20" onClick={(e) => { e.stopPropagation(); onClose((index - 1 + items.length) % items.length); }}><Icon name="ChevronLeft" size={22} /></button>
        <button className="absolute right-4 rounded-full bg-white/10 p-3 text-white hover:bg-white/20" onClick={(e) => { e.stopPropagation(); onClose((index + 1) % items.length); }}><Icon name="ChevronRight" size={22} /></button>
      </>}
      <div onClick={(e) => e.stopPropagation()} className="max-h-[88vh] max-w-6xl">
        {item.type === 'video' ? <video src={item.url} controls autoPlay className="max-h-[80vh] max-w-full rounded-lg" /> : <img src={item.url} alt={item.title} className="max-h-[80vh] max-w-full rounded-lg object-contain" />}
        <p className="mt-3 text-center text-sm text-white/70">{item.title}</p>
      </div>
    </div>
  );
}

export function GalleryGrid({ items }) {
  const [active, setActive] = useState(null);
  return (
    <>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {items.map((item, i) => (
          <button key={item._id} onClick={() => setActive(i)} className="group relative aspect-square overflow-hidden rounded-xl bg-secondary">
            <img src={item.thumbnail || (item.type === 'video' ? 'https://images.unsplash.com/photo-1517457373958-b7bdd4587205?auto=format&fit=crop&w=600&q=80' : item.url)} alt={item.title} loading="lazy" className="h-full w-full object-cover transition duration-700 group-hover:scale-110" />
            <span className="absolute inset-0 bg-slate-950/0 transition group-hover:bg-slate-950/45" />
            {item.type === 'video' && <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/90 p-2 text-slate-900"><Icon name="Play" size={18} fill="currentColor" /></span>}
            <span className="absolute bottom-0 left-0 right-0 translate-y-full bg-gradient-to-t from-slate-950 to-transparent p-3 text-left text-xs text-white transition group-hover:translate-y-0">{item.title}</span>
          </button>
        ))}
      </div>
      {active !== null && <Lightbox items={items} index={active} onClose={setActive} />}
    </>
  );
}

function GallerySection({ section }) {
  const { data, loading } = usePublicList('gallery', 'limit=8&sort=order');
  return (
    <section className="section bg-[color-mix(in_srgb,var(--secondary)_35%,transparent)]">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <SectionHead eyebrow="Memories" title={section.title || 'Life at Grace'} description={section.description} />
          <Link to="/gallery" className="btn btn-outline mb-12">View gallery <Icon name="ArrowRight" size={15} /></Link>
        </div>
        {loading ? <SkeletonGrid count={8} /> : data.length ? <GalleryGrid items={data} /> : <EmptyState title="No photos yet" message="Gallery items will appear once published." icon="ImageIcon" />}
      </div>
    </section>
  );
}

/* ------------------------------- Prayer ------------------------------ */
function PrayerSection({ section }) {
  const [form, setForm] = useState({ name: '', email: '', request: '', isPrivate: true });
  const [status, setStatus] = useState({ loading: false, message: '', error: false });

  const submit = async (e) => {
    e.preventDefault();
    setStatus({ loading: true, message: '', error: false });
    try {
      const res = await api.post('/public/prayer-requests', form);
      setStatus({ loading: false, message: res.message, error: false });
      setForm({ name: '', email: '', request: '', isPrivate: true });
    } catch (err) { setStatus({ loading: false, message: err.message, error: true }); }
  };

  return (
    <section className="relative overflow-hidden py-24">
      <img src={section.image || 'https://images.unsplash.com/photo-1529007196864-5156f055ced0?auto=format&fit=crop&w=1600&q=80'} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
      <div className="absolute inset-0 bg-slate-950/80" />
      <div className="relative mx-auto grid max-w-6xl gap-10 px-5 sm:px-8 lg:grid-cols-2">
        <Reveal className="text-white">
          <span className="eyebrow !text-amber-200">Prayer Changes Things</span>
          <h2 className="mt-4 font-display text-3xl sm:text-5xl">{section.title || 'We Are Here to Pray'}</h2>
          <p className="mt-5 max-w-lg leading-relaxed text-white/70">{section.description || 'Share your burden with us. Our prayer team will lift you up in faith and confidence.'}</p>
          <p className="mt-8 font-display text-xl italic text-amber-100">“Cast all your anxiety on him because he cares for you.”</p>
          <p className="mt-1 text-sm text-white/50">— 1 Peter 5:7</p>
        </Reveal>
        <Reveal delay={0.1}>
          <form onSubmit={submit} className="glass-dark rounded-[var(--radius)] p-6 text-white sm:p-8">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block"><span className="mb-1.5 block text-xs text-white/70">Your name (optional)</span><input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="admin-input !border-white/20 !bg-white/10 !text-white placeholder:text-white/40" placeholder="Name" /></label>
              <label className="block"><span className="mb-1.5 block text-xs text-white/70">Email (optional)</span><input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="admin-input !border-white/20 !bg-white/10 !text-white placeholder:text-white/40" placeholder="you@example.com" /></label>
            </div>
            <label className="mt-4 block"><span className="mb-1.5 block text-xs text-white/70">Your prayer request *</span><textarea required minLength={10} rows={5} value={form.request} onChange={(e) => setForm({ ...form, request: e.target.value })} className="admin-input !border-white/20 !bg-white/10 !text-white placeholder:text-white/40" placeholder="Share what you would like us to pray about..." /></label>
            <label className="mt-4 flex items-center gap-2 text-xs text-white/70"><input type="checkbox" checked={form.isPrivate} onChange={(e) => setForm({ ...form, isPrivate: e.target.checked })} className="accent-amber-400" /> Keep this request private (only visible to admins)</label>
            <button disabled={status.loading} className="btn btn-primary mt-6 w-full">{status.loading ? <Spinner size={16} /> : <><Icon name="Send" size={16} /> Submit prayer request</>}</button>
            {status.message && <p className={`mt-3 text-center text-sm ${status.error ? 'text-red-300' : 'text-emerald-300'}`}>{status.message}</p>}
          </form>
        </Reveal>
      </div>
    </section>
  );
}

/* ------------------------------- Contact ----------------------------- */
function ContactSection({ section }) {
  const { settings } = useSite();
  const [form, setForm] = useState({ name: '', email: '', phone: '', subject: '', message: '' });
  const [status, setStatus] = useState({ loading: false, message: '', error: false });
  const submit = async (e) => {
    e.preventDefault();
    setStatus({ loading: true, message: '', error: false });
    try {
      const res = await api.post('/public/messages', form);
      setStatus({ loading: false, message: res.message, error: false });
      setForm({ name: '', email: '', phone: '', subject: '', message: '' });
    } catch (err) { setStatus({ loading: false, message: err.message, error: true }); }
  };
  return (
    <section id="contact" className="section">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <SectionHead eyebrow="Say Hello" title={section.title || 'Come Say Hello'} description={section.description} center />
        <div className="grid gap-8 lg:grid-cols-2">
          <Reveal>
            <div className="card h-full overflow-hidden p-6">
              <div className="aspect-[16/10] w-full overflow-hidden rounded-xl">
                <iframe title="Church location" className="h-full w-full" loading="lazy" referrerPolicy="no-referrer-when-downgrade"
                  src={`https://maps.google.com/maps?q=${encodeURIComponent(settings.address || 'Springfield, IL')}&t=&z=14&ie=UTF8&iwloc=&output=embed`} />
              </div>
              <div className="mt-6 space-y-4">
                {settings.address && <p className="flex gap-3 text-sm"><Icon name="MapPin" size={18} className="shrink-0 text-primary" /> {settings.address}</p>}
                {settings.phone && <p className="flex gap-3 text-sm"><Icon name="Phone" size={18} className="shrink-0 text-primary" /> <a href={`tel:${settings.phone}`}>{settings.phone}</a></p>}
                {settings.email && <p className="flex gap-3 text-sm"><Icon name="Mail" size={18} className="shrink-0 text-primary" /> <a href={`mailto:${settings.email}`}>{settings.email}</a></p>}
                {settings.serviceTimes && <p className="flex gap-3 text-sm"><Icon name="Clock" size={18} className="shrink-0 text-primary" /> {settings.serviceTimes}</p>}
              </div>
            </div>
          </Reveal>
          <Reveal delay={0.1}>
            <form onSubmit={submit} className="card h-full p-6 sm:p-8">
              <h3 className="font-display text-2xl">Send us a message</h3>
              <p className="mt-1 text-sm text-muted">We’d love to hear from you.</p>
              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                <label><span className="admin-label">Name *</span><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="admin-input" /></label>
                <label><span className="admin-label">Email *</span><input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="admin-input" /></label>
                <label><span className="admin-label">Phone</span><input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="admin-input" /></label>
                <label><span className="admin-label">Subject</span><input value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} className="admin-input" /></label>
              </div>
              <label className="mt-4 block"><span className="admin-label">Message *</span><textarea required rows={5} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} className="admin-input" /></label>
              <button disabled={status.loading} className="btn btn-primary mt-6">{status.loading ? <Spinner size={16} /> : <><Icon name="Send" size={16} /> Send message</>}</button>
              {status.message && <p className={`mt-3 text-sm ${status.error ? 'text-red-500' : 'text-emerald-600'}`}>{status.message}</p>}
            </form>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

/* --------------------------- Other sections -------------------------- */
function PastorsSection({ section }) {
  const { data } = usePublicList('pastors', 'limit=8&sort=order');
  return <section className="section"><div className="mx-auto max-w-7xl px-5 sm:px-8"><SectionHead eyebrow="Leadership" title={section.title || 'Meet Our Pastors'} description={section.description} center />
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">{data.map((p, i) => <Reveal key={p._id} delay={i * 0.08}><div className="card h-full overflow-hidden text-center">
      {p.image && <img src={p.image} alt={p.name} loading="lazy" className="h-56 w-full object-cover" />}
      <div className="p-6"><h3 className="font-display text-2xl">{p.name}</h3><p className="mt-1 text-xs uppercase tracking-widest text-primary">{p.role}</p><p className="mt-3 text-sm text-muted">{p.bio}</p></div>
    </div></Reveal>)}</div></div></section>;
}

function AnnouncementsSection({ section }) {
  const { data } = usePublicList('announcements', 'limit=6&sort=-date');
  return <section className="section bg-[color-mix(in_srgb,var(--secondary)_35%,transparent)]"><div className="mx-auto max-w-7xl px-5 sm:px-8"><SectionHead eyebrow="News & Notes" title={section.title || 'Latest Updates'} description={section.description} center />
    <div className="grid gap-5 md:grid-cols-3">{data.map((a, i) => <Reveal key={a._id} delay={i * 0.06}><div className="card h-full p-6"><span className="text-xs text-primary">{a.category} · {formatDate(a.date)}</span><h3 className="mt-2 font-display text-xl">{a.title}</h3><p className="mt-3 text-sm leading-relaxed text-muted">{a.body}</p></div></Reveal>)}</div></div></section>;
}

function CTASection({ section }) {
  return <section className="section"><div className="relative mx-auto max-w-6xl overflow-hidden rounded-[var(--radius)] bg-gradient-to-br from-primary to-accent px-6 py-16 text-center text-white sm:px-12"><Icon name="Cross" size={40} className="mx-auto opacity-80" />
    <h2 className="mt-5 font-display text-3xl sm:text-5xl">{section.title || 'There is a place for you here'}</h2>
    <p className="mx-auto mt-4 max-w-xl text-white/80">{section.description || 'Come as you are. Discover a community of faith, hope and love.'}</p>
    <div className="mt-8 flex flex-wrap justify-center gap-3">{(section.buttons || [{ label: 'Join Us', href: '/contact', variant: 'light' }]).map((b, i) => <Link key={i} to={b.href} className="btn btn-light">{b.label}</Link>)}</div>
  </div></section>;
}

function CustomTextSection({ section }) {
  return <section className="section-sm"><div className="mx-auto max-w-4xl px-5 text-center sm:px-8"><span className="eyebrow">{section.layout || 'From our heart'}</span><h2 className="mt-4 font-display text-3xl sm:text-4xl">{section.title}</h2><p className="mt-4 whitespace-pre-line leading-relaxed text-muted">{section.description}</p></div></section>;
}

function ImageSection({ section }) {
  return <section className="section-sm"><div className="mx-auto max-w-6xl px-5 sm:px-8"><Reveal>{section.image && <img src={section.image} alt={section.title || ''} loading="lazy" className="w-full rounded-[var(--radius)] object-cover shadow-xl" />}{section.title && <h2 className="mt-5 font-display text-2xl">{section.title}</h2>}{section.description && <p className="mt-2 text-muted">{section.description}</p>}</Reveal></div></section>;
}

function VideoSection({ section }) {
  const url = section.settings?.videoUrl || section.image;
  const id = url?.match(/(?:v=|youtu\.be\/|embed\/)([\w-]{11})/)?.[1];
  return <section className="section-sm"><div className="mx-auto max-w-5xl px-5 sm:px-8"><SectionHead eyebrow="Watch" title={section.title} description={section.description} center />
    <div className="aspect-video overflow-hidden rounded-[var(--radius)] bg-slate-900 shadow-2xl">{id ? <iframe className="h-full w-full" src={`https://www.youtube.com/embed/${id}`} title={section.title || 'Video'} allowFullScreen /> : url ? <video src={url} controls className="h-full w-full" /> : <div className="flex h-full items-center justify-center text-white/50">No video configured</div>}</div>
  </div></section>;
}

function SkeletonGrid({ count }) {
  return <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: count }, (_, i) => <div key={i} className="skeleton h-72" />)}</div>;
}

const RENDERERS = {
  hero: HeroSection, services: ServicesSection, about: AboutSection, bibleVerse: BibleVerseSection,
  events: EventsSection, sermons: SermonsSection, ministries: MinistriesSection,
  testimonials: TestimonialsSection, gallery: GallerySection, prayer: PrayerSection,
  contact: ContactSection, pastors: PastorsSection, announcements: AnnouncementsSection,
  cta: CTASection, customText: CustomTextSection, image: ImageSection, video: VideoSection
};

export default function SectionRenderer({ sections }) {
  return <>{sections.map((section) => {
    const Component = RENDERERS[section.type] || CustomTextSection;
    return <Component key={section._id || section.key} section={section} />;
  })}</>;
}
