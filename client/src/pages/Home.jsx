import DailyVerseSection from '../components/DailyVerseSection';
import SectionRenderer from '../components/SectionRenderer';
import { useSite } from '../context/SiteContext';

const DEFAULT_HOME_SECTIONS = [
  {
    _id: 'default-hero',
    key: 'hero',
    type: 'hero',
    title: 'Maranatha Prayer House',
    subtitle: 'Faith, Hope & Love',
    description: 'A place to belong, believe and become. Join us in worship, prayer, and community as we grow together in Christ.',
    visible: true,
    buttons: [
      { label: 'Join Us', href: '#services', variant: 'primary' },
      { label: 'Watch Messages', href: '/sermons', variant: 'outline' },
      { label: 'Give Online', href: '/donations', variant: 'ghost' }
    ]
  },
  {
    _id: 'default-about',
    key: 'about',
    type: 'about',
    title: 'Welcome to Maranatha Prayer House',
    description: 'Maranatha Prayer House is a Christ-centered community built on prayer, worship, and the Word of God. We exist to help people know Jesus, grow in faith, and serve with love.',
    visible: true,
    buttons: [{ label: 'Learn More', href: '/about', variant: 'primary' }]
  },
  {
    _id: 'default-services',
    key: 'services',
    type: 'services',
    title: 'Church Services',
    description: 'Join us for worship, prayer, and fellowship.',
    visible: true
  },
  {
    _id: 'default-ministries',
    key: 'ministries',
    type: 'ministries',
    title: 'Ministries',
    description: 'There is a place for every person and every family to grow and serve.',
    visible: true
  },
  {
    _id: 'default-events',
    key: 'events',
    type: 'events',
    title: 'Upcoming Events',
    description: 'Gather, celebrate, and grow with our church family.',
    visible: true
  },
  {
    _id: 'default-sermons',
    key: 'sermons',
    type: 'sermons',
    title: 'Latest Messages',
    description: 'Watch the latest messages and worship moments from Maranatha Prayer House.',
    visible: true
  },
  {
    _id: 'default-digital-bible',
    key: 'digital-bible',
    type: 'cta',
    title: 'Digital Bible',
    description: 'Read Scripture, explore the Word, and grow in faith with the Digital Bible.',
    visible: true,
    buttons: [
      { label: 'Open Digital Bible', href: '/digital-bible', variant: 'primary' },
      { label: 'Daily Verse', href: '/#daily-verse', variant: 'outline' }
    ]
  },
  {
    _id: 'default-songbook',
    key: 'songbook',
    type: 'cta',
    title: 'MPH Digital Songbook',
    description: 'Worship with our collection of songs and praise.',
    visible: true,
    buttons: [{ label: 'Open Songbook', href: '/songs', variant: 'primary' }]
  },
  {
    _id: 'default-gallery',
    key: 'gallery',
    type: 'gallery',
    title: 'Gallery',
    description: 'Moments of worship, fellowship, and community life.',
    visible: true
  },
  {
    _id: 'default-prayer',
    key: 'prayer',
    type: 'prayer',
    title: 'Prayer Requests',
    description: 'How can we pray for you? Share your request and our church will stand with you in prayer.',
    visible: true
  },
  {
    _id: 'default-contact',
    key: 'contact',
    type: 'contact',
    title: 'Contact Us',
    description: 'We would love to hear from you. Visit, call, or send us a message.',
    visible: true
  }
];

export default function Home() {
  const { sections, loading } = useSite();
  if (loading) return <div className="flex min-h-screen items-center justify-center bg-canvas"><div className="skeleton h-10 w-64" /></div>;
  const visible = (sections || []).filter((s) => s?.visible !== false && s?.type !== 'testimonials');
  const source = visible.length ? visible : DEFAULT_HOME_SECTIONS;
  const hero = source.find((s) => s.type === 'hero') || source[0];
  const rest = source.filter((s) => s !== hero);
  return (
    <>
      <SectionRenderer sections={[hero]} />
      <DailyVerseSection />
      <SectionRenderer sections={rest} />
    </>
  );
}
