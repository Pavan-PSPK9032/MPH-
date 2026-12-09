const TOKEN_KEY = 'gcc_token';

// Production builds use VITE_API_BASE_URL (the API origin, optionally ending in
// /api). VITE_API_URL is still accepted for existing deployments.
const rawBase = String(import.meta.env.VITE_API_BASE_URL || import.meta.env.VITE_API_URL || '')
  .trim()
  .replace(/\/+$/, '');
const API_BASE = !rawBase ? '' : /\/api$/i.test(rawBase) ? rawBase : `${rawBase}/api`;

export const apiOrigin = API_BASE;

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (token) => token ? localStorage.setItem(TOKEN_KEY, token) : localStorage.removeItem(TOKEN_KEY);

async function request(path, options = {}) {
  const { body, headers = {}, method = 'GET', ...rest } = options;
  const token = getToken();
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
    if (res.status === 401 && !path.startsWith('/auth')) setToken(null);
    const error = new Error(data.message || `Request failed (${res.status})`);
    error.status = res.status;
    error.data = data;
    throw error;
  }
  return data;
}

export const api = {
  get: (path, opts) => request(path, { ...opts, method: 'GET' }),
  post: (path, body, opts) => request(path, { ...opts, method: 'POST', body }),
  patch: (path, body, opts) => request(path, { ...opts, method: 'PATCH', body }),
  put: (path, body, opts) => request(path, { ...opts, method: 'PUT', body }),
  del: (path, opts) => request(path, { ...opts, method: 'DELETE' }),
  upload: (files) => {
    const form = new FormData();
    (Array.isArray(files) ? files : [files]).forEach((f) => form.append('files', f));
    return request('/upload', { method: 'POST', body: form });
  },
  deleteMedia: (url) => request(`/upload?url=${encodeURIComponent(url)}`, { method: 'DELETE' })
};
