import { useSite } from '../context/SiteContext';
import SectionRenderer from '../components/SectionRenderer';
import DailyVerseSection from '../components/DailyVerseSection';
import { EmptyState } from '../components/ui';
import { useI18n } from '../i18n';

export default function Home() {
  const { sections, loading } = useSite();
  const { t } = useI18n();
  if (loading) return <div className="flex min-h-screen items-center justify-center bg-canvas"><div className="skeleton h-10 w-64" /></div>;
  if (!sections.length) return <div className="mx-auto max-w-3xl px-5 py-32"><EmptyState title={t('home.readyTitle')} message={t('home.readyMessage')} icon="Layers" /></div>;
  return (
    <>
      <SectionRenderer sections={sections.slice(0, 1)} />
      <DailyVerseSection />
      <SectionRenderer sections={sections.slice(1)} />
    </>
  );
}
