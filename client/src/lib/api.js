const TOKEN_KEY = 'gcc_token';
const MEMBER_TOKEN_KEY = 'gcc_member_token';

// Production builds use VITE_API_BASE_URL (the API origin, optionally ending in
// /api). VITE_API_URL is still accepted for existing deployments.
const rawBase = String(import.meta.env.VITE_API_BASE_URL || import.meta.env.VITE_API_URL || '')
  .trim()
  .replace(/\/+$/, '');
// No configured origin means same-origin requests; the API always lives under /api
// (Vite proxies /api in development, Express serves it in production).
const API_BASE = !rawBase ? '/api' : /\/api$/i.test(rawBase) ? rawBase : `${rawBase}/api`;

export const apiOrigin = API_BASE;

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (token) => token ? localStorage.setItem(TOKEN_KEY, token) : localStorage.removeItem(TOKEN_KEY);
// "Remember me" keeps the member session in localStorage; otherwise it lives
// in sessionStorage and ends when the browser closes.
export const getMemberToken = () => sessionStorage.getItem(MEMBER_TOKEN_KEY) || localStorage.getItem(MEMBER_TOKEN_KEY);
export const setMemberToken = (token, remember = true) => {
  if (!token) {
    localStorage.removeItem(MEMBER_TOKEN_KEY);
    sessionStorage.removeItem(MEMBER_TOKEN_KEY);
    return;
  }
  if (remember) {
    localStorage.setItem(MEMBER_TOKEN_KEY, token);
    sessionStorage.removeItem(MEMBER_TOKEN_KEY);
  } else {
    sessionStorage.setItem(MEMBER_TOKEN_KEY, token);
    localStorage.removeItem(MEMBER_TOKEN_KEY);
  }
};

// Member routes use the member token. Admin, upload and staff auth routes use
// the staff token. Protected website content accepts the member session first
// and falls back to the staff session.
const tokenFor = (path) => {
  if (/^\/member\//.test(path)) return getMemberToken();
  if (/^\/admin\//.test(path) || /^\/upload/.test(path) || /^\/auth\/(?:me|change-password|logout)$/.test(path)) return getToken();
  return getMemberToken() || getToken();
};

async function request(path, options = {}) {
  const { body, headers = {}, method = 'GET', ...rest } = options;
  const token = tokenFor(path);
  const isForm = body instanceof FormData;
  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body && !isForm ? { 'Content-Type': 'application/json' } : {}),
      ...headers
    },
    body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
    ...rest
  });
  let data;
  try { data = await res.json(); } catch { data = { message: 'Unable to reach the server' }; }
  if (!res.ok) {
    if (res.status === 401 && !path.startsWith('/auth/') && !/\/member\/(?:login|register|google|forgot|reset)$/.test(path)) {
      const usedMember = /^\/member\//.test(path) || (!/^\/admin\//.test(path) && !/^\/upload/.test(path) && !/^\/auth\//.test(path));
      if (usedMember) setMemberToken(null); else setToken(null);
      try { window.dispatchEvent(new Event('mph:session-expired')); } catch { /* non-browser */ }
    }
    const error = new Error(data.message || `Request failed (${res.status})`);
    error.status = res.status;
    error.data = data;
    throw error;
  }
  return data;
}

const download = async (path, filename) => {
  const token = tokenFor(path);
  const res = await fetch(`${API_BASE}${path}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  if (!res.ok) {
    let message = 'Download failed';
    try { message = (await res.json()).message || message; } catch { /* ignore */ }
    throw new Error(message);
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
};

export const api = {
  get: (path, opts) => request(path, { ...opts, method: 'GET' }),
  post: (path, body, opts) => request(path, { ...opts, method: 'POST', body }),
  patch: (path, body, opts) => request(path, { ...opts, method: 'PATCH', body }),
  put: (path, body, opts) => request(path, { ...opts, method: 'PUT', body }),
  del: (path, opts) => request(path, { ...opts, method: 'DELETE' }),
  download,
  upload: (files) => {
    const form = new FormData();
    (Array.isArray(files) ? files : [files]).forEach((f) => form.append('files', f));
    return request('/upload', { method: 'POST', body: form });
  },
  deleteMedia: (url) => request(`/upload?url=${encodeURIComponent(url)}`, { method: 'DELETE' })
};
