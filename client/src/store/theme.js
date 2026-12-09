import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { api, getMemberToken } from '../lib/api';
import { applyTokens, tokensFromSiteTheme, DEFAULT_TOKENS } from '../lib/theme';

/**
 * Active theme for the current visitor.
 *
 * - While signed in, the active theme is stored on the member account.
 * - A guest can preview and keep a theme on this device.
 * - Resetting returns to the website's own default theme.
 */
export const useTheme = create(persist((set, get) => ({
  active: null,
  siteTokens: null,
  syncing: false,

  setSiteTokens: (tokens) => {
    set({ siteTokens: tokens });
    if (!get().active) applyTokens(tokens || DEFAULT_TOKENS);
  },

  /** Apply immediately, then save when a member is signed in. */
  apply: async (theme) => {
    if (!theme?.tokens) return;
    applyTokens(theme.tokens);
    set({ active: { slug: theme.slug, name: theme.name, themeId: theme._id || theme.themeId, tokens: theme.tokens } });
    if (!getMemberToken()) return;
    try {
      await api.post('/member/themes/active', theme._id || theme.themeId
        ? { themeId: theme._id || theme.themeId }
        : { theme: { name: theme.name, slug: theme.slug, tokens: theme.tokens } });
    } catch (err) {
      // The theme still applies on this device; the account save failed.
      console.warn('[theme] could not save active theme:', err.message);
    }
  },

  /** Show a theme without saving it (live preview in the creator). */
  preview: (tokens) => applyTokens(tokens),

  reset: async () => {
    set({ active: null });
    applyTokens(get().siteTokens || DEFAULT_TOKENS);
    if (!getMemberToken()) return;
    try { await api.post('/member/themes/reset'); } catch { /* local reset already happened */ }
  },

  /** Restore the theme saved on the member account after sign-in. */
  syncFromMember: async () => {
    if (!getMemberToken()) return;
    set({ syncing: true });
    try {
      const data = await api.get('/member/theme-studio');
      if (data.active?.tokens) {
        applyTokens(data.active.tokens);
        set({ active: data.active });
      } else {
        set({ active: null });
        applyTokens(get().siteTokens || DEFAULT_TOKENS);
      }
    } catch (err) {
      set({ active: null });
      applyTokens(get().siteTokens || DEFAULT_TOKENS);
      // A stale token is cleared by the API helper; do not log noise for it.
      if (err.status !== 401) console.warn('[theme] could not load saved theme:', err.message);
    } finally {
      set({ syncing: false });
    }
  },

  clear: () => {
    set({ active: null });
    applyTokens(get().siteTokens || DEFAULT_TOKENS);
  }
}), {
  name: 'gcc_theme',
  partialize: (state) => ({ active: state.active })
}));

/** Called once on startup: keep the stored choice, or use the site default. */
export function bootstrapTheme() {
  const { active, siteTokens } = useTheme.getState();
  applyTokens(active?.tokens || siteTokens || tokensFromSiteTheme(null));
  if (getMemberToken()) useTheme.getState().syncFromMember();
}
