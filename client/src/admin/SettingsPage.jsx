import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Icon from '../components/Icon';
import { ImagePicker } from './FormFields';
import { Spinner } from '../components/ui';
import { api } from '../lib/api';
import { useSite } from '../context/SiteContext';
import { useToast } from '../store/toast';

const TABS = [
  { id: 'general', label: 'General', icon: 'Settings' },
  { id: 'branding', label: 'Branding & Hero', icon: 'Palette' },
  { id: 'intro', label: 'Opening Animation', icon: 'Sparkles' },
  { id: 'contact', label: 'Contact & Location', icon: 'MapPin' },
  { id: 'seo', label: 'SEO', icon: 'Search' },
  { id: 'home', label: 'Homepage Content', icon: 'Home' },
  { id: 'giving', label: 'Giving', icon: 'Gift' },
  { id: 'advanced', label: 'Email & Notifications', icon: 'Mail' }
];

export default function SettingsPage() {
  const [settings, setSettings] = useState(null);
  const [tab, setTab] = useState('general');
  const [saving, setSaving] = useState(false);
  const { reload } = useSite();
  const push = useToast((s) => s.push);
  const navigate = useNavigate();

  useEffect(() => { api.get('/admin/settings').then(setSettings).catch((e) => push(e.message, 'error')); }, [push]);

  const set = (key, value) => setSettings((s) => ({ ...s, [key]: value }));
  const setNested = (key, child, value) => setSettings((s) => ({ ...s, [key]: { ...(s[key] || {}), [child]: value } }));

  const save = async (e) => {
    e.preventDefault(); setSaving(true);
    try {
      await api.put('/admin/settings', settings);
      await reload();
      push('Settings saved â€” website updated');
    } catch (err) { push(err.message, 'error'); } finally { setSaving(false); }
  };

  if (!settings) return <div className="flex h-96 items-center justify-center"><Spinner size={28} /></div>;

  const field = (label, key, type = 'text', placeholder = '', group = null) => <label className="block"><span className="admin-label">{label}</span><input type={type} value={group ? settings[group]?.[key] ?? '' : settings[key] ?? ''} onChange={(e) => group ? setNested(group, key, e.target.value) : set(key, e.target.value)} placeholder={placeholder} className="admin-input" /></label>;
  const area = (label, key, group = null) => <label className="block"><span className="admin-label">{label}</span><textarea rows={4} value={group ? settings[group]?.[key] ?? '' : settings[key] ?? ''} onChange={(e) => group ? setNested(group, key, e.target.value) : set(key, e.target.value)} className="admin-input" /></label>;

  return (
    <form onSubmit={save} className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div><h1 className="font-display text-3xl">Website Settings</h1><p className="mt-1 text-xs text-slate-500">Everything here updates the live website instantly.</p></div><div className="flex gap-2"><button type="button" onClick={() => navigate('/admin/social-links?add=1')} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm dark:border-white/10"><Icon name="Plus" size={16} /> Add Social Link</button><button disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-semibold text-slate-900">{saving ? <Spinner size={16} /> : <Icon name="Check" size={16} />} Save changes</button></div></div>

      <div className="flex gap-2 overflow-x-auto pb-1">{TABS.map((t) => <button key={t.id} type="button" onClick={() => setTab(t.id)} className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition ${tab === t.id ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900' : 'border border-slate-200 text-slate-600 dark:border-white/10 dark:text-slate-300'}`}><Icon name={t.icon} size={15} /> {t.label}</button>)}</div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-[#151d2e]">
        {tab === 'general' && <div className="grid gap-5 sm:grid-cols-2">{field('Church name', 'churchName')}{field('Tagline', 'tagline')}{field('Website title', 'siteTitle')}{area('Website description', 'description')}</div>}
        {tab === 'branding' && <div className="grid gap-5 sm:grid-cols-2">
          <div className="sm:col-span-2 rounded-2xl border border-[color-mix(in_srgb,var(--primary)_18%,transparent)] bg-[color-mix(in_srgb,var(--primary)_5%,transparent)] p-4">
            <p className="text-sm font-semibold">Official Logo</p>
            <p className="mt-1 text-xs text-muted">Upload the official Maranatha Prayer House logo here. It will be used across the website header, footer, intro, admin, member portal, and favicon fallback.</p>
          </div>
          <div><span className="admin-label">Church logo</span><ImagePicker value={settings.logo} onChange={(v) => set('logo', v)} /><p className="mt-2 text-xs text-muted">Recommended: transparent PNG or SVG.</p></div>
          <div><span className="admin-label">Favicon / Browser icon</span><ImagePicker value={settings.favicon} onChange={(v) => set('favicon', v)} /><button type="button" onClick={() => set('favicon', settings.logo || '')} className="btn btn-ghost mt-2 !px-3 !py-1.5 text-xs">Use logo as favicon</button></div>
          <div className="sm:col-span-2"><span className="admin-label">Hero background image</span><ImagePicker value={settings.heroImage} onChange={(v) => set('heroImage', v)} /></div>
          <div className="sm:col-span-2"><span className="admin-label">Hero background video (optional)</span><input value={settings.heroVideo || ''} onChange={(e) => set('heroVideo', e.target.value)} className="admin-input" placeholder="https://.../video.mp4" /></div>
        </div>}
        {tab === 'intro' && <div className="grid gap-5 sm:grid-cols-2">
          <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" checked={settings.introEnabled} onChange={(e) => set('introEnabled', e.target.checked)} /> Enable cinematic opening animation</label>
          <div className="sm:col-span-2"><span className="admin-label">Intro background image / GIF / video</span><ImagePicker value={settings.introBackground} onChange={(v) => set('introBackground', v)} /></div>
          {field('Intro headline', 'introText')}{field('Intro subtext', 'introSubtext')}
          <label className="block"><span className="admin-label">Duration (milliseconds)</span><input type="number" min={1500} max={12000} value={settings.introDuration} onChange={(e) => set('introDuration', Number(e.target.value))} className="admin-input" /><span className="mt-1 block text-[0.68rem] text-slate-400">Between 1,500 and 12,000 ms. Visitors can always skip.</span></label>
        </div>}
        {tab === 'contact' && <div className="grid gap-5 sm:grid-cols-2">{field('Address', 'address')}{field('Phone', 'phone')}{field('Email', 'email', 'email')}{field('Google Maps URL', 'mapsUrl', 'url')}{field('Service times summary', 'serviceTimes')}</div>}
        {tab === 'seo' && <div className="grid gap-5 sm:grid-cols-2">{field('Meta title', 'metaTitle', 'text', '', 'seo')}{field('Keywords', 'keywords', 'text', '', 'seo')}<label className="sm:col-span-2"><span className="admin-label">Meta description</span><textarea rows={4} value={settings.seo?.metaDescription || ''} onChange={(e) => setNested('seo', 'metaDescription', e.target.value)} className="admin-input" /></label></div>}
        {tab === 'home' && <div className="grid gap-5 sm:grid-cols-2">{field('Welcome heading', 'welcomeTitle', 'text', '', 'homepage')}<label className="sm:col-span-2"><span className="admin-label">Welcome text</span><textarea rows={4} value={settings.homepage?.welcomeText || ''} onChange={(e) => setNested('homepage', 'welcomeText', e.target.value)} className="admin-input" /></label>{field('Homepage verse', 'verseText', 'text', '', 'homepage')}{field('Verse reference', 'verseReference', 'text', '', 'homepage')}</div>}
        {tab === 'giving' && <div className="grid gap-5">
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={settings.givingEnabled !== false} onChange={(e) => set('givingEnabled', e.target.checked)} /> Accept online donations on the website</label>
          <label className="block"><span className="admin-label">Giving note shown on the donation page</span><textarea rows={3} value={settings.givingNote || ''} onChange={(e) => set('givingNote', e.target.value)} className="admin-input" /></label>
          <label className="block"><span className="admin-label">Bank transfer details (shown after a gift is pledged)</span><textarea rows={5} value={settings.givingBankDetails || ''} onChange={(e) => set('givingBankDetails', e.target.value)} className="admin-input" placeholder="Account name, account number, routing number, reference" /></label>
          <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-900 dark:bg-amber-400/10 dark:text-amber-100">Card payments need <code className="font-mono">STRIPE_SECRET_KEY</code> in the server environment. Pending bank gifts are confirmed in the Donations page. Receipts are generated only after the church office verifies a gift.</p>
        </div>}
        {tab === 'advanced' && <div className="grid gap-5 sm:grid-cols-2">
          <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" checked={settings.emailSettings?.enabled || false} onChange={(e) => setNested('emailSettings', 'enabled', e.target.checked)} /> Enable outgoing email (SMTP)</label>
          {field('SMTP host', 'host', 'text', '', 'emailSettings')}{field('SMTP port', 'port', 'number', '', 'emailSettings')}{field('SMTP user', 'user', 'text', '', 'emailSettings')}{field('From address', 'from', 'email', '', 'emailSettings')}
          <div className="sm:col-span-2"><p className="admin-label mb-2">Notification preferences</p><div className="flex flex-wrap gap-4">{['newMessages', 'newPrayers', 'eventReminders'].map((key) => <label key={key} className="flex items-center gap-2 text-xs capitalize"><input type="checkbox" checked={settings.notificationPrefs?.[key] ?? true} onChange={(e) => setNested('notificationPrefs', key, e.target.checked)} /> {key.replace(/([A-Z])/g, ' $1')}</label>)}</div></div>
          <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-900 sm:col-span-2 dark:bg-amber-400/10 dark:text-amber-100">SMTP credentials are configured securely on the server using environment variables. Never place secrets here.</p>
        </div>}
      </div>
    </form>
  );
}

