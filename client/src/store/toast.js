import { create } from 'zustand';

let id = 0;
export const useToast = create((set, get) => ({
  toasts: [],
  push: (message, type = 'success') => {
    const key = ++id;
    set({ toasts: [...get().toasts, { key, message, type }] });
    setTimeout(() => set({ toasts: get().toasts.filter((t) => t.key !== key) }), 4000);
  },
  remove: (key) => set({ toasts: get().toasts.filter((t) => t.key !== key) })
}));
