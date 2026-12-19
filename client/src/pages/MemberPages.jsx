import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import QRCode from 'qrcode';
import Icon from '../components/Icon';
import ThemePreview from '../components/ThemePreview';
import { EmptyState, Spinner } from '../components/ui';
import { formatDate, formatTime } from '../components/SectionRenderer';
import { api } from '../lib/api';
import { renderGoogleButton } from '../lib/google';
import { useMember } from '../store/member';
import { useTheme } from '../store/theme';
import { useAuth } from '../store/auth';
import { useToast } from '../store/toast';
import { useI18n } from '../i18n';
import { useSite } from '../context/SiteContext';

const money = (amount, currency = 'usd') => {
  try { return new Intl.NumberFormat('en-US', { style: 'currency', currency: String(currency).toUpperCase() }).format(Number(amount) || 0); }
  catch { return `${amount}`; }
};

/* ------------------------------- Sign in ------------------------------ */
function GoogleSignIn({ clientId, onCredential }) {
  const holder = useRef(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!clientId || !holder.current) return undefined;
    let cancelled = false;
    renderGoogleButton(holder.current, clientId, onCredential)
      .then(() => !cancelled && setError(''))
      .catch((err) => !cancelled && setError(err.message));
    return () => { cancelled = true; };
  }, [clientId, onCredential]);

  return (
    <div className="min-h-[44px]">
      <div ref={holder} className="flex justify-center" />
      {error && <p className="mt-2 text-center text-xs text-muted">{error}</p>}
    </div>
  );
}

