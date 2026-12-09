import 'dotenv/config';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { connectDB, closeDB } from '../src/db.js';
import {
  User, Settings, Theme, Event, Announcement, Sermon, Ministry, Album, Gallery,
  PrayerRequest, Service, Verse, Pastor, Page, Testimonial, Message, Section,
  SocialLink, Notification, Activity, Volunteer, ReadingPlan, SplashScreen
} from '../src/models/index.js';
import { THEME_PRESETS } from '../src/constants.js';

const img = (id, w = 1400) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&q=80`;
const IMG = {
  hero: img('photo-1478147427282-58a87a120781', 1920),
  interior: img('photo-1438032005730-c779502df39b'),
  worship: img('photo-1511632765486-a01980e01a18'),
  crowd: img('photo-1478147427282-58a87a120781'),
  prayer: img('photo-1511632765486-a01980e01a18'),
  bible: img('photo-1438032005730-c779502df39b'),
  community: img('photo-1445445290350-18a3b86c2e5d'),
  youth: img('photo-1535859119010-c2a5b0a0e5f9')
};

const daysFromNow = (n, hour = 10) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  d.setHours(hour, 0, 0, 0);
  return d;
};

async function main() {
  await connectDB();
  const production = process.env.NODE_ENV === 'production';
  const force = process.env.FORCE_SEED === '1' || process.argv.includes('--force');
  if (production && process.env.ALLOW_PROD_SEED !== '1') {
    console.error('[seed] refusing to modify a production database. Set ALLOW_PROD_SEED=1 to confirm.');
    await closeDB();
    process.exit(1);
  }
  if (!force && await Event.countDocuments()) {
    console.log('[seed] database already has content — skipping (use --force to replace)');
    await closeDB();
    return;
  }
  if (production && (!process.env.ADMIN_EMAIL || !process.env.ADMIN_PASSWORD || process.env.ADMIN_PASSWORD === 'ChangeMe123!')) {
    console.error('[seed] production seeding requires ADMIN_EMAIL and a non-default ADMIN_PASSWORD.');
    await closeDB();
    process.exit(1);
  }

  await Promise.all([
    User.deleteMany({}), Settings.deleteMany({}), Theme.deleteMany({}), Event.deleteMany({}),
    Announcement.deleteMany({}), Sermon.deleteMany({}), Ministry.deleteMany({}), Album.deleteMany({}),
    Gallery.deleteMany({}), PrayerRequest.deleteMany({}), Service.deleteMany({}), Verse.deleteMany({}),
    Pastor.deleteMany({}), Page.deleteMany({}), Testimonial.deleteMany({}), Message.deleteMany({}),
    Section.deleteMany({}), SocialLink.deleteMany({}), Notification.deleteMany({}), Activity.deleteMany({}),
    Volunteer.deleteMany({}), ReadingPlan.deleteMany({})
  ]);

  const users = [{
    name: 'Admin', email: (process.env.ADMIN_EMAIL || 'admin@gracecommunity.org').toLowerCase(),
    password: await bcrypt.hash(process.env.ADMIN_PASSWORD || 'ChangeMe123!', 12), role: 'admin', active: true
  }];
  if (!production) {
    users.push({
      name: 'Church Editor', email: 'editor@gracecommunity.org',
      password: await bcrypt.hash('Editor123!', 12), role: 'editor', active: true
    });
  }
  const [admin] = await User.create(users);

  await Settings.create({
    key: 'site',
    churchName: 'Maranatha Prayer House',
    tagline: 'A place to belong, believe and become',
    siteTitle: 'Maranatha Prayer House | Faith, Hope & Love',
    description: 'Join Maranatha Prayer House — a welcoming, spirit-filled community growing together in faith, hope and love.',
    logo: '', favicon: '', heroImage: IMG.hero, heroVideo: '',
    introBackground: IMG.interior, introEnabled: true,
    introText: 'Maranatha Prayer House', introSubtext: 'Welcome to a place of grace and belonging', introDuration: 4200,
    languages: { enabled: ['en', 'te', 'hi'], default: 'en' },
    address: '1427 Riverside Avenue, Springfield, IL 62704',
    phone: '+1 (217) 555-0147', email: 'hello@gracecommunity.org',
    mapsUrl: 'https://www.google.com/maps/search/?api=1&query=1427+Riverside+Avenue+Springfield+IL',
    serviceTimes: 'Sundays 9:00 AM & 11:00 AM • Wednesdays 7:00 PM',
    givingEnabled: true,
    givingNote: 'Your generosity supports worship, outreach and care in our city.',
    givingBankDetails: 'Maranatha Prayer House\nAccount: 000123456789\nRouting: 021000021\nReference: use the donation reference',
    seo: { metaTitle: 'Maranatha Prayer House', metaDescription: 'A welcoming church community in Springfield, IL. Join us for worship, growth and belonging.', keywords: 'church, worship, sermons, Springfield, faith, community' },
    homepage: {
      welcomeTitle: 'A family of faith, growing together',
      welcomeText: 'We are a community of believers following Jesus Christ, committed to loving God, loving people and making a difference in our world. Everyone is welcome here.',
      verseText: 'For I know the plans I have for you, declares the Lord, plans to prosper you and not to harm you, plans to give you hope and a future.',
      verseReference: 'Jeremiah 29:11'
    }
  });

  await Theme.insertMany(THEME_PRESETS.map((t, i) => ({ ...t, active: i === 0, custom: false, preset: true, order: i })));

  await SplashScreen.findOneAndUpdate(
    { key: 'site' },
    {
      $setOnInsert: {
        key: 'site',
        enabled: true,
        mediaUrl: '',
        mediaType: 'none',
        title: 'Maranatha Prayer House',
        subtitle: 'A place to belong, believe and become',
        durationMs: 4200,
        skippable: true,
        showOncePerSession: true,
        allowReplay: true
      }
    },
    { upsert: true }
  );

  await SocialLink.insertMany([
    { platform: 'Facebook', url: 'https://facebook.com', icon: 'Facebook', enabled: true, order: 0 },
    { platform: 'Instagram', url: 'https://instagram.com', icon: 'Instagram', enabled: true, order: 1 },
    { platform: 'YouTube', url: 'https://youtube.com', icon: 'Youtube', enabled: true, order: 2 },
    { platform: 'WhatsApp', url: 'https://wa.me/12175550147', icon: 'MessageCircle', enabled: true, order: 3 }
  ]);

  await Promise.all([
    Service.insertMany([
      { name: 'Sunday Morning Worship', day: 'Sunday', time: '9:00 AM & 11:00 AM', location: 'Main Sanctuary', description: 'Join us for uplifting worship, biblical teaching and community.', special: 'Children’s church available during both services', order: 0 },
      { name: 'Wednesday Midweek Prayer', day: 'Wednesday', time: '7:00 PM', location: 'Prayer Chapel', description: 'A quiet time of prayer, worship and reflection.', order: 1 },
      { name: 'Friday Youth Gathering', day: 'Friday', time: '6:30 PM', location: 'Youth Hall', description: 'For students in grades 6–12.', order: 2 }
    ]),
    Verse.insertMany([
      { text: 'The Lord is my shepherd; I shall not want.', reference: 'Psalm 23:1', category: 'Comfort', daily: true, order: 0 },
      { text: 'For God so loved the world, that he gave his only begotten Son.', reference: 'John 3:16', category: 'Salvation', daily: false, order: 1 },
      { text: 'I can do all things through Christ which strengtheneth me.', reference: 'Philippians 4:13', category: 'Strength', daily: false, order: 2 },
      { text: 'Cast all your anxiety on him because he cares for you.', reference: '1 Peter 5:7', category: 'Peace', daily: false, order: 3 }
    ]),
    Pastor.insertMany([
      { name: 'Pastor Daniel Matthews', role: 'Senior Pastor', bio: 'Pastor Daniel has served in ministry for over 18 years with a passion for biblical teaching, authentic community and seeing lives transformed by the gospel.', image: img('photo-1560250097-0b93528c311a', 800), email: 'pastor@gracecommunity.org', order: 0 },
      { name: 'Pastor Ruth Matthews', role: 'Associate Pastor', bio: 'Ruth leads our worship and women’s ministries, bringing a heart for prayer, discipleship and compassionate care.', image: img('photo-1580489944761-15a19d654956', 800), email: 'ruth@gracecommunity.org', order: 1 }
    ])
  ]);

  await Promise.all([
    Ministry.insertMany([
      { name: 'Youth Ministry', slug: 'youth-ministry', description: 'A vibrant community for teens to grow in faith, friendship and purpose.', icon: 'Sparkles', image: IMG.youth, leader: 'Josh Carter', meetingTime: 'Fridays, 6:30 PM', order: 0 },
      { name: 'Women’s Ministry', slug: 'womens-ministry', description: 'Encouraging women to walk together in faith, prayer and lifelong friendship.', icon: 'Heart', image: IMG.community, leader: 'Ruth Matthews', meetingTime: 'Tuesdays, 10:00 AM', order: 1 },
      { name: 'Men’s Ministry', slug: 'mens-ministry', description: 'Building godly character, accountability and brotherhood.', icon: 'Users', image: img('photo-1521737711867-e3b97375f902'), leader: 'Mark Ellis', meetingTime: 'Saturdays, 8:00 AM', order: 2 },
      { name: 'Children’s Ministry', slug: 'childrens-ministry', description: 'Safe, joyful and Christ-centred learning for little ones.', icon: 'Smile', image: IMG.prayer, leader: 'Sarah Kim', meetingTime: 'Sundays, 9:00 AM', order: 3 },
      { name: 'Worship Ministry', slug: 'worship-ministry', description: 'Leading our congregation into the presence of God through music and praise.', icon: 'Music', image: IMG.worship, leader: 'David Cole', meetingTime: 'Thursdays, 7:00 PM', order: 4 },
      { name: 'Prayer Ministry', slug: 'prayer-ministry', description: 'A dedicated team interceding for our church, community and world.', icon: 'Pray', image: IMG.bible, leader: 'Anna Brooks', meetingTime: 'Wednesdays, 7:00 PM', order: 5 },
      { name: 'Outreach Ministry', slug: 'outreach-ministry', description: 'Serving our neighbourhood with practical help and the love of Christ.', icon: 'HandHeart', image: IMG.crowd, leader: 'Michael Reed', meetingTime: 'Monthly', order: 6 }
    ])
  ]);

  const [event1, event2, event3, event4] = await Event.insertMany([
    { title: 'Easter Sunday Celebration', slug: 'easter-sunday-celebration', description: 'Celebrate the resurrection of Jesus with worship, music, and a powerful message for the whole family.', poster: IMG.worship, images: [IMG.hero, IMG.crowd], startDate: daysFromNow(12, 9), endDate: daysFromNow(12, 13), location: 'Main Sanctuary', category: 'Special Service', registrationLink: '', featured: true, published: true },
    { title: 'Family BBQ & Fellowship', slug: 'family-bbq-fellowship', description: 'Bring the whole family for food, games and great company in the church gardens.', poster: IMG.community, images: [IMG.community], startDate: daysFromNow(24, 16), endDate: daysFromNow(24, 20), location: 'Church Gardens', category: 'Fellowship', registrationLink: 'https://forms.gle', published: true },
    { title: 'Community Outreach Day', slug: 'community-outreach-day', description: 'Join our teams as we serve local families with groceries, prayer and encouragement.', poster: IMG.crowd, startDate: daysFromNow(35, 8), endDate: daysFromNow(35, 14), location: 'Riverside Park', category: 'Outreach', featured: true, published: true },
    { title: 'Youth Summer Camp', slug: 'youth-summer-camp', description: 'A life-changing week of worship, teaching, adventure and friendship for students.', poster: IMG.youth, startDate: daysFromNow(52, 9), endDate: daysFromNow(57, 17), location: 'Camp Grace', category: 'Youth', registrationLink: 'https://forms.gle', published: true }
  ]);

  const [album1, album2] = await Album.insertMany([
    { title: 'Easter 2025', slug: 'easter-2025', description: 'Moments from our Easter celebration.', cover: IMG.worship, category: 'Events', event: 'Easter Sunday', order: 0 },
    { title: 'Church Life', slug: 'church-life', description: 'Everyday moments of life together.', cover: IMG.community, category: 'Church Life', order: 1 }
  ]);

  await Gallery.insertMany([
    { title: 'Worship Moments', type: 'photo', url: IMG.worship, album: album1._id, category: 'Events', event: 'Easter Sunday', featured: true, order: 0 },
    { title: 'Congregation', type: 'photo', url: IMG.crowd, album: album1._id, category: 'Events', event: 'Easter Sunday', order: 1 },
    { title: 'Sanctuary', type: 'photo', url: IMG.interior, album: album2._id, category: 'Church Life', order: 2 },
    { title: 'Prayer Gathering', type: 'photo', url: IMG.prayer, album: album2._id, category: 'Church Life', order: 3 },
    { title: 'Community Outreach', type: 'photo', url: IMG.community, album: album2._id, category: 'Outreach', featured: true, order: 4 },
    { title: 'Youth Group', type: 'photo', url: IMG.youth, album: album2._id, category: 'Youth', order: 5 }
  ]);

  await Sermon.insertMany([
    { title: 'Walking in Grace', slug: 'walking-in-grace', speaker: 'Pastor Daniel Matthews', verse: 'Ephesians 2:8', verseText: 'For by grace you have been saved through faith.', description: 'An encouraging message about the unmerited favour of God and how it transforms everyday life.', thumbnail: IMG.hero, videoUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', category: 'Grace', series: 'Foundations of Faith', date: daysFromNow(-7), duration: '38 min', featured: true },
    { title: 'The Power of Prayer', slug: 'the-power-of-prayer', speaker: 'Pastor Ruth Matthews', verse: 'Philippians 4:6', verseText: 'Do not be anxious about anything, but in everything, by prayer and supplication...', description: 'Discover how prayer anchors our hearts in times of uncertainty.', thumbnail: IMG.prayer, videoUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', category: 'Prayer', date: daysFromNow(-14), duration: '42 min', featured: true },
    { title: 'Hope for Tomorrow', slug: 'hope-for-tomorrow', speaker: 'Pastor Daniel Matthews', verse: 'Jeremiah 29:11', description: 'God’s promises remain sure even when circumstances change.', thumbnail: IMG.bible, category: 'Hope', series: 'Foundations of Faith', date: daysFromNow(-21), duration: '35 min' },
    { title: 'A Heart of Worship', slug: 'a-heart-of-worship', speaker: 'David Cole', verse: 'Psalm 95:6', description: 'What it means to worship God in spirit and in truth.', thumbnail: IMG.worship, videoUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', category: 'Worship', date: daysFromNow(-28), duration: '31 min' }
  ]);

  await Announcement.insertMany([
    { title: 'Weekly Prayer Meeting', body: 'Join us every Wednesday at 7:00 PM in the Prayer Chapel as we lift up our church, families and community.', category: 'Prayer', date: daysFromNow(-1), pinned: true },
    { title: 'New Believers Class', body: 'Our next new believers class begins this Sunday at 10:00 AM in Room 204. All are welcome.', category: 'Programs', date: daysFromNow(-3) },
    { title: 'Volunteers Needed', body: 'We are looking for volunteers to help with our upcoming community outreach. Sign up after the service.', category: 'Outreach', date: daysFromNow(-5) },
    { title: 'Church Office Hours', body: 'The church office is open Monday–Friday, 9:00 AM to 5:00 PM.', category: 'News', date: daysFromNow(-8) }
  ]);

  await Testimonial.insertMany([
    { name: 'Maria S.', role: 'Member since 2019', quote: 'I found a church family that truly cares. The love and encouragement here changed my life.', order: 0 },
    { name: 'James T.', role: 'Member since 2021', quote: 'The teaching is biblical and practical. I have grown more in my faith here than anywhere else.', order: 1 },
    { name: 'Nina K.', role: 'Youth leader', quote: 'Watching our young people grow in confidence and faith has been such a joy.', order: 2 }
  ]);

  await Page.insertMany([
    { title: 'About Us', slug: 'about', content: '<p>Maranatha Prayer House is a welcoming family of faith in Springfield, Illinois. We believe the church is not a building but a community of people transformed by the grace of God.</p><h2>Our Vision</h2><p>To be a Christ-centred community where every person can encounter God, grow in faith and serve the world with love.</p>', showInMenu: true, menuOrder: 0, published: true },
    { title: 'Give', slug: 'give', content: '<p>Your generosity helps us share the gospel, serve our community and support missions around the world. Give online or in person during our Sunday services.</p>', showInMenu: false, published: true },
    { title: 'FAQ', slug: 'faq', content: '<h2>Frequently Asked Questions</h2><p><strong>What time are services?</strong> Sundays at 9:00 AM and 11:00 AM.</p><p><strong>Is there children’s ministry?</strong> Yes, during both Sunday services.</p>', showInMenu: false, published: true }
  ]);

  await Section.insertMany([
    { key: 'hero', type: 'hero', title: 'Welcome to Maranatha', description: 'A place to belong, believe and become.', image: IMG.hero, layout: 'fullscreen', buttons: [{ label: 'Join Us', href: '#services', variant: 'primary' }, { label: 'Watch Sermons', href: '/sermons', variant: 'outline' }], order: 0, visible: true },
    { key: 'services', type: 'services', title: 'Join Us This Week', description: 'There is a place for you here.', order: 1, visible: true },
    { key: 'about', type: 'about', title: 'A family of faith, growing together', description: 'We are a community of believers following Jesus Christ, committed to loving God, loving people and making a difference in our world.', image: IMG.interior, order: 2, visible: true },
    { key: 'bible-verse', type: 'bibleVerse', title: 'Verse of the Day', description: '', image: IMG.bible, layout: 'parallax', order: 3, visible: true },
    { key: 'events', type: 'events', title: 'Upcoming Events', description: 'There is always something happening at Maranatha.', order: 4, visible: true },
    { key: 'sermons', type: 'sermons', title: 'Latest Messages', description: 'Be encouraged by the Word of God.', order: 5, visible: true },
    { key: 'ministries', type: 'ministries', title: 'Find Your Place', description: 'There is a ministry for every season of life.', order: 6, visible: true },
    { key: 'testimonials', type: 'testimonials', title: 'Stories of Grace', description: 'Lives changed by God’s love.', order: 7, visible: true },
    { key: 'gallery', type: 'gallery', title: 'Life at Maranatha', description: 'Moments we share together.', order: 8, visible: true },
    { key: 'prayer', type: 'prayer', title: 'We Are Here to Pray', description: 'Share your request with our prayer team.', image: IMG.prayer, order: 9, visible: true },
    { key: 'contact', type: 'contact', title: 'Come Say Hello', description: 'We would love to hear from you.', order: 10, visible: true }
  ]);

  await ReadingPlan.insertMany([
    { day: 1, title: 'Creation and the beginning', passages: 'Genesis 1–2; Psalm 1', description: 'God speaks the world into being and calls it good.' },
    { day: 2, title: 'The fall and the promise', passages: 'Genesis 3; Romans 5:12–21', description: 'Sin enters, and God promises rescue.' },
    { day: 3, title: 'Noah and the covenant', passages: 'Genesis 6–8; Matthew 24:36–44', description: 'God preserves a family and makes a covenant.' },
    { day: 4, title: 'The call of Abraham', passages: 'Genesis 12; Hebrews 11:1–10', description: 'Faith follows God into an unknown future.' },
    { day: 5, title: 'The burning bush', passages: 'Exodus 3; John 8:48–59', description: 'God reveals his name and calls Moses.' },
    { day: 6, title: 'Crossing the sea', passages: 'Exodus 14; 1 Corinthians 10:1–13', description: 'God delivers his people and warns against unbelief.' },
    { day: 7, title: 'The Ten Commandments', passages: 'Exodus 20; Matthew 22:34–40', description: 'God teaches his people to love him and neighbour.' },
    { day: 8, title: 'The Lord is my shepherd', passages: 'Psalm 23; John 10:1–18', description: 'Jesus is the good shepherd who lays down his life.' },
    { day: 9, title: 'Confession and forgiveness', passages: 'Psalm 51; 1 John 1:5–10', description: 'God cleanses those who confess their sin.' },
    { day: 10, title: 'The suffering servant', passages: 'Isaiah 53; Acts 8:26–40', description: 'The gospel opens the deepest promises of scripture.' },
    { day: 11, title: 'Plans for hope', passages: 'Jeremiah 29:1–14; 1 Peter 1:1–12', description: 'God is faithful even in exile.' },
    { day: 12, title: 'Salt and light', passages: 'Matthew 5:1–16; James 1:2–12', description: 'Faith shapes how we live in the world.' },
    { day: 13, title: 'The lost son comes home', passages: 'Luke 15:11–32; Romans 8:31–39', description: 'Nothing can separate us from the love of God.' },
    { day: 14, title: 'The Word became flesh', passages: 'John 1:1–18; Philippians 2:1–11', description: 'Jesus is God with us, humble and exalted.' }
  ]);

  await Volunteer.insertMany([
    { name: 'Josh Carter', email: 'josh@gracecommunity.org', phone: '+1 (217) 555-0119', ministry: 'Youth Ministry', availability: 'Fridays and Sundays', skills: 'Teaching, event planning', status: 'active' },
    { name: 'Sarah Kim', email: 'sarah@gracecommunity.org', phone: '+1 (217) 555-0132', ministry: 'Children’s Ministry', availability: 'Sunday mornings', skills: 'Child care, crafts', status: 'active' }
  ]);

  await Notification.insertMany([
    { type: 'event', title: 'Upcoming: Easter Sunday Celebration', body: event1.title, link: '/admin/events', read: false },
    { type: 'info', title: 'Welcome to your new dashboard', body: 'Explore the admin panel to manage your church website.', link: '/admin', read: false }
  ]);

  await Activity.create({ action: 'created', entity: 'site', detail: 'Website seeded with demo content', user: admin._id });

  console.log('[seed] complete — demo content stored in the database');
  await closeDB();
}

main().catch(async (err) => {
  console.error('[seed] failed', err);
  await closeDB();
  process.exit(1);
});
