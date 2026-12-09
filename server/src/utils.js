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

/**
 * Store a dashboard notification and, when configured, alert the church office
 * by email (SMTP) and WhatsApp (Meta Cloud API). Failures never break a request.
 */
export async function notify(type, title, body, link) {
  try {
    const { Notification } = await import('./models/index.js');
    await Notification.create({ type, title, body, link });
  } catch { /* notifications must never break a request */ }

  const email = (process.env.ADMIN_EMAIL || '').trim();
  if (email && process.env.SMTP_HOST && process.env.SMTP_USER) {
    try {
      const { default: nodemailer } = await import('nodemailer');
      const transport = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT) || 587,
        secure: Number(process.env.SMTP_PORT) === 465,
        auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
      });
      await transport.sendMail({
        from: process.env.MAIL_FROM || 'no-reply@example.com',
        to: email,
        subject: `[Church] ${title}`,
        text: `${body}\n\nOpen the dashboard: ${link || '/admin'}`
      });
    } catch (err) { console.error('[notify] email failed:', err.message); }
  }

  const waToken = (process.env.WHATSAPP_TOKEN || '').trim();
  const waPhoneId = (process.env.WHATSAPP_PHONE_ID || '').trim();
  const waTo = (process.env.ADMIN_WHATSAPP || '').trim();
  if (waToken && waPhoneId && waTo) {
    try {
      await fetch(`https://graph.facebook.com/v20.0/${waPhoneId}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${waToken}` },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: waTo,
          type: 'text',
          text: { body: `${title}\n${body}` }
        })
      });
    } catch (err) { console.error('[notify] WhatsApp failed:', err.message); }
  }
}

export function parseQuery(query) {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 12));
  const sort = typeof query.sort === 'string' ? query.sort : '-createdAt';
  const search = typeof query.search === 'string' ? query.search.trim() : '';
  return { page, limit, sort, search };
}
