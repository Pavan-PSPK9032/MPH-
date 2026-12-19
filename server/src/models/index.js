import mongoose from 'mongoose';
import validator from 'validator';

const { Schema, model, models } = mongoose;
const now = () => new Date();

const SEO = {
  metaTitle: { type: String, default: '' },
  metaDescription: { type: String, default: '' },
  keywords: { type: String, default: '' }
};
const publish = {
  published: { type: Boolean, default: true },
  featured: { type: Boolean, default: false }
};
const slugOptions = { type: String, required: true, unique: true, trim: true, lowercase: true };
const urlCheck = {
  validator: (v) => !v || validator.isURL(v, { require_protocol: true }),
  message: 'Must be a valid URL (including http:// or https://)'
};

/* ------------------------------ Users ------------------------------ */
const userSchema = new Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, validate: validator.isEmail },
  password: { type: String, required: true, select: false },
  // superadmin is provisioned only by secure backend provisioning; it is never
  // assignable through public registration or Google sign-in.
  role: { type: String, enum: ['superadmin', 'admin', 'editor', 'viewer'], default: 'viewer' },
  avatar: { type: String, default: '' },
  active: { type: Boolean, default: true },
  // Incrementing this revokes every previously issued staff token.
  tokenVersion: { type: Number, default: 0 },
  lastLogin: Date,
  resetToken: { type: String, select: false },
  resetExpires: { type: Date, select: false }
}, { timestamps: true });

export const User = models.User || model('User', userSchema);

/* ---------------------------- Settings ----------------------------- */
const settingsSchema = new Schema({
  key: { type: String, default: 'site', unique: true },
  churchName: { type: String, required: true, default: 'Maranatha Prayer House' },
  tagline: { type: String, default: 'A place to belong, believe and become' },
  siteTitle: { type: String, default: 'Maranatha Prayer House | Faith, Hope & Love' },
  description: { type: String, default: 'Welcome to Maranatha Prayer House' },
  logo: { type: String, default: '' },
  favicon: { type: String, default: '' },
  heroImage: { type: String, default: '' },
  heroVideo: { type: String, default: '' },
  introBackground: { type: String, default: '' },
  introEnabled: { type: Boolean, default: true },
  introText: { type: String, default: 'Maranatha Prayer House' },
  introSubtext: { type: String, default: 'Welcome to a place of grace and belonging' },
  introDuration: { type: Number, default: 4200, min: 1500, max: 12000 },
  address: { type: String, default: '' },
  phone: { type: String, default: '' },
  email: { type: String, default: '' },
  mapsUrl: { type: String, default: '' },
  serviceTimes: { type: String, default: '' },
  seo: SEO,
  homepage: { welcomeTitle: String, welcomeText: String, verseText: String, verseReference: String },
  givingEnabled: { type: Boolean, default: true },
  givingNote: { type: String, default: '' },
  givingBankDetails: { type: String, default: '' },
  emailSettings: { enabled: Boolean, host: String, port: Number, user: String, from: String },
  notificationPrefs: { newMessages: { type: Boolean, default: true }, newPrayers: { type: Boolean, default: true }, eventReminders: { type: Boolean, default: true } },
  // Website languages. English is always available as the fallback.
  languages: {
    enabled: { type: [String], default: ['en', 'te', 'hi'] },
    default: { type: String, default: 'en' }
  },
  // Admin overrides for interface text: { te: { 'nav.home': '…' }, hi: { … } }
  translations: { type: Schema.Types.Mixed, default: {} },
  // Bible Verse Poster Studio defaults, shared templates, fonts and featured designs.
  posterStudio: {
    type: Schema.Types.Mixed,
    default: {
      defaultFormat: 'portrait', defaultBackground: '', defaultOverlay: 42, defaultFontSize: 46,
      defaultFont: 'auto', logoPosition: 'center', logoVertical: 'top', logoSize: 12,
      showLogo: true, showChurchName: true, fonts: [], templates: [], featuredDesigns: []
    }
  }
}, { timestamps: true });

export const Settings = models.Settings || model('Settings', settingsSchema);
Settings.getSite = async () => {
  const existing = await Settings.findOne({ key: 'site' }).lean();
  if (existing) return existing;
  const created = await Settings.create({ key: 'site' });
  return created.toObject();
};

