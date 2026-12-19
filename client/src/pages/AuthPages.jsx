import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import Icon from '../components/Icon';
import LanguageSwitcher from '../components/LanguageSwitcher';
import { Spinner } from '../components/ui';
import { api } from '../lib/api';
import { renderGoogleButton } from '../lib/google';
import { useMember } from '../store/member';
import { useAuth } from '../store/auth';
import { useI18n } from '../i18n';
import { useSite } from '../context/SiteContext';

/** Only allow internal paths as the post-login destination. */
const safeNext = (value) => {
  const path = String(value || '');
  if (!path.startsWith('/') || path.startsWith('//') || path.startsWith('/login') || path.startsWith('/register')) return '/';
  return path;
};

function useNextPath() {
  const [params] = useSearchParams();
  const location = useLocation();
  const from = location.state?.from;
  const raw = params.get('next') || params.get('from') || (from?.pathname ? `${from.pathname}${from.search || ''}` : '');
  return safeNext(raw);
}

function GoogleButton({ clientId, onCredential, remember, label }) {
  const holder = useRef(null);
  const callback = useRef(onCredential);
  const rememberRef = useRef(remember);
  const [error, setError] = useState('');
  callback.current = onCredential;
  rememberRef.current = remember;

  useEffect(() => {
    if (!clientId || !holder.current) return undefined;
    let cancelled = false;
    renderGoogleButton(holder.current, clientId, (credential) => callback.current(credential, rememberRef.current))
      .then(() => !cancelled && setError(''))
      .catch((err) => !cancelled && setError(err.message));
    return () => { cancelled = true; };
  }, [clientId]);

  if (!clientId) return null;
  return (
    <div className="min-h-[44px]">
      <div ref={holder} className="flex justify-center" />
      {error && <p className="mt-2 text-center text-xs text-muted">{error}</p>}
      <span className="sr-only">{label}</span>
    </div>
  );
}

function useGoogleClientId() {
  const [clientId, setClientId] = useState('');
  useEffect(() => {
    let active = true;
    api.get('/public/auth-config')
      .then((cfg) => { if (active) setClientId(cfg.googleEnabled ? cfg.googleClientId : ''); })
      .catch(() => { if (active) setClientId(''); });
    return () => { active = false; };
  }, []);
  return clientId;
}

function AuthShell({ eyebrow, title, subtitle, children }) {
  const { settings } = useSite();
  const { t } = useI18n();
  const churchName = settings.churchName || t('brand.name');
  const logo = settings.logo || '/branding/logo.png';

  return (
    <div className="relative min-h-screen overflow-hidden bg-canvas text-ink">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,color-mix(in_srgb,var(--primary)_20%,transparent),transparent_58%)]" />
      <div className="pointer-events-none absolute -right-24 top-1/3 h-80 w-80 rounded-full bg-accent/10 blur-3xl" />
      <header className="relative z-10 mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
        <Link to="/login" className="flex items-center gap-3" aria-label={churchName}>
          <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white/95 shadow-lg shadow-primary/25 ring-1 ring-black/5">
            <img src={logo} alt={churchName} className="h-full w-full object-contain p-1" onError={(e) => { e.currentTarget.style.display = 'none'; e.currentTarget.nextElementSibling?.classList.remove('hidden'); }} />
            <span className="hidden h-full w-full items-center justify-center bg-gradient-to-br from-primary to-accent text-white"><Icon name="Cross" size={24} /></span>
          </span>
          <span className="flex min-w-0 flex-col leading-tight">
            <span className="truncate font-display text-lg font-semibold tracking-wide sm:text-xl">{churchName}</span>
            <span className="mt-0.5 hidden truncate text-[0.55rem] font-medium uppercase tracking-[0.16em] text-muted sm:block">{settings.tagline || t('brand.tagline')}</span>
          </span>
        </Link>
        <LanguageSwitcher />
      </header>

      <main className="relative z-10 mx-auto flex max-w-md flex-col px-4 pb-14 pt-6 sm:px-6">
        <div className="text-center">
          <span className="eyebrow">{eyebrow}</span>
          <h1 className="mt-3 font-display text-3xl sm:text-4xl">{title}</h1>
          <p className="mt-2 text-sm text-muted">{subtitle}</p>
        </div>
        <div className="card mt-7 p-6 sm:p-7">{children}</div>
        <p className="mt-5 text-center text-xs text-muted">
          <Link to="/" className="text-primary hover:underline">← {t('brand.name')}</Link>
        </p>
      </main>
    </div>
  );
}

function PasswordField({ value, onChange, autoComplete, label, show, onToggle, minLength = 10 }) {
  const { t } = useI18n();
  return (
    <label className="block">
      <span className="admin-label">{label}</span>
      <div className="relative">
        <input
          required
          minLength={minLength}
          type={show ? 'text' : 'password'}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="admin-input pr-11"
          autoComplete={autoComplete}
        />
        <button type="button" onClick={onToggle} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1.5 text-muted hover:text-ink"
          aria-label={show ? t('common.hidePassword') : t('common.showPassword')}>
          {show ? <Icon name="EyeOff" size={16} /> : <Icon name="Eye" size={16} />}
        </button>
      </div>
    </label>
  );
}

