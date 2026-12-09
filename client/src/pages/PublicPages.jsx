import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Icon from '../components/Icon';
import { Reveal, EmptyState, Spinner } from '../components/ui';
import { usePublicList, EventCard, SermonCard, GalleryGrid, formatDate, formatTime } from '../components/SectionRenderer';
import { useSite } from '../context/SiteContext';
import { useI18n } from '../i18n';
import { api } from '../lib/api';
import { FALLBACK_IMAGE, fallbackOnError } from '../lib/media';

function PageHero({ eyebrow, title, description, image }) {
  return (
    <section className="relative overflow-hidden py-24 sm:py-32">
      <img src={image || FALLBACK_IMAGE} alt="" onError={fallbackOnError} className="absolute inset-0 h-full w-full object-cover" />
      <div className="absolute inset-0 bg-slate-950/75" />
      <Reveal className="relative mx-auto max-w-4xl px-5 text-center text-white sm:px-8">
        <span className="eyebrow !text-amber-200">{eyebrow}</span>
        <h1 className="mt-5 font-display text-4xl sm:text-6xl">{title}</h1>
        {description && <p className="mx-auto mt-5 max-w-2xl text-white/75">{description}</p>}
      </Reveal>
    </section>
  );
}

export function About() {
  const { settings } = useSite();
  const { t } = useI18n();
  const { data: pastors } = usePublicList('pastors', 'limit=8&sort=order');
  return (
    <>
      <PageHero eyebrow={t('about.eyebrow')} title={t('about.title')} description={settings.tagline} image={settings.heroImage} />
      <section className="section"><div className="mx-auto grid max-w-7xl gap-12 px-5 sm:px-8 lg:grid-cols-2">
        <Reveal><span className="eyebrow">{t('about.heart')}</span><h2 className="mt-4 font-display text-3xl sm:text-5xl">{t('about.familyTitle')}</h2><p className="mt-5 leading-relaxed text-muted">{settings.homepage?.welcomeText}</p><p className="mt-4 leading-relaxed text-muted">{t('about.familyText')}</p></Reveal>
        <Reveal delay={0.1}><div className="grid gap-4 sm:grid-cols-2">{[
          { icon: 'Eye', title: t('about.vision'), text: t('about.visionText') },
          { icon: 'Cross', title: t('about.mission'), text: t('about.missionText') },
          { icon: 'Heart', title: t('about.values'), text: t('about.valuesText') },
          { icon: 'BookOpen', title: t('about.beliefs'), text: t('about.beliefsText') }
        ].map((v) => <div key={v.title} className="card p-6"><Icon name={v.icon} className="text-primary" size={24} /><h3 className="mt-3 font-display text-xl">{v.title}</h3><p className="mt-2 text-sm text-muted">{v.text}</p></div>)}</div></Reveal>
      </div></section>
      <section className="section bg-[color-mix(in_srgb,var(--secondary)_35%,transparent)]"><div className="mx-auto max-w-7xl px-5 sm:px-8"><Reveal><span className="eyebrow">{t('about.leadership')}</span><h2 className="mt-3 font-display text-3xl sm:text-4xl">{t('about.pastors')}</h2></Reveal>
        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">{pastors.map((p, i) => <Reveal key={p._id} delay={i * 0.08}><div className="card h-full overflow-hidden">{p.image && <img src={p.image} alt={p.name} loading="lazy" className="h-60 w-full object-cover" />}<div className="p-6"><h3 className="font-display text-2xl">{p.name}</h3><p className="text-xs uppercase tracking-widest text-primary">{p.role}</p><p className="mt-3 text-sm text-muted">{p.bio}</p></div></div></Reveal>)}</div>
      </div></section>
    </>
  );
}