/* ------------------------------ Themes ----------------------------- */
const themeSchema = new Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
  description: { type: String, default: '', maxlength: 300 },
  colors: {
    primary: String, secondary: String, accent: String, background: String,
    surface: String, text: String, muted: String, button: String
  },
  fonts: { heading: String, body: String },
  style: {
    header: String, footer: String, card: String, radius: Number, hero: String,
    navbar: String, animation: String, mode: String
  },
  // Complete design tokens used by the public Theme Studio. The legacy colour
  // fields above stay so the existing admin editor keeps working.
  tokens: { type: Schema.Types.Mixed, default: {} },
  palette: { type: [String], default: [] },
  previewImage: { type: String, default: '' },
  backgroundImage: { type: String, default: '' },
  owner: { type: Schema.Types.ObjectId, ref: 'Member', index: true },
  visibility: { type: String, enum: ['global', 'private'], default: 'private' },
  category: { type: String, enum: ['classic', 'light', 'dark', 'seasonal', 'community'], default: 'classic' },
  season: { type: String, default: '', maxlength: 40 },
  source: { type: String, enum: ['preset', 'custom', 'import'], default: 'custom' },
  published: { type: Boolean, default: false },
  active: { type: Boolean, default: false },
  custom: { type: Boolean, default: true },
  preset: { type: Boolean, default: false },
  order: { type: Number, default: 0 }
}, { timestamps: true });
themeSchema.index({ visibility: 1, published: 1, order: 1 });
themeSchema.index({ owner: 1, updatedAt: -1 });

export const Theme = models.Theme || model('Theme', themeSchema);

/* --------------------------- Theme assets -------------------------- */
const themeAssetSchema = new Schema({
  theme: { type: Schema.Types.ObjectId, ref: 'Theme' },
  owner: { type: Schema.Types.ObjectId, ref: 'Member' },
  url: { type: String, required: true },
  publicId: { type: String, default: '' },
  kind: { type: String, enum: ['preview', 'background', 'import'], default: 'preview' },
  mime: String,
  bytes: Number
}, { timestamps: true });
themeAssetSchema.index({ owner: 1, createdAt: -1 });
export const ThemeAsset = models.ThemeAsset || model('ThemeAsset', themeAssetSchema);

/* -------------------------- Splash screen -------------------------- */
const splashSchema = new Schema({
  key: { type: String, default: 'site', unique: true },
  enabled: { type: Boolean, default: true },
  mediaUrl: { type: String, default: '' },
  mediaType: { type: String, enum: ['image', 'gif', 'video', 'none'], default: 'none' },
  poster: { type: String, default: '' },
  title: { type: String, default: '', maxlength: 120 },
  subtitle: { type: String, default: '', maxlength: 200 },
  durationMs: { type: Number, default: 4200, min: 1000, max: 20000 },
  skippable: { type: Boolean, default: true },
  showOncePerSession: { type: Boolean, default: true },
  allowReplay: { type: Boolean, default: true },
  updatedBy: { type: Schema.Types.ObjectId, ref: 'User' }
}, { timestamps: true });

export const SplashScreen = models.SplashScreen || model('SplashScreen', splashSchema);
SplashScreen.getSite = async () => {
  const existing = await SplashScreen.findOne({ key: 'site' }).lean();
  if (existing) return existing;
  const created = await SplashScreen.create({ key: 'site' });
  return created.toObject();
};

/* ---------------------- Authentication sessions -------------------- */
const sessionSchema = new Schema({
  jti: { type: String, required: true, unique: true },
  member: { type: Schema.Types.ObjectId, ref: 'Member', index: true },
  method: { type: String, enum: ['password', 'google'], default: 'password' },
  userAgent: { type: String, default: '' },
  ip: { type: String, default: '' },
  expiresAt: { type: Date, required: true },
  revokedAt: { type: Date, default: null }
}, { timestamps: true });
sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export const AuthSession = models.AuthSession || model('AuthSession', sessionSchema);

/* ------------------- Security audit / login monitoring ------------- */
const auditLogSchema = new Schema({
  actorType: { type: String, enum: ['staff', 'member', 'system'], default: 'system' },
  actorId: { type: Schema.Types.ObjectId, default: null },
  action: { type: String, required: true, maxlength: 120 },
  resource: { type: String, default: '', maxlength: 80 },
  detail: { type: String, default: '', maxlength: 300 },
  ip: { type: String, default: '', maxlength: 60 },
  userAgent: { type: String, default: '', maxlength: 250 }
}, { timestamps: true });
auditLogSchema.index({ createdAt: -1 });
auditLogSchema.index({ action: 1, createdAt: -1 });
export const AuditLog = models.AuditLog || model('AuditLog', auditLogSchema);

