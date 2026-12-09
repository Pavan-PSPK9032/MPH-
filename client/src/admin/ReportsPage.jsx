import { useEffect, useState } from 'react';
import Icon from '../components/Icon';
import { EmptyState, Spinner } from '../components/ui';
import { api } from '../lib/api';
import { useToast } from '../store/toast';

const EXPORTS = [
  { type: 'members', label: 'Members', icon: 'Users' },
  { type: 'attendance', label: 'Attendance', icon: 'CheckCircle2' },
  { type: 'donations', label: 'Donations', icon: 'Gift' },
  { type: 'registrations', label: 'Event registrations', icon: 'CalendarDays' },
  { type: 'volunteers', label: 'Volunteers', icon: 'HandHeart' },
  { type: 'prayers', label: 'Prayer requests', icon: 'Heart' },
  { type: 'events', label: 'Events', icon: 'Calendar' }
];

const money = (amount, currency = 'usd') => {
  try { return new Intl.NumberFormat('en-US', { style: 'currency', currency: String(currency).toUpperCase() }).format(Number(amount) || 0); }
  catch { return `${amount}`; }
};

function printReport(summary) {
  const rows = [
    ['Members', summary.members], ['Active members', summary.activeMembers],
    ['Attendance records', summary.attendance], ['Event registrations', summary.registrations],
    ['Active volunteers', summary.volunteers], ['Prayer requests', summary.prayers],
    ['Events', summary.events], ['Pending donations', summary.pendingDonations]
  ];
  const giving = (summary.giving || []).map((g) => `${String(g._id).toUpperCase()}: ${money(g.total, g._id)} (${g.count} gifts)`).join('<br>') || 'No verified gifts yet';
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>Church report</title>
  <style>body{font-family:Arial,Helvetica,sans-serif;color:#1f2937;padding:40px}h1{font-size:24px}table{border-collapse:collapse;width:100%;margin-top:20px}td,th{border-bottom:1px solid #e5e7eb;padding:8px;text-align:left;font-size:14px}h2{font-size:16px;margin-top:28px}p{font-size:13px;color:#4b5563}</style></head>
  <body><h1>Grace Community Church — Ministry Report</h1><p>Generated ${new Date().toLocaleString()}</p>
  <table>${rows.map(([label, value]) => `<tr><th>${label}</th><td>${value ?? 0}</td></tr>`).join('')}</table>
  <h2>Verified giving</h2><p>${giving}</p>
  <p style="margin-top:30px">Only verified donations are counted. No demo figures are included.</p>
  <script>window.print()</script></body></html>`;
  const win = window.open('', '_blank');
  if (!win) return false;
  win.document.write(html);
  win.document.close();
  return true;
}

export default function ReportsPage() {
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState('');
  const push = useToast((s) => s.push);

  useEffect(() => {
    api.get('/admin/reports/summary').then(setSummary).catch((err) => setError(err.message));
  }, []);

  const download = (type) => api.download(`/admin/reports/${type}.csv`, `grace-${type}.csv`)
    .catch((err) => push(err.message, 'error'));

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-400/15 text-amber-600"><Icon name="BarChart3" size={20} /></span>
          <div><h1 className="font-display text-3xl">Reports</h1><p className="text-xs text-slate-500 dark:text-slate-400">Real data only. Verified giving is counted; pending gifts are listed separately.</p></div>
        </div>
        <button disabled={!summary} onClick={() => printReport(summary) || push('Allow pop-ups to create the PDF', 'error')} className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50 dark:bg-white dark:text-slate-900"><Icon name="Download" size={16} /> Print / Save as PDF</button>
      </div>

      {error && <div className="rounded-xl bg-red-50 p-4 text-sm text-red-700 dark:bg-red-950/30 dark:text-red-300">{error}</div>}
      {!summary && !error ? <div className="flex h-64 items-center justify-center"><Spinner size={28} /></div> : summary && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: 'Members', value: summary.members, sub: `${summary.activeMembers} active` },
              { label: 'Attendance records', value: summary.attendance, sub: 'all time' },
              { label: 'Event registrations', value: summary.registrations, sub: 'active' },
              { label: 'Prayer requests', value: summary.prayers, sub: 'open' },
              { label: 'Volunteers', value: summary.volunteers, sub: 'active' },
              { label: 'Events', value: summary.events, sub: 'all time' },
              { label: 'Pending gifts', value: summary.pendingDonations, sub: 'need review' },
              { label: 'Verified giving', value: (summary.giving || [])[0] ? money(summary.giving[0].total, summary.giving[0]._id) : '—', sub: 'current currency' }
            ].map((card) => <div key={card.label} className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-[#151d2e]"><p className="text-xs text-slate-500">{card.label}</p><p className="mt-2 text-2xl font-semibold">{card.value}</p><p className="text-[0.68rem] text-slate-400">{card.sub}</p></div>)}
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-[#151d2e]">
              <h2 className="text-sm font-semibold">Attendance, last 6 months</h2>
              {summary.attendanceByMonth?.length ? <div className="mt-4 space-y-2">{summary.attendanceByMonth.map((m) => {
                const max = Math.max(...summary.attendanceByMonth.map((x) => x.count), 1);
                return <div key={`${m._id.y}-${m._id.m}`} className="flex items-center gap-3 text-xs"><span className="w-16 text-slate-500">{new Date(m._id.y, m._id.m - 1).toLocaleString('en', { month: 'short' })}</span><span className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-white/10"><span className="block h-full rounded-full bg-amber-500" style={{ width: `${(m.count / max) * 100}%` }} /></span><span className="w-8 text-right font-semibold">{m.count}</span></div>;
              })}</div> : <EmptyState title="No attendance data" icon="BarChart3" />}
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-[#151d2e]">
              <h2 className="text-sm font-semibold">Verified giving, last 6 months</h2>
              {summary.givingByMonth?.length ? <div className="mt-4 space-y-2">{summary.givingByMonth.map((m) => {
                const max = Math.max(...summary.givingByMonth.map((x) => x.total), 1);
                return <div key={`${m._id.y}-${m._id.m}-${m._id.currency}`} className="flex items-center gap-3 text-xs"><span className="w-16 text-slate-500">{new Date(m._id.y, m._id.m - 1).toLocaleString('en', { month: 'short' })}</span><span className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-white/10"><span className="block h-full rounded-full bg-emerald-500" style={{ width: `${(m.total / max) * 100}%` }} /></span><span className="w-20 text-right font-semibold">{money(m.total, m._id.currency)}</span></div>;
              })}</div> : <EmptyState title="No verified gifts yet" icon="Gift" />}
            </div>
          </div>
        </>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-[#151d2e]">
        <h2 className="text-sm font-semibold">Export data</h2>
        <p className="mt-1 text-xs text-slate-500">CSV files open in Excel, Numbers and Google Sheets. The button above creates a printable PDF.</p>
        <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {EXPORTS.map((item) => <button key={item.type} onClick={() => download(item.type)} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 px-4 py-3 text-sm transition hover:border-amber-400 hover:bg-amber-50/50 dark:border-white/10 dark:hover:bg-amber-400/10"><span className="flex items-center gap-2"><Icon name={item.icon} size={16} className="text-amber-600" /> {item.label}</span><Icon name="Download" size={15} className="text-slate-400" /></button>)}
        </div>
      </div>
    </div>
  );
}
