export const THEME_PRESETS = [
  {
    name: 'Heavenly Light', slug: 'heavenly-light', description: 'White, gold and soft beige',
    preset: true,
    colors: { primary: '#8a6508', secondary: '#f5efe1', accent: '#a67c00', background: '#fffdf8', surface: '#ffffff', text: '#2c2a26', muted: '#6f6a60', button: '#8a6508' },
    fonts: { heading: 'Cormorant Garamond', body: 'Inter' },
    style: { header: 'floating', footer: 'classic', card: 'elevated', radius: 18, hero: 'fullscreen', navbar: 'glass', animation: 'smooth', mode: 'light' }
  },
  {
    name: 'Royal Worship', slug: 'royal-worship', description: 'Deep purple and gold',
    preset: true,
    colors: { primary: '#6d28d9', secondary: '#f3e8ff', accent: '#eab308', background: '#1c1029', surface: '#2a1b3d', text: '#faf5ff', muted: '#c4b5fd', button: '#eab308' },
    fonts: { heading: 'Playfair Display', body: 'Inter' },
    style: { header: 'floating', footer: 'classic', card: 'glass', radius: 22, hero: 'fullscreen', navbar: 'glass', animation: 'smooth', mode: 'dark' }
  },
  {
    name: 'Modern Faith', slug: 'modern-faith', description: 'Minimal black, white and grey',
    preset: true,
    colors: { primary: '#171717', secondary: '#f5f5f5', accent: '#737373', background: '#ffffff', surface: '#fafafa', text: '#171717', muted: '#737373', button: '#171717' },
    fonts: { heading: 'DM Sans', body: 'DM Sans' },
    style: { header: 'solid', footer: 'minimal', card: 'flat', radius: 6, hero: 'split', navbar: 'solid', animation: 'minimal', mode: 'light' }
  },
  {
    name: 'Olive Grace', slug: 'olive-grace', description: 'Olive green, cream and earthy tones',
    preset: true,
    colors: { primary: '#4d5d3a', secondary: '#e8e2d0', accent: '#a67c52', background: '#faf7ef', surface: '#ffffff', text: '#2f3527', muted: '#6a705d', button: '#4d5d3a' },
    fonts: { heading: 'Lora', body: 'Source Sans 3' },
    style: { header: 'floating', footer: 'classic', card: 'elevated', radius: 14, hero: 'fullscreen', navbar: 'glass', animation: 'smooth', mode: 'light' }
  },
  {
    name: 'Heavenly Blue', slug: 'heavenly-blue', description: 'Sky blue, white and soft blue',
    preset: true,
    colors: { primary: '#2563eb', secondary: '#dbeafe', accent: '#38bdf8', background: '#f8fbff', surface: '#ffffff', text: '#172554', muted: '#64748b', button: '#2563eb' },
    fonts: { heading: 'Montserrat', body: 'Inter' },
    style: { header: 'floating', footer: 'classic', card: 'elevated', radius: 18, hero: 'fullscreen', navbar: 'glass', animation: 'smooth', mode: 'light' }
  },
  {
    name: 'Sacred Burgundy', slug: 'sacred-burgundy', description: 'Burgundy, cream and gold',
    preset: true,
    colors: { primary: '#7f1d3a', secondary: '#fdf6e3', accent: '#d4af37', background: '#fffaf0', surface: '#ffffff', text: '#3b1d27', muted: '#7c5a63', button: '#7f1d3a' },
    fonts: { heading: 'Playfair Display', body: 'Lato' },
    style: { header: 'floating', footer: 'classic', card: 'elevated', radius: 20, hero: 'fullscreen', navbar: 'glass', animation: 'smooth', mode: 'light' }
  },
  {
    name: 'Midnight Prayer', slug: 'midnight-prayer', description: 'Dark background with glowing accents',
    preset: true,
    colors: { primary: '#818cf8', secondary: '#1e1b4b', accent: '#22d3ee', background: '#0b1020', surface: '#151d33', text: '#e2e8f0', muted: '#94a3b8', button: '#6366f1' },
    fonts: { heading: 'Cinzel', body: 'Inter' },
    style: { header: 'floating', footer: 'classic', card: 'glass', radius: 24, hero: 'fullscreen', navbar: 'glass', animation: 'cinematic', mode: 'dark' }
  },
  {
    name: 'Sunrise Faith', slug: 'sunrise-faith', description: 'Warm orange, golden and light gradients',
    preset: true,
    colors: { primary: '#ea580c', secondary: '#ffedd5', accent: '#f59e0b', background: '#fffaf3', surface: '#ffffff', text: '#431407', muted: '#9a3412', button: '#ea580c' },
    fonts: { heading: 'Cormorant Garamond', body: 'Nunito Sans' },
    style: { header: 'floating', footer: 'classic', card: 'elevated', radius: 22, hero: 'fullscreen', navbar: 'glass', animation: 'smooth', mode: 'light' }
  }
];

export const SECTION_TYPES = [
  'hero', 'about', 'events', 'sermons', 'gallery', 'ministries', 'bibleVerse',
  'testimonials', 'pastors', 'cta', 'customText', 'image', 'video', 'contact', 'services', 'announcements'
];

export const RESOURCE_LABELS = {
  events: 'Events', announcements: 'Announcements', sermons: 'Sermons', ministries: 'Ministries',
  albums: 'Albums', gallery: 'Gallery', prayerRequests: 'Prayer Requests', services: 'Service Schedules',
  verses: 'Bible Verses', pastors: 'Pastors', pages: 'Pages', testimonials: 'Testimonials',
  messages: 'Contact Messages', sections: 'Homepage Sections', themes: 'Themes', users: 'Users', socialLinks: 'Social Links',
  members: 'Members', attendance: 'Attendance', donations: 'Donations', registrations: 'Event Registrations',
  volunteers: 'Volunteers'
};
