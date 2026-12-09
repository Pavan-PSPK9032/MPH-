import { useEffect, useRef, useState } from 'react';
import Icon from '../components/Icon';
import { Spinner } from '../components/ui';
import { api } from '../lib/api';
import { useToast } from '../store/toast';

export function ImagePicker({ value = '', onChange, multiple = false, label = 'Upload' }) {
  const [busy, setBusy] = useState(false);
  const input = useRef(null);
  const push = useToast((s) => s.push);
  const values = multiple ? (Array.isArray(value) ? value : []) : value ? [value] : [];

  const upload = async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setBusy(true);
    try {
      const res = await api.upload(files);
      if (multiple) onChange([...values, ...res.urls]);
      else onChange(res.urls[0]);
      push(`${files.length} file${files.length > 1 ? 's' : ''} uploaded`);
    } catch (err) { push(err.message, 'error'); }
    finally { setBusy(false); e.target.value = ''; }
  };

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {values.map((url, i) => (
          <div key={i} className="group relative h-24 w-32 overflow-hidden rounded-lg border border-slate-200 bg-slate-100 dark:border-white/10 dark:bg-white/5">
            {/\.(mp4|webm|mp3|wav)(\?|$)/i.test(url) ? <div className="flex h-full flex-col items-center justify-center gap-1 text-slate-500"><Icon name="Play" size={20} /><span className="max-w-full truncate px-2 text-[0.6rem]">Media</span></div> : <img src={url} alt="" className="h-full w-full object-cover" />}
            <button type="button" onClick={() => { const removed = values[i]; multiple ? onChange(values.filter((_, j) => j !== i)) : onChange(''); if (removed) api.deleteMedia(removed).catch(() => {}); }} className="absolute right-1 top-1 rounded-full bg-red-600 p-1 text-white opacity-0 transition group-hover:opacity-100"><Icon name="X" size={12} /></button>
          </div>
        ))}
        <button type="button" onClick={() => input.current?.click()} disabled={busy} className="flex h-24 w-32 flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-slate-300 text-xs text-slate-500 transition hover:border-amber-400 hover:text-amber-600 dark:border-white/15">
          {busy ? <Spinner size={18} /> : <><Icon name="Upload" size={19} /><span>{label}</span></>}
        </button>
      </div>
      <input ref={input} type="file" accept="image/*,video/*,audio/*" multiple={multiple} onChange={upload} className="hidden" />
      {!multiple && <input className="admin-input mt-2" placeholder="Or paste an image / video URL" value={value || ''} onChange={(e) => onChange(e.target.value)} />}
    </div>
  );
}

export function RichEditor({ value = '', onChange }) {
  const ref = useRef(null);
  const [html, setHtml] = useState(value || '');
  useEffect(() => { if (ref.current && document.activeElement !== ref.current && ref.current.innerHTML !== (value || '')) { ref.current.innerHTML = value || ''; setHtml(value || ''); } }, [value]);
  const exec = (cmd, arg) => { document.execCommand(cmd, false, arg); const next = ref.current?.innerHTML || ''; setHtml(next); onChange(next); };
  return (
    <div className="overflow-hidden rounded-lg border border-slate-200 dark:border-white/10">
      <div className="flex flex-wrap gap-1 border-b border-slate-200 bg-slate-50 p-1.5 dark:border-white/10 dark:bg-white/5">
        {[['Bold', 'bold'], ['Italic', 'italic'], ['Underline', 'underline'], ['InsertUnorderedList', 'ul'], ['InsertOrderedList', 'ol'], ['FormatBlock', 'h2'], ['FormatBlock', 'p'], ['CreateLink', 'link']].map(([label, cmd], i) => (
          <button key={i} type="button" onClick={() => exec(cmd, cmd === 'CreateLink' ? prompt('Enter URL') : cmd === 'FormatBlock' ? label : undefined)} className="rounded px-2.5 py-1 text-[0.7rem] font-medium text-slate-600 hover:bg-white hover:text-amber-600 dark:text-slate-300 dark:hover:bg-white/10" title={label}>
            {cmd === 'FormatBlock' ? label.toUpperCase() : label === 'InsertUnorderedList' ? '• List' : label === 'InsertOrderedList' ? '1. List' : label === 'CreateLink' ? 'Link' : label.charAt(0)}
          </button>
        ))}
      </div>
      <div ref={ref} contentEditable suppressContentEditableWarning onInput={(e) => { setHtml(e.currentTarget.innerHTML); onChange(e.currentTarget.innerHTML); }} className="min-h-44 bg-white p-4 text-sm leading-relaxed outline-none dark:bg-[#101624]" />
    </div>
  );
}

export function DynamicField({ field, value, onChange, options }) {
  const common = { id: field.name, className: 'admin-input', value: value ?? '' };
  switch (field.type) {
    case 'image': return <ImagePicker value={value} onChange={onChange} />;
    case 'images': return <ImagePicker value={value} onChange={onChange} multiple label="Add images" />;
    case 'textarea': return <textarea {...common} rows={4} onChange={(e) => onChange(e.target.value)} placeholder={field.placeholder || ''} />;
    case 'rich': return <RichEditor value={value} onChange={onChange} />;
    case 'json': return <textarea {...common} rows={4} className="admin-input font-mono text-xs" onChange={(e) => onChange(e.target.value)} />;
    case 'boolean': return (
      <button type="button" onClick={() => onChange(!value)} className={`relative h-6 w-11 rounded-full transition ${value ? 'bg-amber-500' : 'bg-slate-300 dark:bg-white/20'}`} aria-label={field.label}>
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${value ? 'left-[1.4rem]' : 'left-0.5'}`} />
      </button>
    );
    case 'select': return <select {...common} onChange={(e) => onChange(e.target.value)}><option value="">— Select —</option>{(options || field.options || []).map((o) => (
      typeof o === 'object' && o !== null
        ? <option key={o.value} value={o.value}>{o.label}</option>
        : <option key={o} value={o}>{o}</option>
    ))}</select>;
    case 'number': return <input {...common} type="number" onChange={(e) => onChange(e.target.value === '' ? '' : Number(e.target.value))} />;
    case 'datetime-local': return <input {...common} type="datetime-local" onChange={(e) => onChange(e.target.value)} />;
    default: return <input {...common} type={field.type === 'url' ? 'url' : 'text'} required={field.required} onChange={(e) => onChange(e.target.value)} placeholder={field.placeholder || ''} />;
  }
}