export function Events() {
  const { t } = useI18n();
  const { data, loading } = usePublicList('events', 'limit=100&sort=startDate');
  const [category, setCategory] = useState('All');
  const [range, setRange] = useState('upcoming');
  const now = useMemo(() => Date.now(), []);
  const upcoming = useMemo(() => data.filter((e) => new Date(e.startDate).getTime() >= now), [data, now]);
  const past = useMemo(() => data.filter((e) => new Date(e.startDate).getTime() < now).reverse(), [data, now]);
  const source = range === 'upcoming' ? upcoming : past;
  const categories = useMemo(() => ['All', ...new Set(source.map((e) => e.category).filter(Boolean))], [source]);
  const filtered = category === 'All' ? source : source.filter((e) => e.category === category);
  return (
    <>
      <PageHero eyebrow={t('events.eyebrow')} title={t('events.title')} description={t('events.description')} />
      <section className="section"><div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="mb-6 flex gap-2">
          <button onClick={() => { setRange('upcoming'); setCategory('All'); }} className={`rounded-full px-5 py-2.5 text-sm font-semibold transition ${range === 'upcoming' ? 'bg-primary text-white' : 'bg-[color-mix(in_srgb,var(--muted)_10%,transparent)] text-muted'}`}>{t('events.upcoming')} ({upcoming.length})</button>
          <button onClick={() => { setRange('past'); setCategory('All'); }} className={`rounded-full px-5 py-2.5 text-sm font-semibold transition ${range === 'past' ? 'bg-primary text-white' : 'bg-[color-mix(in_srgb,var(--muted)_10%,transparent)] text-muted'}`}>{t('events.past')} ({past.length})</button>
        </div>
        <div className="mb-10 flex flex-wrap gap-2">{categories.map((c) => <button key={c} onClick={() => setCategory(c)} className={`rounded-full px-4 py-2 text-xs font-semibold transition ${category === c ? 'bg-primary text-white' : 'bg-[color-mix(in_srgb,var(--muted)_10%,transparent)] text-muted hover:text-ink'}`}>{c}</button>)}</div>
        {loading ? <div className="grid gap-6 md:grid-cols-3"><div className="skeleton h-72" /><div className="skeleton h-72" /><div className="skeleton h-72" /></div> : filtered.length ? <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{filtered.map((e, i) => <EventCard key={e._id} event={e} index={i} />)}</div> : <EmptyState title={range === 'upcoming' ? t('events.noUpcoming') : t('events.noPast')} message={t('events.hint')} icon="Calendar" />}
      </div></section>
    </>
  );
}

export function EventDetail() {
  const { t } = useI18n();
  const { slug } = useParams();
  const [event, setEvent] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => { api.get(`/public/events/slug/${slug}`).then(setEvent).catch((e) => setError(e.message)); }, [slug]);
  if (error) return <div className="mx-auto max-w-3xl px-5 py-32"><EmptyState title={t('events.notFound')} message={error} icon="Calendar" /></div>;
  if (!event) return <div className="flex min-h-screen items-center justify-center"><Spinner /></div>;
  return (
    <>
      <PageHero eyebrow={event.category} title={event.title} description={event.description} image={event.poster} />
      <section className="section"><div className="mx-auto grid max-w-5xl gap-8 px-5 sm:px-8 lg:grid-cols-[1.4fr_1fr]">
        <div><h2 className="font-display text-3xl">{t('events.details')}</h2><p className="mt-4 leading-relaxed text-muted">{event.description}</p>
          {event.images?.length > 0 && <div className="mt-8 grid grid-cols-2 gap-3">{event.images.map((img, i) => <img key={i} src={img} alt="" loading="lazy" className="aspect-video w-full rounded-xl object-cover" />)}</div>}
        </div>
        <aside className="card h-fit p-7"><h3 className="font-display text-2xl">{t('events.whenWhere')}</h3>
          <div className="mt-5 space-y-4 text-sm"><p className="flex gap-3"><Icon name="CalendarDays" size={18} className="text-primary" /> {formatDate(event.startDate)}</p><p className="flex gap-3"><Icon name="Clock" size={18} className="text-primary" /> {formatTime(event.startDate)}{event.endDate ? ` – ${formatTime(event.endDate)}` : ''}</p>{event.location && <p className="flex gap-3"><Icon name="MapPin" size={18} className="text-primary" /> {event.location}</p>}</div>
          {event.registrationLink && <a href={event.registrationLink} target="_blank" rel="noreferrer" className="btn btn-primary mt-7 w-full"><Icon name="ExternalLink" size={16} /> {t('events.registerHere')}</a>}
          <Link to="/events" className="btn btn-ghost mt-3 w-full">{t('events.back')}</Link>
        </aside>
      </div></section>
    </>
  );
}