/* -------------------------------- Login ------------------------------- */
export function LoginPage() {
  const { t } = useI18n();
  const next = useNextPath();
  const navigate = useNavigate();
  const memberToken = useMember((s) => s.token);
  const staffToken = useAuth((s) => s.token);
  const login = useMember((s) => s.login);
  const loginWithGoogle = useMember((s) => s.loginWithGoogle);
  const googleClientId = useGoogleClientId();
  const [form, setForm] = useState({ email: '', password: '', remember: true });
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (memberToken || staffToken) return <Navigate to={next} replace />;

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError('');
    const ok = await login(form.email, form.password, form.remember);
    setBusy(false);
    if (ok) navigate(next, { replace: true });
    else setError(useMember.getState().error);
  };

  const onGoogle = async (credential, remember) => {
    setError(''); setBusy(true);
    const ok = await loginWithGoogle(credential, remember);
    setBusy(false);
    if (ok) navigate(next, { replace: true });
    else setError(useMember.getState().error);
  };

  return (
    <AuthShell eyebrow={t('auth.welcomeBack')} title={t('brand.name')} subtitle={t('auth.welcomeMessage')}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        {googleClientId && (
          <div>
            <GoogleButton clientId={googleClientId} onCredential={onGoogle} remember={form.remember} label="Continue with Google" />
            <div className="my-4 flex items-center gap-3 text-[0.68rem] uppercase tracking-widest text-muted">
              <span className="h-px flex-1 bg-[color-mix(in_srgb,var(--muted)_25%,transparent)]" /> {t('common.orUseEmail')}
              <span className="h-px flex-1 bg-[color-mix(in_srgb,var(--muted)_25%,transparent)]" />
            </div>
          </div>
        )}
        <label className="block">
          <span className="admin-label">{t('auth.email')}</span>
          <input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })}
            className="admin-input" autoComplete="email" />
        </label>
        <PasswordField value={form.password} onChange={(v) => setForm({ ...form, password: v })} show={show}
          onToggle={() => setShow((v) => !v)} label={t('auth.password')} autoComplete="current-password" minLength={1} />
        <div className="flex items-center justify-between gap-3 text-xs">
          <label className="flex items-center gap-2 text-muted">
            <input type="checkbox" checked={form.remember} onChange={(e) => setForm({ ...form, remember: e.target.checked })} />
            {t('auth.remember')}
          </label>
          <Link to="/forgot-password" className="text-primary hover:underline">{t('auth.forgot')}</Link>
        </div>
        {error && <p className="rounded-lg bg-red-500/10 p-3 text-sm text-red-600">{error}</p>}
        <button disabled={busy} className="btn btn-primary w-full">
          {busy ? <Spinner size={16} /> : <>{t('auth.signIn')} <Icon name="ArrowRight" size={16} /></>}
        </button>
        <p className="text-center text-xs text-muted">
          {t('auth.newHere')}{' '}
          <Link to={`/register${next !== '/' ? `?next=${encodeURIComponent(next)}` : ''}`} className="text-primary hover:underline">{t('auth.createOne')}</Link>
        </p>
      </form>
    </AuthShell>
  );
}

