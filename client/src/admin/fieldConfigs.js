import { SECTION_TYPES } from '../shared/constants.js';

const image = (name = 'image', label = 'Image') => ({ name, label, type: 'image' });
const bool = (name, label) => ({ name, label, type: 'boolean' });
const text = (name, label, required = false) => ({ name, label, type: 'text', required });
const area = (name, label) => ({ name, label, type: 'textarea' });
const date = (name, label, required = false) => ({ name, label, type: 'datetime-local', required });
const num = (name, label) => ({ name, label, type: 'number' });
const sel = (name, label, options) => ({ name, label, type: 'select', options });
const url = (name, label) => ({ name, label, type: 'url' });
const rich = (name = 'content', label = 'Content') => ({ name, label, type: 'rich' });
const json = (name, label) => ({ name, label, type: 'json' });
const published = bool('published', 'Published');

const CATEGORIES = ['General', 'Special Service', 'Fellowship', 'Outreach', 'Youth', 'Prayer', 'Worship', 'News', 'Programs'];
const VERSE_CATEGORIES = ['Encouragement', 'Comfort', 'Salvation', 'Strength', 'Peace', 'Love', 'Wisdom'];
const SERMON_CATEGORIES = ['Grace', 'Prayer', 'Hope', 'Worship', 'Salvation', 'Family', 'General'];
const GALLERY_CATEGORIES = ['Church Life', 'Events', 'Outreach', 'Youth', 'Worship', 'Other'];