export function Sermons() {
  const { t } = useI18n();
  const { data, loading } = usePublicList('sermons', 'limit=60&sort=-date');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const categories = useMemo(() => ['All', ...new Set(data.map((s) => s.category).filter(Boolean))], [data]);
  const filtered = data.filter((s) => (category === 'All' || s.category === category) && `${s.title} ${s.speaker} ${s.verse} ${s.description}`.toLowerCase().includes(search.toLowerCase()));
  return (
    <>
      <PageHero eyebrow={t('sermons.eyebrow')} title={t('sermons.title')} description={t('sermons.description')} />
      <section className="section"><div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="mb-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-sm"><Icon name="Search" size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t('sermons.search')} className="admin-input !pl-10" /></div>
          <div className="flex flex-wrap gap-2">{categories.map((c) => <button key={c} onClick={() => setCategory(c)} className={`rounded-full px-4 py-2 text-xs font-semibold transition ${category === c ? 'bg-primary text-white' : 'bg-[color-mix(in_srgb,var(--muted)_10%,transparent)] text-muted hover:text-ink'}`}>{c}</button>)}</div>
        </div>
        {loading ? <div className="grid gap-6 md:grid-cols-3"><div className="skeleton h-72" /><div className="skeleton h-72" /><div className="skeleton h-72" /></div> : filtered.length ? <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{filtered.map((s, i) => <SermonCard key={s._id} sermon={s} index={i} />)}</div> : <EmptyState title={t('sermons.none')} message={t('sermons.hint')} icon="BookOpen" />}
      </div></section>
    </>
  );
}

export function SermonDetail() {
  const { t } = useI18n();
  const { slug } = useParams();
  const [sermon, setSermon] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => { api.get(`/public/sermons/slug/${slug}`).then(setSermon).catch((e) => setError(e.message)); }, [slug]);
  if (error) return <div className="mx-auto max-w-3xl px-5 py-32"><EmptyState title={t('sermons.notFound')} message={error} icon="BookOpen" /></div>;
  if (!sermon) return <div className="flex min-h-screen items-center justify-center"><Spinner /></div>;
  const id = sermon.videoUrl?.match(/(?:v=|youtu\.be\/|embed\/)([\w-]{11})/)?.[1];
  return (
    <><PageHero eyebrow={`${sermon.series || sermon.category} · ${formatDate(sermon.date)}`} title={sermon.title} description={`${sermon.speaker || ''} ${sermon.verse ? `· ${sermon.verse}` : ''}`} image={sermon.thumbnail} />
      <section className="section"><div className="mx-auto max-w-4xl px-5 sm:px-8">
        {id && <div className="aspect-video overflow-hidden rounded-[var(--radius)] bg-slate-900 shadow-2xl"><iframe className="h-full w-full" src={`https://www.youtube.com/embed/${id}`} title={sermon.title} allowFullScreen /></div>}
        {!id && sermon.audioUrl && <audio controls src={sermon.audioUrl} className="w-full" />}
        <h2 className="mt-10 font-display text-3xl">{t('sermons.notes')}</h2><p className="mt-4 leading-relaxed text-muted">{sermon.description}</p>
        {sermon.verseText && <blockquote className="mt-8 rounded-[var(--radius)] bg-secondary/60 p-6 font-display text-xl italic">“{sermon.verseText}”<span className="mt-2 block text-sm not-italic text-primary">— {sermon.verse}</span></blockquote>}
        <Link to="/sermons" className="btn btn-outline mt-8">{t('sermons.back')}</Link>
      </div></section>
    </>
  );
}

