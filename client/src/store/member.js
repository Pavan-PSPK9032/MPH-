import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { api, setMemberToken, getMemberToken } from '../lib/api';
import { useTheme } from './theme';

export const useMember = create(persist((set, get) => ({
  token: null,
  member: null,
  loading: false,
  error: '',

  login: async (email, password, remember = true) => {
    set({ loading: true, error: '' });
    try {
      const data = await api.post('/member/login', { email, password });
      setMemberToken(data.token, remember);
      set({ token: data.token, member: data.member, loading: false });
      useTheme.getState().syncFromMember();
      return true;
    } catch (err) {
      set({ error: err.message, loading: false });
      return false;
    }
  },

  /** Exchange a Google ID token (verified on the server) for a member session. */
  loginWithGoogle: async (credential, remember = true) => {
    set({ loading: true, error: '' });
    try {
      const data = await api.post('/member/google', { credential });
      setMemberToken(data.token, remember);
      set({ token: data.token, member: data.member, loading: false });
      useTheme.getState().syncFromMember();
      return true;
    } catch (err) {
      set({ error: err.message, loading: false });
      return false;
    }
  },

  register: async (payload, remember = true) => {
    set({ loading: true, error: '' });
    try {
      const data = await api.post('/member/register', payload);
      setMemberToken(data.token, remember);
      set({ token: data.token, member: data.member, loading: false });
      return true;
    } catch (err) {
      set({ error: err.message, loading: false });
      return false;
    }
  },

  logout: async () => {
    try { await api.post('/member/logout'); } catch { /* the session is over locally either way */ }
    setMemberToken(null);
    set({ token: null, member: null });
    useTheme.getState().clear();
  },

  setMember: (member) => set({ member }),

  /** Clear a session that the server has already rejected. */
  clearLocal: () => {
    setMemberToken(null);
    set({ token: null, member: null, loading: false });
    useTheme.getState().clear();
  },

  refresh: async () => {
    if (!get().token) return;
    try { set({ member: await api.get('/member/me') }); }
    catch (err) { if (err.status === 401) get().logout(); }
  }
}), {
  name: 'gcc_member',
  partialize: (state) => ({ token: state.token, member: state.member }),
  // A persisted token that no longer exists in storage is a signed-out session.
  merge: (persisted, current) => (getMemberToken()
    ? { ...current, ...(persisted || {}) }
    : { ...current, ...(persisted || {}), token: null, member: null })
}));