// Only hashed identifiers are stored here, never the submitted password.
const loginAttemptSchema = new Schema({
  key: { type: String, required: true, index: true },
  success: { type: Boolean, default: false },
  ip: { type: String, default: '', maxlength: 60 }
}, { timestamps: true });
loginAttemptSchema.index({ key: 1, createdAt: -1 });
export const LoginAttempt = models.LoginAttempt || model('LoginAttempt', loginAttemptSchema);

/* ------------------------------ Events ----------------------------- */
const eventSchema = new Schema({
  title: { type: String, required: true, trim: true },
  slug: slugOptions,
  description: String,
  poster: String,
  images: [String],
  startDate: { type: Date, required: true },
  endDate: Date,
  location: String,
  category: { type: String, default: 'General' },
  registrationLink: { type: String, validate: urlCheck, default: '' },
  ...publish,
  order: { type: Number, default: 0 },
  createdBy: { type: Schema.Types.ObjectId, ref: 'User' }
}, { timestamps: true });

export const Event = models.Event || model('Event', eventSchema);

/* -------------------------- Announcements --------------------------- */
const announcementSchema = new Schema({
  title: { type: String, required: true },
  body: String,
  category: { type: String, default: 'News' },
  date: { type: Date, default: now },
  image: String,
  pinned: { type: Boolean, default: false },
  ...publish
}, { timestamps: true });

export const Announcement = models.Announcement || model('Announcement', announcementSchema);

/* ------------------------------- Sermons ---------------------------- */
const sermonSchema = new Schema({
  title: { type: String, required: true },
  slug: slugOptions,
  speaker: String,
  verse: String,
  verseText: String,
  description: String,
  thumbnail: String,
  videoUrl: { type: String, validate: urlCheck, default: '' },
  audioUrl: { type: String, validate: urlCheck, default: '' },
  category: { type: String, default: 'General' },
  series: String,
  date: { type: Date, default: now },
  duration: String,
  transcript: { type: String, default: '' },
  summary: { type: String, default: '' },
  ...publish,
  order: { type: Number, default: 0 }
}, { timestamps: true });

export const Sermon = models.Sermon || model('Sermon', sermonSchema);

/* ----------------------------- Ministries --------------------------- */
const ministrySchema = new Schema({
  name: { type: String, required: true },
  slug: slugOptions,
  description: String,
  icon: { type: String, default: 'Heart' },
  image: String,
  leader: String,
  meetingTime: String,
  ...publish,
  order: { type: Number, default: 0 }
}, { timestamps: true });

export const Ministry = models.Ministry || model('Ministry', ministrySchema);

/* ------------------------- Albums & Gallery ------------------------- */
const albumSchema = new Schema({
  title: { type: String, required: true },
  slug: slugOptions,
  description: String,
  cover: String,
  category: { type: String, default: 'Church Life' },
  event: String,
  date: { type: Date, default: now },
  ...publish,
  order: { type: Number, default: 0 }
}, { timestamps: true });

export const Album = models.Album || model('Album', albumSchema);

const gallerySchema = new Schema({
  title: { type: String, required: true },
  type: { type: String, enum: ['photo', 'video'], default: 'photo' },
  url: { type: String, required: true },
  thumbnail: String,
  album: { type: Schema.Types.ObjectId, ref: 'Album' },
  category: { type: String, default: 'Church Life' },
  event: String,
  date: { type: Date, default: now },
  ...publish,
  order: { type: Number, default: 0 }
}, { timestamps: true });

export const Gallery = models.Gallery || model('Gallery', gallerySchema);

/* -------------------------- Prayer requests ------------------------- */
const prayerSchema = new Schema({
  name: { type: String, default: '' },
  email: { type: String, default: '', validate: (v) => !v || validator.isEmail(v) },
  request: { type: String, required: true, maxlength: 3000 },
  isPrivate: { type: Boolean, default: true },
  prayedFor: { type: Boolean, default: false },
  archived: { type: Boolean, default: false },
  status: { type: String, enum: ['new', 'in-prayer', 'completed'], default: 'new' },
  adminNote: String
}, { timestamps: true });