export function Ministries() {
  const { t } = useI18n();
  const { data, loading } = usePublicList('ministries', 'limit=50&sort=order');
  return (
    <>
      <PageHero eyebrow={t('ministries.eyebrow')} title={t('ministries.title')} description={t('ministries.description')} />
      <section className="section"><div className="mx-auto max-w-7xl px-5 sm:px-8">{loading ? <div className="grid gap-6 md:grid-cols-3"><div className="skeleton h-80" /><div className="skeleton h-80" /><div className="skeleton h-80" /></div> : data.length ? <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{data.map((m, i) => <Reveal key={m._id} delay={i * 0.05}><div id={m.slug} className="card h-full overflow-hidden">
        {m.image && <img src={m.image} alt={m.name} loading="lazy" className="h-48 w-full object-cover" />}
        <div className="p-7"><div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary"><Icon name={m.icon || 'Heart'} size={22} /></div><h2 className="mt-4 font-display text-2xl">{m.name}</h2><p className="mt-2 text-sm leading-relaxed text-muted">{m.description}</p>
          <div className="mt-5 space-y-2 text-xs text-muted">{m.leader && <p className="flex gap-2"><Icon name="User" size={14} /> {t('ministries.ledBy')} {m.leader}</p>}{m.meetingTime && <p className="flex gap-2"><Icon name="Clock" size={14} /> {m.meetingTime}</p>}</div>
          <Link to="/contact" className="btn btn-outline mt-6">{t('ministries.involved')}</Link>
        </div></div></Reveal>)}</div> : <EmptyState title={t('ministries.none')} message={t('ministries.noneHint')} icon="Heart" />}</div></section>
    </>
  );
}

export function Gallery() {
  const { t } = useI18n();
  const { data: albums } = usePublicList('albums', 'limit=30&sort=order');
  const { data: allItems, loading } = usePublicList('gallery', 'limit=100&sort=order');
  const [album, setAlbum] = useState('All');
  const filtered = album === 'All' ? allItems : allItems.filter((g) => g.album?._id === album || g.album === album);
  return (
    <>
      <PageHero eyebrow={t('gallery.eyebrow')} title={t('gallery.title')} description={t('gallery.description')} />
      <section className="section"><div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="mb-8 flex flex-wrap gap-2"><button onClick={() => setAlbum('All')} className={`rounded-full px-4 py-2 text-xs font-semibold ${album === 'All' ? 'bg-primary text-white' : 'bg-[color-mix(in_srgb,var(--muted)_10%,transparent)] text-muted'}`}>{t('common.all')}</button>
          {albums.map((a) => <button key={a._id} onClick={() => setAlbum(a._id)} className={`rounded-full px-4 py-2 text-xs font-semibold ${album === a._id ? 'bg-primary text-white' : 'bg-[color-mix(in_srgb,var(--muted)_10%,transparent)] text-muted'}`}>{a.title}</button>)}</div>
        {loading ? <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{Array.from({ length: 8 }, (_, i) => <div key={i} className="skeleton aspect-square" />)}</div> : filtered.length ? <GalleryGrid items={filtered} /> : <EmptyState title={t('gallery.empty')} icon="ImageIcon" />}
      </div></section>
    </>
  );
}

