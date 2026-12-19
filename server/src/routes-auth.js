import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import nodemailer from 'nodemailer';
import { User } from './models/index.js';
import { protect, signToken, asyncHandler, jwtSecret } from './middleware.js';
import {
  audit, loginKey, loginLockSeconds, normaliseEmail, passwordError,
  recordLoginAttempt, strongPassword, validEmail
} from './security.js';

// Used only to keep response timing uniform for unknown accounts.
const DUMMY_HASH = '$2b$12$C6UzMDM.H6dfI/f/IKcEe.7Q0jVNyM0Wl5Gf8V7v0G7lQZ2b4lY9a';

function mailer() {
  if (!process.env.SMTP_HOST || !process.env.SMTP_USER) return null;
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    secure: Number(process.env.SMTP_PORT) === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
  });
}

function clientUrl() {
  const configured = (process.env.CLIENT_URL || '').split(',')[0].trim().replace(/\/+$/, '');
  if (configured) return configured;
  if (process.env.NODE_ENV === 'production') {
    console.error('[auth] CLIENT_URL is not set — password reset links cannot be generated.');
    return '';
  }
  return 'http://localhost:5173';
}

function safeEqual(a, b) {
  const left = Buffer.from(String(a));
  const right = Buffer.from(String(b));
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

export function authRoutes(router) {
  router.post('/auth/login', asyncHandler(async (req, res) => {
    const { email, password } = req.body || {};
    if (!email || !password) return res.status(400).json({ message: 'Email and password are required' });

    const key = loginKey(email, req);
    const lockedFor = await loginLockSeconds(key);
    if (lockedFor) {
      res.setHeader('Retry-After', String(lockedFor));
      return res.status(429).json({ message: `Too many failed sign-in attempts. Try again in ${lockedFor} seconds.` });
    }

    const user = await User.findOne({ email: normaliseEmail(email) }).select('+password');
    // Always run a bcrypt comparison so response timing does not reveal accounts.
    const valid = await bcrypt.compare(String(password), user?.password || DUMMY_HASH);
    if (!user || !user.active || !valid) {
      await recordLoginAttempt(key, false, req);
      await audit(req, 'staff.login_failed', { resource: 'auth', detail: 'Failed staff sign-in' });
      return res.status(401).json({ message: 'Invalid email or password' });
    }
    // Only Super Admin and Admin accounts may enter the admin portal.
    if (!['superadmin', 'admin'].includes(user.role)) {
      await recordLoginAttempt(key, false, req);
      await audit(req, 'staff.login_denied', { resource: 'auth', detail: `Role not allowed: ${user.role}` });
      return res.status(403).json({ message: 'This account is not authorised for the admin portal.' });
    }

    await recordLoginAttempt(key, true, req);
    user.lastLogin = new Date();
    await user.save({ validateBeforeSave: false });
    const safe = user.toObject();
    delete safe.password;
    delete safe.resetToken;
    delete safe.resetExpires;
    await audit(req, 'staff.login', { resource: 'auth', detail: `Sign in: ${safe.role}` });
    res.json({ token: signToken(user), user: safe });
  }));

  router.post('/auth/logout', async (req, res) => {
    // Revoke every staff token issued to this account when a valid token is sent.
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : '';
    if (token) {
      try {
        const decoded = jwt.verify(token, jwtSecret());
        if (decoded?.kind === 'staff' && decoded.id) {
          await User.findByIdAndUpdate(decoded.id, { $inc: { tokenVersion: 1 } });
        }
      } catch { /* an invalid token is already signed out */ }
    }
    res.setHeader('Set-Cookie', 'token=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0');
    await audit(req, 'staff.logout', { resource: 'auth' });
    res.json({ message: 'Signed out' });
  });

  /**
   * One-time admin bootstrap for hosts without shell access (e.g. Render).
   * Enabled only while no user exists and ADMIN_SETUP_TOKEN is configured.
   */
  router.post('/auth/setup', asyncHandler(async (req, res) => {
    const setupToken = (process.env.ADMIN_SETUP_TOKEN || '').trim();
    if (!setupToken) return res.status(404).json({ message: 'Not found' });
    if (!safeEqual(req.headers['x-setup-token'] || '', setupToken)) {
      return res.status(403).json({ message: 'Invalid setup token' });
    }
    if (await User.countDocuments()) {
      return res.status(409).json({ message: 'Setup has already been completed. Sign in instead.' });
    }
    const { name, email, password } = req.body || {};
    if (!name || !validEmail(email) || !strongPassword(password)) {
      return res.status(400).json({ message: `A valid name, email and password are required. ${passwordError}` });
    }
    const configuredEmail = normaliseEmail(process.env.ADMIN_EMAIL || 'admin@mph.com');
    // Only the configured owner address can be provisioned, always as Super Admin.
    if (normaliseEmail(email) !== configuredEmail) {
      return res.status(403).json({ message: 'This address is not the configured administrator.' });
    }
    const user = await User.create({
      name: String(name).trim(),
      email: configuredEmail,
      password: await bcrypt.hash(String(password), 12),
      role: 'superadmin',
      active: true
    });
    const safe = user.toObject();
    delete safe.password;
    console.log(`[auth] initial admin created via one-time setup: ${safe.email}`);
    await audit(req, 'superadmin.provisioned', { resource: 'users', detail: `Setup for ${safe.email}` });
    res.status(201).json({ message: 'Admin account created. You can now sign in.', user: safe });
  }));

  router.post('/auth/forgot', asyncHandler(async (req, res) => {
    const email = normaliseEmail(req.body?.email);
    const generic = { message: 'If that account exists, a reset link has been sent.' };
    if (!validEmail(email)) return res.json(generic);
    const user = await User.findOne({ email });
    if (!user) return res.json(generic);
    const token = crypto.randomBytes(32).toString('hex');
    user.resetToken = crypto.createHash('sha256').update(token).digest('hex');
    user.resetExpires = new Date(Date.now() + 30 * 60 * 1000);
    await user.save({ validateBeforeSave: false });
    await audit(req, 'staff.password_reset_requested', { resource: 'auth' });
    const base = clientUrl();
    const link = base ? `${base}/admin/reset?token=${token}` : '';
    const transport = mailer();
    if (transport && link) {
      await transport.sendMail({
        from: process.env.MAIL_FROM || 'no-reply@example.com',
        to: email,
        subject: 'Reset your church admin password',
        html: `<p>Use this link to reset your password: <a href="${link}">${link}</a></p><p>This link expires in 30 minutes.</p>`
      });
    } else if (!transport) {
      console.warn('[auth] SMTP is not configured — password reset email was not sent.');
    }
    res.json({
      ...generic,
      ...(process.env.NODE_ENV !== 'production' && !transport ? { devToken: token } : {})
    });
  }));

  router.post('/auth/reset', asyncHandler(async (req, res) => {
    const { token, password } = req.body || {};
    if (!strongPassword(password)) return res.status(400).json({ message: passwordError });
    const hash = crypto.createHash('sha256').update(String(token || '')).digest('hex');
    const user = await User.findOne({ resetToken: hash, resetExpires: { $gt: new Date() } }).select('+resetToken +resetExpires');
    if (!user) return res.status(400).json({ message: 'Reset link is invalid or expired' });
    user.password = await bcrypt.hash(String(password), 12);
    user.resetToken = undefined;
    user.resetExpires = undefined;
    // Every previously issued staff token becomes invalid.
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    await user.save();
    await audit(req, 'staff.password_reset', { resource: 'auth' });
    res.json({ message: 'Password updated. You can now sign in.' });
  }));

  router.get('/auth/me', protect, (req, res) => res.json(req.user));

  router.post('/auth/change-password', protect, asyncHandler(async (req, res) => {
    const { currentPassword, newPassword } = req.body || {};
    if (!strongPassword(newPassword)) return res.status(400).json({ message: passwordError });
    const user = await User.findById(req.user._id).select('+password');
    if (!(await bcrypt.compare(String(currentPassword || ''), user.password))) {
      return res.status(400).json({ message: 'Current password is incorrect' });
    }
    user.password = await bcrypt.hash(String(newPassword), 12);
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    await user.save();
    await audit(req, 'staff.password_changed', { resource: 'auth' });
    res.json({ message: 'Password changed. Please sign in again.' });
  }));
}
