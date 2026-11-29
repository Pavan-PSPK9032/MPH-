import crypto from 'node:crypto';

export function slugify(value) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || crypto.randomBytes(4).toString('hex');
}

export async function uniqueSlug(Model, base, excludeId) {
  const root = slugify(base);
  let slug = root;
  let n = 2;
  while (await Model.exists({ slug, ...(excludeId ? { _id: { $ne: excludeId } } : {}) })) {
    slug = `${root}-${n++}`;
  }
  return slug;
}

export async function logActivity(action, entity, entityId, detail, user) {
  try {
    const { Activity } = await import('./models/index.js');
    await Activity.create({ action, entity, entityId: String(entityId || ''), detail, user });
  } catch { /* activity logging must never break a request */ }
}

export async function notify(type, title, body, link) {
  try {
    const { Notification } = await import('./models/index.js');
    await Notification.create({ type, title, body, link });
  } catch { /* notifications must never break a request */ }
}

export function parseQuery(query) {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 12));
  const sort = typeof query.sort === 'string' ? query.sort : '-createdAt';
  const search = typeof query.search === 'string' ? query.search.trim() : '';
  return { page, limit, sort, search };
}