export function Prayer() {
  const { t } = useI18n();
  const sections = useSite().sections.filter((s) => s.type === 'prayer');
  if (sections.length) return <section className="pt-20"><section className="relative overflow-hidden py-24">
    <img src={sections[0].image || FALLBACK_IMAGE} alt="" onError={fallbackOnError} className="absolute inset-0 h-full w-full object-cover" /><div className="absolute inset-0 bg-slate-950/80" />
    <div className="relative mx-auto grid max-w-6xl gap-10 px-5 sm:px-8 lg:grid-cols-2">
      <div className="text-white"><span className="eyebrow !text-amber-200">{t('common.prayerChanges')}</span><h1 className="mt-4 font-display text-4xl sm:text-6xl">{sections[0].title || t('prayer.title')}</h1><p className="mt-5 max-w-lg leading-relaxed text-white/70">{sections[0].description || t('prayer.description')}</p><p className="mt-8 font-display text-xl italic text-amber-100">{t('common.prayerQuote')}</p><p className="mt-1 text-sm text-white/50">— 1 Peter 5:7</p></div>
      <PrayerForm />
    </div></section></section>;
  return <><PageHero eyebrow={t('prayer.eyebrow')} title={t('prayer.title')} description={t('prayer.description')} /><section className="section"><div className="mx-auto max-w-2xl px-5"><PrayerForm /></div></section></>;
}

function PrayerForm() {
  const { t } = useI18n();
  const [form, setForm] = useState({ name: '', email: '', request: '', isPrivate: true });
  const [status, setStatus] = useState({ loading: false, message: '', error: false });
  const submit = async (e) => {
    e.preventDefault(); setStatus({ loading: true, message: '', error: false });
    try { const res = await api.post('/public/prayer-requests', form); setStatus({ loading: false, message: res.message, error: false }); setForm({ name: '', email: '', request: '', isPrivate: true }); }
    catch (err) { setStatus({ loading: false, message: err.message, error: true }); }
  };
  return <form onSubmit={submit} className="glass-dark rounded-[var(--radius)] p-6 text-white sm:p-8">
    <h2 className="font-display text-2xl">{t('prayer.formTitle')}</h2>
    <div className="mt-6 grid gap-4 sm:grid-cols-2"><label><span className="mb-1.5 block text-xs text-white/70">{t('prayer.name')}</span><input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="admin-input !border-white/20 !bg-white/10 !text-white" /></label><label><span className="mb-1.5 block text-xs text-white/70">{t('prayer.email')}</span><input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="admin-input !border-white/20 !bg-white/10 !text-white" /></label></div>
    <label className="mt-4 block"><span className="mb-1.5 block text-xs text-white/70">{t('prayer.request')}</span><textarea required minLength={10} rows={5} value={form.request} onChange={(e) => setForm({ ...form, request: e.target.value })} className="admin-input !border-white/20 !bg-white/10 !text-white" placeholder={t('prayer.placeholder')} /></label>
    <label className="mt-4 flex items-center gap-2 text-xs text-white/70"><input type="checkbox" checked={form.isPrivate} onChange={(e) => setForm({ ...form, isPrivate: e.target.checked })} className="accent-amber-400" /> {t('prayer.private')}</label>
    <button disabled={status.loading} className="btn btn-primary mt-6 w-full">{status.loading ? <Spinner size={16} /> : <><Icon name="Send" size={16} /> {t('prayer.submit')}</>}</button>
    {status.message && <p className={`mt-3 text-sm ${status.error ? 'text-red-300' : 'text-emerald-300'}`}>{status.message}</p>}
  </form>;
}

