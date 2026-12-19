import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import Icon from '../components/Icon';
import { Spinner } from '../components/ui';
import { useAuth } from '../store/auth';
import { useToast } from '../store/toast';
import { api } from '../lib/api';
import LanguageSwitcher from '../components/LanguageSwitcher';
import { useI18n } from '../i18n';
import { useSite } from '../context/SiteContext';

const GROUPS = [
  { label: 'Overview', items: [
    { to: '/admin', label: 'Dashboard', icon: 'LayoutDashboard', end: true },
    { to: '/admin/notifications', label: 'Notifications', icon: 'Bell' }
  ]},
  { label: 'Content', items: [
    { to: '/admin/events', label: 'Events', icon: 'CalendarDays' },
    { to: '/admin/announcements', label: 'Announcements', icon: 'Megaphone' },
    { to: '/admin/sermons', label: 'Sermons', icon: 'BookOpen' },
    { to: '/admin/ministries', label: 'Ministries', icon: 'Heart' },
    { to: '/admin/gallery', label: 'Gallery', icon: 'Image' },
    { to: '/admin/albums', label: 'Albums', icon: 'Layers' },
    { to: '/admin/services', label: 'Services', icon: 'Calendar' },
    { to: '/admin/pages', label: 'Pages', icon: 'FileText' },
    { to: '/admin/testimonials', label: 'Testimonials', icon: 'Quote' },
    { to: '/admin/verses', label: 'Bible Verses', icon: 'BookOpen' },
    { to: '/admin/daily-verses', label: 'Daily Bible Verse', icon: 'CalendarDays' },
    { to: '/admin/reading-plans', label: 'Reading Plan', icon: 'BookOpen' },
    { to: '/admin/pastors', label: 'Pastors', icon: 'User' }
  ]},
  { label: 'People', items: [
    { to: '/admin/members', label: 'Members', icon: 'Users' },
    { to: '/admin/attendance', label: 'Attendance', icon: 'CheckCircle2' },
    { to: '/admin/volunteers', label: 'Volunteers', icon: 'HandHeart' },
    { to: '/admin/donations', label: 'Donations', icon: 'Gift' },
    { to: '/admin/reports', label: 'Reports', icon: 'BarChart3' },
    { to: '/admin/ai-tools', label: 'AI Tools', icon: 'Sparkles' }
  ]},
  { label: 'Community', items: [
    { to: '/admin/prayer-requests', label: 'Prayer Requests', icon: 'Heart' },
    { to: '/admin/messages', label: 'Contact Messages', icon: 'Mail' },
    { to: '/admin/users', label: 'Users', icon: 'Lock', adminOnly: true }
  ]},
  { label: 'Design & Settings', items: [
    { to: '/admin/section-builder', label: 'Homepage Builder', icon: 'Layers' },
    { to: '/admin/theme-manager', label: 'Theme Manager', icon: 'Palette' },
    { to: '/admin/languages', label: 'admin.languages', icon: 'Globe' },
    { to: '/admin/integrations', label: 'Integrations', icon: 'Plug' },
    { to: '/admin/backgrounds', label: 'Poster Backgrounds', icon: 'Image' },
    { to: '/admin/themes', label: 'Theme Studio', icon: 'Sparkles' },
    { to: '/admin/social-links', label: 'Social Links', icon: 'Share2' },
    { to: '/admin/settings', label: 'Settings', icon: 'Settings', adminOnly: true }
  ]}
];