export const PrayerRequest = models.PrayerRequest || model('PrayerRequest', prayerSchema);

/* ------------------------------ Services ---------------------------- */
const serviceSchema = new Schema({
  name: { type: String, required: true },
  day: { type: String, required: true },
  time: { type: String, required: true },
  location: String,
  description: String,
  special: String,
  ...publish,
  order: { type: Number, default: 0 }
}, { timestamps: true });

export const Service = models.Service || model('Service', serviceSchema);

/* ---------------------------- Bible verses -------------------------- */
const verseSchema = new Schema({
  text: { type: String, required: true },
  reference: { type: String, required: true },
  category: { type: String, default: 'Encouragement' },
  daily: { type: Boolean, default: false },
  active: { type: Boolean, default: true },
  order: { type: Number, default: 0 }
}, { timestamps: true });

export const Verse = models.Verse || model('Verse', verseSchema);

/* ------------------------------- Pastors ---------------------------- */
const pastorSchema = new Schema({
  name: { type: String, required: true },
  role: { type: String, default: 'Pastor' },
  bio: String,
  image: String,
  email: String,
  phone: String,
  socials: { facebook: String, instagram: String, twitter: String },
  ...publish,
  order: { type: Number, default: 0 }
}, { timestamps: true });

export const Pastor = models.Pastor || model('Pastor', pastorSchema);

/* -------------------------------- Pages ----------------------------- */
const pageSchema = new Schema({
  title: { type: String, required: true },
  slug: slugOptions,
  content: String,
  template: { type: String, default: 'default' },
  showInMenu: { type: Boolean, default: false },
  menuOrder: { type: Number, default: 0 },
  seo: SEO,
  ...publish
}, { timestamps: true });

export const Page = models.Page || model('Page', pageSchema);

/* ---------------------------- Testimonials -------------------------- */
const testimonialSchema = new Schema({
  name: { type: String, required: true },
  role: String,
  quote: { type: String, required: true },
  image: String,
  ...publish,
  order: { type: Number, default: 0 }
}, { timestamps: true });

export const Testimonial = models.Testimonial || model('Testimonial', testimonialSchema);

/* -------------------------- Contact messages ------------------------ */
const messageSchema = new Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, validate: validator.isEmail },
  phone: String,
  subject: String,
  message: { type: String, required: true, maxlength: 5000 },
  read: { type: Boolean, default: false },
  archived: { type: Boolean, default: false },
  replied: { type: Boolean, default: false },
  replyBody: String
}, { timestamps: true });

export const Message = models.Message || model('Message', messageSchema);

/* -------------------------- Homepage sections ----------------------- */
const sectionSchema = new Schema({
  key: { type: String, required: true, unique: true },
  type: { type: String, required: true },
  title: String,
  description: String,
  image: String,
  background: String,
  textColor: String,
  layout: { type: String, default: 'default' },
  buttons: [{ label: String, href: String, variant: String }],
  settings: { type: Schema.Types.Mixed, default: {} },
  visible: { type: Boolean, default: true },
  order: { type: Number, default: 0 }
}, { timestamps: true });

export const Section = models.Section || model('Section', sectionSchema);

/* ----------------------------- Social links ------------------------- */
const socialSchema = new Schema({
  platform: { type: String, required: true },
  url: { type: String, required: true, validate: urlCheck },
  icon: String,
  enabled: { type: Boolean, default: true },
  order: { type: Number, default: 0 }
}, { timestamps: true });

export const SocialLink = models.SocialLink || model('SocialLink', socialSchema);

/* --------------------------- Notifications -------------------------- */
const notificationSchema = new Schema({
  type: String,
  title: { type: String, required: true },
  body: String,
  link: String,
  read: { type: Boolean, default: false }
}, { timestamps: true });

export const Notification = models.Notification || model('Notification', notificationSchema);

/* ------------------------------ Activities -------------------------- */
const activitySchema = new Schema({
  action: { type: String, required: true },
  entity: String,
  entityId: String,
  detail: String,
  user: { type: Schema.Types.ObjectId, ref: 'User' }
}, { timestamps: true });

export const Activity = models.Activity || model('Activity', activitySchema);

