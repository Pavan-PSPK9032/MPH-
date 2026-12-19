import crypto from 'node:crypto';
import validator from 'validator';
import { AuditLog, LoginAttempt } from './models/index.js';

/** Shared validation helpers so every auth endpoint applies the same rules. */
export const validEmail = (value, max = 254) => {
  const email = String(value || '').trim();
  return email.length > 0 && email.length <= max && validator.isEmail(email);
};

export const normaliseEmail = (value) => String(value || '').toLowerCase().trim();

export const strongPassword = (value) => {
  const password = String(value || '');
  return password.length >= 10 && password.length <= 128 && validator.isStrongPassword(password, {
    minLength: 10,
    minLowercase: 1,
    minUppercase: 1,
    minNumbers: 1,
    minSymbols: 0
  });
};

export const passwordError = 'Password must be at least 10 characters and include an uppercase letter, a lowercase letter and a number.';

const clientIp = (req) => String(req?.ip || req?.headers?.['x-forwarded-for']?.split(',')[0]?.trim() || '').slice(0, 60);

/** Hashed so failed-login counters never persist a raw email address. */
export const loginKey = (email, req) => crypto.createHash('sha256')
  .update(`${normaliseEmail(email)}|${clientIp(req)}`)
  .digest('hex');

/** Compact, non-sensitive audit entries for authentication and privileged actions. */
export async function audit(req, action, detail = {}) {
  try {
    const actorType = req?.member ? 'member' : req?.user ? 'staff' : 'system';
    await AuditLog.create({
      actorType,
      actorId: req?.member?._id || req?.user?._id || null,
      action: String(action).slice(0, 120),
      resource: String(detail.resource || '').slice(0, 80),
      detail: String(detail.detail || '').slice(0, 300),
      ip: clientIp(req),
      userAgent: String(req?.headers?.['user-agent'] || '').slice(0, 250)
    });
  } catch (err) {
    console.error('[audit] could not record event:', err.message);
  }
}

const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES = 5;

/** Returns a retry delay in seconds when an identifier is temporarily locked. */
export async function loginLockSeconds(key) {
  try {
    const since = new Date(Date.now() - WINDOW_MS);
    const failures = await LoginAttempt.countDocuments({ key, success: false, createdAt: { $gte: since } });
    if (failures < MAX_FAILURES) return 0;
    const oldest = await LoginAttempt.findOne({ key, success: false, createdAt: { $gte: since } })
      .sort('createdAt').select('createdAt').lean();
    const releaseAt = oldest ? new Date(oldest.createdAt.getTime() + WINDOW_MS).getTime() : Date.now() + WINDOW_MS;
    return Math.max(1, Math.ceil((releaseAt - Date.now()) / 1000));
  } catch {
    // A monitoring failure must not lock legitimate users out.
    return 0;
  }
}

export async function recordLoginAttempt(key, success, req) {
  try {
    await LoginAttempt.create({ key, success, ip: clientIp(req) });
    // Opportunistic cleanup keeps the collection small without a cron job.
    if (Math.random() < 0.05) {
      await LoginAttempt.deleteMany({ createdAt: { $lt: new Date(Date.now() - 24 * 60 * 60 * 1000) } });
    }
  } catch (err) {
    console.error('[auth] could not record login attempt:', err.message);
  }
}