/* ------------------------------ Register ------------------------------ */
export function RegisterPage() {
  const { t } = useI18n();
  const next = useNextPath();
  const navigate = useNavigate();
  const memberToken = useMember((s) => s.token);
  const staffToken = useAuth((s) => s.token);
  const register = useMember((s) => s.register);
  const loginWithGoogle = useMember((s) => s.loginWithGoogle);
  const googleClientId = useGoogleClientId();
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', confirm: '', terms: false, remember: true });
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (memberToken || staffToken) return <Navigate to={next} replace />;

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.password !== form.confirm) { setError(t('auth.passwordMismatch')); return; }
    if (!form.terms) { setError(t('auth.termsRequired')); return; }
    setBusy(true);
    const ok = await register({
      name: form.name, email: form.email, phone: form.phone,
      password: form.password, termsAccepted: true
    }, form.remember);
    setBusy(false);
    if (ok) navigate(next, { replace: true });
    else setError(useMember.getState().error);
  };

  const onGoogle = async (credential, remember) => {
    setError(''); setBusy(true);
    const ok = await loginWithGoogle(credential, remember);
    setBusy(false);
    if (ok) navigate(next, { replace: true });
    else setError(useMember.getState().error);
  };

  return (
    <AuthShell eyebrow={t('auth.registerTitle')} title={t('auth.createAccount')} subtitle={t('auth.registerHint')}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        {googleClientId && (
          <div>
            <GoogleButton clientId={googleClientId} onCredential={onGoogle} remember={form.remember} label="Continue with Google" />
            <div className="my-4 flex items-center gap-3 text-[0.68rem] uppercase tracking-widest text-muted">
              <span className="h-px flex-1 bg-[color-mix(in_srgb,var(--muted)_25%,transparent)]" /> {t('common.orUseEmail')}
              <span className="h-px flex-1 bg-[color-mix(in_srgb,var(--muted)_25%,transparent)]" />
            </div>
          </div>
        )}
        <label className="block">
          <span className="admin-label">{t('auth.fullName')}</span>
          <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="admin-input" autoComplete="name" />
        </label>
        <label className="block">
          <span className="admin-label">{t('auth.email')}</span>
          <input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="admin-input" autoComplete="email" />
        </label>
        <label className="block">
          <span className="admin-label">{t('auth.phone')}</span>
          <input type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="admin-input" autoComplete="tel" />
        </label>
        <PasswordField value={form.password} onChange={(v) => setForm({ ...form, password: v })} show={show}
          onToggle={() => setShow((v) => !v)} label={t('auth.password')} autoComplete="new-password" />
        <p className="text-[0.68rem] text-muted">{t('auth.passwordRule')}</p>
        <PasswordField value={form.confirm} onChange={(v) => setForm({ ...form, confirm: v })} show={show}
          onToggle={() => setShow((v) => !v)} label={t('auth.confirm')} autoComplete="new-password" />
        <label className="flex items-start gap-2 text-xs text-muted">
          <input required type="checkbox" checked={form.terms} onChange={(e) => setForm({ ...form, terms: e.target.checked })} className="mt-0.5" />
          <span>{t('auth.terms')}</span>
        </label>
        {error && <p className="rounded-lg bg-red-500/10 p-3 text-sm text-red-600">{error}</p>}
        <button disabled={busy} className="btn btn-primary w-full">
          {busy ? <Spinner size={16} /> : <>{t('auth.createAccount')} <Icon name="ArrowRight" size={16} /></>}
        </button>
        <p className="text-center text-xs text-muted">
          {t('auth.haveAccount')}{' '}
          <Link to={`/login${next !== '/' ? `?next=${encodeURIComponent(next)}` : ''}`} className="text-primary hover:underline">{t('auth.signIn')}</Link>
        </p>
      </form>
    </AuthShell>
  );
}

/* --------------------------- Forgot password -------------------------- */
export function ForgotPasswordPage() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const memberToken = useMember((s) => s.token);
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  if (memberToken) return <Navigate to="/" replace />;

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setMessage(''); setError('');
    try {
      const res = await api.post('/member/forgot', { email });
      setMessage(res.devToken ? `Development reset token: ${res.devToken}` : res.message);
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };

  return (
    <AuthShell eyebrow={t('auth.accountRecovery')} title={t('auth.forgotTitle')} subtitle={t('auth.forgotHint')}>
      <form onSubmit={submit} className="space-y-4">
        <label className="block">
          <span className="admin-label">{t('auth.email')}</span>
          <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="admin-input" autoComplete="email" />
        </label>
        {message && <p className="rounded-lg bg-[color-mix(in_srgb,var(--secondary)_55%,transparent)] p-3 text-sm text-muted">{message}</p>}
        {error && <p className="rounded-lg bg-red-500/10 p-3 text-sm text-red-600">{error}</p>}
        <button disabled={busy} className="btn btn-primary w-full">{busy ? <Spinner size={16} /> : t('auth.sendReset')}</button>
        <button type="button" onClick={() => navigate('/login')} className="w-full text-center text-xs text-primary hover:underline">{t('auth.backToSignIn')}</button>
      </form>
    </AuthShell>
  );
}

/* ---------------------------- Reset password -------------------------- */
export function ResetPasswordPage() {
  const { t } = useI18n();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [token, setToken] = useState(params.get('token') || '');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    setError(''); setMessage('');
    if (password !== confirm) { setError(t('auth.passwordMismatch')); return; }
    setBusy(true);
    try {
      const res = await api.post('/member/reset', { token, password });
      setMessage(res.message);
      setTimeout(() => navigate('/login'), 1400);
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };

  return (
    <AuthShell eyebrow={t('auth.chooseNewPassword')} title={t('auth.resetTitle')} subtitle={t('auth.resetHint')}>
      <form onSubmit={submit} className="space-y-4">
        <label className="block">
          <span className="admin-label">{t('auth.resetToken')}</span>
          <input required value={token} onChange={(e) => setToken(e.target.value)} className="admin-input" />
        </label>
        <PasswordField value={password} onChange={setPassword} show={show} onToggle={() => setShow((v) => !v)}
          label={t('member.newPassword')} autoComplete="new-password" />
        <PasswordField value={confirm} onChange={setConfirm} show={show} onToggle={() => setShow((v) => !v)}
          label={t('auth.confirm')} autoComplete="new-password" />
        {message && <p className="rounded-lg bg-[color-mix(in_srgb,var(--secondary)_55%,transparent)] p-3 text-sm text-muted">{message}</p>}
        {error && <p className="rounded-lg bg-red-500/10 p-3 text-sm text-red-600">{error}</p>}
        <button disabled={busy} className="btn btn-primary w-full">{busy ? <Spinner size={16} /> : t('auth.updatePassword')}</button>
        <button type="button" onClick={() => navigate('/login')} className="w-full text-center text-xs text-primary hover:underline">{t('auth.backToSignIn')}</button>
      </form>
    </AuthShell>
  );
}