/* --------------------------- Media uploads -------------------------- */
const mediaSchema = new Schema({
  url: { type: String, required: true, unique: true },
  publicId: { type: String, required: true },
  provider: { type: String, enum: ['cloudinary', 'local'], required: true },
  resourceType: { type: String, default: 'image' },
  mime: String,
  bytes: Number,
  width: Number,
  height: Number,
  format: String,
  originalName: String,
  uploadedBy: { type: Schema.Types.ObjectId, ref: 'User' }
}, { timestamps: true });

mediaSchema.index({ createdAt: -1 });
mediaSchema.index({ publicId: 1, provider: 1 });

export const Media = models.Media || model('Media', mediaSchema);

/* ------------------------------ Members ----------------------------- */
const memberSchema = new Schema({
  name: { type: String, required: true, trim: true, maxlength: 120 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, validate: validator.isEmail },
  // Optional for Google-only accounts; password sign-in still requires a hash.
  password: { type: String, select: false },
  googleId: { type: String, default: '', index: true },
  authProvider: { type: String, enum: ['password', 'google'], default: 'password' },
  photo: { type: String, default: '' },
  // Account role. Members can never promote themselves to staff.
  role: { type: String, enum: ['member', 'volunteer', 'leader'], default: 'member' },
  termsAcceptedAt: Date,
  preferences: {
    // Active theme is stored as a full snapshot so presets need no database row.
    activeTheme: { type: Schema.Types.Mixed, default: null },
    savedThemes: [{ type: Schema.Types.ObjectId, ref: 'Theme' }],
    favouriteThemes: [{ type: Schema.Types.ObjectId, ref: 'Theme' }],
    recentThemes: [{ slug: String, name: String, appliedAt: Date }],
    introEnabled: { type: Boolean, default: true },
    // Website language (en, te, hi) synced from the language switcher.
    language: { type: String, enum: ['en', 'te', 'hi'], default: 'en' },
    // Digital Bible library.
    favouriteVerses: { type: [String], default: [] },
    readingHistory: [{ book: String, chapter: Number, verse: Number, at: Date }],
    readingProgress: { type: Schema.Types.Mixed, default: {} },
    // Songbook library.
    favouriteSongs: { type: [String], default: [] },
    recentSongs: [{ songId: String, at: Date }]
  },
  phone: { type: String, default: '', maxlength: 40 },
  address: { type: String, default: '', maxlength: 300 },
  birthday: Date,
  membershipNo: { type: String, unique: true, trim: true },
  qrToken: { type: String, unique: true, select: false },
  status: { type: String, enum: ['active', 'inactive'], default: 'active' },
  joinedAt: { type: Date, default: now },
  emergencyContact: { type: String, default: '', maxlength: 200 },
  notes: { type: String, default: '', maxlength: 2000 },
  readingProgress: [{ day: Number, completedAt: Date }],
  lastLogin: Date,
  resetToken: { type: String, select: false },
  resetExpires: { type: Date, select: false }
}, { timestamps: true });

export const Member = models.Member || model('Member', memberSchema);

/* ----------------------------- Attendance --------------------------- */
const attendanceSchema = new Schema({
  member: { type: Schema.Types.ObjectId, ref: 'Member', required: true },
  event: { type: Schema.Types.ObjectId, ref: 'Event' },
  eventName: { type: String, default: 'Church service' },
  method: { type: String, enum: ['manual', 'qr', 'self'], default: 'manual' },
  date: { type: Date, default: now },
  recordedBy: { type: Schema.Types.ObjectId, ref: 'User' }
}, { timestamps: true });
attendanceSchema.index({ member: 1, date: -1 });
attendanceSchema.index({ event: 1, date: -1 });

export const Attendance = models.Attendance || model('Attendance', attendanceSchema);

/* -------------------------- Event registrations --------------------- */
const registrationSchema = new Schema({
  member: { type: Schema.Types.ObjectId, ref: 'Member', required: true },
  event: { type: Schema.Types.ObjectId, ref: 'Event', required: true },
  status: { type: String, enum: ['registered', 'cancelled', 'attended'], default: 'registered' },
  guests: { type: Number, default: 0, min: 0, max: 20 }
}, { timestamps: true });
registrationSchema.index({ member: 1, event: 1 }, { unique: true });
registrationSchema.index({ event: 1, status: 1 });

export const Registration = models.Registration || model('Registration', registrationSchema);