export function MemberAuth() {
  const { t } = useI18n();
  const { settings } = useSite();
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', confirm: '', terms: false, remember: true });
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [googleClientId, setGoogleClientId] = useState('');
  const login = useMember((s) => s.login);
  const register = useMember((s) => s.register);
  const loginWithGoogle = useMember((s) => s.loginWithGoogle);
  const navigate = useNavigate();

  useEffect(() => {
    api.get('/public/auth-config')
      .then((cfg) => setGoogleClientId(cfg.googleEnabled ? cfg.googleClientId : ''))
      .catch(() => setGoogleClientId(''));
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setMessage(''); setError('');
    let ok = false;
    if (mode === 'login') {
      ok = await login(form.email, form.password, form.remember);
    } else if (mode === 'register') {
      if (form.password !== form.confirm) { setBusy(false); setError(t('auth.passwordMismatch')); return; }
      if (!form.terms) { setBusy(false); setError(t('auth.termsRequired')); return; }
      ok = await register({ name: form.name, email: form.email, password: form.password, phone: form.phone, termsAccepted: true }, form.remember);
    } else {
      try {
        const res = await api.post('/member/forgot', { email: form.email });
        setMessage(res.devToken ? `Development reset token: ${res.devToken}` : res.message);
      } catch (err) { setError(err.message); }
    }
    setBusy(false);
    if (ok) navigate('/member');
    else if (mode !== 'forgot') setError(useMember.getState().error);
  };

  const onGoogle = async (credential) => {
    setError(''); setBusy(true);
    const ok = await loginWithGoogle(credential, form.remember);
    setBusy(false);
    if (ok) navigate('/member');
    else setError(useMember.getState().error);
  };

  return (
    <section className="relative min-h-[80vh] overflow-hidden py-24">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,color-mix(in_srgb,var(--primary)_18%,transparent),transparent_60%)]" />
      <div className="relative mx-auto max-w-md px-5">
        <div className="text-center">
          <span className="mx-auto flex h-16 w-16 items-center justify-center overflow-hidden rounded-2xl bg-white shadow-lg ring-1 ring-black/5">{<img src={settings.logo || '/branding/logo.png'} alt={t('brand.name')} className="h-full w-full object-contain p-1.5" onError={(e)=>{e.currentTarget.style.display='none'; e.currentTarget.nextElementSibling?.classList.remove('hidden');}} />}<span className="hidden h-full w-full items-center justify-center bg-primary text-white"><Icon name="Users" size={26} /></span></span>
          <h1 className="mt-4 font-display text-4xl">{mode === 'login' ? t('auth.signInTitle') : mode === 'register' ? t('auth.registerTitle') : t('auth.forgotTitle')}</h1>
          <p className="mt-2 text-sm text-muted">{mode === 'login' ? t('auth.signInHint') : mode === 'register' ? t('auth.registerHint') : t('auth.forgotHint')}</p>
        </div>

        <form onSubmit={submit} className="card mt-8 space-y-4 p-7" noValidate>
          {mode !== 'forgot' && googleClientId && (
            <div>
              <GoogleSignIn clientId={googleClientId} onCredential={onGoogle} />
              <div className="my-4 flex items-center gap-3 text-[0.68rem] uppercase tracking-widest text-muted"><span className="h-px flex-1 bg-[color-mix(in_srgb,var(--muted)_25%,transparent)]" /> {t('common.orUseEmail')} <span className="h-px flex-1 bg-[color-mix(in_srgb,var(--muted)_25%,transparent)]" /></div>
            </div>
          )}
          {mode === 'register' && <label className="block"><span className="admin-label">{t('auth.fullName')}</span><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="admin-input" autoComplete="name" /></label>}
          <label className="block"><span className="admin-label">{t('auth.email')}</span><input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="admin-input" autoComplete="email" /></label>
          {mode === 'register' && <label className="block"><span className="admin-label">{t('auth.phone')}</span><input type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="admin-input" autoComplete="tel" /></label>}
          {mode !== 'forgot' && (
            <label className="block"><span className="admin-label">{t('auth.password')}</span>
              <div className="relative">
                <input required minLength={8} type={showPassword ? 'text' : 'password'} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="admin-input pr-11" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} />
                <button type="button" onClick={() => setShowPassword((v) => !v)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1.5 text-muted hover:text-ink" aria-label={showPassword ? t('common.hidePassword') : t('common.showPassword')}>{showPassword ? <Icon name="EyeOff" size={16} /> : <Icon name="Eye" size={16} />}</button>
              </div>
            </label>
          )}
          {mode === 'register' && (
            <>
              <label className="block"><span className="admin-label">{t('auth.confirm')}</span><input required minLength={8} type={showPassword ? 'text' : 'password'} value={form.confirm} onChange={(e) => setForm({ ...form, confirm: e.target.value })} className="admin-input" autoComplete="new-password" /></label>
              <label className="flex items-start gap-2 text-xs text-muted"><input required type="checkbox" checked={form.terms} onChange={(e) => setForm({ ...form, terms: e.target.checked })} className="mt-0.5" /> <span>{t('auth.terms')}</span></label>
            </>
          )}
          {mode === 'login' && (
            <label className="flex items-center gap-2 text-xs text-muted"><input type="checkbox" checked={form.remember} onChange={(e) => setForm({ ...form, remember: e.target.checked })} /> {t('auth.remember')}</label>
          )}
          {error && <p className="rounded-lg bg-red-500/10 p-3 text-sm text-red-600">{error}</p>}
          {message && <p className="rounded-lg bg-[color-mix(in_srgb,var(--secondary)_55%,transparent)] p-3 text-sm text-muted">{message}</p>}
          <button disabled={busy} className="btn btn-primary w-full">{busy ? <Spinner size={16} /> : <>{mode === 'login' ? t('auth.signIn') : mode === 'register' ? t('auth.createAccount') : t('auth.sendReset')} <Icon name="ArrowRight" size={16} /></>}</button>
          <div className="flex items-center justify-between text-xs">
            <button type="button" onClick={() => { setMode(mode === 'register' ? 'login' : 'register'); setError(''); setMessage(''); }} className="text-primary hover:underline">
              {mode === 'register' ? t('auth.haveAccount') : mode === 'forgot' ? t('auth.backToSignIn') : t('auth.createOne')}
            </button>
            {mode === 'login' && <button type="button" onClick={() => { setMode('forgot'); setError(''); }} className="text-muted hover:text-ink">{t('auth.forgot')}</button>}
          </div>
        </form>
        <p className="mt-6 text-center text-xs text-muted">{t('auth.staff')} <Link to="/admin" className="text-primary underline">{t('auth.openAdmin')}</Link></p>
      </div>
    </section>
  );
}

/* -------------------------------- Portal ------------------------------ */
export function MemberPortal() {
  const { token } = useMember();
  return token ? <MemberDashboard /> : <MemberAuth />;
}

