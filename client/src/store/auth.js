import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { api, setToken } from '../lib/api';

export const useAuth = create(persist((set, get) => ({
  token: null,
  user: null,
  loading: false,
  error: '',
  login: async (email, password) => {
    set({ loading: true, error: '' });
    try {
      const data = await api.post('/auth/login', { email, password });
      setToken(data.token);
      set({ token: data.token, user: data.user, loading: false });
      return true;
    } catch (err) {
      set({ error: err.message, loading: false });
      return false;
    }
  },
  logout: async () => {
    // Ask the server to revoke every issued staff token, then clear locally.
    try { if (get().token) await api.post('/auth/logout', {}); } catch { /* already signed out */ }
    setToken(null);
    set({ token: null, user: null });
  },
  clearLocal: () => {
    setToken(null);
    set({ token: null, user: null, loading: false });
  },
  refreshUser: async () => {
    if (!get().token) return;
    try { set({ user: await api.get('/auth/me') }); }
    catch (err) {
      // An expired or revoked session must not leave the admin stuck on a spinner.
      if (err.status === 401 || err.status === 403) get().logout();
    }
  }
}), { name: 'gcc_auth' }));