/* ------------------------------ Donations --------------------------- */
const donationSchema = new Schema({
  donorName: { type: String, default: 'Anonymous', maxlength: 120 },
  email: { type: String, default: '', lowercase: true, trim: true, validate: (v) => !v || validator.isEmail(v) },
  phone: { type: String, default: '', maxlength: 40 },
  member: { type: Schema.Types.ObjectId, ref: 'Member' },
  amount: { type: Number, required: true, min: 1 },
  currency: { type: String, default: 'usd', lowercase: true, maxlength: 3 },
  purpose: { type: String, default: 'General fund', maxlength: 120 },
  method: { type: String, enum: ['card', 'bank', 'cash', 'other'], default: 'card' },
  reference: { type: String, required: true, unique: true },
  status: { type: String, enum: ['pending', 'verified', 'rejected'], default: 'pending' },
  provider: { type: String, default: '' },
  providerRef: { type: String, default: '' },
  receiptNo: { type: String, default: '' },
  anonymous: { type: Boolean, default: false },
  note: { type: String, default: '', maxlength: 1000 },
  verifiedAt: Date,
  verifiedBy: { type: Schema.Types.ObjectId, ref: 'User' }
}, { timestamps: true });
donationSchema.index({ status: 1, createdAt: -1 });
donationSchema.index({ member: 1, createdAt: -1 });

export const Donation = models.Donation || model('Donation', donationSchema);

/* ------------------------------ Volunteers -------------------------- */
const volunteerSchema = new Schema({
  name: { type: String, required: true, trim: true, maxlength: 120 },
  email: { type: String, default: '', lowercase: true, trim: true, validate: (v) => !v || validator.isEmail(v) },
  phone: { type: String, default: '', maxlength: 40 },
  ministry: { type: String, default: 'General' },
  availability: { type: String, default: '' },
  skills: { type: String, default: '' },
  status: { type: String, enum: ['new', 'active', 'paused'], default: 'new' },
  notes: { type: String, default: '' }
}, { timestamps: true });
volunteerSchema.index({ status: 1, createdAt: -1 });

export const Volunteer = models.Volunteer || model('Volunteer', volunteerSchema);

/* ---------------------------- Reading plan -------------------------- */
const readingPlanSchema = new Schema({
  day: { type: Number, required: true, unique: true, min: 1, max: 366 },
  title: { type: String, required: true, maxlength: 160 },
  passages: { type: String, required: true, maxlength: 300 },
  description: { type: String, default: '', maxlength: 1000 },
  published: { type: Boolean, default: true },
  order: { type: Number, default: 0 }
}, { timestamps: true });
readingPlanSchema.index({ published: 1, day: 1 });

export const ReadingPlan = models.ReadingPlan || model('ReadingPlan', readingPlanSchema);

/* --------------------- Digital Bible & integrations ------------------ */
const bibleTranslationSchema = new Schema({
  code: { type: String, required: true, unique: true }, // en, te, hi
  name: { type: String, required: true },
  language: { type: String, required: true },
  versionSlug: { type: String, required: true }, // Midvash version slug
  shortName: { type: String, default: '' },
  source: { type: String, default: 'Midvash Bible API' },
  sourceUrl: { type: String, default: 'https://api.midvash.com' },
  license: { type: String, default: '' },
  copyright: { type: String, default: '' },
  enabled: { type: Boolean, default: true },
  order: { type: Number, default: 0 }
}, { timestamps: true });
export const BibleTranslation = models.BibleTranslation || model('BibleTranslation', bibleTranslationSchema);

const bibleBookSchema = new Schema({
  slug: { type: String, required: true },
  bookId: { type: Number, default: 0 },
  name: { type: String, required: true },
  testament: { type: String, enum: ['old', 'new'], default: 'old' },
  category: { type: String, default: '' },
  chapters: { type: Number, required: true },
  order: { type: Number, default: 0 }
}, { timestamps: true });
bibleBookSchema.index({ slug: 1 }, { unique: true });
export const BibleBook = models.BibleBook || model('BibleBook', bibleBookSchema);

const bibleChapterSchema = new Schema({
  translation: { type: String, required: true }, // en, te, hi
  book: { type: String, required: true },
  chapter: { type: Number, required: true },
  verses: [{ number: Number, text: String }],
  reference: { type: String, default: '' },
  fetchedAt: { type: Date, default: now }
}, { timestamps: true });
bibleChapterSchema.index({ translation: 1, book: 1, chapter: 1 }, { unique: true });
export const BibleChapter = models.BibleChapter || model('BibleChapter', bibleChapterSchema);

