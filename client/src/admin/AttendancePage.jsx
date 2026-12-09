import { useCallback, useEffect, useMemo, useState } from 'react';
import Icon from '../components/Icon';
import { ConfirmDialog, EmptyState, Spinner } from '../components/ui';
import { api } from '../lib/api';
import { useToast } from '../store/toast';
import { formatDate, formatTime } from '../components/SectionRenderer';

export default function AttendancePage() {
  const [members, setMembers] = useState([]);
  const [events, setEvents] = useState([]);
  const [records, setRecords] = useState([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [form, setForm] = useState({ memberId: '', eventId: '', method: 'manual' });
  const [qrToken, setQrToken] = useState('');
  const [busy, setBusy] = useState(false);
  const [deleteId, setDeleteId] = useState(null);
  const push = useToast((s) => s.push);

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const res = await api.get(`/admin/attendance?page=${page}&limit=25`);
      setRecords(res.data); setTotal(res.total); setPages(res.pages);
    } catch (err) { setError(err.message); } finally { setLoading(false); }
  }, [page]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    api.get('/admin/members?limit=200&status=active').then((r) => setMembers(r.data)).catch(() => {});
    api.get('/public/events?upcoming=true&limit=30').then((r) => setEvents(r.data)).catch(() => {});
  }, []);

  const sortedMembers = useMemo(() => [...members].sort((a, b) => a.name.localeCompare(b.name)), [members]);

  const checkIn = async (e) => {
    e.preventDefault(); setBusy(true);
    try {
      const res = await api.post('/admin/attendance', form);
      push(`${res.eventName} attendance saved`);
      setForm({ ...form, memberId: '' });
      load();
    } catch (err) { push(err.message, 'error'); } finally { setBusy(false); }
  };

  const qrCheckIn = async (e) => {
    e.preventDefault(); setBusy(true);
    try {
      const res = await api.post('/admin/attendance/check-in', { token: qrToken.trim(), eventId: form.eventId });
      push(res.message); setQrToken(''); load();
    } catch (err) { push(err.message, 'error'); } finally { setBusy(false); }
  };

  const remove = async () => {
    try { await api.del(`/admin/attendance/${deleteId}`); push('Attendance record deleted'); setDeleteId(null); load(); }
    catch (err) { push(err.message, 'error'); }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-400/15 text-amber-600"><Icon name="CheckCircle2" size={20} /></span>
          <div><h1 className="font-display text-3xl">Attendance</h1><p className="text-xs text-slate-500 dark:text-slate-400">{total} records · scan a member QR card or check in by hand</p></div>
        </div>
        <button onClick={() => api.download('/admin/reports/attendance.csv', 'attendance.csv').catch((err) => push(err.message, 'error'))} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm dark:border-white/10"><Icon name="Download" size={16} /> Excel</button>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <form onSubmit={checkIn} className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-[#151d2e]">
          <h2 className="text-sm font-semibold">Check in a member</h2>
          <div className="mt-3 space-y-3">
            <label className="block"><span className="admin-label">Member</span><select required value={form.memberId} onChange={(e) => setForm({ ...form, memberId: e.target.value })} className="admin-input"><option value="">Select a member</option>{sortedMembers.map((m) => <option key={m._id} value={m._id}>{m.name} — {m.membershipNo}</option>)}</select></label>
            <label className="block"><span className="admin-label">Service / event</span><select value={form.eventId} onChange={(e) => setForm({ ...form, eventId: e.target.value })} className="admin-input"><option value="">General church service</option>{events.map((ev) => <option key={ev._id} value={ev._id}>{ev.title} — {formatDate(ev.startDate)}</option>)}</select></label>
            <button disabled={busy} className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-amber-500 px-4 py-2 text-sm font-semibold text-slate-900 disabled:opacity-60">{busy ? <Spinner size={15} /> : <Icon name="Check" size={16} />} Save attendance</button>
          </div>
        </form>

        <form onSubmit={qrCheckIn} className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-[#151d2e]">
          <h2 className="text-sm font-semibold">QR card check-in</h2>
          <p className="mt-1 text-xs text-slate-500">Scan the member card with a phone camera. The card opens the check-in page. You can also paste the card token here.</p>
          <div className="mt-3 space-y-3">
            <input required value={qrToken} onChange={(e) => setQrToken(e.target.value)} placeholder="Member card token" className="admin-input font-mono text-xs" />
            <label className="block"><span className="admin-label">Event (optional)</span><select value={form.eventId} onChange={(e) => setForm({ ...form, eventId: e.target.value })} className="admin-input"><option value="">General church service</option>{events.map((ev) => <option key={ev._id} value={ev._id}>{ev.title}</option>)}</select></label>
            <button disabled={busy} className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold disabled:opacity-60 dark:border-white/10">{busy ? <Spinner size={15} /> : <Icon name="Users" size={16} />} Check in by token</button>
          </div>
        </form>
      </div>

      {error && <div className="rounded-xl bg-red-50 p-4 text-sm text-red-700 dark:bg-red-950/30 dark:text-red-300">{error}</div>}

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-white/10 dark:bg-[#151d2e]">
        {loading ? <div className="space-y-3 p-5">{Array.from({ length: 6 }, (_, i) => <div key={i} className="skeleton h-11" />)}</div>
          : records.length ? <div className="overflow-x-auto"><table className="admin-table w-full min-w-[620px]"><thead><tr><th>Member</th><th>Event</th><th>Date</th><th>Method</th><th className="text-right">Actions</th></tr></thead>
            <tbody>{records.map((r) => <tr key={r._id}>
              <td><p className="font-medium">{r.member?.name || 'Deleted member'}</p><p className="text-xs text-slate-500">{r.member?.membershipNo || ''}</p></td>
              <td>{r.eventName}</td>
              <td className="text-xs">{formatDate(r.date)} · {formatTime(r.date)}</td>
              <td className="capitalize">{r.method}</td>
              <td><div className="flex justify-end"><button onClick={() => setDeleteId(r._id)} className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/10"><Icon name="Trash2" size={16} /></button></div></td>
            </tr>)}</tbody></table></div>
          : <EmptyState title="No attendance yet" message="Use the forms above to record the first check-in." icon="CheckCircle2" />}
      </div>

      {pages > 1 && <div className="flex items-center justify-center gap-2">
        <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="rounded-lg border border-slate-200 px-3 py-2 text-xs disabled:opacity-40 dark:border-white/10"><Icon name="ChevronLeft" size={15} /></button>
        <span className="text-xs text-slate-500">Page {page} of {pages}</span>
        <button disabled={page >= pages} onClick={() => setPage((p) => p + 1)} className="rounded-lg border border-slate-200 px-3 py-2 text-xs disabled:opacity-40 dark:border-white/10"><Icon name="ChevronRight" size={15} /></button>
      </div>}

      <ConfirmDialog open={Boolean(deleteId)} onClose={() => setDeleteId(null)} onConfirm={remove} title="Delete attendance record?" message="This removes the check-in from the member's history." />
    </div>
  );
}
