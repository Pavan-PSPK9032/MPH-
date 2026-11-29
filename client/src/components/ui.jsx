import { AnimatePresence, motion } from 'framer-motion';
import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import Icon from './Icon';
import { useToast } from '../store/toast';

export function Reveal({ children, delay = 0, y = 28, className = '', once = true }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once, margin: '-60px' }}
      transition={{ duration: 0.7, delay, ease: [0.21, 0.6, 0.35, 1] }}
    >{children}</motion.div>
  );
}

export function Spinner({ size = 20, className = '' }) {
  return <span className={`inline-block animate-spin rounded-full border-2 border-current border-t-transparent ${className}`} style={{ width: size, height: size }} />;
}

export function EmptyState({ title = 'Nothing here yet', message, icon = 'Sparkles', action }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[var(--radius)] border border-dashed border-[color-mix(in_srgb,var(--muted)_28%,transparent)] px-6 py-14 text-center">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--primary)_12%,transparent)] text-primary">
        <Icon name={icon} size={26} />
      </div>
      <h3 className="font-display text-xl font-semibold">{title}</h3>
      {message && <p className="mt-2 max-w-sm text-sm text-muted">{message}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Modal({ open, onClose, title, subtitle, children, size = 'md' }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
  }, [open, onClose]);

  const widths = { sm: 'max-w-md', md: 'max-w-2xl', lg: 'max-w-4xl', xl: 'max-w-6xl' };
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[200] flex items-center justify-center p-3 sm:p-6" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="absolute inset-0 bg-slate-950/70 backdrop-blur-sm" onClick={onClose} />
          <motion.div
            className={`relative flex max-h-[92vh] w-full ${widths[size]} flex-col overflow-hidden rounded-2xl border border-[color-mix(in_srgb,var(--muted)_20%,transparent)] bg-surface shadow-2xl`}
            initial={{ opacity: 0, y: 24, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.24 }}
          >
            <div className="flex items-start justify-between gap-4 border-b border-[color-mix(in_srgb,var(--muted)_14%,transparent)] px-5 py-4 sm:px-6">
              <div>
                <h2 className="font-display text-xl font-semibold sm:text-2xl">{title}</h2>
                {subtitle && <p className="mt-1 text-xs text-muted">{subtitle}</p>}
              </div>
              <button onClick={onClose} className="rounded-lg p-2 text-muted transition hover:bg-[color-mix(in_srgb,var(--muted)_12%,transparent)] hover:text-ink" aria-label="Close">
                <Icon name="X" size={19} />
              </button>
            </div>
            <div className="overflow-y-auto px-5 py-5 sm:px-6">{children}</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}

export function ConfirmDialog({ open, onClose, onConfirm, title = 'Are you sure?', message, loading }) {
  return (
    <Modal open={open} onClose={onClose} title={title} size="sm">
      <p className="text-sm leading-relaxed text-muted">{message || 'This action cannot be undone.'}</p>
      <div className="mt-6 flex justify-end gap-3">
        <button className="btn btn-ghost" onClick={onClose} disabled={loading}>Cancel</button>
        <button className="btn btn-primary !bg-red-600" onClick={onConfirm} disabled={loading}>
          {loading ? <Spinner size={16} /> : <Icon name="Trash2" size={16} />} Delete
        </button>
      </div>
    </Modal>
  );
}

export function Toasts() {
  const { toasts, remove } = useToast();
  return createPortal(
    <div className="pointer-events-none fixed bottom-5 right-5 z-[300] flex w-[min(360px,calc(100vw-2rem))] flex-col gap-2">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.div key={t.key} initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 40 }}
            className={`pointer-events-auto flex items-center gap-3 rounded-xl border px-4 py-3 text-sm shadow-xl backdrop-blur-xl ${t.type === 'error' ? 'border-red-400/40 bg-red-950/90 text-red-100' : 'border-emerald-400/30 bg-emerald-950/90 text-emerald-50'}`}>
            <Icon name={t.type === 'error' ? 'X' : 'CheckCircle2'} size={18} />
            <span className="flex-1">{t.message}</span>
            <button onClick={() => remove(t.key)} className="opacity-60 hover:opacity-100"><Icon name="X" size={15} /></button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>,
    document.body
  );
}