const bibleVerseSchema = new Schema({
  translation: { type: String, required: true },
  book: { type: String, required: true },
  chapter: { type: Number, required: true },
  verse: { type: Number, required: true },
  text: { type: String, required: true }
}, { timestamps: true });
bibleVerseSchema.index({ translation: 1, book: 1, chapter: 1, verse: 1 }, { unique: true });
bibleVerseSchema.index({ translation: 1, text: 'text' });
export const BibleVerse = models.BibleVerse || model('BibleVerse', bibleVerseSchema);

const dailyVerseScheduleSchema = new Schema({
  // Date in the church timezone, formatted YYYY-MM-DD.
  dateKey: { type: String, required: true, unique: true },
  timezone: { type: String, default: 'Asia/Kolkata' },
  reference: {
    book: { type: String, required: true },
    chapter: { type: Number, required: true },
    verse: { type: Number, required: true }
  },
  displayReference: { type: String, default: '' },
  translations: {
    en: { text: String, reference: String },
    te: { text: String, reference: String },
    hi: { text: String, reference: String }
  },
  // Optional review note per language, written by an admin.
  note: { en: String, te: String, hi: String },
  background: { type: String, default: '' },
  featured: { type: Boolean, default: false },
  published: { type: Boolean, default: true },
  auto: { type: Boolean, default: false },
  createdBy: { type: Schema.Types.ObjectId, ref: 'User' }
}, { timestamps: true });
dailyVerseScheduleSchema.index({ published: 1, dateKey: 1 });
schemaIndexes(dailyVerseScheduleSchema);
function schemaIndexes(schema) { schema.index({ featured: 1, dateKey: -1 }); }
export const DailyVerseSchedule = models.DailyVerseSchedule || model('DailyVerseSchedule', dailyVerseScheduleSchema);

const posterBackgroundSchema = new Schema({
  title: { type: String, required: true, maxlength: 80 },
  category: {
    type: String,
    enum: ['nature', 'mountains', 'sunrise', 'clouds', 'cross', 'bible', 'worship', 'church', 'ocean', 'flowers', 'abstract', 'gradient', 'christmas', 'easter'],
    default: 'nature'
  },
  url: { type: String, required: true },
  publicId: { type: String, default: '' },
  custom: { type: Boolean, default: true },
  enabled: { type: Boolean, default: true },
  order: { type: Number, default: 0 },
  uploadedBy: { type: Schema.Types.ObjectId, ref: 'User' }
}, { timestamps: true });
posterBackgroundSchema.index({ enabled: 1, category: 1, order: 1 });
export const PosterBackground = models.PosterBackground || model('PosterBackground', posterBackgroundSchema);

const biblePosterDesignSchema = new Schema({
  owner: { type: Schema.Types.ObjectId, ref: 'Member', required: true, index: true },
  name: { type: String, required: true, maxlength: 80 },
  format: { type: String, enum: ['portrait', 'square', 'story', 'facebook', 'youtube', 'landscape', 'custom'], default: 'portrait' },
  data: { type: Schema.Types.Mixed, default: {} },
  thumbnail: { type: String, default: '' }
}, { timestamps: true });
biblePosterDesignSchema.index({ owner: 1, updatedAt: -1 });
export const BiblePosterDesign = models.BiblePosterDesign || model('BiblePosterDesign', biblePosterDesignSchema);

const youtubeVideoSchema = new Schema({
  videoId: { type: String, required: true, unique: true },
  title: { type: String, required: true },
  description: { type: String, default: '' },
  thumbnail: { type: String, default: '' },
  publishedAt: Date,
  url: { type: String, default: '' },
  channelId: { type: String, default: '' },
  category: {
    type: String,
    enum: ['sunday', 'worship', 'special', 'prayer', 'bible', 'live', 'other'],
    default: 'other'
  },
  categoryManual: { type: Boolean, default: false },
  duration: { type: String, default: '' },
  source: { type: String, enum: ['rss', 'api'], default: 'rss' },
  syncedAt: { type: Date, default: now }
}, { timestamps: true });
youtubeVideoSchema.index({ publishedAt: -1 });
youtubeVideoSchema.index({ category: 1, publishedAt: -1 });
export const YouTubeVideo = models.YouTubeVideo || model('YouTubeVideo', youtubeVideoSchema);

