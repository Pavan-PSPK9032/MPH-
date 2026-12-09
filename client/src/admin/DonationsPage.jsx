import { useCallback, useEffect, useState } from 'react';
import Icon from '../components/Icon';
import { ConfirmDialog, EmptyState, Spinner } from '../components/ui';
import { api } from '../lib/api';
import { useToast } from '../store/toast';
import { useAuth } from '../store/auth';

const money = (amount, currency = 'usd') => {
  try { return new Intl.NumberFormat('en-US', { style: 'currency', currency: String(currency).toUpperCase() }).format(Number(amount) || 0); }
  catch { return `${amount} ${currency}`; }
};

const STATUS_STYLES = {
  verified: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300',
  pending: 'bg-amber-50 text-amber-800 dark:bg-amber-400/10 dark:text-amber-200',
  rejected: 'bg-red-50 text-red-700 dark:bg-red-400/10 dark:text-red-300'
};

export default function DonationsPage() {
  const [data, setData] = useState({ data: [], total: 0, pages: 1, totals: [], pending: 0 });
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [deleteId, setDeleteId] = useState(null);
  const role = useAuth((s) => s.user?.role);
  const push = useToast((s) => s.push);

  const load = useCallback(async () => {
    setLoading(true); setError('');
    const query = new URLSearchParams({ page, limit: 15 });
    if (status) query.set('status', status);
    if (search) query.set('search', search);
    try { setData(await api.get(`/admin/donations?${query}`)); }
    catch (err) { setError(err.message); } finally { setLoading(false); }
  }, [page, status, search]);

  useEffect(() => { load(); }, [load]);

  const act = async (id, action) => {
    setBusy(id);
    try {
      await api.patch(`/admin/donations/${id}/${action}`, {});
      push(action === 'verify' ? 'Donation verified and receipt issued' : 'Donation marked as not confirmed');
      load();
    } catch (err) { push(err.message, 'error'); } finally { setBusy(''); }
  };

  const remove = async () => {
    try { await api.del(`/admin/donations/${deleteId}`); push('Donation deleted'); setDeleteId(null); load(); }
    catch (err) { push(err.message, 'error'); }
  };

  const totals = data.totals || [];

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-400/15 text-amber-600"><Icon name="Gift" size={20} /></span>
          <div><h1 className="font-display text-3xl">Donations</h1><p className="text-xs text-slate-500 dark:text-slate-400">Verified giving is counted in reports. Pending gifts wait for your confirmation.</p></div>
        </div>
        <button onClick={() => api.download('/admin/reports/donations.csv', 'donations.csv').catch((err) => push(err.message, 'error'))} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm dark:border-white/10"><Icon name="Download" size={16} /> Excel</button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-[#151d2e]"><p className="text-xs text-slate-500">Pending confirmation</p><p className="mt-2 text-3xl font-semibold">{data.pending ?? 0}</p></div>
        {totals.length ? totals.map((t) => <div key={t._id} className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-[#151d2e]"><p className="text-xs text-slate-500">Verified total ({String(t._id).toUpperCase()})</p><p className="mt-2 text-3xl font-semibold">{money(t.total, t._id)}</p><p className="text-xs text-slate-400">{t.count} gifts</p></div>)
          : <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-[#151d2e]"><p className="text-xs text-slate-500">Verified total</p><p className="mt-2 text-3xl font-semibold">—</p></div>}
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm dark:border-white/10 dark:bg-[#151d2e] sm:flex-row sm:items-center">
        <div className="relative flex-1"><Icon name="Search" size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search donor, email or reference..." className="admin-input !pl-9" /></div>
        <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="admin-input sm:w-48"><option value="">All statuses</option><option value="pending">Pending</option><option value="verified">Verified</option><option value="rejected">Rejected</option></select>
        <span className="px-2 text-xs text-slate-400">{data.total} total</span>
      </div>

      {error && <div className="rounded-xl bg-red-50 p-4 text-sm text-red-700 dark:bg-red-950/30 dark:text-red-300">{error}</div>}

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-white/10 dark:bg-[#151d2e]">
        {loading ? <div className="space-y-3 p-5">{Array.from({ length: 6 }, (_, i) => <div key={i} className="skeleton h-11" />)}</div>
          : data.data.length ? <div className="overflow-x-auto"><table className="admin-table w-full min-w-[820px]"><thead><tr><th>Donor</th><th>Amount</th><th>Purpose</th><th>Method</th><th>Status</th><th>Date</th><th className="text-right">Actions</th></tr></thead>
            <tbody>{data.data.map((d) => <tr key={d._id}>
              <td><p className="font-medium">{d.anonymous ? 'Anonymous' : d.donorName}</p><p className="text-xs text-slate-500">{d.email || d.phone || '—'} · <span className="font-mono">{d.reference}</span></p></td>
              <td className="font-semibold">{money(d.amount, d.currency)}</td>
              <td>{d.purpose}</td>
              <td className="capitalize">{d.method}{d.provider ? ` · ${d.provider}` : ''}</td>
              <td><span className={`rounded-full px-2.5 py-1 text-[0.65rem] font-semibold ${STATUS_STYLES[d.status]}`}>{d.status}</span></td>
              <td className="text-xs">{new Date(d.createdAt).toLocaleDateString()}</td>
              <td><div className="flex justify-end gap-1.5">
                {d.status === 'verified' && <button onClick={() => api.download(`/public/donations/${encodeURIComponent(d.reference)}/receipt`, `receipt-${d.reference}.pdf`).catch((err) => push(err.message, 'error'))} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-emerald-600 dark:hover:bg-white/10" title="Receipt PDF"><Icon name="Download" size={16} /></button>}
                {role === 'admin' && d.status !== 'verified' && <button disabled={busy === d._id} onClick={() => act(d._id, 'verify')} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-emerald-600 dark:hover:bg-white/10" title="Verify"><Icon name={busy === d._id ? 'Check' : 'CheckCircle2'} size={16} /></button>}
                {role === 'admin' && d.status !== 'rejected' && <button disabled={busy === d._id} onClick={() => act(d._id, 'reject')} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-amber-600 dark:hover:bg-white/10" title="Reject"><Icon name="X" size={16} /></button>}
                {role === 'admin' && <button onClick={() => setDeleteId(d._id)} className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/10" title="Delete"><Icon name="Trash2" size={16} /></button>}
              </div></td>
            </tr>)}</tbody></table></div>
          : <EmptyState title="No donations yet" message="Gifts from the website, including bank transfers, appear here." icon="Gift" />}
      </div>

      {data.pages > 1 && <div className="flex items-center justify-center gap-2">
        <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="rounded-lg border border-slate-200 px-3 py-2 text-xs disabled:opacity-40 dark:border-white/10"><Icon name="ChevronLeft" size={15} /></button>
        <span className="text-xs text-slate-500">Page {page} of {data.pages}</span>
        <button disabled={page >= data.pages} onClick={() => setPage((p) => p + 1)} className="rounded-lg border border-slate-200 px-3 py-2 text-xs disabled:opacity-40 dark:border-white/10"><Icon name="ChevronRight" size={15} /></button>
      </div>}

      <ConfirmDialog open={Boolean(deleteId)} onClose={() => setDeleteId(null)} onConfirm={remove} title="Delete donation?" message="The donation record will be removed. This changes your giving totals." />
    </div>
  );
}
