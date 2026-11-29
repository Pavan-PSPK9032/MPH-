import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import nodemailer from 'nodemailer';
import { User } from './models/index.js';
import { protect, signToken, asyncHandler } from './middleware.js';

function mailer() {
  if (!process.env.SMTP_HOST || !process.env.SMTP_USER) return null;
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    secure: Number(process.env.SMTP_PORT) === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
  });
}

export function authRoutes(router) {
  router.post('/auth/login', asyncHandler(async (req, res) => {
    const { email, password } = req.body || {};
    if (!email || !password) return res.status(400).json({ message: 'Email and password are required' });
    const user = await User.findOne({ email: String(email).toLowerCase().trim() }).select('+password');
    if (!user || !user.active || !(await bcrypt.compare(String(password), user.password))) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }
    user.lastLogin = new Date();
    await user.save({ validateBeforeSave: false });
    const safe = user.toObject();
    delete safe.password;
    res.json({ token: signToken(user), user: safe });
  }));

  router.post('/auth/forgot', asyncHandler(async (req, res) => {
    const email = String(req.body?.email || '').toLowerCase().trim();
    const user = await User.findOne({ email });
    if (!user) return res.json({ message: 'If that account exists, a reset link has been sent.' });
    const token = crypto.randomBytes(32).toString('hex');
    user.resetToken = crypto.createHash('sha256').update(token).digest('hex');
    user.resetExpires = new Date(Date.now() + 30 * 60 * 1000);
    await user.save({ validateBeforeSave: false });
    const link = `${process.env.CLIENT_URL || 'http://localhost:5173'}/admin/reset?token=${token}`;
    const transport = mailer();
    if (transport) {
      await transport.sendMail({
        from: process.env.MAIL_FROM || 'no-reply@example.com',
        to: email,
        subject: 'Reset your church admin password',
        html: `<p>Use this link to reset your password: <a href="${link}">${link}</a></p><p>This link expires in 30 minutes.</p>`
      });
    }
    res.json({
      message: 'If that account exists, a reset link has been sent.',
      ...(process.env.NODE_ENV !== 'production' && !transport ? { devToken: token } : {})
    });
  }));

  router.post('/auth/reset', asyncHandler(async (req, res) => {
    const { token, password } = req.body || {};
    if (!password || String(password).length < 8) return res.status(400).json({ message: 'Password must be at least 8 characters' });
    const hash = crypto.createHash('sha256').update(String(token || '')).digest('hex');
    const user = await User.findOne({ resetToken: hash, resetExpires: { $gt: new Date() } }).select('+resetToken +resetExpires');
    if (!user) return res.status(400).json({ message: 'Reset link is invalid or expired' });
    user.password = await bcrypt.hash(String(password), 12);
    user.resetToken = undefined;
    user.resetExpires = undefined;
    await user.save();
    res.json({ message: 'Password updated. You can now sign in.' });
  }));

  router.get('/auth/me', protect, (req, res) => res.json(req.user));

  router.post('/auth/change-password', protect, asyncHandler(async (req, res) => {
    const { currentPassword, newPassword } = req.body || {};
    if (!newPassword || String(newPassword).length < 8) return res.status(400).json({ message: 'New password must be at least 8 characters' });
    const user = await User.findById(req.user._id).select('+password');
    if (!(await bcrypt.compare(String(currentPassword || ''), user.password))) return res.status(400).json({ message: 'Current password is incorrect' });
    user.password = await bcrypt.hash(String(newPassword), 12);
    await user.save();
    res.json({ message: 'Password changed' });
  }));
}