export function Contact() {
  const { settings } = useSite();
  const { t } = useI18n();
  return (
    <><PageHero eyebrow={t('contact.eyebrow')} title={t('contact.title')} description={t('contact.description')} image={settings.heroImage} />
      <section className="section"><div className="mx-auto max-w-6xl px-5 sm:px-8"><div className="grid gap-8 lg:grid-cols-2">
        <div className="card p-7"><h2 className="font-display text-2xl">{t('contact.visit')}</h2><div className="mt-6 space-y-4">{settings.address && <p className="flex gap-3"><Icon name="MapPin" className="text-primary" /> {settings.address}</p>}{settings.phone && <p className="flex gap-3"><Icon name="Phone" className="text-primary" /> <a href={`tel:${settings.phone}`}>{settings.phone}</a></p>}{settings.email && <p className="flex gap-3"><Icon name="Mail" className="text-primary" /> <a href={`mailto:${settings.email}`}>{settings.email}</a></p>}{settings.serviceTimes && <p className="flex gap-3"><Icon name="Clock" className="text-primary" /> {settings.serviceTimes}</p>}</div>
          <div className="mt-6 aspect-video overflow-hidden rounded-xl"><iframe title={t('common.mapTitle')} className="h-full w-full" loading="lazy" src={`https://maps.google.com/maps?q=${encodeURIComponent(settings.address || 'Springfield, IL')}&t=&z=14&ie=UTF8&iwloc=&output=embed`} /></div>
        </div>
        <ContactForm />
      </div></div></section>
    </>
  );
}

function ContactForm() {
  const { t } = useI18n();
  const [form, setForm] = useState({ name: '', email: '', phone: '', subject: '', message: '' });
  const [status, setStatus] = useState({ loading: false, message: '', error: false });
  const submit = async (e) => { e.preventDefault(); setStatus({ loading: true, message: '', error: false });
    try { const res = await api.post('/public/messages', form); setStatus({ loading: false, message: res.message, error: false }); setForm({ name: '', email: '', phone: '', subject: '', message: '' }); }
    catch (err) { setStatus({ loading: false, message: err.message, error: true }); } };
  return <form onSubmit={submit} className="card p-7 sm:p-8"><h2 className="font-display text-2xl">{t('contact.formTitle')}</h2><div className="mt-6 grid gap-4 sm:grid-cols-2"><label><span className="admin-label">{t('contact.name')}</span><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="admin-input" /></label><label><span className="admin-label">{t('contact.email')}</span><input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="admin-input" /></label><label><span className="admin-label">{t('contact.phone')}</span><input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="admin-input" /></label><label><span className="admin-label">{t('contact.subject')}</span><input value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} className="admin-input" /></label></div><label className="mt-4 block"><span className="admin-label">{t('contact.message')}</span><textarea required rows={6} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} className="admin-input" /></label><button disabled={status.loading} className="btn btn-primary mt-6">{status.loading ? <Spinner size={16} /> : <><Icon name="Send" size={16} /> {t('contact.send')}</>}</button>{status.message && <p className={`mt-3 text-sm ${status.error ? 'text-red-500' : 'text-emerald-600'}`}>{status.message}</p>}</form>;
}

export function DynamicPage() {
  const { t } = useI18n();
  const { slug } = useParams();
  const [page, setPage] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => { api.get(`/public/pages/slug/${slug}`).then(setPage).catch((e) => setError(e.message)); }, [slug]);
  if (error) return <div className="mx-auto max-w-3xl px-5 py-32"><EmptyState title={t('error.notFoundTitle')} message={error} icon="FileText" /></div>;
  if (!page) return <div className="flex min-h-screen items-center justify-center"><Spinner /></div>;
  return <><PageHero eyebrow={t('brand.name')} title={page.title} /><section className="section"><div className="prose-church mx-auto max-w-3xl px-5 sm:px-8" dangerouslySetInnerHTML={{ __html: page.content }} /></section></>;
}

export function NotFound() {
  const { t } = useI18n();
  return <div className="flex min-h-[70vh] flex-col items-center justify-center px-5 text-center"><p className="font-display text-8xl text-primary">404</p><h1 className="mt-4 font-display text-3xl">{t('error.notFoundTitle')}</h1><p className="mt-3 text-muted">{t('error.notFoundText')}</p><Link to="/" className="btn btn-primary mt-8">{t('common.backHome')}</Link></div>;
}