const songCategorySchema = new Schema({
  key: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  order: { type: Number, default: 0 }
}, { timestamps: true });
export const SongCategory = models.SongCategory || model('SongCategory', songCategorySchema);

const songSchema = new Schema({
  sourceId: { type: String, required: true, unique: true },
  number: { type: String, default: '' },
  title: { type: String, required: true },
  lyrics: { type: String, default: '' },
  language: { type: String, default: 'te' },
  category: { type: String, default: 'songs' },
  source: { type: String, default: 'import' },
  updatedAtSource: Date,
  active: { type: Boolean, default: true }
}, { timestamps: true });
// Search uses case-insensitive regex queries; no text index here because the
// collection has a `language` field (te/hi/en) that MongoDB would treat as a
// text-search language override.
songSchema.index({ title: 1 });
songSchema.index({ category: 1, language: 1, active: 1 });
export const Song = models.Song || model('Song', songSchema);

const integrationSettingSchema = new Schema({
  key: { type: String, required: true, unique: true },
  enabled: { type: Boolean, default: true },
  status: { type: String, enum: ['connected', 'not_configured', 'error', 'syncing'], default: 'not_configured' },
  externalId: { type: String, default: '' },
  handle: { type: String, default: '' },
  lastSyncAt: Date,
  lastSuccessAt: Date,
  lastError: { type: String, default: '' },
  details: { type: Schema.Types.Mixed, default: {} }
}, { timestamps: true });
export const IntegrationSetting = models.IntegrationSetting || model('IntegrationSetting', integrationSettingSchema);

const syncLogSchema = new Schema({
  integration: { type: String, required: true },
  action: { type: String, default: 'sync' },
  status: { type: String, enum: ['success', 'error', 'info'], default: 'info' },
  message: { type: String, default: '' },
  counts: { type: Schema.Types.Mixed, default: {} },
  startedAt: { type: Date, default: now },
  finishedAt: Date
}, { timestamps: true });
syncLogSchema.index({ integration: 1, createdAt: -1 });
syncLogSchema.index({ createdAt: -1 }, { expireAfterSeconds: 60 * 60 * 24 * 90 });
export const SyncLog = models.SyncLog || model('SyncLog', syncLogSchema);

/* ------------------------------ Indexes ----------------------------- */
// Query indexes for the public site and admin lists (unique slug/email/key
// indexes are already declared on the fields themselves).
eventSchema.index({ published: 1, startDate: 1 });
eventSchema.index({ category: 1, startDate: -1 });
sermonSchema.index({ published: 1, date: -1 });
sermonSchema.index({ category: 1 });
announcementSchema.index({ published: 1, pinned: -1, date: -1 });
ministrySchema.index({ published: 1, order: 1 });
gallerySchema.index({ published: 1, order: 1 });
gallerySchema.index({ album: 1, order: 1 });
albumSchema.index({ published: 1, order: 1 });
pageSchema.index({ published: 1, showInMenu: 1, menuOrder: 1 });
messageSchema.index({ read: 1, createdAt: -1 });
messageSchema.index({ archived: 1, createdAt: -1 });
prayerSchema.index({ archived: 1, status: 1, createdAt: -1 });
notificationSchema.index({ read: 1, createdAt: -1 });
sectionSchema.index({ visible: 1, order: 1 });
serviceSchema.index({ published: 1, order: 1 });
verseSchema.index({ active: 1, daily: -1, order: 1 });
pastorSchema.index({ published: 1, order: 1 });
testimonialSchema.index({ published: 1, order: 1 });
socialSchema.index({ enabled: 1, order: 1 });
themeSchema.index({ active: 1, order: 1 });
activitySchema.index({ createdAt: -1 });

memberSchema.index({ status: 1, createdAt: -1 });
memberSchema.index({ name: 'text', email: 'text' });

export const RESOURCE_MODELS = {
  events: Event, announcements: Announcement, sermons: Sermon, ministries: Ministry,
  albums: Album, gallery: Gallery, prayerRequests: PrayerRequest, services: Service,
  verses: Verse, pastors: Pastor, pages: Page, testimonials: Testimonial,
  messages: Message, sections: Section, themes: Theme, socialLinks: SocialLink,
  notifications: Notification, volunteers: Volunteer, readingPlans: ReadingPlan
};

export const MEMBER_ROLES = ['member', 'volunteer', 'leader'];
