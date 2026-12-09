import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import {
  Member, Attendance, Registration, Donation, Volunteer, Event, Sermon,
  PrayerRequest, Activity
} from './models/index.js';
import { protect, role, asyncHandler } from './middleware.js';
import { notify } from './utils.js';
import { toCsv } from './receipts.js';
import { aiConfigured, aiModel, bibleAnswer, summarizeSermon, transcribeAudio } from './ai.js';

const clean = (value, max = 300) => String(value || '').trim().slice(0, max);
const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const pageArgs = (query, fallback = 20) => {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(200, Math.max(1, Number(query.limit) || fallback));
  return { page, limit, skip: (page - 1) * limit };
};

async function nextMembershipNo() {
  let n = await Member.countDocuments();
  let value;
  do { n += 1; value = `GCC-${String(n).padStart(4, '0')}`; } while (await Member.exists({ membershipNo: value }));
  return value;
}

const safeMember = (member) => {
  const obj = typeof member?.toObject === 'function' ? member.toObject() : { ...member };
  delete obj.password;
  delete obj.resetToken;
  delete obj.resetExpires;
  return obj;
};

export function adminExtraRoutes(router) {
  /* ------------------------------- Members ----------------------------- */
  router.get('/admin/members', protect, asyncHandler(async (req, res) => {
    const { page, limit, skip } = pageArgs(req.query);
    const filter = {};
    const search = clean(req.query.search, 120);
    if (search) {
      const rx = new RegExp(escapeRegex(search), 'i');
      filter.$or = [{ name: rx }, { email: rx }, { membershipNo: rx }, { phone: rx }];
    }
    if (req.query.status) filter.status = req.query.status;
    const [data, total, active] = await Promise.all([
      Member.find(filter).sort('-createdAt').skip(skip).limit(limit).select('-password').lean(),
      Member.countDocuments(filter),
      Member.countDocuments({ status: 'active' })
    ]);
    res.json({ data, total, active, page, pages: Math.ceil(total / limit) || 1 });
  }));

  router.get('/admin/members/:id', protect, asyncHandler(async (req, res) => {
    const member = await Member.findById(req.params.id).select('-password').lean();
    if (!member) return res.status(404).json({ message: 'Member not found' });
    const [attendance, registrations, donations] = await Promise.all([
      Attendance.find({ member: member._id }).sort('-date').limit(50).lean(),
      Registration.find({ member: member._id }).populate('event', 'title startDate').sort('-createdAt').lean(),
      Donation.find({ member: member._id }).sort('-createdAt').limit(30).lean()
    ]);
    res.json({ member, attendance, registrations, donations });
  }));

  router.post('/admin/members', protect, role('admin', 'editor'), asyncHandler(async (req, res) => {
    const { name, email, password } = req.body || {};
    if (!name || !email || !password) return res.status(400).json({ message: 'Name, email and password are required' });
    if (String(password).length < 8) return res.status(400).json({ message: 'Password must be at least 8 characters' });
    const member = await Member.create({
      name: clean(name, 120),
      email: String(email).toLowerCase().trim(),
      password: await bcrypt.hash(String(password), 12),
      phone: clean(req.body.phone, 40),
      address: clean(req.body.address, 300),
      membershipNo: await nextMembershipNo(),
      qrToken: crypto.randomBytes(24).toString('hex'),
      joinedAt: req.body.joinedAt ? new Date(req.body.joinedAt) : new Date()
    });
    await Activity.create({ action: 'created', entity: 'member', entityId: String(member._id), detail: `Added member ${member.name}`, user: req.user._id });
    res.status(201).json(safeMember(member));
  }));

  router.patch('/admin/members/:id', protect, role('admin', 'editor'), asyncHandler(async (req, res) => {
    const allowed = ['name', 'email', 'phone', 'address', 'status', 'photo', 'emergencyContact', 'notes', 'role'];
    const update = {};
    for (const key of allowed) if (req.body[key] !== undefined) update[key] = typeof req.body[key] === 'string' ? clean(req.body[key], key === 'notes' ? 2000 : 300) : req.body[key];
    // Member roles are limited: an account can never become staff here.
    if (update.role && !['member', 'volunteer', 'leader'].includes(update.role)) {
      return res.status(400).json({ message: 'Invalid member role' });
    }
    if (req.body.birthday) {
      const date = new Date(req.body.birthday);
      if (!Number.isNaN(date.getTime())) update.birthday = date;
    }
    if (update.email) update.email = String(update.email).toLowerCase();
    const member = await Member.findByIdAndUpdate(req.params.id, update, { new: true, runValidators: true }).select('-password').lean();
    if (!member) return res.status(404).json({ message: 'Member not found' });
    res.json(member);
  }));

  router.post('/admin/members/:id/reset-password', protect, role('admin'), asyncHandler(async (req, res) => {
    const password = String(req.body?.password || '');
    if (password.length < 8) return res.status(400).json({ message: 'Password must be at least 8 characters' });
    const member = await Member.findById(req.params.id);
    if (!member) return res.status(404).json({ message: 'Member not found' });
    member.password = await bcrypt.hash(password, 12);
    await member.save();
    res.json({ message: 'Member password updated' });
  }));

  router.post('/admin/members/:id/regenerate-qr', protect, role('admin'), asyncHandler(async (req, res) => {
    const member = await Member.findById(req.params.id).select('+qrToken');
    if (!member) return res.status(404).json({ message: 'Member not found' });
    member.qrToken = crypto.randomBytes(24).toString('hex');
    await member.save({ validateBeforeSave: false });
    res.json({ qrToken: member.qrToken });
  }));

  router.delete('/admin/members/:id', protect, role('admin'), asyncHandler(async (req, res) => {
    await Promise.all([
      Attendance.deleteMany({ member: req.params.id }),
      Registration.deleteMany({ member: req.params.id })
    ]);
    const member = await Member.findByIdAndDelete(req.params.id);
    if (!member) return res.status(404).json({ message: 'Member not found' });
    res.json({ success: true });
  }));

  /* ----------------------------- Attendance ---------------------------- */
  router.get('/admin/attendance', protect, asyncHandler(async (req, res) => {
    const { page, limit, skip } = pageArgs(req.query, 30);
    const filter = {};
    if (req.query.event) filter.event = req.query.event;
    if (req.query.from || req.query.to) {
      filter.date = {};
      if (req.query.from) filter.date.$gte = new Date(req.query.from);
      if (req.query.to) filter.date.$lte = new Date(req.query.to);
    }
    const [data, total] = await Promise.all([
      Attendance.find(filter).populate('member', 'name email membershipNo photo').sort('-date').skip(skip).limit(limit).lean(),
      Attendance.countDocuments(filter)
    ]);
    res.json({ data, total, page, pages: Math.ceil(total / limit) || 1 });
  }));

  router.post('/admin/attendance', protect, role('admin', 'editor'), asyncHandler(async (req, res) => {
    const { memberId, eventId, method } = req.body || {};
    const member = await Member.findById(memberId).lean();
    if (!member) return res.status(404).json({ message: 'Member not found' });
    let eventName = clean(req.body.eventName, 160) || 'Church service';
    let event = null;
    if (eventId) {
      event = await Event.findById(eventId).lean();
      if (event) eventName = event.title;
    }
    const date = req.body.date ? new Date(req.body.date) : new Date();
    const start = new Date(date); start.setHours(0, 0, 0, 0);
    const end = new Date(start); end.setDate(end.getDate() + 1);
    if (await Attendance.exists({ member: member._id, eventName, date: { $gte: start, $lt: end } })) {
      return res.status(409).json({ message: 'Attendance is already recorded for this member today.' });
    }
    const doc = await Attendance.create({
      member: member._id, event: event?._id, eventName,
      method: ['manual', 'qr', 'self'].includes(method) ? method : 'manual',
      date, recordedBy: req.user._id
    });
    if (event) await Registration.updateOne({ member: member._id, event: event._id }, { $set: { status: 'attended' } });
    res.status(201).json(doc);
  }));

  /* QR check-in used by the /check-in/:token page (staff only). */
  router.post('/admin/attendance/check-in', protect, role('admin', 'editor'), asyncHandler(async (req, res) => {
    const token = clean(req.body?.token, 120);
    if (!token) return res.status(400).json({ message: 'A member QR token is required' });
    const member = await Member.findOne({ qrToken: token, status: 'active' }).select('+qrToken').lean();
    if (!member) return res.status(404).json({ message: 'This member card is not valid.' });
    const event = req.body.eventId ? await Event.findById(req.body.eventId).lean() : null;
    const eventName = event?.title || clean(req.body.eventName, 160) || 'Church service';
    const date = new Date();
    const start = new Date(date); start.setHours(0, 0, 0, 0);
    const end = new Date(start); end.setDate(end.getDate() + 1);
    if (await Attendance.exists({ member: member._id, eventName, date: { $gte: start, $lt: end } })) {
      return res.status(409).json({ message: `${member.name} is already checked in today.`, member: { name: member.name, membershipNo: member.membershipNo } });
    }
    await Attendance.create({ member: member._id, event: event?._id, eventName, method: 'qr', date, recordedBy: req.user._id });
    if (event) await Registration.updateOne({ member: member._id, event: event._id }, { $set: { status: 'attended' } });
    res.status(201).json({ message: `${member.name} is checked in for ${eventName}.`, member: { name: member.name, membershipNo: member.membershipNo } });
  }));

  router.delete('/admin/attendance/:id', protect, role('admin', 'editor'), asyncHandler(async (req, res) => {
    const doc = await Attendance.findByIdAndDelete(req.params.id);
    if (!doc) return res.status(404).json({ message: 'Attendance record not found' });
    res.json({ success: true });
  }));

  /* ---------------------------- Registrations -------------------------- */
  router.get('/admin/registrations', protect, asyncHandler(async (req, res) => {
    const { page, limit, skip } = pageArgs(req.query, 30);
    const [data, total] = await Promise.all([
      Registration.find().populate('member', 'name email membershipNo').populate('event', 'title startDate location').sort('-createdAt').skip(skip).limit(limit).lean(),
      Registration.countDocuments()
    ]);
    res.json({ data, total, page, pages: Math.ceil(total / limit) || 1 });
  }));

  router.patch('/admin/registrations/:id', protect, role('admin', 'editor'), asyncHandler(async (req, res) => {
    const status = req.body?.status;
    if (!['registered', 'cancelled', 'attended'].includes(status)) return res.status(400).json({ message: 'Invalid registration status' });
    const doc = await Registration.findByIdAndUpdate(req.params.id, { status }, { new: true }).lean();
    if (!doc) return res.status(404).json({ message: 'Registration not found' });
    res.json(doc);
  }));

  /* ------------------------------- Donations --------------------------- */
  router.get('/admin/donations', protect, asyncHandler(async (req, res) => {
    const { page, limit, skip } = pageArgs(req.query);
    const filter = {};
    if (['pending', 'verified', 'rejected'].includes(req.query.status)) filter.status = req.query.status;
    const search = clean(req.query.search, 120);
    if (search) {
      const rx = new RegExp(escapeRegex(search), 'i');
      filter.$or = [{ donorName: rx }, { email: rx }, { reference: rx }, { receiptNo: rx }];
    }
    const [data, total, verifiedTotals] = await Promise.all([
      Donation.find(filter).sort('-createdAt').skip(skip).limit(limit).lean(),
      Donation.countDocuments(filter),
      Donation.aggregate([{ $match: { status: 'verified' } }, { $group: { _id: '$currency', total: { $sum: '$amount' }, count: { $sum: 1 } } }])
    ]);
    const pending = await Donation.countDocuments({ status: 'pending' });
    res.json({ data, total, pending, totals: verifiedTotals, page, pages: Math.ceil(total / limit) || 1 });
  }));

  router.patch('/admin/donations/:id/verify', protect, role('admin'), asyncHandler(async (req, res) => {
    const donation = await Donation.findById(req.params.id);
    if (!donation) return res.status(404).json({ message: 'Donation not found' });
    donation.status = 'verified';
    donation.verifiedAt = new Date();
    donation.verifiedBy = req.user._id;
    donation.note = clean(req.body?.note, 1000);
    donation.receiptNo = donation.receiptNo || `GCC-R-${new Date().getFullYear()}-${donation.reference.slice(-6)}`;
    await donation.save();
    await notify('donation', 'Donation verified', `${donation.donorName} ${donation.amount} ${donation.currency.toUpperCase()}`, '/admin/donations');
    res.json(donation);
  }));

  router.patch('/admin/donations/:id/reject', protect, role('admin'), asyncHandler(async (req, res) => {
    const donation = await Donation.findById(req.params.id);
    if (!donation) return res.status(404).json({ message: 'Donation not found' });
    donation.status = 'rejected';
    donation.note = clean(req.body?.note, 1000);
    await donation.save();
    res.json(donation);
  }));

  router.delete('/admin/donations/:id', protect, role('admin'), asyncHandler(async (req, res) => {
    const doc = await Donation.findByIdAndDelete(req.params.id);
    if (!doc) return res.status(404).json({ message: 'Donation not found' });
    res.json({ success: true });
  }));

  /* ------------------------------- Reports ----------------------------- */
  router.get('/admin/reports/summary', protect, asyncHandler(async (req, res) => {
    const [members, activeMembers, attendance, verified, pendingDonations, volunteers, prayers, events, registrations] = await Promise.all([
      Member.countDocuments(), Member.countDocuments({ status: 'active' }),
      Attendance.countDocuments(), Donation.aggregate([{ $match: { status: 'verified' } }, { $group: { _id: '$currency', total: { $sum: '$amount' }, count: { $sum: 1 } } }]),
      Donation.countDocuments({ status: 'pending' }), Volunteer.countDocuments({ status: 'active' }),
      PrayerRequest.countDocuments({ archived: false }), Event.countDocuments(), Registration.countDocuments({ status: { $ne: 'cancelled' } })
    ]);
    const since = new Date(); since.setMonth(since.getMonth() - 5); since.setDate(1);
    const [attendanceByMonth, givingByMonth] = await Promise.all([
      Attendance.aggregate([
        { $match: { date: { $gte: since } } },
        { $group: { _id: { y: { $year: '$date' }, m: { $month: '$date' } }, count: { $sum: 1 } } },
        { $sort: { '_id.y': 1, '_id.m': 1 } }
      ]),
      Donation.aggregate([
        { $match: { status: 'verified', verifiedAt: { $gte: since } } },
        { $group: { _id: { y: { $year: '$verifiedAt' }, m: { $month: '$verifiedAt' }, currency: '$currency' }, total: { $sum: '$amount' } } },
        { $sort: { '_id.y': 1, '_id.m': 1 } }
      ])
    ]);
    res.json({
      members, activeMembers, attendance, volunteers, prayers, events, registrations,
      pendingDonations, giving: verified,
      attendanceByMonth, givingByMonth
    });
  }));

  // Excel-compatible CSV exports. The client offers the same data as a printable PDF.
  router.get('/admin/reports/:type.csv', protect, asyncHandler(async (req, res) => {
    const type = req.params.type;
    let columns; let rows; let name = type;

    if (type === 'members') {
      columns = [
        { label: 'Membership no', key: 'membershipNo' }, { label: 'Name', key: 'name' },
        { label: 'Email', key: 'email' }, { label: 'Phone', key: 'phone' },
        { label: 'Status', key: 'status' }, { label: 'Joined', value: (r) => new Date(r.joinedAt || r.createdAt).toLocaleDateString() }
      ];
      rows = await Member.find().sort('name').lean();
    } else if (type === 'attendance') {
      columns = [
        { label: 'Date', value: (r) => new Date(r.date).toLocaleString() },
        { label: 'Member', value: (r) => r.member?.name || '' },
        { label: 'Membership no', value: (r) => r.member?.membershipNo || '' },
        { label: 'Service / event', key: 'eventName' }, { label: 'Method', key: 'method' }
      ];
      rows = await Attendance.find().populate('member', 'name membershipNo').sort('-date').limit(5000).lean();
    } else if (type === 'donations') {
      columns = [
        { label: 'Date', value: (r) => new Date(r.createdAt).toLocaleDateString() },
        { label: 'Donor', key: 'donorName' }, { label: 'Email', key: 'email' },
        { label: 'Amount', key: 'amount' }, { label: 'Currency', key: 'currency' },
        { label: 'Purpose', key: 'purpose' }, { label: 'Method', key: 'method' },
        { label: 'Status', key: 'status' }, { label: 'Reference', key: 'reference' }, { label: 'Receipt', key: 'receiptNo' }
      ];
      rows = await Donation.find().sort('-createdAt').limit(5000).lean();
    } else if (type === 'registrations') {
      columns = [
        { label: 'Member', value: (r) => r.member?.name || '' },
        { label: 'Email', value: (r) => r.member?.email || '' },
        { label: 'Event', value: (r) => r.event?.title || '' },
        { label: 'Event date', value: (r) => r.event?.startDate ? new Date(r.event.startDate).toLocaleDateString() : '' },
        { label: 'Status', key: 'status' },
        { label: 'Registered', value: (r) => new Date(r.createdAt).toLocaleDateString() }
      ];
      rows = await Registration.find().populate('member', 'name email').populate('event', 'title startDate').sort('-createdAt').limit(5000).lean();
    } else if (type === 'volunteers') {
      columns = [
        { label: 'Name', key: 'name' }, { label: 'Email', key: 'email' }, { label: 'Phone', key: 'phone' },
        { label: 'Ministry', key: 'ministry' }, { label: 'Availability', key: 'availability' },
        { label: 'Skills', key: 'skills' }, { label: 'Status', key: 'status' }
      ];
      rows = await Volunteer.find().sort('name').lean();
    } else if (type === 'prayers') {
      columns = [
        { label: 'Received', value: (r) => new Date(r.createdAt).toLocaleDateString() },
        { label: 'Name', key: 'name' }, { label: 'Email', key: 'email' }, { label: 'Request', key: 'request' },
        { label: 'Status', key: 'status' }, { label: 'Private', key: 'isPrivate' }
      ];
      rows = await PrayerRequest.find().sort('-createdAt').limit(5000).lean();
    } else if (type === 'events') {
      columns = [
        { label: 'Title', key: 'title' },
        { label: 'Start', value: (r) => new Date(r.startDate).toLocaleString() },
        { label: 'Location', key: 'location' }, { label: 'Category', key: 'category' },
        { label: 'Published', key: 'published' }
      ];
      rows = await Event.find().sort('-startDate').lean();
    } else {
      return res.status(404).json({ message: 'Unknown report type' });
    }

    await Activity.create({ action: 'exported', entity: 'report', entityId: name, detail: `Exported ${name} report`, user: req.user._id });
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="grace-${name}-${new Date().toISOString().slice(0, 10)}.csv"`);
    res.send(toCsv(columns, rows));
  }));

  /* --------------------------------- AI -------------------------------- */
  router.get('/admin/ai/status', protect, (req, res) => {
    res.json({ configured: aiConfigured(), model: aiConfigured() ? aiModel() : '', transcription: aiConfigured() });
  });

  router.post('/admin/ai/summarize', protect, role('admin', 'editor'), asyncHandler(async (req, res) => {
    const { sermonId, text } = req.body || {};
    let sermon = null;
    if (sermonId) {
      sermon = await Sermon.findById(sermonId);
      if (!sermon) return res.status(404).json({ message: 'Sermon not found' });
    }
    const source = text || sermon?.transcript || '';
    if (!source && !sermon?.description) {
      return res.status(400).json({ message: 'Add a transcript or description before summarising.' });
    }
    const result = await summarizeSermon({
      title: sermon?.title || req.body.title,
      speaker: sermon?.speaker || req.body.speaker,
      verse: sermon?.verse || req.body.verse,
      description: sermon?.description,
      transcript: source
    });
    const plain = [result.summary, result.keyPoints.length ? `Key points:\n${result.keyPoints.map((p) => `• ${p}`).join('\n')}` : '']
      .filter(Boolean).join('\n\n');
    if (sermon) {
      if (source && !sermon.transcript) sermon.transcript = source.slice(0, 60000);
      sermon.summary = plain.slice(0, 8000);
      await sermon.save();
    }
    res.json({ ...result, savedToSermon: Boolean(sermon) });
  }));

  router.post('/admin/ai/transcribe', protect, role('admin', 'editor'), asyncHandler(async (req, res) => {
    const { audioUrl, sermonId, save } = req.body || {};
    if (!audioUrl) return res.status(400).json({ message: 'An audio URL is required (for example the sermon audio URL).' });
    const transcript = await transcribeAudio(audioUrl);
    let saved = false;
    if (sermonId && save !== false) {
      const sermon = await Sermon.findById(sermonId);
      if (sermon) { sermon.transcript = transcript.slice(0, 60000); await sermon.save(); saved = true; }
    }
    res.json({ transcript, characters: transcript.length, savedToSermon: saved });
  }));

  router.post('/admin/ai/bible', protect, asyncHandler(async (req, res) => {
    const question = clean(req.body?.question, 1500);
    if (!question || question.length < 3) return res.status(400).json({ message: 'Ask a question about the Bible.' });
    res.json({ answer: await bibleAnswer(question) });
  }));
}

/* Public Bible assistant (rate limited in server.js). No member data involved. */
export function publicAiRoutes(router) {
  router.get('/public/ai/status', (req, res) => res.json({ enabled: aiConfigured() }));
  router.post('/public/ai/bible', asyncHandler(async (req, res) => {
    const question = clean(req.body?.question, 1000);
    if (!question || question.length < 3) return res.status(400).json({ message: 'Ask a question about the Bible.' });
    res.json({ answer: await bibleAnswer(question), disclaimer: 'AI answers can be wrong. Please check the verses and speak with a pastor.' });
  }));
}

