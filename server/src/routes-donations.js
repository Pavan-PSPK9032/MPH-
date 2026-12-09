import crypto from 'node:crypto';
import { Donation, Member, Settings, Event } from './models/index.js';
import { asyncHandler } from './middleware.js';
import { notify } from './utils.js';
import { buildReceiptPdf } from './receipts.js';

const clientUrl = () => (process.env.CLIENT_URL || process.env.PUBLIC_SITE_URL || 'http://localhost:5173')
  .split(',')[0].trim().replace(/\/+$/, '');
const stripeKey = () => (process.env.STRIPE_SECRET_KEY || '').trim();
const currency = () => (process.env.DONATION_CURRENCY || 'usd').toLowerCase();

const newReference = () => `GCC-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
const receiptNumber = (donation) => `GCC-R-${new Date().getFullYear()}-${donation.reference.slice(-6)}`;

function publicDonation(donation) {
  return {
    reference: donation.reference,
    amount: donation.amount,
    currency: donation.currency,
    purpose: donation.purpose,
    status: donation.status,
    method: donation.method,
    createdAt: donation.createdAt,
    verifiedAt: donation.verifiedAt,
    receiptNo: donation.receiptNo
  };
}

async function stripeFetch(path, options = {}) {
  if (!stripeKey()) {
    const error = new Error('Online card giving is not configured. Please use the bank transfer details.');
    error.status = 503;
    throw error;
  }
  const res = await fetch(`https://api.stripe.com/v1${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${stripeKey()}`,
      ...(options.body ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}),
      ...(options.headers || {})
    }
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(data?.error?.message || `Payment provider error (${res.status})`);
    error.status = 502;
    throw error;
  }
  return data;
}

