import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

import {
  Member, Attendance, Registration, Donation, Event, Sermon, PrayerRequest, ReadingPlan, AuthSession
} from './models/index.js';
import { protectMember, createMemberSession, asyncHandler, jwtSecret } from './middleware.js';
import { notify } from './utils.js';
import {
  audit, loginKey, loginLockSeconds, normaliseEmail, passwordError,
  recordLoginAttempt, strongPassword, validEmail
} from './security.js';

const DUMMY_HASH = '$2b$12$C6UzMDM.H6dfI/f/IKcEe.7Q0jVNyM0Wl5Gf8V7v0G7lQZ2b4lY9a';

const siteUrl = () => {
  const configured = (process.env.CLIENT_URL || process.env.PUBLIC_SITE_URL || '')
    .split(',')[0].trim().replace(/\/+$/, '');
  if (configured) return configured;
  return process.env.NODE_ENV === 'production' ? '' : 'http://localhost:5173';
};

function safeMember(member) {
  const obj = typeof member.toObject === 'function' ? member.toObject() : { ...member };
  delete obj.password;
  delete obj.qrToken;
  delete obj.resetToken;
  delete obj.resetExpires;
  return obj;
}

async function nextMembershipNo() {
  const count = await Member.countDocuments();
  let n = count + 1;
  let value = `GCC-${String(n).padStart(4, '0')}`;
  while (await Member.exists({ membershipNo: value })) {
    n += 1;
    value = `GCC-${String(n).padStart(4, '0')}`;
  }
  return value;
}

const cleanText = (value, max = 300) => String(value || '').trim().slice(0, max);

function memberPayload(body = {}) {
  const data = {
    name: cleanText(body.name, 120),
    phone: cleanText(body.phone, 40),
    address: cleanText(body.address, 300),
    emergencyContact: cleanText(body.emergencyContact, 200)
  };
  if (body.birthday) {
    const date = new Date(body.birthday);
    if (!Number.isNaN(date.getTime())) data.birthday = date;
  }
  if (body.photo) data.photo = cleanText(body.photo, 800);
  return data;
}

