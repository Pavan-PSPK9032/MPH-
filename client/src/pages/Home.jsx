import { useSite } from '../context/SiteContext';
import SectionRenderer from '../components/SectionRenderer';
import { EmptyState } from '../components/ui';

export default function Home() {
  const { sections, loading } = useSite();
  if (loading) return <div className="flex min-h-screen items-center justify-center bg-canvas"><div className="skeleton h-10 w-64" /></div>;
  if (!sections.length) return <div className="mx-auto max-w-3xl px-5 py-32"><EmptyState title="Your homepage is ready to build" message="Add sections from the admin panel’s Homepage Builder to design this page." icon="Layers" /></div>;
  return <SectionRenderer sections={sections} />;
}
