import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { api, setMemberToken } from '../lib/api';

export const useMember = create(persist((set, get) => ({
  token: null,
  member: null,
  loading: false,
  error: '',
  login: async (email, password) => {
    set({ loading: true, error: '' });
    try {
      const data = await api.post('/member/login', { email, password });
      setMemberToken(data.token);
      set({ token: data.token, member: data.member, loading: false });
      return true;
    } catch (err) {
      set({ error: err.message, loading: false });
      return false;
    }
  },
  register: async (payload) => {
    set({ loading: true, error: '' });
    try {
      const data = await api.post('/member/register', payload);
      setMemberToken(data.token);
      set({ token: data.token, member: data.member, loading: false });
      return true;
    } catch (err) {
      set({ error: err.message, loading: false });
      return false;
    }
  },
  logout: () => {
    setMemberToken(null);
    set({ token: null, member: null });
  },
  setMember: (member) => set({ member }),
  refresh: async () => {
    if (!get().token) return;
    try { set({ member: await api.get('/member/me') }); }
    catch (err) { if (err.status === 401) get().logout(); }
  }
}), { name: 'gcc_member' }));
