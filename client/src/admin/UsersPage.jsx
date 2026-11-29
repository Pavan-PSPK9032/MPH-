import { useCallback, useEffect, useState } from 'react';
import Icon from '../components/Icon';
import { ConfirmDialog, EmptyState, Modal, Spinner } from '../components/ui';
import { api } from '../lib/api';
import { useAuth } from '../store/auth';
import { useToast } from '../store/toast';

export default function UsersPage() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'editor', active: true });
  const [passwordForm, setPasswordForm] = useState({ currentPassword: '', newPassword: '' });
  const [deleteId, setDeleteId] = useState(null);
  const [busy, setBusy] = useState(false);
  const me = useAuth((s) => s.user);
  const push = useToast((s) => s.push);

  const load = useCallback(() => { setLoading(true); api.get('/admin/users').then((r) => setUsers(r.data)).catch((e) => push(e.message, 'error')).finally(() => setLoading(false)); }, [push]);
  useEffect(() => { load(); }, [load]);

  const save = async (e) => {
    e.preventDefault(); setBusy(true);
    try {
      if (modal.new) await api.post('/admin/users', form);
      else await api.patch(`/admin/users/${modal._id}`, { name: form.name, email: form.email, role: form.role, active: form.active });
      push(modal.new ? 'User created' : 'User updated'); setModal(null); load();
    } catch (err) { push(err.message, 'error'); } finally { setBusy(false); }
  };

  const changePassword = async (e) => {
    e.preventDefault(); setBusy(true);
    try { const res = await api.post('/auth/change-password', passwordForm); push(res.message); setPasswordForm({ currentPassword: '', newPassword: '' }); }
    catch (err) { push(err.message, 'error'); } finally { setBusy(false); }
  };

  const remove = async () => {
    try { await api.del(`/admin/users/${deleteId}`); push('User removed'); setDeleteId(null); load(); }
    catch (err) { push(err.message, 'error'); }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between"><div><h1 className="font-display text-3xl">Users & Permissions</h1><p className="mt-1 text-xs text-slate-500">Admins manage everything; editors manage content; viewers can browse.</p></div><button onClick={() => { setForm({ name: '', email: '', password: '', role: 'editor', active: true }); setModal({ new: true }); }} className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-slate-900 hover:bg-amber-400"><Icon name="Plus" size={18} /> Add User</button></div>

      <div className="grid gap-5 lg:grid-cols-[1.6fr_1fr]">
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-white/10 dark:bg-[#151d2e]">
          {loading ? <div className="p-6"><Spinner /></div> : users.length ? <div className="overflow-x-auto"><table className="admin-table w-full min-w-[560px]"><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th className="text-right">Actions</th></tr></thead><tbody>{users.map((u) => <tr key={u._id}><td><div className="flex items-center gap-2"><span className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-500 text-xs font-bold text-white">{u.name?.[0]}</span><span className="font-medium">{u.name}</span>{u._id === me?._id && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[0.6rem] text-slate-500 dark:bg-white/10">You</span>}</div></td><td>{u.email}</td><td><span className="rounded-full bg-slate-100 px-2.5 py-1 text-[0.68rem] font-semibold capitalize dark:bg-white/10">{u.role}</span></td><td><span className={`text-xs font-semibold ${u.active ? 'text-emerald-600' : 'text-red-500'}`}>{u.active ? 'Active' : 'Disabled'}</span></td><td><div className="flex justify-end gap-1"><button onClick={() => { setForm({ name: u.name, email: u.email, role: u.role, active: u.active, password: '' }); setModal(u); }} className="rounded-lg p-2 text-slate-400 hover:text-blue-600"><Icon name="Edit" size={16} /></button>{u._id !== me?._id && <button onClick={() => setDeleteId(u._id)} className="rounded-lg p-2 text-slate-400 hover:text-red-600"><Icon name="Trash2" size={16} /></button>}</div></td></tr>)}</tbody></table></div> : <EmptyState title="No users" icon="Users" />}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-white/10 dark:bg-[#151d2e]"><h2 className="font-display text-xl">Change your password</h2><p className="mt-1 text-xs text-slate-500">Keep your admin account secure.</p><form onSubmit={changePassword} className="mt-5 space-y-4"><label className="block"><span className="admin-label">Current password</span><input required type="password" value={passwordForm.currentPassword} onChange={(e) => setPasswordForm({ ...passwordForm, currentPassword: e.target.value })} className="admin-input" /></label><label className="block"><span className="admin-label">New password</span><input required minLength={8} type="password" value={passwordForm.newPassword} onChange={(e) => setPasswordForm({ ...passwordForm, newPassword: e.target.value })} className="admin-input" /></label><button disabled={busy} className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white dark:bg-white dark:text-slate-900">{busy ? <Spinner size={15} /> : 'Update password'}</button></form></div>
      </div>

      <Modal open={Boolean(modal)} onClose={() => setModal(null)} title={modal?.new ? 'Add user' : 'Edit user'} size="sm">
        <form onSubmit={save} className="space-y-4"><label className="block"><span className="admin-label">Name</span><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="admin-input" /></label><label className="block"><span className="admin-label">Email</span><input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="admin-input" /></label>{modal?.new && <label className="block"><span className="admin-label">Password</span><input required minLength={8} type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="admin-input" /></label>}<label className="block"><span className="admin-label">Role</span><select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} className="admin-input"><option value="admin">Admin</option><option value="editor">Editor</option><option value="viewer">Viewer</option></select></label><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} /> Account active</label>
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4 dark:border-white/10"><button type="button" onClick={() => setModal(null)} className="rounded-lg border border-slate-200 px-4 py-2 text-sm dark:border-white/10">Cancel</button><button disabled={busy} className="rounded-lg bg-amber-500 px-4 py-2 text-sm font-semibold text-slate-900">{busy ? <Spinner size={15} /> : 'Save user'}</button></div>
        </form>
      </Modal>
      <ConfirmDialog open={Boolean(deleteId)} onClose={() => setDeleteId(null)} onConfirm={remove} title="Delete user?" message="This user will lose access immediately." />
    </div>
  );
}