export function memberRoutes(router) {
  /* ---------------------------- Registration --------------------------- */
  router.post('/member/register', asyncHandler(async (req, res) => {
    const { name, email, password } = req.body || {};
    if (!name || !validEmail(email) || !password) return res.status(400).json({ message: 'A valid name, email and password are required' });
    if (!strongPassword(password)) return res.status(400).json({ message: passwordError });
    const normalisedEmail = normaliseEmail(email);
    const existing = await Member.findOne({ email: normalisedEmail });
    if (existing) return res.status(409).json({ message: 'An account with that email already exists. Please sign in.' });

    const member = await Member.create({
      ...memberPayload(req.body),
      email: normalisedEmail,
      password: await bcrypt.hash(String(password), 12),
      membershipNo: await nextMembershipNo(),
      qrToken: crypto.randomBytes(24).toString('hex'),
      ...(req.body.termsAccepted === true ? { termsAcceptedAt: new Date() } : {})
    });
    await notify('member', 'New member registered', `${member.name} (${member.email})`, '/admin/members');
    await audit(req, 'member.registered', { resource: 'members' });
    res.status(201).json({ token: await createMemberSession(member, req), member: safeMember(member) });
  }));

  /* ------------------------------- Login ------------------------------- */
  router.post('/member/login', asyncHandler(async (req, res) => {
    const { email, password } = req.body || {};
    if (!email || !password) return res.status(400).json({ message: 'Email and password are required' });

    const key = loginKey(email, req);
    const lockedFor = await loginLockSeconds(key);
    if (lockedFor) {
      res.setHeader('Retry-After', String(lockedFor));
      return res.status(429).json({ message: `Too many failed sign-in attempts. Try again in ${lockedFor} seconds.` });
    }

    const member = await Member.findOne({ email: normaliseEmail(email) }).select('+password +qrToken');
    const valid = await bcrypt.compare(String(password), member?.password || DUMMY_HASH);
    if (!member || member.status !== 'active' || !valid) {
      await recordLoginAttempt(key, false, req);
      await audit(req, 'member.login_failed', { resource: 'members', detail: 'Failed member sign-in' });
      return res.status(401).json({ message: 'Invalid email or password' });
    }
    await recordLoginAttempt(key, true, req);
    member.lastLogin = new Date();
    await member.save({ validateBeforeSave: false });
    await audit(req, 'member.login', { resource: 'members' });
    res.json({ token: await createMemberSession(member, req), member: safeMember(member) });
  }));

  router.post('/member/logout', protectMember, asyncHandler(async (req, res) => {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : req.headers.cookie?.split(';').map((c) => c.trim()).find((c) => c.startsWith('token='))?.slice(6);
    if (token) {
      try {
        const decoded = jwt.verify(decodeURIComponent(token), jwtSecret());
        if (decoded?.jti) await AuthSession.updateOne({ jti: decoded.jti }, { $set: { revokedAt: new Date() } });
      } catch { /* an invalid token is already signed out */ }
    }
    await audit(req, 'member.logout', { resource: 'members' });
    res.json({ message: 'Signed out' });
  }));

  /* --------------------------- Google sign-in -------------------------- */
  // The client receives a Google ID token from Google Identity Services. The
  // server verifies it with Google before any account is created or linked.
  router.get('/public/auth-config', (req, res) => {
    const googleClientId = (process.env.GOOGLE_CLIENT_ID || '').trim();
    res.json({ googleClientId, googleEnabled: Boolean(googleClientId) });
  });

  router.post('/member/google', asyncHandler(async (req, res) => {
    const clientId = (process.env.GOOGLE_CLIENT_ID || '').trim();
    if (!clientId) {
      return res.status(503).json({ message: 'Google sign-in is not configured on this server yet.' });
    }
    const credential = String(req.body?.credential || '');
    if (!credential || credential.length > 5000) return res.status(400).json({ message: 'Google credential is missing' });

    let profile;
    try {
      const verify = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`);
      if (!verify.ok) return res.status(401).json({ message: 'Google sign-in could not be verified. Please try again.' });
      profile = await verify.json();
    } catch {
      return res.status(503).json({ message: 'Google is not reachable right now. Please use email sign-in.' });
    }
    const issuerOk = profile.iss === 'accounts.google.com' || profile.iss === 'https://accounts.google.com';
    const email = String(profile.email || '').toLowerCase().trim();
    if (profile.aud !== clientId || !issuerOk || !email || String(profile.email_verified) !== 'true') {
      return res.status(401).json({ message: 'That Google account cannot be used for sign-in.' });
    }
    if (Number(profile.exp) * 1000 < Date.now()) return res.status(401).json({ message: 'Google sign-in expired. Please try again.' });

    let member = await Member.findOne({ $or: [{ googleId: profile.sub }, { email }] }).select('+qrToken');
    if (!member) {
      member = await Member.create({
        name: cleanText(profile.name || email.split('@')[0], 120),
        email,
        googleId: profile.sub,
        authProvider: 'google',
        photo: /^https:\/\//.test(profile.picture || '') ? profile.picture : '',
        termsAcceptedAt: new Date(),
        membershipNo: await nextMembershipNo(),
        qrToken: crypto.randomBytes(24).toString('hex')
      });
      await notify('member', 'New member joined with Google', `${member.name} (${member.email})`, '/admin/members');
    } else {
      if (member.status !== 'active') return res.status(403).json({ message: 'This member account is not active.' });
      // Link the Google identity to an existing email account instead of
      // creating a duplicate. Password sign-in keeps working.
      if (!member.googleId) member.googleId = profile.sub;
      if (!member.photo && /^https:\/\//.test(profile.picture || '')) member.photo = profile.picture;
      member.lastLogin = new Date();
      await member.save({ validateBeforeSave: false });
    }
    await audit(req, 'member.google_login', { resource: 'members' });
    res.json({ token: await createMemberSession(member, req, 'google'), member: safeMember(member) });
  }));

  /* --------------------------- Password reset -------------------------- */
  router.post('/member/forgot', asyncHandler(async (req, res) => {
    const email = normaliseEmail(req.body?.email);
    const generic = { message: 'If that account exists, a reset link has been prepared.' };
    if (!validEmail(email)) return res.json(generic);
    const member = await Member.findOne({ email });
    if (!member) return res.json(generic);
    const token = crypto.randomBytes(32).toString('hex');
    member.resetToken = crypto.createHash('sha256').update(token).digest('hex');
    member.resetExpires = new Date(Date.now() + 30 * 60 * 1000);
    await member.save({ validateBeforeSave: false });
    await audit(req, 'member.password_reset_requested', { resource: 'members' });

    const base = siteUrl();
    if (process.env.SMTP_HOST && process.env.SMTP_USER && base) {
      try {
        const { default: nodemailer } = await import('nodemailer');
        const transport = nodemailer.createTransport({
          host: process.env.SMTP_HOST,
          port: Number(process.env.SMTP_PORT) || 587,
          secure: Number(process.env.SMTP_PORT) === 465,
          auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
        });
        const link = `${base}/member/reset?token=${token}`;
        await transport.sendMail({
          from: process.env.MAIL_FROM || 'no-reply@example.com',
          to: member.email,
          subject: 'Reset your member password',
          html: `<p>Use this link to reset your password: <a href="${link}">${link}</a></p><p>This link expires in 30 minutes.</p>`
        });
      } catch (err) {
        console.error('[member] reset email failed:', err.message);
      }
    }
    res.json({
      ...generic,
      ...(process.env.NODE_ENV !== 'production' && !(process.env.SMTP_HOST && process.env.SMTP_USER) ? { devToken: token } : {})
    });
  }));

  router.post('/member/reset', asyncHandler(async (req, res) => {
    const { token, password } = req.body || {};
    if (!strongPassword(password)) return res.status(400).json({ message: passwordError });
    const hash = crypto.createHash('sha256').update(String(token || '')).digest('hex');
    const member = await Member.findOne({ resetToken: hash, resetExpires: { $gt: new Date() } }).select('+resetToken +resetExpires');
    if (!member) return res.status(400).json({ message: 'Reset link is invalid or expired' });
    member.password = await bcrypt.hash(String(password), 12);
    member.resetToken = undefined;
    member.resetExpires = undefined;
    await member.save();
    res.json({ message: 'Password updated. You can now sign in.' });
  }));

  /* ------------------------------ Profile ------------------------------ */
  router.get('/member/me', protectMember, asyncHandler(async (req, res) => res.json(safeMember(req.member))));

  router.patch('/member/profile', protectMember, asyncHandler(async (req, res) => {
    const data = memberPayload(req.body);
    if (!data.name) return res.status(400).json({ message: 'Name is required' });
    Object.assign(req.member, data);
    await req.member.save();
    res.json(safeMember(req.member));
  }));

  router.post('/member/change-password', protectMember, asyncHandler(async (req, res) => {
    const { currentPassword, newPassword } = req.body || {};
    if (!strongPassword(newPassword)) return res.status(400).json({ message: passwordError });
    const member = await Member.findById(req.member._id).select('+password');
    if (!member.password) {
      return res.status(400).json({ message: 'This account uses Google sign-in and has no password to change.' });
    }
    if (!(await bcrypt.compare(String(currentPassword || ''), member.password))) {
      return res.status(400).json({ message: 'Current password is incorrect' });
    }
    member.password = await bcrypt.hash(String(newPassword), 12);
    await member.save();
    res.json({ message: 'Password changed' });
  }));

  /* ---------------------------- Digital card --------------------------- */
  router.get('/member/card', protectMember, asyncHandler(async (req, res) => {
    const member = await Member.findById(req.member._id).select('+qrToken');
    if (!member.qrToken) {
      member.qrToken = crypto.randomBytes(24).toString('hex');
      await member.save({ validateBeforeSave: false });
    }
    const base = siteUrl();
    res.json({
      name: member.name,
      email: member.email,
      membershipNo: member.membershipNo,
      status: member.status,
      joinedAt: member.joinedAt,
      photo: member.photo,
      qrToken: member.qrToken,
      checkInUrl: base ? `${base}/check-in/${member.qrToken}` : ''
    });
  }));

  /* ----------------------------- Dashboard ----------------------------- */
  router.get('/member/dashboard', protectMember, asyncHandler(async (req, res) => {
    const memberId = req.member._id;
    const [attendance, registrations, donations, upcoming, dailyVerse] = await Promise.all([
      Attendance.find({ member: memberId }).sort('-date').limit(30).lean(),
      Registration.find({ member: memberId }).populate('event', 'title slug startDate location poster').sort('-createdAt').limit(30).lean(),
      Donation.find({ member: memberId }).sort('-createdAt').limit(20).lean(),
      Event.find({ published: true, startDate: { $gte: new Date() } }).sort('startDate').limit(6).lean(),
      Sermon.find({ published: true }).sort('-date').limit(3).lean()
    ]);
    const verified = donations.filter((d) => d.status === 'verified');
    res.json({
      member: safeMember(req.member),
      attendance,
      registrations,
      donations,
      upcomingEvents: upcoming,
      latestSermons: dailyVerse,
      stats: {
        attendance: attendance.length,
        registrations: registrations.filter((r) => r.status !== 'cancelled').length,
        donationsTotal: verified.reduce((sum, d) => sum + (d.amount || 0), 0),
        donationsCount: verified.length
      }
    });
  }));

  /* ------------------------- Event registration ------------------------ */
  router.post('/member/events/:eventId/register', protectMember, asyncHandler(async (req, res) => {
    const event = await Event.findOne({ _id: req.params.eventId, published: true }).lean();
    if (!event) return res.status(404).json({ message: 'Event not found' });
    const existing = await Registration.findOne({ member: req.member._id, event: event._id });
    if (existing) {
      existing.status = 'registered';
      existing.guests = Math.min(20, Math.max(0, Number(req.body?.guests) || 0));
      await existing.save();
      return res.json(existing);
    }
    const doc = await Registration.create({
      member: req.member._id,
      event: event._id,
      guests: Math.min(20, Math.max(0, Number(req.body?.guests) || 0))
    });
    await notify('event', 'New event registration', `${req.member.name} registered for ${event.title}`, '/admin/attendance');
    res.status(201).json(doc);
  }));

  router.delete('/member/events/:eventId/register', protectMember, asyncHandler(async (req, res) => {
    const doc = await Registration.findOne({ member: req.member._id, event: req.params.eventId });
    if (!doc) return res.status(404).json({ message: 'Registration not found' });
    doc.status = 'cancelled';
    await doc.save();
    res.json({ message: 'Registration cancelled' });
  }));

  /* ---------------------------- Reading plan --------------------------- */
  router.get('/public/reading-plan', asyncHandler(async (req, res) => {
    const plans = await ReadingPlan.find({ published: true }).sort('day').limit(400).lean();
    res.json({ data: plans, total: plans.length });
  }));

  router.get('/member/reading-plan', protectMember, asyncHandler(async (req, res) => {
    const member = await Member.findById(req.member._id);
    const plans = await ReadingPlan.find({ published: true }).sort('day').limit(400).lean();
    const done = new Map((member.readingProgress || []).map((p) => [Number(p.day), p.completedAt]));
    res.json({
      data: plans.map((p) => ({ ...p, completed: done.has(p.day), completedAt: done.get(p.day) || null })),
      completed: done.size,
      total: plans.length
    });
  }));

  router.post('/member/reading-plan/:day/toggle', protectMember, asyncHandler(async (req, res) => {
    const day = Number(req.params.day);
    if (!Number.isInteger(day) || day < 1) return res.status(400).json({ message: 'Invalid reading plan day' });
    if (!(await ReadingPlan.exists({ day, published: true }))) return res.status(404).json({ message: 'That reading day does not exist' });
    const member = await Member.findById(req.member._id);
    const entry = (member.readingProgress || []).find((p) => Number(p.day) === day);
    if (entry) member.readingProgress = member.readingProgress.filter((p) => Number(p.day) !== day);
    else member.readingProgress.push({ day, completedAt: new Date() });
    await member.save({ validateBeforeSave: false });
    res.json({ day, completed: !entry, completedCount: member.readingProgress.length });
  }));

  /* --------------------------- Prayer requests ------------------------- */
  router.get('/member/prayer-requests', protectMember, asyncHandler(async (req, res) => {
    const docs = await PrayerRequest.find({ email: req.member.email }).sort('-createdAt').limit(50).lean();
    res.json({ data: docs, total: docs.length });
  }));

  router.post('/member/prayer-requests', protectMember, asyncHandler(async (req, res) => {
    const request = cleanText(req.body?.request, 3000);
    if (request.length < 10) return res.status(400).json({ message: 'Please share at least 10 characters' });
    const doc = await PrayerRequest.create({
      name: req.member.name,
      email: req.member.email,
      request,
      isPrivate: req.body?.isPrivate !== false
    });
    await notify('prayer', 'New member prayer request', `${req.member.name} shared a prayer request`, '/admin/prayer-requests');
    res.status(201).json(doc);
  }));
}