function QrCard({ card }) {
  const { t } = useI18n();
  const { settings } = useSite();
  const [qr, setQr] = useState('');
  useEffect(() => {
    if (!card?.checkInUrl) { setQr(''); return; }
    QRCode.toDataURL(card.checkInUrl, { width: 320, margin: 1, color: { dark: '#101624', light: '#ffffff' } })
      .then(setQr).catch(() => setQr(''));
  }, [card?.checkInUrl]);

  if (!card) return <div className="skeleton h-64" />;
  return (
    <div className="overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-[#101624] via-[#1b2438] to-[#3b2f14] p-6 text-white shadow-2xl">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-[0.6rem] uppercase tracking-[0.25em] text-amber-300/80">{t('brand.name')}</p>
          <h3 className="mt-1 font-display text-2xl">{card.name}</h3>
          <p className="text-xs text-white/60">{card.membershipNo}</p>
        </div>
        <img src={settings.logo || '/branding/logo.png'} alt={t('brand.name')} className="h-10 w-10 rounded-lg bg-white/10 object-contain p-1" onError={(e)=>{e.currentTarget.style.display='none'; e.currentTarget.nextElementSibling?.classList.remove('hidden');}} />
        <span className="hidden"><Icon name="Cross" size={26} className="text-amber-300" /></span>
      </div>
      <div className="mt-5 flex items-center gap-4 rounded-xl bg-white p-3">
        {qr ? <img src={qr} alt={t('member.qrAlt')} className="h-28 w-28" /> : <div className="skeleton h-28 w-28" />}
        <div className="text-slate-900">
          <p className="text-[0.6rem] font-bold uppercase tracking-widest text-slate-500">{t('member.digitalCard')}</p>
          <p className="mt-1 text-xs text-slate-600">{t('member.cardHint')}</p>
          <p className="mt-2 text-[0.62rem] text-slate-400">{t('member.memberSince')} {formatDate(card.joinedAt)}</p>
        </div>
      </div>
      <button onClick={() => window.print()} className="mt-4 w-full rounded-lg border border-white/20 py-2 text-xs text-white/80 transition hover:bg-white/10"><Icon name="Download" size={13} className="mr-1.5 inline" /> {t('member.printCard')}</button>
    </div>
  );
}

const TABS = [
  { id: 'overview', label: 'member.overview', icon: 'LayoutDashboard' },
  { id: 'card', label: 'member.card', icon: 'Users' },
  { id: 'events', label: 'member.events', icon: 'CalendarDays' },
  { id: 'attendance', label: 'member.attendance', icon: 'CheckCircle2' },
  { id: 'giving', label: 'member.giving', icon: 'Gift' },
  { id: 'prayer', label: 'member.prayer', icon: 'HandHeart' },
  { id: 'theme', label: 'member.theme', icon: 'Palette' },
  { id: 'profile', label: 'member.profile', icon: 'Settings' }
];

