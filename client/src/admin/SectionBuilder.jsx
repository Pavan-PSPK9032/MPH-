import { useEffect, useState } from 'react';
import { Reorder } from 'framer-motion';
import Icon from '../components/Icon';
import { ConfirmDialog, Modal, Spinner } from '../components/ui';
import { ImagePicker } from './FormFields';
import { api } from '../lib/api';
import { useSite } from '../context/SiteContext';
import { useToast } from '../store/toast';
import { SECTION_TYPES } from '../shared/constants.js';

const blank = () => ({ key: '', type: 'customText', title: '', description: '', image: '', layout: 'default', buttons: '[]', visible: true });

export default function SectionBuilder() {
  const { reload } = useSite();
  const [sections, setSections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState(null);
  const [deleteId, setDeleteId] = useState(null);
  const [saving, setSaving] = useState(false);
  const push = useToast((s) => s.push);

  const load = () => { setLoading(true); api.get('/admin/sections?limit=100&sort=order').then((r) => setSections(r.data)).catch((e) => push(e.message, 'error')).finally(() => setLoading(false)); };
  useEffect(() => { load(); }, []);

  const refresh = async () => { await reload(); load(); };

  const save = async (e) => {
    e.preventDefault(); setSaving(true);
    try {
      let buttons = [];
      try { buttons = JSON.parse(draft.buttons || '[]'); } catch { throw new Error('Buttons must be a valid JSON array'); }
      const payload = { ...draft, buttons };
      delete payload._id; delete payload.createdAt; delete payload.updatedAt; delete payload.__v;
      if (draft.new) await api.post('/admin/sections', payload);
      else await api.patch(`/admin/sections/${draft._id}`, payload);
      push('Homepage section saved'); setDraft(null); await refresh();
    } catch (err) { push(err.message, 'error'); } finally { setSaving(false); }
  };

  const toggle = async (section) => {
    try { await api.patch(`/admin/sections/${section._id}`, { visible: !section.visible }); await refresh(); }
    catch (err) { push(err.message, 'error'); }
  };

  const remove = async () => {
    try { await api.del(`/admin/sections/${deleteId}`); push('Section removed'); setDeleteId(null); await refresh(); }
    catch (err) { push(err.message, 'error'); }
  };

  const reorder = async (next) => {
    setSections(next);
    try { await api.patch('/admin/sections/reorder', { ids: next.map((s) => s._id) }); await reload(); }
    catch (err) { push(err.message, 'error'); load(); }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div><h1 className="font-display text-3xl">Homepage Builder</h1><p className="mt-1 text-xs text-slate-500">Drag sections to reorder, hide them, or create your own. The homepage follows this exact order.</p></div><div className="flex gap-2"><a href="/" target="_blank" className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm dark:border-white/10"><Icon name="ExternalLink" size={16} /> Preview</a><button onClick={() => setDraft({ ...blank(), new: true })} className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-slate-900 hover:bg-amber-400"><Icon name="Plus" size={18} /> Add Section</button></div></div>

      {loading ? <div className="space-y-3">{Array.from({ length: 6 }, (_, i) => <div key={i} className="skeleton h-20" />)}</div> : sections.length ? (
        <Reorder.Group axis="y" values={sections} onReorder={reorder} className="space-y-3">
          {sections.map((section, i) => <Reorder.Item key={section._id} value={section} className="flex cursor-grab items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm active:cursor-grabbing dark:border-white/10 dark:bg-[#151d2e]">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-400 dark:bg-white/10"><Icon name="GripVertical" size={18} /></span>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-400/15 text-xs font-bold text-amber-700 dark:text-amber-300">{i + 1}</span>
            {section.image && <img src={section.image} alt="" className="hidden h-12 w-16 rounded-lg object-cover sm:block" />}
            <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{section.title || section.type}</p><p className="text-[0.7rem] text-slate-500 dark:text-slate-400">{section.type} · {section.layout || 'default'} · key: {section.key}</p></div>
            <div className="flex items-center gap-1"><button onClick={() => toggle(section)} className={`rounded-lg px-3 py-1.5 text-[0.7rem] font-semibold ${section.visible ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300' : 'bg-slate-100 text-slate-500 dark:bg-white/10'}`}>{section.visible ? 'Visible' : 'Hidden'}</button>
              <button onClick={() => setDraft({ ...section, buttons: JSON.stringify(section.buttons || [], null, 2) })} className="rounded-lg p-2 text-slate-400 hover:text-blue-600"><Icon name="Edit" size={16} /></button>
              <button onClick={() => setDeleteId(section._id)} className="rounded-lg p-2 text-slate-400 hover:text-red-600"><Icon name="Trash2" size={16} /></button></div>
          </Reorder.Item>)}
        </Reorder.Group>
      ) : <div className="rounded-2xl border border-dashed border-slate-300 p-12 text-center text-sm text-slate-500 dark:border-white/15"><Icon name="Layers" size={28} className="mx-auto mb-3 text-amber-500" />No sections yet. Add one to start building your homepage.</div>}

      <Modal open={Boolean(draft)} onClose={() => setDraft(null)} title={draft?.new ? 'Add homepage section' : `Edit ${draft?.title || 'section'}`} subtitle="The homepage renders these exactly as configured." size="lg">
        {draft && <form onSubmit={save} className="grid gap-5 sm:grid-cols-2">
          <label><span className="admin-label">Section type</span><select value={draft.type} onChange={(e) => setDraft({ ...draft, type: e.target.value })} className="admin-input">{SECTION_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}</select></label>
          <label><span className="admin-label">Heading</span><input value={draft.title || ''} onChange={(e) => setDraft({ ...draft, title: e.target.value })} className="admin-input" /></label>
          <label className="sm:col-span-2"><span className="admin-label">Description</span><textarea rows={3} value={draft.description || ''} onChange={(e) => setDraft({ ...draft, description: e.target.value })} className="admin-input" /></label>
          <div className="sm:col-span-2"><span className="admin-label">Background image</span><ImagePicker value={draft.image} onChange={(value) => setDraft({ ...draft, image: value })} /></div>
          <label><span className="admin-label">Layout</span><input value={draft.layout || ''} onChange={(e) => setDraft({ ...draft, layout: e.target.value })} className="admin-input" placeholder="default, fullscreen, split, parallax" /></label>
          <label><span className="admin-label">Section key</span><input value={draft.key || ''} onChange={(e) => setDraft({ ...draft, key: e.target.value })} className="admin-input" placeholder="Auto-generated if blank" /></label>
          <label className="sm:col-span-2"><span className="admin-label">Buttons (JSON array)</span><textarea rows={3} value={draft.buttons || '[]'} onChange={(e) => setDraft({ ...draft, buttons: e.target.value })} className="admin-input font-mono text-xs" placeholder='[{"label":"Join Us","href":"/contact","variant":"primary"}]' /></label>
          <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" checked={draft.visible} onChange={(e) => setDraft({ ...draft, visible: e.target.checked })} /> Visible on homepage</label>
          <div className="flex justify-end gap-3 border-t border-slate-100 pt-4 sm:col-span-2 dark:border-white/10"><button type="button" onClick={() => setDraft(null)} className="rounded-lg border border-slate-200 px-4 py-2 text-sm dark:border-white/10">Cancel</button><button disabled={saving} className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-5 py-2 text-sm font-semibold text-slate-900">{saving ? <Spinner size={16} /> : <Icon name="Check" size={16} />} Save section</button></div>
        </form>}
      </Modal>
      <ConfirmDialog open={Boolean(deleteId)} onClose={() => setDeleteId(null)} onConfirm={remove} title="Delete homepage section?" message="The section will be removed from the homepage immediately." />
    </div>
  );
}
