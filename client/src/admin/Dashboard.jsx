import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import Icon from '../components/Icon';
import { EmptyState, Spinner } from '../components/ui';
import { api } from '../lib/api';
import { formatDate } from '../components/SectionRenderer';

const STAT_CARDS = [
  { key: 'members', label: 'Members', icon: 'Users', color: 'from-emerald-400 to-teal-600', to: '/admin/members' },
  { key: 'attendance', label: 'Attendance records', icon: 'CheckCircle2', color: 'from-sky-400 to-blue-600', to: '/admin/attendance' },
  { key: 'donations', label: 'Donations', icon: 'Gift', color: 'from-amber-400 to-orange-500', to: '/admin/donations' },
  { key: 'events', label: 'Total Events', icon: 'CalendarDays', color: 'from-amber-400 to-orange-500', to: '/admin/events' },
  { key: 'sermons', label: 'Total Sermons', icon: 'BookOpen', color: 'from-violet-400 to-purple-600', to: '/admin/sermons' },
  { key: 'volunteers', label: 'Volunteers', icon: 'HandHeart', color: 'from-rose-400 to-pink-600', to: '/admin/volunteers' },
  { key: 'prayerRequests', label: 'Prayer Requests', icon: 'Heart', color: 'from-indigo-400 to-indigo-600', to: '/admin/prayer-requests' },
  { key: 'messages', label: 'Messages', icon: 'Mail', color: 'from-cyan-400 to-cyan-600', to: '/admin/messages' }
];

const QUICK = [
  { label: 'Add Event', icon: 'CalendarDays', to: '/admin/events?add=1' },
  { label: 'Add Sermon', icon: 'BookOpen', to: '/admin/sermons?add=1' },
  { label: 'Add Announcement', icon: 'Megaphone', to: '/admin/announcements?add=1' },
  { label: 'Add Gallery Image', icon: 'Image', to: '/admin/gallery?add=1' },
  { label: 'Add Ministry', icon: 'Heart', to: '/admin/ministries?add=1' },
  { label: 'Add Verse', icon: 'BookOpen', to: '/admin/verses?add=1' }
];