export function donationRoutes(router) {
  /* ------------------------------ Giving info -------------------------- */
  router.get('/public/giving', asyncHandler(async (req, res) => {
    const settings = await Settings.getSite();
    res.json({
      enabled: settings.givingEnabled !== false,
      currency: currency(),
      cardEnabled: Boolean(stripeKey()),
      note: settings.givingNote || '',
      bankDetails: settings.givingBankDetails || '',
      minimum: 1,
      purposes: ['General fund', 'Missions', 'Building fund', 'Youth ministry', 'Outreach', 'Benevolence']
    });
  }));

  /* ---------------------------- Create donation ------------------------ */
  router.post('/public/donations', asyncHandler(async (req, res) => {
    const settings = await Settings.getSite();
    if (settings.givingEnabled === false) return res.status(403).json({ message: 'Online giving is currently closed.' });

    const amount = Math.round(Number(req.body?.amount) * 100) / 100;
    if (!Number.isFinite(amount) || amount < 1) return res.status(400).json({ message: 'Enter a donation amount of at least 1.' });
    if (amount > 100000) return res.status(400).json({ message: 'For gifts above 100,000 please contact the church office.' });

    const method = ['card', 'bank', 'cash', 'other'].includes(req.body?.method) ? req.body.method : 'bank';
    const email = String(req.body?.email || '').toLowerCase().trim().slice(0, 160);
    const donorName = String(req.body?.donorName || '').trim().slice(0, 120) || 'Anonymous';
    const reference = newReference();

    const donation = await Donation.create({
      donorName,
      email,
      phone: String(req.body?.phone || '').trim().slice(0, 40),
      amount,
      currency: currency(),
      purpose: String(req.body?.purpose || 'General fund').slice(0, 120),
      method,
      reference,
      anonymous: Boolean(req.body?.anonymous),
      member: req.member?._id
    });

    if (email) {
      const member = await Member.findOne({ email }).select('_id');
      if (member) {
        donation.member = member._id;
        await donation.save();
      }
    }

    if (method === 'card') {
      if (!stripeKey()) {
        return res.status(503).json({
          message: 'Online card giving is not set up yet. Please use the bank transfer details on this page.',
          reference
        });
      }
      const base = clientUrl();
      const body = new URLSearchParams();
      body.set('mode', 'payment');
      body.set('success_url', `${base}/donations/success?ref=${encodeURIComponent(reference)}`);
      body.set('cancel_url', `${base}/donations?cancelled=1`);
      body.set('client_reference_id', reference);
      body.set('line_items[0][quantity]', '1');
      body.set('line_items[0][price_data][currency]', currency());
      body.set('line_items[0][price_data][unit_amount]', String(Math.round(amount * 100)));
      body.set('line_items[0][price_data][product_data][name]', `Donation — ${donation.purpose}`);
      if (email) body.set('customer_email', email);
      body.set('metadata[reference]', reference);

      const session = await stripeFetch('/checkout/sessions', { method: 'POST', body });
      donation.provider = 'stripe';
      donation.providerRef = session.id;
      await donation.save();
      return res.status(201).json({
        reference,
        status: 'pending',
        checkoutUrl: session.url,
        message: 'Continue to the secure payment page to complete your gift.'
      });
    }

    await notify('donation', 'New donation pledge', `${donorName} pledged ${donation.amount} ${donation.currency.toUpperCase()} (${reference})`, '/admin/donations');
    res.status(201).json({
      reference,
      status: 'pending',
      message: 'Thank you. Use the reference below when you send your gift. The church office will confirm it.',
      bankDetails: settings.givingBankDetails || ''
    });
  }));

  /* --------------------------- Verify a payment ------------------------ */
  router.post('/public/donations/:reference/verify', asyncHandler(async (req, res) => {
    const donation = await Donation.findOne({ reference: req.params.reference });
    if (!donation) return res.status(404).json({ message: 'Donation not found' });
    if (donation.status === 'verified') return res.json(publicDonation(donation));

    if (donation.provider === 'stripe' && donation.providerRef) {
      const session = await stripeFetch(`/checkout/sessions/${encodeURIComponent(donation.providerRef)}`);
      const paid = session.payment_status === 'paid';
      const amountMatches = Number(session.amount_total) === Math.round(donation.amount * 100);
      const currencyMatches = String(session.currency || '').toLowerCase() === donation.currency;
      if (!paid || !amountMatches || !currencyMatches) {
        return res.status(409).json({ message: 'Payment has not been confirmed by the provider yet.', status: donation.status });
      }
      donation.status = 'verified';
      donation.verifiedAt = new Date();
      donation.receiptNo = receiptNumber(donation);
      await donation.save();
      await notify('donation', 'Donation received', `${donation.donorName} gave ${donation.amount} ${donation.currency.toUpperCase()} (${donation.reference})`, '/admin/donations');
      return res.json(publicDonation(donation));
    }

    res.json({ ...publicDonation(donation), message: 'This gift is waiting for confirmation by the church office.' });
  }));

  router.get('/public/donations/:reference', asyncHandler(async (req, res) => {
    const donation = await Donation.findOne({ reference: req.params.reference }).lean();
    if (!donation) return res.status(404).json({ message: 'Donation not found' });
    res.json(publicDonation(donation));
  }));

  /* ------------------------------- Receipt ----------------------------- */
  router.get('/public/donations/:reference/receipt', asyncHandler(async (req, res) => {
    const donation = await Donation.findOne({ reference: req.params.reference }).lean();
    if (!donation) return res.status(404).json({ message: 'Donation not found' });
    if (donation.status !== 'verified') return res.status(409).json({ message: 'A receipt is available after the church office verifies your gift.' });
    const settings = await Settings.getSite();
    const pdf = buildReceiptPdf({
      churchName: settings.churchName,
      address: settings.address,
      email: settings.email,
      phone: settings.phone,
      donation
    });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="receipt-${donation.reference}.pdf"`);
    res.send(pdf);
  }));

  /* ------------------------- Live service status ----------------------- */
  router.get('/public/live', asyncHandler(async (req, res) => {
    res.json({
      enabled: Boolean(process.env.YOUTUBE_CHANNEL_ID || process.env.YOUTUBE_VIDEO_ID),
      channelId: process.env.YOUTUBE_CHANNEL_ID || '',
      videoId: process.env.YOUTUBE_VIDEO_ID || '',
      note: process.env.YOUTUBE_LIVE_NOTE || 'Join our Sunday service live.'
    });
  }));

  /* ------------------------ Upcoming events helper --------------------- */
  router.get('/public/events/upcoming', asyncHandler(async (req, res) => {
    const events = await Event.find({ published: true, startDate: { $gte: new Date() } }).sort('startDate').limit(6).lean();
    res.json({ data: events, total: events.length });
  }));
}
