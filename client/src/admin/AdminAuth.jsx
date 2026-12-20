import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import Icon from '../components/Icon';
import { Spinner } from '../components/ui';
import { useAuth } from '../store/auth';
import { useToast } from '../store/toast';
import { api } from '../lib/api';
import { useI18n } from '../i18n';
import { useSite } from '../context/SiteContext';

export default function AdminAuth() {
  const { t } = useI18n();
  const { settings } = useSite();
  const urlToken = new URLSearchParams(window.location.search).get('token') || '';
  const [mode, setMode] = useState(urlToken ? 'reset' : 'login');
  const [form, setForm] = useState({ email: '', password: '', newPassword: '', token: urlToken });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const login = useAuth((s) => s.login);
  const push = useToast((s) => s.push);
  const navigate = useNavigate();

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setMessage('');
    try {
      if (mode === 'login') {
        const ok = await login(form.email, form.password);
        const role = useAuth.getState().user?.role;
        if (ok && ['superadmin', 'admin'].includes(role)) { push('Welcome back!'); navigate('/admin'); }
        else {
          if (ok) await useAuth.getState().logout();
          setMessage(ok ? 'This account is not authorised for the admin portal.' : useAuth.getState().error);
        }
      } else if (mode === 'forgot') {
        const res = await api.post('/auth/forgot', { email: form.email });
        setMessage(res.devToken ? `Reset token (dev): ${res.devToken}` : res.message);
      } else {
        const res = await api.post('/auth/reset', { token: form.token, password: form.newPassword });
        setMessage(res.message);
        setTimeout(() => setMode('login'), 1500);
      }
    } catch (err) { setMessage(err.message); }
    finally { setBusy(false); }
  };

  return (
    <div className="grid min-h-screen bg-[#0a0e1a] text-white lg:grid-cols-2">
      <div className="relative hidden overflow-hidden lg:block">
        <img src="https://images.unsplash.com/photo-1478147427282-58a87a120781?auto=format&fit=crop&w=1400&q=80" alt="" className="absolute inset-0 h-full w-full object-cover opacity-50" />
        <div className="absolute inset-0 bg-gradient-to-br from-[#0a0e1a]/70 via-[#0a0e1a]/50 to-[#0a0e1a]" />
        <div className="pulse-soft absolute left-1/2 top-1/2 h-96 w-96 -translate-x-1/2 -translate-y-1/2 rounded-full bg-amber-300/20 blur-[100px]" />
        <div className="relative flex h-full flex-col justify-between p-12">
          <div className="flex items-center gap-3"><div className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-xl bg-white/95 ring-1 ring-black/5">{<img src={settings.logo || '/branding/logo.png'} alt={t('brand.name')} className="h-full w-full object-contain p-1" onError={(e)=>{e.currentTarget.style.display='none'; e.currentTarget.nextElementSibling?.classList.remove('hidden');}} />}<span className="hidden h-full w-full items-center justify-center bg-gradient-to-br from-amber-300 to-yellow-600 text-white"><Icon name="Cross" size={24} /></span></div><span className="font-display text-xl">{settings.churchName || t('brand.name')}</span></div>
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8 }}>
            <span className="text-xs font-bold uppercase tracking-[0.3em] text-amber-200">Super Admin Portal</span>
            <h1 className="mt-5 max-w-lg font-display text-5xl leading-tight">Shepherd your church's digital home.</h1>
            <p className="mt-5 max-w-md text-white/60">Manage every message, event, testimony and detail â€” beautifully, from one place.</p>
          </motion.div>
          <p className="text-xs text-white/40">Secure, role-based access Â· Â© {new Date().getFullYear()}</p>
        </div>
      </div>

      <div className="flex items-center justify-center px-5 py-12 sm:px-10">
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-md">
          <div className="mb-8 flex items-center gap-3 lg:hidden"><div className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-xl bg-white/95 ring-1 ring-black/5">{<img src={settings.logo || '/branding/logo.png'} alt={t('brand.name')} className="h-full w-full object-contain p-1" onError={(e)=>{e.currentTarget.style.display='none'; e.currentTarget.nextElementSibling?.classList.remove('hidden');}} />}<span className="hidden h-full w-full items-center justify-center bg-amber-500 text-white"><Icon name="Cross" size={22} /></span></div><span className="font-display text-lg">{settings.churchName || t('brand.name')}</span></div>
          <span className="text-xs font-bold uppercase tracking-[0.25em] text-amber-300">{mode === 'login' ? t('auth.welcomeBack') : mode === 'forgot' ? t('auth.accountRecovery') : t('auth.chooseNewPassword')}</span>
          <h2 className="mt-3 font-display text-4xl">{mode === 'login' ? t('auth.signInTitle') : mode === 'forgot' ? t('auth.forgot') : t('auth.resetTitle')}</h2>
          <p className="mt-3 text-sm text-white/50">{mode === 'login' ? 'Sign in with the provisioned Super Admin account to manage the website.' : mode === 'forgot' ? t('auth.forgotHint') : t('auth.resetHint')}</p>

          <form onSubmit={submit} className="mt-8 space-y-5">
            {mode !== 'reset' && <label className="block"><span className="mb-2 block text-xs font-medium text-white/70">{t('auth.email')}</span><input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="admin-input !border-white/15 !bg-white/5 !text-white placeholder:text-white/30" placeholder="admin@mph.com" /></label>}
            {mode === 'login' && (
              <label className="block"><span className="mb-2 block text-xs font-medium text-white/70">{t('auth.password')}</span>
                <div className="relative">
                  <input required type={showPassword ? 'text' : 'password'} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="admin-input !border-white/15 !bg-white/5 !pr-11 !text-white placeholder:text-white/30" placeholder="••••••••" autoComplete="current-password" />
                  <button type="button" onClick={() => setShowPassword((v) => !v)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1.5 text-white/60 transition hover:text-white" aria-label={showPassword ? t('common.hidePassword') : t('common.showPassword')}>{showPassword ? <Icon name="EyeOff" size={16} /> : <Icon name="Eye" size={16} />}</button>
                </div>
              </label>
            )}
            {mode === 'reset' && (
              <>
                <label className="block"><span className="mb-2 block text-xs font-medium text-white/70">{t('auth.resetToken')}</span><input required value={form.token} onChange={(e) => setForm({ ...form, token: e.target.value })} className="admin-input !border-white/15 !bg-white/5 !text-white" /></label>
                <label className="block"><span className="mb-2 block text-xs font-medium text-white/70">{t('member.newPassword')}</span>
                  <div className="relative">
                    <input required minLength={10} type={showPassword ? 'text' : 'password'} value={form.newPassword} onChange={(e) => setForm({ ...form, newPassword: e.target.value })} className="admin-input !border-white/15 !bg-white/5 !pr-11 !text-white" autoComplete="new-password" />
                    <button type="button" onClick={() => setShowPassword((v) => !v)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1.5 text-white/60 transition hover:text-white" aria-label={showPassword ? t('common.hidePassword') : t('common.showPassword')}>{showPassword ? <Icon name="EyeOff" size={16} /> : <Icon name="Eye" size={16} />}</button>
                  </div>
                </label>
              </>
            )}
            {message && <div className="rounded-xl border border-amber-300/30 bg-amber-300/10 px-4 py-3 text-sm text-amber-100">{message}</div>}
            <button disabled={busy} className="btn btn-primary w-full !bg-amber-500 !text-slate-950 hover:!bg-amber-400">{busy ? <Spinner size={17} /> : <>{mode === 'login' ? t('auth.signIn') : mode === 'forgot' ? t('auth.sendReset') : t('auth.resetTitle')} <Icon name="ArrowRight" size={16} /></>}</button>
          </form>

          <div className="mt-6 flex items-center justify-between text-sm">
            {mode === 'login' ? <button onClick={() => { setMode('forgot'); setMessage(''); }} className="text-amber-300 hover:underline">{t('auth.forgot')}</button> : <button onClick={() => { setMode('login'); setMessage(''); }} className="text-amber-300 hover:underline">{t('auth.backToSignIn')}</button>}
            <a href="/login" className="text-white/50 hover:text-white">← Website sign in</a>
          </div>
        </motion.div>
      </div>
    </div>
  );
}