export function MemberDashboard() {
  const { t } = useI18n();
  const { member, logout, token, setMember } = useMember();
  const [tab, setTab] = useState('overview');
  const [data, setData] = useState(null);
  const [card, setCard] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [prayers, setPrayers] = useState([]);
  const [prayerText, setPrayerText] = useState('');
  const [prayerPrivate, setPrayerPrivate] = useState(true);
  const [profile, setProfile] = useState(null);
  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '' });
  const [studio, setStudio] = useState(null);
  const [introEnabled, setIntroEnabled] = useState(true);
  const [photoBusy, setPhotoBusy] = useState(false);
  const photoInput = useRef(null);
  const applySiteTheme = useTheme((s) => s.apply);
  const activeTheme = useTheme((s) => s.active);
  const resetSiteTheme = useTheme((s) => s.reset);
  const push = useToast((s) => s.push);
  const navigate = useNavigate();

  const load = () => {
    api.get('/member/dashboard').then(setData).catch((err) => {
      // An expired stored session must return to the sign-in form.
      if (err.status === 401) { logout(); return; }
      setError(err.message);
    });
    api.get('/member/card').then(setCard).catch(() => {});
  };
  useEffect(() => { if (token) load(); }, [token]);
  useEffect(() => { if (data?.member) setProfile({ name: data.member.name, phone: data.member.phone || '', address: data.member.address || '', emergencyContact: data.member.emergencyContact || '', birthday: data.member.birthday ? new Date(data.member.birthday).toISOString().slice(0, 10) : '' }); }, [data?.member]);
  useEffect(() => {
    if (tab !== 'prayer' || !token) return;
    api.get('/member/prayer-requests').then((r) => setPrayers(r.data)).catch(() => {});
  }, [tab, token]);
  useEffect(() => {
    if (tab !== 'theme' || !token) return;
    api.get('/member/theme-studio').then((r) => { setStudio(r); setIntroEnabled(r.introEnabled !== false); }).catch(() => {});
  }, [tab, token]);

  const registeredIds = useMemo(() => new Set((data?.registrations || []).filter((r) => r.status !== 'cancelled').map((r) => r.event?._id)), [data]);
  const registeredCount = (data?.registrations || []).filter((r) => r.status !== 'cancelled').length;

  const registerEvent = async (eventId) => {
    setBusy(eventId);
    try {
      await api.post(`/member/events/${eventId}/register`, {});
      push('You are registered. We will see you there!');
      load();
    } catch (err) { push(err.message, 'error'); } finally { setBusy(''); }
  };
  const cancelEvent = async (eventId) => {
    setBusy(eventId);
    try { await api.del(`/member/events/${eventId}/register`); push('Registration cancelled'); load(); }
    catch (err) { push(err.message, 'error'); } finally { setBusy(''); }
  };

  const sendPrayer = async (e) => {
    e.preventDefault();
    try {
      await api.post('/member/prayer-requests', { request: prayerText, isPrivate: prayerPrivate });
      setPrayerText(''); push('Your prayer request was sent to the prayer team.');
      const r = await api.get('/member/prayer-requests'); setPrayers(r.data);
    } catch (err) { push(err.message, 'error'); }
  };

  const saveProfile = async (e) => {
    e.preventDefault();
    try {
      const updated = await api.patch('/member/profile', profile);
      setMember(updated); push('Profile updated');
      load();
    } catch (err) { push(err.message, 'error'); }
  };

  const changePassword = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post('/member/change-password', passwords);
      push(res.message); setPasswords({ currentPassword: '', newPassword: '' });
    } catch (err) { push(err.message, 'error'); }
  };

  const signOut = async () => { await logout(); push('Signed out'); navigate('/login', { replace: true }); };

  const toggleIntro = async (value) => {
    setIntroEnabled(value);
    try { await api.patch('/member/preferences', { introEnabled: value }); push(value ? 'Intro will play on your next visit' : 'Intro turned off for your account'); }
    catch (err) { setIntroEnabled(!value); push(err.message, 'error'); }
  };

  const uploadPhoto = async (file) => {
    if (!file) return;
    setPhotoBusy(true);
    try {
      const form = new FormData();
      form.append('file', file);
      const res = await api.post('/member/photo', form);
      setMember({ ...member, photo: res.photo });
      push('Profile picture updated');
    } catch (err) { push(err.message, 'error'); } finally { setPhotoBusy(false); }
  };

  if (error) return <div className="mx-auto max-w-3xl px-5 py-24"><EmptyState title={t('member.loadError')} message={error} icon="Users" action={<button onClick={load} className="btn btn-primary">{t('common.tryAgain')}</button>} /></div>;
  if (!data) return <div className="flex min-h-[70vh] items-center justify-center"><Spinner size={30} /></div>;

  return (
    <div className="bg-[color-mix(in_srgb,var(--secondary)_20%,transparent)] pb-12 pt-24">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <span className="eyebrow">{t('member.portal')}</span>
            <h1 className="mt-2 font-display text-3xl sm:text-4xl">{t('member.welcome', { name: member?.name?.split(' ')[0] || t('member.friend') })}</h1>
            <p className="mt-1 text-sm text-muted">{member?.membershipNo} Â· {member?.email}</p>
          </div>
          <button onClick={signOut} className="btn btn-outline self-start"><Icon name="LogOut" size={16} /> {t('member.signOut')}</button>
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-[240px_1fr]">
          <nav className="card h-fit p-2">
            {TABS.map((item) => (
              <button key={item.id} onClick={() => setTab(item.id)} className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition ${tab === item.id ? 'bg-primary/10 text-primary' : 'text-muted hover:bg-primary/5'}`}>
                <Icon name={item.icon} size={16} /> {t(item.label)}
              </button>
            ))}
          </nav>

          <div className="min-w-0 space-y-5">
            {tab === 'overview' && (
              <>
                <div className="grid gap-4 sm:grid-cols-3">
                  {[
                    { label: t('member.statServices'), value: data.stats.attendance, icon: 'CheckCircle2' },
                    { label: t('member.statRegistrations'), value: data.stats.registrations, icon: 'CalendarDays' },
                    { label: t('member.statGiving'), value: money(data.stats.donationsTotal), icon: 'Gift' }
                  ].map((s) => <div key={s.label} className="card p-5"><span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary"><Icon name={s.icon} size={18} /></span><p className="mt-3 text-2xl font-semibold">{s.value}</p><p className="text-xs text-muted">{s.label}</p></div>)}
                </div>
                <div className="grid gap-5 lg:grid-cols-2">
                  <QrCard card={card} />
                  <div className="card p-6">
                    <h2 className="font-display text-xl">{t('member.nextEvents')}</h2>
                    {data.upcomingEvents.length ? <div className="mt-4 space-y-3">{data.upcomingEvents.slice(0, 4).map((e) => (
                      <div key={e._id} className="flex items-center gap-3 rounded-xl bg-[color-mix(in_srgb,var(--secondary)_45%,transparent)] p-3">
                        <span className="flex h-10 w-10 flex-col items-center justify-center rounded-lg bg-primary/15 text-primary"><span className="text-sm font-bold leading-none">{new Date(e.startDate).getDate()}</span><span className="text-[0.55rem] uppercase">{new Date(e.startDate).toLocaleString('en', { month: 'short' })}</span></span>
                        <div className="min-w-0 flex-1"><p className="truncate text-xs font-semibold">{e.title}</p><p className="text-[0.68rem] text-muted">{formatTime(e.startDate)} Â· {e.location || t('brand.name')}</p></div>
                        <Link to={`/events/${e.slug}`} className="text-primary"><Icon name="ArrowRight" size={16} /></Link>
                      </div>
                    ))}</div> : <p className="mt-3 text-sm text-muted">{t('member.noUpcoming')}</p>}
                  </div>
                </div>
                <div className="card p-6">
                  <div className="flex items-center justify-between"><h2 className="font-display text-xl">{t('member.latestSermons')}</h2><Link to="/sermons" className="text-xs text-primary">{t('member.allSermons')}</Link></div>
                  <div className="mt-4 grid gap-3 sm:grid-cols-3">{data.latestSermons.map((s) => <Link key={s._id} to={`/sermons/${s.slug}`} className="rounded-xl border border-[color-mix(in_srgb,var(--muted)_15%,transparent)] p-4 text-sm transition hover:border-primary"><p className="font-semibold">{s.title}</p><p className="mt-1 text-xs text-muted">{s.speaker}</p></Link>)}</div>
                </div>
              </>
            )}

            {tab === 'card' && <div className="grid gap-5 lg:grid-cols-2"><QrCard card={card} /><div className="card p-6"><h2 className="font-display text-xl">{t('member.howCard')}</h2><ul className="mt-4 space-y-3 text-sm text-muted"><li className="flex gap-2"><Icon name="Check" size={16} className="mt-0.5 text-primary" /> {t('member.cardNote')}</li><li className="flex gap-2"><Icon name="Check" size={16} className="mt-0.5 text-primary" /> {t('member.cardNote2')}</li><li className="flex gap-2"><Icon name="Check" size={16} className="mt-0.5 text-primary" /> {t('member.cardNote3')}</li></ul></div></div>}

            {tab === 'events' && (
              <div className="card p-6">
                <h2 className="font-display text-xl">{t('member.upcomingEvents')}</h2>
                <p className="mt-1 text-sm text-muted">{t('member.registrations', { count: registeredCount })}</p>
                <div className="mt-5 space-y-3">{data.upcomingEvents.length ? data.upcomingEvents.map((e) => (
                  <div key={e._id} className="flex flex-col gap-3 rounded-xl border border-[color-mix(in_srgb,var(--muted)_15%,transparent)] p-4 sm:flex-row sm:items-center">
                    <div className="min-w-0 flex-1"><p className="font-semibold">{e.title}</p><p className="mt-1 text-xs text-muted">{formatDate(e.startDate)} Â· {formatTime(e.startDate)} Â· {e.location || t('brand.name')}</p></div>
                    <div className="flex gap-2">
                      <Link to={`/events/${e.slug}`} className="btn btn-ghost !px-3 !py-2 text-xs">{t('common.details')}</Link>
                      {registeredIds.has(e._id)
                        ? <button onClick={() => cancelEvent(e._id)} disabled={busy === e._id} className="btn btn-outline !px-3 !py-2 text-xs">{busy === e._id ? <Spinner size={14} /> : t('member.cancelRegistration')}</button>
                        : <button onClick={() => registerEvent(e._id)} disabled={busy === e._id} className="btn btn-primary !px-3 !py-2 text-xs">{busy === e._id ? <Spinner size={14} /> : t('common.register')}</button>}
                    </div>
                  </div>
                )) : <EmptyState title="No upcoming events" icon="Calendar" />}</div>
              </div>
            )}

            {tab === 'attendance' && (
              <div className="card overflow-hidden">
                <div className="p-6"><h2 className="font-display text-xl">{t('member.attendanceHistory')}</h2><p className="mt-1 text-sm text-muted">{t('member.lastCheckIns', { count: data.attendance.length })}</p></div>
                {data.attendance.length ? <div className="overflow-x-auto"><table className="admin-table w-full min-w-[520px]"><thead><tr><th>{t('member.date')}</th><th>{t('member.serviceEvent')}</th><th>{t('member.method')}</th></tr></thead><tbody>{data.attendance.map((a) => <tr key={a._id}><td>{formatDate(a.date)}</td><td>{a.eventName}</td><td className="capitalize">{a.method}</td></tr>)}</tbody></table></div> : <div className="p-6"><EmptyState title={t('member.noAttendance')} message={t('member.noAttendanceHint')} icon="CheckCircle2" /></div>}
              </div>
            )}

            {tab === 'giving' && (
              <div className="card overflow-hidden">
                <div className="flex items-center justify-between p-6"><div><h2 className="font-display text-xl">{t('member.yourGiving')}</h2><p className="mt-1 text-sm text-muted">{t('member.givingHint')}</p></div><Link to="/donations" className="btn btn-primary !px-4 !py-2 text-xs"><Icon name="Gift" size={15} /> Give</Link></div>
                {data.donations.length ? <div className="overflow-x-auto"><table className="admin-table w-full min-w-[560px]"><thead><tr><th>{t('member.date')}</th><th>{t('member.amount')}</th><th>{t('member.purpose')}</th><th>{t('member.status')}</th><th>{t('member.receipt')}</th></tr></thead><tbody>{data.donations.map((d) => <tr key={d._id}><td>{formatDate(d.createdAt)}</td><td>{money(d.amount, d.currency)}</td><td>{d.purpose}</td><td className="capitalize">{d.status}</td><td>{d.status === 'verified' ? <button onClick={() => api.download(`/public/donations/${encodeURIComponent(d.reference)}/receipt`, `receipt-${d.reference}.pdf`).catch((err) => push(err.message, 'error'))} className="text-primary hover:underline">Download</button> : 'â€”'}</td></tr>)}</tbody></table></div> : <div className="p-6"><EmptyState title={t('member.noGiving')} message={t('member.noGivingHint')} icon="Gift" /></div>}
              </div>
            )}

            {tab === 'prayer' && (
              <div className="space-y-5">
                <form onSubmit={sendPrayer} className="card p-6">
                  <h2 className="font-display text-xl">{t('member.sharePrayer')}</h2>
                  <textarea required minLength={10} rows={4} value={prayerText} onChange={(e) => setPrayerText(e.target.value)} className="admin-input mt-4" placeholder={t('member.prayerPlaceholder')} />
                  <label className="mt-3 flex items-center gap-2 text-sm text-muted"><input type="checkbox" checked={prayerPrivate} onChange={(e) => setPrayerPrivate(e.target.checked)} /> {t('member.prayerPrivate')}</label>
                  <button className="btn btn-primary mt-4"><Icon name="Send" size={16} /> {t('member.sendRequest')}</button>
                </form>
                <div className="card p-6">
                  <h2 className="font-display text-xl">{t('member.yourRequests')}</h2>
                  {prayers.length ? <div className="mt-4 space-y-3">{prayers.map((p) => <div key={p._id} className="rounded-xl bg-[color-mix(in_srgb,var(--secondary)_40%,transparent)] p-4"><p className="text-sm">{p.request}</p><p className="mt-2 text-xs text-muted">{formatDate(p.createdAt)} Â· {p.status} Â· {p.isPrivate ? t('member.private') : t('member.shared')}</p></div>)}</div> : <p className="mt-3 text-sm text-muted">{t('member.noRequests')}</p>}
                </div>
              </div>
            )}

            {tab === 'theme' && (
              <div className="space-y-5">
                <div className="card flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
                  <div><h2 className="font-display text-xl">{t('member.themeTitle')}</h2><p className="mt-1 text-sm text-muted">{t('member.themeHint')}</p></div>
                  <Link to="/theme-studio" className="btn btn-primary"><Icon name="Palette" size={16} /> {t('member.openStudio')}</Link>
                </div>
                <div className="card p-6">
                  <div className="flex items-center justify-between gap-3">
                    <div><h3 className="font-display text-lg">{t('member.activeTheme')}</h3><p className="text-xs text-muted">{activeTheme ? activeTheme.name : t('member.defaultTheme')}</p></div>
                    {activeTheme && <button onClick={async () => { await resetSiteTheme(); push('Default theme restored'); }} className="btn btn-ghost !px-3 !py-2 text-xs">{t('member.reset')}</button>}
                  </div>
                  <div className="mt-4 max-w-sm"><ThemePreview theme={activeTheme || { tokens: undefined }} compact /></div>
                </div>
                <div className="card p-6">
                  <h3 className="font-display text-lg">{t('member.savedThemes')}</h3>
                  {(studio?.saved?.length || studio?.favourites?.length) ? (
                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
                      {[...(studio.saved || []), ...(studio.favourites || [])].filter((t, i, all) => all.findIndex((x) => x._id === t._id) === i).map((t) => (
                        <div key={t._id} className="flex items-center gap-3 rounded-xl border border-[color-mix(in_srgb,var(--muted)_18%,transparent)] p-3">
                          <div className="w-24"><ThemePreview theme={t} compact /></div>
                          <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{t.name}</p><p className="text-[0.7rem] capitalize text-muted">{t.category}</p>
                            <button onClick={() => applySiteTheme(t).then(() => push(`${t.name} applied`))} className="mt-1 text-xs text-primary hover:underline">Apply</button>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : <p className="mt-3 text-sm text-muted">{t('member.noSavedThemes')}</p>}
                </div>
                <div className="card flex items-center justify-between gap-4 p-6">
                  <div><h3 className="font-display text-lg">{t('member.introAnimation')}</h3><p className="text-xs text-muted">{t('member.introHint')}</p></div>
                  <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={introEnabled} onChange={(e) => toggleIntro(e.target.checked)} /> {t('member.enabled')}</label>
                </div>
              </div>
            )}

            {tab === 'profile' && profile && (
              <div className="grid gap-5 lg:grid-cols-2">
                <form onSubmit={saveProfile} className="card space-y-4 p-6">
                  <h2 className="font-display text-xl">{t('member.yourDetails')}</h2>
                  <div className="flex items-center gap-4">
                    <span className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-full bg-primary/10 text-primary">
                      {member?.photo ? <img src={member.photo} alt="Profile" className="h-full w-full object-cover" /> : <Icon name="User" size={26} />}
                    </span>
                    <div>
                      <input ref={photoInput} type="file" accept="image/*" className="hidden" onChange={(e) => uploadPhoto(e.target.files?.[0])} />
                      <button type="button" onClick={() => photoInput.current?.click()} disabled={photoBusy} className="btn btn-ghost !px-3 !py-2 text-xs">{photoBusy ? <Spinner size={14} /> : <Icon name="Upload" size={14} />} {t('member.changePicture')}</button>
                      <p className="mt-1 text-[0.68rem] text-muted">{t('member.photoHint')}</p>
                    </div>
                  </div>
                  <label className="block"><span className="admin-label">{t('auth.fullName')}</span><input required value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} className="admin-input" /></label>
                  <label className="block"><span className="admin-label">{t('common.phone')}</span><input value={profile.phone} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} className="admin-input" /></label>
                  <label className="block"><span className="admin-label">{t('member.address')}</span><input value={profile.address} onChange={(e) => setProfile({ ...profile, address: e.target.value })} className="admin-input" /></label>
                  <label className="block"><span className="admin-label">{t('member.birthday')}</span><input type="date" value={profile.birthday} onChange={(e) => setProfile({ ...profile, birthday: e.target.value })} className="admin-input" /></label>
                  <label className="block"><span className="admin-label">{t('member.emergency')}</span><input value={profile.emergencyContact} onChange={(e) => setProfile({ ...profile, emergencyContact: e.target.value })} className="admin-input" /></label>
                  <button className="btn btn-primary"><Icon name="Check" size={16} /> {t('member.saveProfile')}</button>
                </form>
                <form onSubmit={changePassword} className="card h-fit space-y-4 p-6">
                  <h2 className="font-display text-xl">{t('member.changePassword')}</h2>
                  <label className="block"><span className="admin-label">{t('member.currentPassword')}</span><input required type="password" value={passwords.currentPassword} onChange={(e) => setPasswords({ ...passwords, currentPassword: e.target.value })} className="admin-input" /></label>
                  <label className="block"><span className="admin-label">{t('member.newPassword')}</span><input required minLength={8} type="password" value={passwords.newPassword} onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })} className="admin-input" /></label>
                  <button className="btn btn-outline"><Icon name="Lock" size={16} /> {t('auth.updatePassword')}</button>
                </form>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/* -------------------------- Member reset page ------------------------- */
export function MemberReset() {
  const params = useSearchParams()[0];
  const [token, setToken] = useState(params.get('token') || '');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  const submit = async (e) => {
    e.preventDefault(); setBusy(true);
    try {
      const res = await api.post('/member/reset', { token, password });
      setMessage(res.message);
      setTimeout(() => navigate('/member'), 1200);
    } catch (err) { setMessage(err.message); } finally { setBusy(false); }
  };

  return (
    <section className="section"><div className="mx-auto max-w-md px-5">
      <form onSubmit={submit} className="card space-y-4 p-7">
        <h1 className="font-display text-3xl">Choose a new password</h1>
        <label className="block"><span className="admin-label">Reset token</span><input required value={token} onChange={(e) => setToken(e.target.value)} className="admin-input" /></label>
        <label className="block"><span className="admin-label">New password</span><input required minLength={8} type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="admin-input" /></label>
        {message && <p className="rounded-lg bg-[color-mix(in_srgb,var(--secondary)_55%,transparent)] p-3 text-sm">{message}</p>}
        <button disabled={busy} className="btn btn-primary w-full">{busy ? <Spinner size={16} /> : 'Update password'}</button>
      </form>
    </div></section>
  );
}

/* ------------------------------ QR check-in --------------------------- */
export function CheckIn() {
  const { token: qrToken } = useParams();
  const staffToken = useAuth((s) => s.token);
  const [form, setForm] = useState({ eventName: 'Church service', eventId: '' });
  const [events, setEvents] = useState([]);
  const [state, setState] = useState({ busy: false, message: '', error: false, done: false });

  useEffect(() => {
    if (!staffToken) return;
    api.get('/public/events?upcoming=true&limit=20').then((r) => setEvents(r.data)).catch(() => {});
  }, [staffToken]);

  const submit = async (e) => {
    e.preventDefault();
    setState({ busy: true, message: '', error: false, done: false });
    try {
      const res = await api.post('/admin/attendance/check-in', { token: qrToken, ...form });
      setState({ busy: false, message: res.message, error: false, done: true });
    } catch (err) {
      setState({ busy: false, message: err.message, error: true, done: err.status === 409 });
    }
  };

  if (!staffToken) {
    return (
      <section className="section"><div className="mx-auto max-w-md px-5 text-center">
        <div className="card p-8">
          <Icon name="Lock" size={30} className="mx-auto text-primary" />
          <h1 className="mt-3 font-display text-2xl">Staff sign in required</h1>
          <p className="mt-2 text-sm text-muted">This page records church attendance. Sign in to the admin portal, then scan the member card again or open this link while signed in.</p>
          <Link to="/admin" className="btn btn-primary mt-5">Open admin sign in</Link>
        </div>
      </div></section>
    );
  }

  return (
    <section className="section"><div className="mx-auto max-w-md px-5">
      <form onSubmit={submit} className="card space-y-4 p-7">
        <h1 className="font-display text-2xl">Record attendance</h1>
        <p className="text-xs text-muted">Member card token: <span className="font-mono">{qrToken.slice(0, 12)}â€¦</span></p>
        {state.done ? (
          <div className={`rounded-xl p-4 text-sm ${state.error ? 'bg-amber-50 text-amber-900 dark:bg-amber-400/10 dark:text-amber-100' : 'bg-emerald-50 text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-200'}`}>{state.message}</div>
        ) : (
          <>
            <label className="block"><span className="admin-label">Service / event</span>
              <select value={form.eventId} onChange={(e) => setForm({ eventId: e.target.value })} className="admin-input">
                <option value="">General church service</option>
                {events.map((ev) => <option key={ev._id} value={ev._id}>{ev.title}</option>)}
              </select>
            </label>
            <label className="block"><span className="admin-label">Label (when no event is chosen)</span><input value={form.eventName} onChange={(e) => setForm({ ...form, eventName: e.target.value })} className="admin-input" /></label>
          </>
        )}
        {state.message && state.error && !state.done && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/30 dark:text-red-300">{state.message}</p>}
        {!state.done ? <button disabled={state.busy} className="btn btn-primary w-full">{state.busy ? <Spinner size={16} /> : <><Icon name="Check" size={16} /> Check in member</>}</button> : <Link to="/admin/attendance" className="btn btn-outline w-full">Open attendance</Link>}
      </form>
    </div></section>
  );
}