function Panel({ title, icon, action, children, className = '' }) {
  return <div className={`rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-[#151d2e] ${className}`}>
    <div className="mb-4 flex items-center justify-between gap-3"><div className="flex items-center gap-2.5">{icon && <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-400/15 text-amber-600"><Icon name={icon} size={17} /></span>}<h2 className="text-sm font-semibold">{title}</h2></div>{action}</div>
    {children}
  </div>;
}

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => { api.get('/admin/dashboard').then(setData).catch((e) => setError(e.message)); }, []);

  if (error) return <div className="rounded-xl bg-red-50 p-6 text-sm text-red-700 dark:bg-red-950/30 dark:text-red-300">{error}</div>;
  if (!data) return <div className="flex h-96 items-center justify-center"><Spinner size={28} /></div>;

  const chartData = data.chart || [];
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div><h1 className="font-display text-3xl">Dashboard</h1><p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Welcome back — here’s what’s happening at Grace.</p></div>
        <div className="flex flex-wrap gap-2"><Link to="/admin/settings" className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium hover:border-amber-400 dark:border-white/10"><Icon name="Settings" size={14} className="mr-1.5 inline" />Settings</Link><a href="/" target="_blank" className="rounded-lg bg-slate-900 px-3 py-2 text-xs font-medium text-white dark:bg-white dark:text-slate-900"><Icon name="ExternalLink" size={14} className="mr-1.5 inline" />View site</a></div>
      </div>

      {data.unread > 0 && <div className="flex items-center gap-3 rounded-xl border border-amber-300/40 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-400/20 dark:bg-amber-400/10 dark:text-amber-100"><Icon name="Bell" size={17} /><span className="flex-1">You have <strong>{data.unread}</strong> unread notification{data.unread > 1 ? 's' : ''}.</span><Link to="/admin/notifications" className="font-semibold underline">Review</Link></div>}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {STAT_CARDS.map((card, i) => <motion.div key={card.key} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}>
          <Link to={card.to} className="block rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-1 hover:shadow-lg dark:border-white/10 dark:bg-[#151d2e]">
            <div className={`flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br ${card.color} text-white shadow-md`}><Icon name={card.icon} size={19} /></div>
            <p className="mt-4 text-3xl font-semibold">{data.stats[card.key] ?? 0}</p><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{card.label}</p>
          </Link>
        </motion.div>)}
      </div>

      <Panel title="Quick actions" icon="Plus" action={<span className="text-[0.7rem] text-slate-400">One click to add new content</span>}>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          {QUICK.map((q) => <Link key={q.label} to={q.to} className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-slate-300 px-3 py-4 text-center text-xs font-medium text-slate-600 transition hover:border-amber-400 hover:bg-amber-50 hover:text-amber-700 dark:border-white/15 dark:text-slate-300 dark:hover:bg-amber-400/10">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 dark:bg-white/10"><Icon name={q.icon} size={16} /></span>{q.label}
          </Link>)}
        </div>
      </Panel>

      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title="Activity overview" icon="BarChart3">
          <div className="h-60"><ResponsiveContainer width="100%" height="100%"><AreaChart data={chartData} margin={{ top: 5, right: 8, left: -22, bottom: 0 }}>
            <defs><linearGradient id="gradEvents" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#f59e0b" stopOpacity={0.5} /><stop offset="100%" stopColor="#f59e0b" stopOpacity={0} /></linearGradient></defs>
            <CartesianGrid strokeDasharray="3 3" stroke="currentColor" opacity={0.08} /><XAxis dataKey="name" tick={{ fontSize: 11 }} /><YAxis allowDecimals={false} tick={{ fontSize: 11 }} /><Tooltip />
            <Area type="monotone" dataKey="events" stroke="#f59e0b" fill="url(#gradEvents)" strokeWidth={2} />
          </AreaChart></ResponsiveContainer></div>
        </Panel>
        <Panel title="Submissions" icon="Activity">
          <div className="h-60"><ResponsiveContainer width="100%" height="100%"><BarChart data={chartData} margin={{ top: 5, right: 8, left: -22, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="currentColor" opacity={0.08} /><XAxis dataKey="name" tick={{ fontSize: 11 }} /><YAxis allowDecimals={false} tick={{ fontSize: 11 }} /><Tooltip />
            <Bar dataKey="messages" fill="#6366f1" radius={[4, 4, 0, 0]} /><Bar dataKey="prayers" fill="#ec4899" radius={[4, 4, 0, 0]} />
          </BarChart></ResponsiveContainer></div>
        </Panel>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Panel title="Upcoming events" icon="CalendarDays" action={<Link to="/admin/events" className="text-[0.7rem] text-amber-600 hover:underline">Manage</Link>}>
          {data.upcomingEvents.length ? <div className="space-y-3">{data.upcomingEvents.map((e) => <div key={e._id} className="flex items-center gap-3 rounded-xl bg-slate-50 p-3 dark:bg-white/5"><span className="flex h-9 w-9 flex-col items-center justify-center rounded-lg bg-amber-400/15 text-amber-700 dark:text-amber-300"><span className="text-sm font-bold leading-none">{new Date(e.startDate).getDate()}</span><span className="text-[0.55rem] uppercase">{new Date(e.startDate).toLocaleString('en', { month: 'short' })}</span></span><div className="min-w-0 flex-1"><p className="truncate text-xs font-semibold">{e.title}</p><p className="text-[0.68rem] text-slate-500">{e.location || 'Grace Church'}</p></div></div>)}</div> : <EmptyState title="No upcoming events" icon="Calendar" />}
        </Panel>
        <Panel title="Recent messages" icon="Mail" action={<Link to="/admin/messages" className="text-[0.7rem] text-amber-600 hover:underline">View all</Link>}>
          {data.recentMessages.length ? <div className="space-y-3">{data.recentMessages.map((m) => <div key={m._id} className="rounded-xl bg-slate-50 p-3 dark:bg-white/5"><p className="text-xs font-semibold">{m.name} <span className="font-normal text-slate-400">· {m.subject}</span></p><p className="mt-1 line-clamp-2 text-[0.7rem] text-slate-500">{m.message}</p></div>)}</div> : <EmptyState title="No messages yet" icon="Mail" />}
        </Panel>
        <Panel title="Recent prayer requests" icon="HandHeart" action={<Link to="/admin/prayer-requests" className="text-[0.7rem] text-amber-600 hover:underline">View all</Link>}>
          {data.recentPrayers.length ? <div className="space-y-3">{data.recentPrayers.map((p) => <div key={p._id} className="rounded-xl bg-slate-50 p-3 dark:bg-white/5"><p className="text-xs font-semibold">{p.name || 'Anonymous'}</p><p className="mt-1 line-clamp-2 text-[0.7rem] text-slate-500">{p.request}</p></div>)}</div> : <EmptyState title="No prayer requests" icon="Heart" />}
        </Panel>
      </div>

      <Panel title="Recent activity" icon="Activity">
        {data.activities.length ? <div className="space-y-2">{data.activities.map((a) => <div key={a._id} className="flex items-center gap-3 border-b border-slate-100 py-2 text-xs last:border-0 dark:border-white/5"><span className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-100 dark:bg-white/10"><Icon name="Check" size={14} /></span><span className="flex-1"><strong>{a.user?.name || 'System'}</strong> {a.action} {a.entity} <span className="text-slate-400">· {formatDate(a.createdAt)}</span></span></div>)}</div> : <EmptyState title="No activity yet" icon="Activity" />}
      </Panel>
    </div>
  );
}
