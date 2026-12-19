import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import nodemailer from 'nodemailer';
import { Settings, Theme, SocialLink, Section, Page, Event, Sermon, User, Activity, Message, PrayerRequest, Notification, Album, Gallery, Ministry, Announcement, Verse, Pastor, Testimonial, Service, Member, Donation, Volunteer, Attendance } from './models/index.js';
import { protect, role, asyncHandler } from './middleware.js';
import { uniqueSlug, logActivity, notify } from './utils.js';
import { THEME_PRESETS } from './constants.js';

const counts = {
  events: Event, sermons: Sermon, announcements: Announcement, gallery: Gallery,
  ministries: Ministry, prayerRequests: PrayerRequest, messages: Message, albums: Album,
  members: Member, donations: Donation, volunteers: Volunteer, attendance: Attendance
};

export function extraRoutes(router) {
  /* ---------------------------- Public site --------------------------- */
  router.get('/public/site', asyncHandler(async (req, res) => {
    const settings = await Settings.getSite();
    const site = typeof settings.toObject === 'function' ? settings.toObject() : { ...settings };
    delete site.emailSettings;
    delete site.notificationPrefs;
    const theme = await Theme.findOne({ active: true }).lean() || await Theme.findOne({ slug: 'heavenly-light' }).lean();
    const socialLinks = await SocialLink.find({ enabled: true }).sort('order').lean();
    const sections = await Section.find({ visible: true }).sort('order').lean();
    const menuPages = await Page.find({ published: true, showInMenu: true }).sort('menuOrder').select('title slug').lean();
    const dayIndex = Math.floor(Date.now() / 86400000);
    const allVerses = await Verse.find({ active: true }).lean();
    const dailyVerse = allVerses.find((v) => v.daily) || allVerses[dayIndex % (allVerses.length || 1)] || null;
    res.json({ settings: site, theme, socialLinks, sections, menuPages, dailyVerse });
  }));

  // Language settings and admin text overrides for the public website.
  router.get('/public/languages', asyncHandler(async (req, res) => {
    const settings = await Settings.getSite();
    const enabled = Array.isArray(settings.languages?.enabled) && settings.languages.enabled.length
      ? settings.languages.enabled.filter((code) => ['en', 'te', 'hi'].includes(code))
      : ['en', 'te', 'hi'];
    if (!enabled.includes('en')) enabled.unshift('en');
    const translations = {};
    for (const code of enabled) {
      if (code === 'en') continue;
      const table = settings.translations?.[code];
      if (table && typeof table === 'object') translations[code] = table;
    }
    res.json({ enabled, default: 'en', translations });
  }));

  for (const [name, Model] of [['events', Event], ['sermons', Sermon], ['pages', Page]]) {
    router.get(`/public/${name}/slug/:slug`, asyncHandler(async (req, res) => {
      const doc = await Model.findOne({ slug: req.params.slug, published: true }).lean();
      if (!doc) return res.status(404).json({ message: 'Not found' });
      res.json(doc);
    }));
  }

  router.post('/public/prayer-requests', asyncHandler(async (req, res) => {
    const { name, email, request, isPrivate } = req.body || {};
    if (!request || String(request).trim().length < 10) return res.status(400).json({ message: 'Please share your prayer request (at least 10 characters)' });
    const doc = await PrayerRequest.create({
      name: String(name || '').slice(0, 120),
      email: String(email || '').slice(0, 120),
      request: String(request).trim(),
      isPrivate: isPrivate !== false
    });
    await notify('prayer', 'New prayer request', `${doc.name || 'Anonymous'} shared a prayer request`, '/admin/prayer-requests');
    res.status(201).json({ message: 'Thank you. Your prayer request has been received.', id: doc._id });
  }));

  router.post('/public/messages', asyncHandler(async (req, res) => {
    const { name, email, phone, subject, message } = req.body || {};
    if (!name || !email || !message) return res.status(400).json({ message: 'Name, email and message are required' });
    const doc = await Message.create({
      name: String(name).slice(0, 120), email: String(email).slice(0, 120),
      phone: String(phone || '').slice(0, 60), subject: String(subject || 'Website enquiry').slice(0, 180),
      message: String(message).slice(0, 5000)
    });
    await notify('message', 'New contact message', `${doc.name} — ${doc.subject}`, '/admin/messages');
    res.status(201).json({ message: 'Thank you for reaching out. We will be in touch soon.', id: doc._id });
  }));

  /* ------------------------------ Dashboard --------------------------- */
  router.get('/admin/dashboard', protect, asyncHandler(async (req, res) => {
    const entries = await Promise.all(Object.entries(counts).map(async ([key, Model]) => [key, await Model.countDocuments()]));
    const stats = Object.fromEntries(entries);
    const [upcomingEvents, recentMessages, recentPrayers, activities, unread] = await Promise.all([
      Event.find({ startDate: { $gte: new Date() }, published: true }).sort('startDate').limit(5).lean(),
      Message.find().sort('-createdAt').limit(5).lean(),
      PrayerRequest.find({ archived: false }).sort('-createdAt').limit(5).lean(),
      Activity.find().sort('-createdAt').limit(8).populate('user', 'name').lean(),
      Notification.countDocuments({ read: false })
    ]);
    const months = Array.from({ length: 6 }, (_, i) => {
      const d = new Date();
      d.setDate(1);
      d.setMonth(d.getMonth() - (5 - i));
      return d;
    });
    const chart = await Promise.all(months.map(async (start) => {
      const end = new Date(start); end.setMonth(end.getMonth() + 1);
      const [events, messages, prayers] = await Promise.all([
        Event.countDocuments({ createdAt: { $gte: start, $lt: end } }),
        Message.countDocuments({ createdAt: { $gte: start, $lt: end } }),
        PrayerRequest.countDocuments({ createdAt: { $gte: start, $lt: end } })
      ]);
      return { name: start.toLocaleString('en', { month: 'short' }), events, messages, prayers };
    }));
    res.json({ stats, upcomingEvents, recentMessages, recentPrayers, activities, unread, chart });
  }));

  /* ------------------------------ Settings ---------------------------- */
  router.get('/admin/settings', protect, asyncHandler(async (req, res) => res.json(await Settings.getSite())));
  router.put('/admin/settings', protect, role('admin'), asyncHandler(async (req, res) => {
    // Only top-level settings keys are writable. Nested groups (seo, homepage,
    // emailSettings, notificationPrefs) are saved as whole objects, because
    // Mongoose exposes them as dot-paths ('seo.metaTitle') that never match a
    // plain JSON body key.
    const allowed = ['churchName', 'tagline', 'siteTitle', 'description', 'logo', 'favicon', 'heroImage', 'heroVideo', 'introBackground', 'introEnabled', 'introText', 'introSubtext', 'introDuration', 'address', 'phone', 'email', 'mapsUrl', 'serviceTimes', 'seo', 'homepage', 'emailSettings', 'notificationPrefs', 'givingEnabled', 'givingNote', 'givingBankDetails', 'languages', 'translations', 'posterStudio'];
    const update = {};
    for (const key of allowed) if (req.body[key] !== undefined) update[key] = req.body[key];
    const doc = await Settings.findOneAndUpdate({ key: 'site' }, update, { new: true, upsert: true, runValidators: true });
    await logActivity('updated', 'settings', 'site', 'Updated website settings', req.user._id);
    res.json(doc);
  }));

  /* ------------------------------- Users ------------------------------ */
  // User and role management belongs to the Super Admin only.
  router.get('/admin/users', protect, role('superadmin'), asyncHandler(async (req, res) => {
    const users = await User.find().sort('-createdAt').lean();
    res.json({ data: users.map(({ password, ...u }) => u), total: users.length, page: 1, pages: 1 });
  }));
  router.post('/admin/users', protect, role('superadmin'), asyncHandler(async (req, res) => {
    const { name, email, password, role: userRole } = req.body || {};
    if (!name || !email || !password) return res.status(400).json({ message: 'Name, email and password are required' });
    if (String(password).length < 8) return res.status(400).json({ message: 'Password must be at least 8 characters' });
    // The Super Admin role is never assignable through the API.
    const safeRole = ['admin', 'editor', 'viewer'].includes(userRole) ? userRole : 'editor';
    const doc = await User.create({ name, email, password: await bcrypt.hash(String(password), 12), role: safeRole });
    const safe = doc.toObject(); delete safe.password;
    res.status(201).json(safe);
  }));
  router.patch('/admin/users/:id', protect, role('superadmin'), asyncHandler(async (req, res) => {
    const data = { ...req.body };
    delete data.password;
    delete data.role;
    const target = await User.findById(req.params.id).lean();
    if (!target) return res.status(404).json({ message: 'User not found' });
    // Never demote the provisioned Super Admin and never grant that role here.
    if (target.role === 'superadmin' && req.body?.role && req.body.role !== 'superadmin') {
      return res.status(400).json({ message: 'The Super Admin role is managed by secure backend provisioning.' });
    }
    if (req.body?.role !== undefined) {
      if (!['admin', 'editor', 'viewer'].includes(req.body.role)) return res.status(400).json({ message: 'Invalid role' });
      data.role = req.body.role;
    }
    const doc = await User.findByIdAndUpdate(req.params.id, data, { new: true, runValidators: true }).lean();
    if (!doc) return res.status(404).json({ message: 'User not found' });
    const { password, ...safe } = doc;
    res.json(safe);
  }));
  router.delete('/admin/users/:id', protect, role('superadmin'), asyncHandler(async (req, res) => {
    if (String(req.params.id) === String(req.user._id)) return res.status(400).json({ message: 'You cannot delete your own account' });
    const target = await User.findById(req.params.id).lean();
    if (!target) return res.status(404).json({ message: 'User not found' });
    if (target.role === 'superadmin') return res.status(400).json({ message: 'The Super Admin account cannot be deleted.' });
    await User.findByIdAndDelete(req.params.id);
    res.json({ success: true });
  }));

  /* ------------------------------- Themes ----------------------------- */
  router.post('/admin/themes/activate/:id', protect, role('admin', 'editor'), asyncHandler(async (req, res) => {
    const theme = await Theme.findById(req.params.id);
    if (!theme) return res.status(404).json({ message: 'Theme not found' });
    await Theme.updateMany({}, { $set: { active: false } });
    theme.active = true;
    await theme.save();
    res.json(theme);
  }));
  router.post('/admin/themes/duplicate/:id', protect, role('admin', 'editor'), asyncHandler(async (req, res) => {
    const theme = await Theme.findById(req.params.id).lean();
    if (!theme) return res.status(404).json({ message: 'Theme not found' });
    delete theme._id; delete theme.__v; delete theme.createdAt; delete theme.updatedAt;
    const copy = await Theme.create({ ...theme, name: `${theme.name} Copy`, slug: await uniqueSlug(Theme, `${theme.slug}-copy`), active: false, custom: true, preset: false });
    res.status(201).json(copy);
  }));
  router.post('/admin/themes/reset', protect, role('admin'), asyncHandler(async (req, res) => {
    await Theme.deleteMany({ custom: true });
    for (const preset of THEME_PRESETS) {
      await Theme.updateOne({ slug: preset.slug }, { $set: { ...preset, active: preset.slug === 'heavenly-light' } }, { upsert: true });
    }
    res.json({ message: 'Themes reset to defaults' });
  }));

  /* ------------------------------ Sections ---------------------------- */
  router.patch('/admin/sections/reorder', protect, role('admin', 'editor'), asyncHandler(async (req, res) => {
    const ids = Array.isArray(req.body?.ids) ? req.body.ids : [];
    await Promise.all(ids.map((id, index) => Section.findByIdAndUpdate(id, { order: index }, { runValidators: true })));
    const sections = await Section.find().sort('order').lean();
    res.json(sections);
  }));

  /* ------------------------------ Messages ---------------------------- */
  router.post('/admin/messages/:id/reply', protect, role('admin', 'editor'), asyncHandler(async (req, res) => {
    const doc = await Message.findById(req.params.id);
    if (!doc) return res.status(404).json({ message: 'Message not found' });
    const body = String(req.body?.body || '').trim();
    if (!body) return res.status(400).json({ message: 'Reply body is required' });
    const transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'localhost',
      port: Number(process.env.SMTP_PORT) || 587,
      secure: Number(process.env.SMTP_PORT) === 465,
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined
    });
    if (process.env.SMTP_HOST) {
      await transport.sendMail({ from: process.env.MAIL_FROM || 'no-reply@example.com', to: doc.email, subject: `Re: ${doc.subject}`, text: body });
    }
    doc.replied = true;
    doc.read = true;
    doc.replyBody = body;
    await doc.save();
    res.json({ message: 'Reply recorded' + (process.env.SMTP_HOST ? ' and emailed' : ' (email integration not configured)') });
  }));

  /* ----------------------- Notifications -------------------------- */
  router.post('/admin/notifications/read-all', protect, asyncHandler(async (req, res) => {
    await Notification.updateMany({ read: false }, { $set: { read: true } });
    res.json({ message: 'All notifications marked as read' });
  }));
}