export default function AdminShell() {
  const [sidebar, setSidebar] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unread, setUnread] = useState(0);
  const { user, logout, refreshUser } = useAuth();
  const { t } = useI18n();
  const { settings } = useSite();
  const push = useToast((s) => s.push);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => { refreshUser(); }, [refreshUser]);
  useEffect(() => {
    const load = () => api.get('/admin/notifications?limit=8').then((r) => { setNotifications(r.data); setUnread(r.data.filter((n) => !n.read).length); }).catch(() => {});
    load();
    const timer = setInterval(load, 60000);
    return () => clearInterval(timer);
  }, [location.pathname]);

  const markAll = async () => {
    try { await api.post('/admin/notifications/read-all'); setNotifications((n) => n.map((x) => ({ ...x, read: true }))); setUnread(0); push('Notifications marked as read'); }
    catch (err) { push(err.message, 'error'); }
  };

  const signOut = () => { logout(); navigate('/admin'); push('Signed out'); };

  const sidebarContent = (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 border-b border-white/10 px-5 py-5">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white/95 ring-1 ring-black/5">{<img src={settings.logo || '/branding/logo.png'} alt={t('brand.name')} className="h-full w-full object-contain p-1" onError={(e)=>{e.currentTarget.style.display='none'; e.currentTarget.nextElementSibling?.classList.remove('hidden');}} />}<span className="hidden h-full w-full items-center justify-center bg-gradient-to-br from-amber-300 to-yellow-600 text-slate-900"><Icon name="Cross" size={22} /></span></div>
        <div><p className="font-display text-base leading-tight text-white">{t('brand.name')}</p><p className="text-[0.6rem] uppercase tracking-[0.2em] text-amber-300/80">{t('admin.title')}</p></div>
        <button onClick={() => setSidebar(false)} className="ml-auto text-white/50 lg:hidden"><Icon name="X" size={20} /></button>
      </div>
      <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
        {GROUPS.map((group) => (
          <div key={group.label}>
            <p className="mb-2 px-3 text-[0.6rem] font-bold uppercase tracking-[0.2em] text-white/30">{group.label}</p>
            <div className="space-y-0.5">
              {group.items.filter((item) => !item.adminOnly || user?.role === 'superadmin').map((item) => (
                <NavLink key={item.to} to={item.to} end={item.end} onClick={() => setSidebar(false)}
                  className={({ isActive }) => `flex items-center gap-3 rounded-lg px-3 py-2.5 text-[0.83rem] font-medium transition ${isActive ? 'bg-amber-400/15 text-amber-200' : 'text-white/60 hover:bg-white/5 hover:text-white'}`}>
                  <Icon name={item.icon} size={17} /> {item.label.includes('.') ? t(item.label) : item.label}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>
      <div className="border-t border-white/10 p-3">
        <a href="/" target="_blank" className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-[0.83rem] text-white/60 transition hover:bg-white/5 hover:text-white"><Icon name="ExternalLink" size={17} /> View website</a>
        <button onClick={signOut} className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-[0.83rem] text-white/60 transition hover:bg-white/5 hover:text-white"><Icon name="LogOut" size={17} /> {t('admin.signOut')}</button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#f6f7fb] text-slate-800 dark:bg-[#0f1420] dark:text-slate-100">
      <aside className="fixed inset-y-0 left-0 z-50 hidden w-64 bg-[#101624] lg:block">{sidebarContent}</aside>
      <AnimatePresence>{sidebar && <motion.div className="fixed inset-0 z-[70] lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
        <div className="absolute inset-0 bg-slate-950/70" onClick={() => setSidebar(false)} />
        <motion.aside className="absolute inset-y-0 left-0 w-72 bg-[#101624]" initial={{ x: -300 }} animate={{ x: 0 }} exit={{ x: -300 }}>{sidebarContent}</motion.aside>
      </motion.div>}</AnimatePresence>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-40 flex h-16 items-center gap-4 border-b border-slate-200/70 bg-white/85 px-4 backdrop-blur-xl dark:border-white/10 dark:bg-[#101624]/85 sm:px-6">
          <button onClick={() => setSidebar(true)} className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden dark:text-white"><Icon name="Menu" size={21} /></button>
          <div className="hidden sm:block"><p className="text-sm font-semibold">{t('admin.churchAdmin')}</p><p className="text-[0.68rem] text-slate-500 dark:text-slate-400">{t('admin.manage')}</p></div>
          <div className="ml-auto flex items-center gap-2">
            <a href="/" target="_blank" className="hidden items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 transition hover:border-amber-400 hover:text-amber-600 sm:flex dark:border-white/10 dark:text-slate-300"><Icon name="ExternalLink" size={15} /> {t('admin.websitePreview')}</a>
            <LanguageSwitcher compact />
            <div className="relative">
              <button onClick={() => setNotifOpen((v) => !v)} className="relative rounded-lg p-2.5 text-slate-500 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/10"><Icon name="Bell" size={19} />
                {unread > 0 && <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-500 px-1 text-[0.58rem] font-bold text-white">{unread}</span>}
              </button>
              <AnimatePresence>{notifOpen && <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }} className="absolute right-0 mt-2 w-[min(340px,calc(100vw-2rem))] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl dark:border-white/10 dark:bg-[#151d2e]">
                <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-white/10"><p className="text-sm font-semibold">Notifications</p><button onClick={markAll} className="text-[0.7rem] text-amber-600 hover:underline">Mark all read</button></div>
                <div className="max-h-80 overflow-y-auto">
                  {notifications.length ? notifications.map((n) => <Link key={n._id} to={n.link || '/admin'} onClick={() => setNotifOpen(false)} className={`block border-b border-slate-100 px-4 py-3 last:border-0 hover:bg-slate-50 dark:border-white/5 dark:hover:bg-white/5 ${n.read ? '' : 'bg-amber-50/60 dark:bg-amber-500/5'}`}>
                    <p className="text-xs font-semibold">{n.title}</p><p className="mt-1 line-clamp-2 text-[0.7rem] text-slate-500">{n.body}</p>
                  </Link>) : <p className="p-5 text-center text-xs text-slate-500">No notifications</p>}
                </div>
              </motion.div>}</AnimatePresence>
            </div>
            <div className="flex items-center gap-2 rounded-lg border border-slate-200 px-2 py-1.5 dark:border-white/10"><span className="flex h-7 w-7 items-center justify-center rounded-full bg-amber-500 text-xs font-bold text-white">{user?.name?.[0] || 'A'}</span><span className="hidden text-xs font-medium sm:block">{user?.name || 'Admin'}</span></div>
          </div>
        </header>
        <div className="p-4 sm:p-6 lg:p-8"><Outlet /></div>
      </div>
    </div>
  );
}

