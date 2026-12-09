import { Page, Section, Settings, SplashScreen } from './models/index.js';

/**
 * One-time, idempotent rename of the old church name in stored content.
 *
 * Only the exact legacy defaults are replaced, so a name the church typed
 * itself is never overwritten. Runs after the database connects.
 */
const LEGACY = 'Grace Community Church';
const NAME = 'Maranatha Prayer House';

// Exact starter copy from the old seed, mapped to the new brand wording.
const SECTION_COPY = {
  'Welcome to Grace': 'Welcome to Maranatha',
  'There is always something happening at Grace.': 'There is always something happening at Maranatha.',
  'Life at Grace': 'Life at Maranatha'
};

export async function applyBranding() {
  try {
    const settings = await Settings.findOne({ key: 'site' });
    if (settings) {
      let changed = false;
      if (settings.churchName === LEGACY) { settings.churchName = NAME; changed = true; }
      if (settings.siteTitle === LEGACY || settings.siteTitle === `${LEGACY} | Faith, Hope & Love`) {
        settings.siteTitle = `${NAME} | Faith, Hope & Love`;
        changed = true;
      }
      if (typeof settings.description === 'string' && settings.description.includes(LEGACY)) {
        settings.description = settings.description.split(LEGACY).join(NAME);
        changed = true;
      }
      if (settings.introText === LEGACY) { settings.introText = NAME; changed = true; }
      if (settings.seo?.metaTitle === LEGACY) { settings.seo.metaTitle = NAME; changed = true; }
      if (changed) await settings.save();
    }

    for (const [from, to] of Object.entries(SECTION_COPY)) {
      await Section.updateMany({ title: from }, { $set: { title: to } });
      await Section.updateMany({ description: from }, { $set: { description: to } });
    }
    await Section.updateMany(
      { title: { $regex: LEGACY, $options: 'i' } },
      [{ $set: { title: { $replaceAll: { input: '$title', find: LEGACY, replacement: NAME } } } }]
    ).catch(() => {});
    await Page.updateMany(
      { content: { $regex: LEGACY, $options: 'i' } },
      [{ $set: { content: { $replaceAll: { input: '$content', find: LEGACY, replacement: NAME } } } }]
    ).catch(() => {});

    const splash = await SplashScreen.findOne();
    if (splash && splash.title === LEGACY) {
      splash.title = NAME;
      await splash.save();
    }
  } catch (err) {
    console.warn('[branding] rename skipped:', err.message);
  }
}
