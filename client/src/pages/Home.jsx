import { useSite } from '../context/SiteContext';
import SectionRenderer from '../components/SectionRenderer';
import DailyVerseSection from '../components/DailyVerseSection';
import { EmptyState } from '../components/ui';
import { useI18n } from '../i18n';

export default function Home() {
  const { sections, loading } = useSite();
  const { t } = useI18n();
  if (loading) return <div className="flex min-h-screen items-center justify-center bg-canvas"><div className="skeleton h-10 w-64" /></div>;
  // The old "Find Your Place" (ministries) homepage block is intentionally removed from the
  // homepage only; the /ministries page and admin section record are unchanged.
  const visible = sections.filter((s) => s.type !== 'ministries');
  const hero = visible.find((s) => s.type === 'hero');
  const rest = visible.filter((s) => s !== hero);
  if (!hero) return <div className="mx-auto max-w-3xl px-5 py-32"><EmptyState title={t('home.readyTitle')} message={t('home.readyMessage')} icon="Layers" /></div>;
  return (
    <>
      <SectionRenderer sections={[hero]} />
      <DailyVerseSection />
      <SectionRenderer sections={rest} />
    </>
  );
}
