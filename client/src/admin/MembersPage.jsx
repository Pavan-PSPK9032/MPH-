import { useCallback, useEffect, useState } from 'react';
import Icon from '../components/Icon';
import { ConfirmDialog, EmptyState, Modal, Spinner } from '../components/ui';
import { api } from '../lib/api';
import { useToast } from '../store/toast';
import { useAuth } from '../store/auth';

const emptyForm = { name: '', email: '', password: '', phone: '', address: '', birthday: '', status: 'active', role: 'member', emergencyContact: '', notes: '' };

export default function MembersPage() {
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [active, setActive] = useState(0);
  const [pages, setPages] = useState(1);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [viewing, setViewing] = useState(null);
  const [details, setDetails] = useState(null);
  const [resetFor, setResetFor] = useState(null);
  const [newPassword, setNewPassword] = useState('');
  const [deleteId, setDeleteId] = useState(null);
  const role = useAuth((s) => s.user?.role);
  const push = useToast((s) => s.push);
  const canEdit = role === 'admin' || role === 'editor';

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const query = new URLSearchParams({ page, limit: 15 });
      if (search) query.set('search', search);
      const res = await api.get(`/admin/members?${query}`);
      setItems(res.data); setTotal(res.total); setActive(res.active ?? 0); setPages(res.pages);
    } catch (err) { setError(err.message); } finally { setLoading(false); }
  }, [page, search]);

  useEffect(() => { load(); }, [load]);

  const openAdd = () => { setForm(emptyForm); setEditing({ new: true }); };
  const openEdit = (m) => {
    setForm({ ...emptyForm, ...m, birthday: m.birthday ? new Date(m.birthday).toISOString().slice(0, 10) : '', password: '' });
    setEditing(m);
  };

  const save = async (e) => {
    e.preventDefault(); setSaving(true);
    try {
      const payload = { ...form };
      delete payload._id; delete payload.__v; delete payload.membershipNo; delete payload.qrToken; delete payload.createdAt; delete payload.updatedAt;
      if (editing.new) {
        await api.post('/admin/members', payload);
        push('Member added');
      } else {
        delete payload.password;
        await api.patch(`/admin/members/${editing._id}`, payload);
        push('Member updated');
      }
      setEditing(null); load();
    } catch (err) { push(err.message, 'error'); } finally { setSaving(false); }
  };

  const openDetails = async (member) => {
    setViewing(member); setDetails(null);
    try { setDetails(await api.get(`/admin/members/${member._id}`)); }
    catch (err) { push(err.message, 'error'); }
  };

  const resetPassword = async () => {
    try {
      const res = await api.post(`/admin/members/${resetFor._id}/reset-password`, { password: newPassword });
      push(res.message); setResetFor(null); setNewPassword('');
    } catch (err) { push(err.message, 'error'); }
  };

  const remove = async () => {
    try {
      await api.del(`/admin/members/${deleteId}`);
      push('Member deleted'); setDeleteId(null); load();
    } catch (err) { push(err.message, 'error'); }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-400/15 text-amber-600"><Icon name="Users" size={20} /></span>
          <div><h1 className="font-display text-3xl">Members</h1><p className="text-xs text-slate-500 dark:text-slate-400">{total} total · {active} active</p></div>
        </div>
        <div className="flex gap-2">
          <button onClick={() => api.download('/admin/reports/members.csv', 'members.csv').catch((err) => push(err.message, 'error'))} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm dark:border-white/10"><Icon name="Download" size={16} /> Excel</button>
          {canEdit && <button onClick={openAdd} className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-slate-900"><Icon name="Plus" size={16} /> Add member</button>}
        </div>
      </div>

      <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm dark:border-white/10 dark:bg-[#151d2e]">
        <div className="relative flex-1"><Icon name="Search" size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search name, email, phone or member number..." className="admin-input !pl-9" /></div>
        <span className="px-2 text-xs text-slate-400">{total} total</span>
      </div>

      {error && <div className="rounded-xl bg-red-50 p-4 text-sm text-red-700 dark:bg-red-950/30 dark:text-red-300">{error}</div>}

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-white/10 dark:bg-[#151d2e]">
        {loading ? <div className="space-y-3 p-5">{Array.from({ length: 6 }, (_, i) => <div key={i} className="skeleton h-11" />)}</div>
          : items.length ? <div className="overflow-x-auto"><table className="admin-table w-full min-w-[720px]"><thead><tr><th>Member</th><th>Member no</th><th>Phone</th><th>Status</th><th>Joined</th><th className="text-right">Actions</th></tr></thead>
            <tbody>{items.map((m) => <tr key={m._id}>
              <td><div className="flex items-center gap-2">{m.photo ? <img src={m.photo} alt="" className="h-9 w-9 rounded-full object-cover" /> : <span className="flex h-9 w-9 items-center justify-center rounded-full bg-amber-400/20 text-xs font-bold text-amber-700">{m.name?.slice(0, 1)}</span>}<div><p className="font-medium">{m.name}</p><p className="text-xs text-slate-500">{m.email}</p></div></div></td>
              <td className="font-mono text-xs">{m.membershipNo}</td>
              <td>{m.phone || '—'}</td>
              <td><span className={`rounded-full px-2.5 py-1 text-[0.65rem] font-semibold ${m.status === 'active' ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300' : 'bg-slate-100 text-slate-500 dark:bg-white/10'}`}>{m.status}</span></td>
              <td className="text-xs">{new Date(m.joinedAt || m.createdAt).toLocaleDateString()}</td>
              <td><div className="flex justify-end gap-1.5">
                <button onClick={() => openDetails(m)} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-amber-600 dark:hover:bg-white/10" title="View"><Icon name="Eye" size={16} /></button>
                {canEdit && <button onClick={() => openEdit(m)} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-blue-600 dark:hover:bg-white/10" title="Edit"><Icon name="Edit" size={16} /></button>}
                {role === 'admin' && <>
                  <button onClick={() => { setResetFor(m); setNewPassword(''); }} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-indigo-600 dark:hover:bg-white/10" title="Reset password"><Icon name="Lock" size={16} /></button>
                  <button onClick={() => setDeleteId(m._id)} className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/10" title="Delete"><Icon name="Trash2" size={16} /></button>
                </>}
              </div></td>
            </tr>)}</tbody></table></div>
          : <EmptyState title="No members yet" message="Members appear here when they register on the website or when you add them." icon="Users" action={canEdit ? <button onClick={openAdd} className="btn btn-primary"><Icon name="Plus" size={16} /> Add member</button> : null} />}
      </div>

      {pages > 1 && <div className="flex items-center justify-center gap-2">
        <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="rounded-lg border border-slate-200 px-3 py-2 text-xs disabled:opacity-40 dark:border-white/10"><Icon name="ChevronLeft" size={15} /></button>
        <span className="text-xs text-slate-500">Page {page} of {pages}</span>
        <button disabled={page >= pages} onClick={() => setPage((p) => p + 1)} className="rounded-lg border border-slate-200 px-3 py-2 text-xs disabled:opacity-40 dark:border-white/10"><Icon name="ChevronRight" size={15} /></button>
      </div>}

      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title={editing?.new ? 'Add member' : 'Edit member'} subtitle="Member accounts can sign in at /member." size="lg">
        <form onSubmit={save} className="grid gap-5 sm:grid-cols-2">
          <label><span className="admin-label">Full name *</span><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="admin-input" /></label>
          <label><span className="admin-label">Email *</span><input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="admin-input" /></label>
          {editing?.new && <label><span className="admin-label">Temporary password *</span><input required minLength={8} type="text" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="admin-input" /></label>}
          <label><span className="admin-label">Phone</span><input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="admin-input" /></label>
          <label><span className="admin-label">Birthday</span><input type="date" value={form.birthday} onChange={(e) => setForm({ ...form, birthday: e.target.value })} className="admin-input" /></label>
          <label><span className="admin-label">Status</span><select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="admin-input"><option value="active">Active</option><option value="inactive">Inactive</option></select></label>
          <label><span className="admin-label">Member role</span><select value={form.role || 'member'} onChange={(e) => setForm({ ...form, role: e.target.value })} className="admin-input"><option value="member">Member</option><option value="volunteer">Volunteer</option><option value="leader">Ministry leader</option></select></label>
          <label className="sm:col-span-2"><span className="admin-label">Address</span><input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="admin-input" /></label>
          <label className="sm:col-span-2"><span className="admin-label">Emergency contact</span><input value={form.emergencyContact} onChange={(e) => setForm({ ...form, emergencyContact: e.target.value })} className="admin-input" /></label>
          <label className="sm:col-span-2"><span className="admin-label">Private notes</span><textarea rows={3} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="admin-input" /></label>
          <div className="flex justify-end gap-3 border-t border-slate-100 pt-4 sm:col-span-2 dark:border-white/10">
            <button type="button" onClick={() => setEditing(null)} className="rounded-lg border border-slate-200 px-4 py-2 text-sm dark:border-white/10">Cancel</button>
            <button disabled={saving} className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-5 py-2 text-sm font-semibold text-slate-900 disabled:opacity-60">{saving ? <Spinner size={16} /> : <Icon name="Check" size={16} />} Save member</button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(viewing)} onClose={() => { setViewing(null); setDetails(null); }} title={viewing?.name} subtitle={viewing?.membershipNo} size="md">
        {!details ? <div className="flex h-40 items-center justify-center"><Spinner size={24} /></div> : (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2 text-sm">
              <div className="rounded-lg bg-slate-50 p-3 dark:bg-white/5"><p className="text-[0.65rem] uppercase text-slate-400">Email</p><p>{details.member.email}</p></div>
              <div className="rounded-lg bg-slate-50 p-3 dark:bg-white/5"><p className="text-[0.65rem] uppercase text-slate-400">Phone</p><p>{details.member.phone || '—'}</p></div>
              <div className="rounded-lg bg-slate-50 p-3 dark:bg-white/5"><p className="text-[0.65rem] uppercase text-slate-400">Services attended</p><p>{details.attendance.length}</p></div>
              <div className="rounded-lg bg-slate-50 p-3 dark:bg-white/5"><p className="text-[0.65rem] uppercase text-slate-400">Registrations</p><p>{details.registrations.filter((r) => r.status !== 'cancelled').length}</p></div>
            </div>
            <div><h3 className="text-sm font-semibold">Recent attendance</h3>{details.attendance.length ? <ul className="mt-2 space-y-1 text-xs text-slate-500">{details.attendance.slice(0, 5).map((a) => <li key={a._id}>{new Date(a.date).toLocaleDateString()} · {a.eventName}</li>)}</ul> : <p className="mt-2 text-xs text-slate-400">No attendance yet.</p>}</div>
            <div><h3 className="text-sm font-semibold">Event registrations</h3>{details.registrations.length ? <ul className="mt-2 space-y-1 text-xs text-slate-500">{details.registrations.slice(0, 5).map((r) => <li key={r._id}>{r.event?.title || 'Event'} · {r.status}</li>)}</ul> : <p className="mt-2 text-xs text-slate-400">No registrations yet.</p>}</div>
          </div>
        )}
      </Modal>

      <Modal open={Boolean(resetFor)} onClose={() => setResetFor(null)} title={`Reset password for ${resetFor?.name || ''}`} size="sm">
        <label className="block"><span className="admin-label">New password (at least 8 characters)</span><input type="text" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="admin-input" /></label>
        <div className="mt-4 flex justify-end gap-2"><button onClick={() => setResetFor(null)} className="rounded-lg border border-slate-200 px-4 py-2 text-sm dark:border-white/10">Cancel</button><button onClick={resetPassword} className="rounded-lg bg-amber-500 px-4 py-2 text-sm font-semibold text-slate-900">Reset password</button></div>
      </Modal>

      <ConfirmDialog open={Boolean(deleteId)} onClose={() => setDeleteId(null)} onConfirm={remove} title="Delete member?" message="The member login, attendance records and event registrations will be removed. Giving records stay for your accounts." />
    </div>
  );
}
