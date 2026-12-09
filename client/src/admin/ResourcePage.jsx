import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Icon from '../components/Icon';
import { ConfirmDialog, EmptyState, Modal, Spinner } from '../components/ui';
import { DynamicField } from './FormFields';
import { RESOURCES } from './fieldConfigs';
import { api } from '../lib/api';
import { useAuth } from '../store/auth';
import { useToast } from '../store/toast';

const statusField = (resource) => {
  const status = RESOURCES[resource]?.table?.find((c) => c.type === 'status');
  return status ? status.statusKey || status.name : null;
};

const toLocalInput = (value) => {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

function defaults(fields) {
  const obj = {};
  fields.forEach((f) => { obj[f.name] = f.type === 'boolean' ? false : f.type === 'images' ? [] : f.type === 'json' ? (f.name === 'buttons' ? '[]' : '{}') : ''; });
  return obj;
}

function toForm(item, fields) {
  const form = defaults(fields);
  fields.forEach((f) => {
    if (item?.[f.name] === undefined || item[f.name] === null) return;
    if (f.type === 'datetime-local') form[f.name] = toLocalInput(item[f.name]);
    else if (f.type === 'json') form[f.name] = typeof item[f.name] === 'string' ? item[f.name] : JSON.stringify(item[f.name], null, 2);
    // Selects backed by a reference arrive populated ({ _id, title }); keep the id.
    else if (item[f.name] && typeof item[f.name] === 'object') form[f.name] = item[f.name]._id || '';
    else form[f.name] = item[f.name];
  });
  return form;
}

function toPayload(form, fields) {
  const payload = {};
  fields.forEach((f) => {
    let value = form[f.name];
    if (f.type === 'datetime-local') value = value ? new Date(value).toISOString() : null;
    if (f.type === 'json' && typeof value === 'string' && value.trim()) {
      try { value = JSON.parse(value); } catch { throw new Error(`${f.label} must be valid JSON`); }
    }
    if (f.type === 'number' && value !== '') value = Number(value);
    payload[f.name] = value;
  });
  return payload;
}

function Cell({ column, row }) {
  let value = row?.[column.name];
  if (column.type === 'date') value = value ? new Date(value).toLocaleDateString() : '—';
  if (column.type === 'bool') value = value ? <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-1 text-[0.68rem] font-semibold text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300"><Icon name="Check" size={11} /> Yes</span> : <span className="text-[0.68rem] text-slate-400">No</span>;
  if (column.type === 'status') {
    const field = column.statusKey || column.name;
    const on = row?.[field];
    value = <span className={`rounded-full px-2.5 py-1 text-[0.65rem] font-semibold ${on ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300' : 'bg-slate-100 text-slate-500 dark:bg-white/10 dark:text-slate-400'}`}>{on ? (column.labels?.[0] || 'Published') : (column.labels?.[1] || 'Draft')}</span>;
  }
  if (column.type === 'thumb') {
    const src = row?.[column.thumbKey || (column.name === 'title' ? 'poster' : column.name)] || row?.image || row?.thumbnail || row?.url;
    value = <div className="flex items-center gap-2">{src && /\.(jpg|png|webp|gif)(\?|$)/i.test(src) ? <img src={src} alt="" className="h-9 w-12 rounded object-cover" /> : <span className="flex h-9 w-12 items-center justify-center rounded bg-slate-100 dark:bg-white/10"><Icon name="Image" size={14} className="text-slate-400" /></span>}<span className="line-clamp-1">{value || '—'}</span></div>;
  }
  return <td title={typeof value === 'string' ? value : undefined}><div className="line-clamp-2 max-w-xs">{value || '—'}</div></td>;
}

export default function ResourcePage({ resource }) {
  const config = RESOURCES[resource];
  const [params, setParams] = useSearchParams();
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({});
  const [viewItem, setViewItem] = useState(null);
  const [deleteId, setDeleteId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [busyAction, setBusyAction] = useState('');
  const [replyTo, setReplyTo] = useState(null);
  const [replyBody, setReplyBody] = useState('');
  const [albumOptions, setAlbumOptions] = useState([]);
  const role = useAuth((s) => s.user?.role);
  const push = useToast((s) => s.push);
  const canEdit = role === 'admin' || role === 'editor';

  const load = useCallback(async () => {
    setLoading(true); setError('');
    const query = new URLSearchParams({ page, limit: 12 });
    if (search) query.set('search', search);
    if (filter && config?.filterField) query.set(config.filterField, filter);
    try {
      const res = await api.get(`/admin/${resource}?${query}`);
      setItems(res.data); setTotal(res.total); setPages(res.pages);
    } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  }, [resource, page, search, filter, config]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (resource === 'gallery') api.get('/admin/albums?limit=100').then((r) => setAlbumOptions(r.data.map((a) => ({ value: a._id, label: a.title })))).catch(() => {});
  }, [resource]);
  useEffect(() => {
    if (!config) return;
    if (params.get('add') === '1' && canEdit) {
      setForm(defaults(config.fields)); setEditing({ new: true });
      params.delete('add'); setParams(params, { replace: true });
    }
  }, [params, config, canEdit, setParams]);

  if (!config) return <EmptyState title="Section not found" message="This content type does not exist." icon="FileText" />;

  const statusKey = statusField(resource);
  const statusLabels = config.table.find((c) => c.type === 'status')?.labels || ['Published', 'Draft'];

  const openAdd = () => { if (!canEdit) return; setForm(defaults(config.fields)); setEditing({ new: true }); };
  const openEdit = (item) => { if (!canEdit) return; setForm(toForm(item, config.fields)); setEditing(item); };

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      let payload;
      try { payload = toPayload(form, config.fields); } catch (err) { push(err.message, 'error'); setSaving(false); return; }
      if (editing.new) await api.post(`/admin/${resource}`, payload);
      else await api.patch(`/admin/${resource}/${editing._id}`, payload);
      push(editing.new ? `${config.singular} added` : `${config.singular} updated`);
      setEditing(null); load();
    } catch (err) { push(err.message, 'error'); }
    finally { setSaving(false); }
  };

  const toggleStatus = async (item) => {
    if (!statusKey) return;
    setBusyAction(item._id);
    try {
      await api.patch(`/admin/${resource}/${item._id}`, { [statusKey]: !item[statusKey] });
      push(item[statusKey] ? statusLabels[1] : statusLabels[0]);
      load();
    } catch (err) { push(err.message, 'error'); }
    finally { setBusyAction(''); }
  };

  const remove = async () => {
    try { await api.del(`/admin/${resource}/${deleteId}`); push(`${config.singular} deleted`); setDeleteId(null); load(); }
    catch (err) { push(err.message, 'error'); }
  };

  const sendReply = async () => {
    try { const res = await api.post(`/admin/messages/${replyTo._id}/reply`, { body: replyBody }); push(res.message); setReplyTo(null); setReplyBody(''); load(); }
    catch (err) { push(err.message, 'error'); }
  };

  const optionsFor = (field) => field.name === 'album' ? albumOptions : field.options;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div><div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-400/15 text-amber-600"><Icon name={config.icon} size={20} /></span><div><h1 className="font-display text-3xl">{resource === 'prayerRequests' ? 'Prayer Requests' : resource.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase())}</h1><p className="text-xs text-slate-500 dark:text-slate-400">{config.description}</p></div></div></div>
        {canEdit && <button onClick={openAdd} className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-slate-900 shadow-lg shadow-amber-500/20 transition hover:bg-amber-400"><Icon name="Plus" size={18} /> Add {config.singular}</button>}
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm dark:border-white/10 dark:bg-[#151d2e] sm:flex-row sm:items-center">
        <div className="relative flex-1"><Icon name="Search" size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder={`Search ${resource}...`} className="admin-input !pl-9" /></div>
        {config.filterField && <select value={filter} onChange={(e) => { setFilter(e.target.value); setPage(1); }} className="admin-input sm:w-56"><option value="">All {config.filterField}s</option>{(config.filterOptions || []).map((o) => <option key={o}>{o}</option>)}</select>}
        <button onClick={load} className="rounded-lg border border-slate-200 px-3 py-2 text-slate-500 hover:border-amber-400 hover:text-amber-600 dark:border-white/10"><Icon name="RotateCcw" size={16} /></button>
        <span className="px-2 text-xs text-slate-400">{total} total</span>
      </div>

      {error && <div className="rounded-xl bg-red-50 p-4 text-sm text-red-700 dark:bg-red-950/30 dark:text-red-300">{error}</div>}

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-white/10 dark:bg-[#151d2e]">
        {loading ? <div className="space-y-3 p-5">{Array.from({ length: 6 }, (_, i) => <div key={i} className="skeleton h-11 w-full" />)}</div> : items.length ? (
          <div className="overflow-x-auto"><table className="admin-table w-full min-w-[680px]"><thead><tr>{config.table.map((c) => <th key={c.name}>{c.label}</th>)}<th className="text-right">Actions</th></tr></thead>
            <tbody>{items.map((item) => <tr key={item._id}>
              {config.table.map((c) => <Cell key={c.name} column={c} row={item} />)}
              <td><div className="flex items-center justify-end gap-1.5">
                <button onClick={() => setViewItem(item)} className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-amber-600 dark:hover:bg-white/10" title="View"><Icon name="Eye" size={16} /></button>
                {canEdit && <><button onClick={() => openEdit(item)} className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-blue-600 dark:hover:bg-white/10" title="Edit"><Icon name="Edit" size={16} /></button>
                  {config.preview && item.slug && <a href={config.preview(item)} target="_blank" className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-emerald-600 dark:hover:bg-white/10" title="Preview"><Icon name="ExternalLink" size={16} /></a>}
                  {config.reply && <button onClick={() => { setReplyTo(item); setReplyBody(item.replyBody || ''); }} className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-indigo-600 dark:hover:bg-white/10" title="Reply"><Icon name="Send" size={16} /></button>}
                  {statusKey && <button disabled={busyAction === item._id} onClick={() => toggleStatus(item)} className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-emerald-600 dark:hover:bg-white/10" title={item[statusKey] ? statusLabels[1] : statusLabels[0]}>{busyAction === item._id ? <Spinner size={15} /> : <Icon name={item[statusKey] ? 'EyeOff' : 'Eye'} size={16} />}</button>}
                  <button onClick={() => setDeleteId(item._id)} className="rounded-lg p-2 text-slate-400 transition hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/10" title="Delete"><Icon name="Trash2" size={16} /></button></>}
              </div></td>
            </tr>)}</tbody></table></div>
        ) : <EmptyState title={`No ${resource} yet`} message="Use the + Add button to create your first item." icon={config.icon} action={canEdit ? <button onClick={openAdd} className="btn btn-primary"><Icon name="Plus" size={16} /> Add {config.singular}</button> : null} />}
      </div>

      {pages > 1 && <div className="flex items-center justify-center gap-2"><button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="rounded-lg border border-slate-200 px-3 py-2 text-xs disabled:opacity-40 dark:border-white/10"><Icon name="ChevronLeft" size={15} /></button><span className="text-xs text-slate-500">Page {page} of {pages}</span><button disabled={page >= pages} onClick={() => setPage((p) => p + 1)} className="rounded-lg border border-slate-200 px-3 py-2 text-xs disabled:opacity-40 dark:border-white/10"><Icon name="ChevronRight" size={15} /></button></div>}

      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title={editing?.new ? `Add ${config.singular}` : `Edit ${config.singular}`} subtitle="Changes are saved directly to the database." size="lg">
        <form onSubmit={save} className="grid gap-5 sm:grid-cols-2">
          {config.fields.map((field) => <div key={field.name} className={['textarea', 'rich', 'json', 'images'].includes(field.type) || field.name === 'request' || field.name === 'message' || field.name === 'quote' || field.name === 'body' ? 'sm:col-span-2' : ''}>
            <label className="admin-label" htmlFor={field.name}>{field.label}{field.required && <span className="text-red-500"> *</span>}</label>
            <DynamicField field={field} value={form[field.name]} options={optionsFor(field)} onChange={(value) => setForm((f) => ({ ...f, [field.name]: value }))} />
          </div>)}
          <div className="flex justify-end gap-3 border-t border-slate-100 pt-4 sm:col-span-2 dark:border-white/10"><button type="button" onClick={() => setEditing(null)} className="rounded-lg border border-slate-200 px-4 py-2 text-sm dark:border-white/10">Cancel</button><button disabled={saving} className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-5 py-2 text-sm font-semibold text-slate-900 hover:bg-amber-400 disabled:opacity-60">{saving ? <Spinner size={16} /> : <Icon name="Check" size={16} />} Save {config.singular}</button></div>
        </form>
      </Modal>

      <Modal open={Boolean(viewItem)} onClose={() => setViewItem(null)} title={viewItem?.title || viewItem?.name || config.singular} subtitle="Read-only record view" size="md">
        <div className="space-y-3">{config.fields.filter((f) => f.type !== 'json').map((f) => <div key={f.name} className="rounded-lg bg-slate-50 px-4 py-2.5 dark:bg-white/5"><p className="text-[0.65rem] uppercase tracking-wider text-slate-400">{f.label}</p><p className="mt-1 whitespace-pre-line text-sm">{typeof viewItem?.[f.name] === 'object' ? JSON.stringify(viewItem[f.name]) : viewItem?.[f.name] || '—'}</p></div>)}</div>
      </Modal>

      <ConfirmDialog open={Boolean(deleteId)} onClose={() => setDeleteId(null)} onConfirm={remove} title={`Delete ${config.singular}?`} message="This record will be permanently removed from the database. This action cannot be undone." />

      <Modal open={Boolean(replyTo)} onClose={() => setReplyTo(null)} title={`Reply to ${replyTo?.name || 'message'}`} subtitle={replyTo?.email} size="sm">
        <textarea rows={7} value={replyBody} onChange={(e) => setReplyBody(e.target.value)} className="admin-input" placeholder="Write your reply..." />
        <div className="mt-4 flex justify-end gap-2"><button onClick={() => setReplyTo(null)} className="rounded-lg border border-slate-200 px-4 py-2 text-sm dark:border-white/10">Cancel</button><button onClick={sendReply} className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2 text-sm font-semibold text-slate-900"><Icon name="Send" size={16} /> Send reply</button></div>
      </Modal>
    </div>
  );
}