export const RESOURCES = {
  events: {
    singular: 'Event', icon: 'CalendarDays', description: 'Manage upcoming and past church events.',
    filterField: 'category', filterOptions: CATEGORIES,
    fields: [text('title', 'Event title', true), text('slug', 'Slug'), area('description', 'Description'), image('poster', 'Event poster'), { name: 'images', label: 'Additional images', type: 'images' }, date('startDate', 'Start date & time', true), date('endDate', 'End date & time'), text('location', 'Location'), sel('category', 'Category', CATEGORIES), url('registrationLink', 'Registration link'), bool('featured', 'Featured event'), published, num('order', 'Display order')],
    table: [{ name: 'title', label: 'Event' }, { name: 'startDate', label: 'Date', type: 'date' }, { name: 'category', label: 'Category' }, { name: 'featured', label: 'Featured', type: 'bool' }, { name: 'published', label: 'Status', type: 'status' }],
    preview: (d) => `/events/${d.slug}`
  },
  announcements: {
    singular: 'Announcement', icon: 'Megaphone', description: 'News, prayer meetings and church activities.',
    filterField: 'category', filterOptions: CATEGORIES,
    fields: [text('title', 'Title', true), area('body', 'Body'), sel('category', 'Category', CATEGORIES), date('date', 'Date'), image('image', 'Image'), bool('pinned', 'Pinned'), published],
    table: [{ name: 'title', label: 'Title' }, { name: 'category', label: 'Category' }, { name: 'date', label: 'Date', type: 'date' }, { name: 'published', label: 'Status', type: 'status' }]
  },
  sermons: {
    singular: 'Sermon', icon: 'BookOpen', description: 'Manage messages, videos and audio.',
    filterField: 'category', filterOptions: SERMON_CATEGORIES,
    fields: [text('title', 'Sermon title', true), text('slug', 'Slug'), text('speaker', 'Speaker'), text('verse', 'Bible reference'), area('verseText', 'Verse text'), area('description', 'Description'), image('thumbnail', 'Thumbnail'), url('videoUrl', 'YouTube video link'), url('audioUrl', 'Audio file URL'), area('transcript', 'Transcript'), area('summary', 'AI summary'), sel('category', 'Category', SERMON_CATEGORIES), text('series', 'Series'), date('date', 'Sermon date'), text('duration', 'Duration'), bool('featured', 'Featured'), published, num('order', 'Display order')],
    table: [{ name: 'title', label: 'Sermon' }, { name: 'speaker', label: 'Speaker' }, { name: 'date', label: 'Date', type: 'date' }, { name: 'featured', label: 'Featured', type: 'bool' }, { name: 'published', label: 'Status', type: 'status' }],
    preview: (d) => `/sermons/${d.slug}`
  },
  ministries: {
    singular: 'Ministry', icon: 'Heart', description: 'Create unlimited ministry sections.',
    fields: [text('name', 'Ministry name', true), text('slug', 'Slug'), area('description', 'Description'), sel('icon', 'Icon', ['Heart', 'Sparkles', 'Users', 'Smile', 'Music', 'HandHeart', 'BookOpen', 'Globe', 'Cross']), image('image', 'Image'), text('leader', 'Leader'), text('meetingTime', 'Meeting time'), published, num('order', 'Display order')],
    table: [{ name: 'name', label: 'Ministry' }, { name: 'leader', label: 'Leader' }, { name: 'meetingTime', label: 'Meets' }, { name: 'published', label: 'Status', type: 'status' }]
  },
  albums: {
    singular: 'Album', icon: 'Image', description: 'Organise photos into albums.',
    fields: [text('title', 'Album title', true), text('slug', 'Slug'), area('description', 'Description'), image('cover', 'Cover image'), text('category', 'Category'), text('event', 'Event'), date('date', 'Date'), published, num('order', 'Display order')],
    table: [{ name: 'title', label: 'Album' }, { name: 'category', label: 'Category' }, { name: 'event', label: 'Event' }, { name: 'published', label: 'Status', type: 'status' }]
  },
  gallery: {
    singular: 'Gallery item', icon: 'Image', description: 'Photos and video links for your galleries.',
    filterField: 'type', filterOptions: ['photo', 'video'],
    fields: [text('title', 'Title', true), sel('type', 'Type', ['photo', 'video']), { ...image('url', 'Image / video URL'), required: true }, image('thumbnail', 'Video thumbnail'), sel('album', 'Album', []), text('category', 'Category'), text('event', 'Event'), date('date', 'Date'), bool('featured', 'Featured'), published, num('order', 'Display order')],
    table: [{ name: 'title', label: 'Item', type: 'thumb' }, { name: 'type', label: 'Type' }, { name: 'category', label: 'Category' }, { name: 'featured', label: 'Featured', type: 'bool' }, { name: 'published', label: 'Status', type: 'status' }]
  },
  services: {
    singular: 'Service', icon: 'Calendar', description: 'Manage weekly service schedules.',
    fields: [text('name', 'Service name', true), { ...sel('day', 'Day', ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']), required: true }, text('time', 'Time', true), text('location', 'Location'), area('description', 'Description'), text('special', 'Special information'), published, num('order', 'Display order')],
    table: [{ name: 'name', label: 'Service' }, { name: 'day', label: 'Day' }, { name: 'time', label: 'Time' }, { name: 'location', label: 'Location' }, { name: 'published', label: 'Status', type: 'status' }]
  },
  verses: {
    singular: 'Bible verse', icon: 'BookOpen', description: 'Verses for the website and daily verse rotation.',
    fields: [area('text', 'Verse text', true), text('reference', 'Reference', true), sel('category', 'Category', VERSE_CATEGORIES), bool('daily', 'Use as daily verse'), bool('active', 'Active'), num('order', 'Display order')],
    table: [{ name: 'text', label: 'Verse' }, { name: 'reference', label: 'Reference' }, { name: 'daily', label: 'Daily', type: 'bool' }, { name: 'active', label: 'Status', type: 'status', statusKey: 'active', labels: ['Active', 'Inactive'] }]
  },
  pastors: {
    singular: 'Pastor', icon: 'User', description: 'Introduce your leadership team.',
    fields: [text('name', 'Name', true), text('role', 'Role'), area('bio', 'Biography'), image('image', 'Photo'), text('email', 'Email'), text('phone', 'Phone'), json('socials', 'Social links (JSON)'), published, num('order', 'Display order')],
    table: [{ name: 'name', label: 'Name', type: 'thumb', thumbKey: 'image' }, { name: 'role', label: 'Role' }, { name: 'email', label: 'Email' }, { name: 'published', label: 'Status', type: 'status' }]
  },
  pages: {
    singular: 'Page', icon: 'FileText', description: 'Custom pages with rich content.',
    fields: [text('title', 'Title', true), text('slug', 'Slug'), rich('content', 'Page content'), bool('showInMenu', 'Show in navigation'), num('menuOrder', 'Menu order'), json('seo', 'SEO settings (JSON)'), published],
    table: [{ name: 'title', label: 'Page' }, { name: 'slug', label: 'Slug' }, { name: 'showInMenu', label: 'In menu', type: 'bool' }, { name: 'published', label: 'Status', type: 'status' }],
    preview: (d) => `/pages/${d.slug}`
  },
  testimonials: {
    singular: 'Testimonial', icon: 'Quote', description: 'Stories of God’s goodness.',
    fields: [text('name', 'Name', true), text('role', 'Role'), area('quote', 'Quote', true), image('image', 'Photo'), published, num('order', 'Display order')],
    table: [{ name: 'name', label: 'Name' }, { name: 'quote', label: 'Quote' }, { name: 'published', label: 'Status', type: 'status' }]
  },
  prayerRequests: {
    singular: 'Prayer request', icon: 'Heart', description: 'Private submissions from visitors. Never shown publicly.',
    filterField: 'status', filterOptions: ['new', 'in-prayer', 'completed'],
    fields: [text('name', 'Name'), text('email', 'Email'), area('request', 'Prayer request', true), sel('status', 'Status', ['new', 'in-prayer', 'completed']), bool('isPrivate', 'Private'), bool('prayedFor', 'Prayed for'), bool('archived', 'Archived'), area('adminNote', 'Admin note')],
    table: [{ name: 'name', label: 'Name' }, { name: 'request', label: 'Request' }, { name: 'status', label: 'Status' }, { name: 'createdAt', label: 'Received', type: 'date' }],
    noAdd: false
  },
  messages: {
    singular: 'Contact message', icon: 'Mail', description: 'Messages sent through the contact forms.',
    fields: [text('name', 'Name', true), text('email', 'Email', true), text('phone', 'Phone'), text('subject', 'Subject'), area('message', 'Message', true), bool('read', 'Read'), bool('archived', 'Archived'), bool('replied', 'Replied'), area('replyBody', 'Reply')],
    table: [{ name: 'name', label: 'Sender' }, { name: 'subject', label: 'Subject' }, { name: 'message', label: 'Message' }, { name: 'read', label: 'Read', type: 'bool' }, { name: 'createdAt', label: 'Received', type: 'date' }],
    reply: true
  },
  sections: {
    singular: 'Homepage section', icon: 'Layers', description: 'Build your homepage from sections. Drag to reorder in Homepage Builder.',
    fields: [text('key', 'Section key'), sel('type', 'Section type', SECTION_TYPES), text('title', 'Heading'), area('description', 'Description'), image('image', 'Image'), text('background', 'Background colour / image'), text('textColor', 'Text colour'), text('layout', 'Layout'), json('buttons', 'Buttons (JSON array)'), json('settings', 'Extra settings (JSON)'), bool('visible', 'Visible')],
    table: [{ name: 'title', label: 'Section' }, { name: 'type', label: 'Type' }, { name: 'layout', label: 'Layout' }, { name: 'visible', label: 'Status', type: 'status', statusKey: 'visible', labels: ['Visible', 'Hidden'] }]
  },
  socialLinks: {
    singular: 'Social link', icon: 'Share2', description: 'Links shown in the website footer.',
    fields: [text('platform', 'Platform', true), url('url', 'URL', true), text('icon', 'Icon name'), bool('enabled', 'Enabled'), num('order', 'Display order')],
    table: [{ name: 'platform', label: 'Platform' }, { name: 'url', label: 'URL' }, { name: 'enabled', label: 'Status', type: 'status', statusKey: 'enabled', labels: ['Enabled', 'Disabled'] }]
  },
  themes: {
    singular: 'Theme', icon: 'Palette', description: 'Manage theme presets and custom themes.',
    fields: [text('name', 'Theme name', true), text('slug', 'Slug'), area('description', 'Description'), json('colors', 'Colours (JSON)'), json('fonts', 'Fonts (JSON)'), json('style', 'Style (JSON)'), num('order', 'Order')],
    table: [{ name: 'name', label: 'Theme' }, { name: 'description', label: 'Description' }, { name: 'active', label: 'Active', type: 'bool' }, { name: 'custom', label: 'Type' }]
  },
  notifications: {
    singular: 'Notification', icon: 'Bell', description: 'Dashboard notifications.',
    fields: [text('title', 'Title', true), area('body', 'Body'), text('link', 'Link'), bool('read', 'Read')],
    table: [{ name: 'title', label: 'Notification' }, { name: 'body', label: 'Details' }, { name: 'read', label: 'Read', type: 'bool' }, { name: 'createdAt', label: 'When', type: 'date' }]
  },
  readingPlans: {
    singular: 'Reading day', icon: 'BookOpen', description: 'Bible reading plan days shown on the public Reading Plan page.',
    fields: [num('day', 'Day number'), text('title', 'Title', true), text('passages', 'Passages', true), area('description', 'Short description'), bool('published', 'Published'), num('order', 'Order')],
    table: [{ name: 'day', label: 'Day' }, { name: 'title', label: 'Title' }, { name: 'passages', label: 'Passages' }, { name: 'published', label: 'Status', type: 'status' }]
  },
  volunteers: {
    singular: 'Volunteer', icon: 'HandHeart', description: 'People who serve in ministries and events.',
    filterField: 'status', filterOptions: ['new', 'active', 'paused'],
    fields: [text('name', 'Name', true), text('email', 'Email'), text('phone', 'Phone'), text('ministry', 'Ministry'), text('availability', 'Availability'), text('skills', 'Skills'), sel('status', 'Status', ['new', 'active', 'paused']), area('notes', 'Notes')],
    table: [{ name: 'name', label: 'Name' }, { name: 'ministry', label: 'Ministry' }, { name: 'availability', label: 'Availability' }, { name: 'status', label: 'Status' }, { name: 'createdAt', label: 'Added', type: 'date' }]
  }
};

export const RESOURCE_ICONS = RESOURCES;
