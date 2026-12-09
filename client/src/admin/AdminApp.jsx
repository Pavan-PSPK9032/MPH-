import { useEffect } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import AdminAuth from './AdminAuth';
import AdminShell from './AdminShell';
import Dashboard from './Dashboard';
import ResourcePage from './ResourcePage';
import UsersPage from './UsersPage';
import ThemeStudio from './ThemeStudio';
import SectionBuilder from './SectionBuilder';
import SettingsPage from './SettingsPage';
import { useAuth } from '../store/auth';
import { Spinner } from '../components/ui';

const RESOURCE_ROUTES = [
  'events', 'announcements', 'sermons', 'ministries', 'gallery', 'albums', 'services',
  'pages', 'testimonials', 'verses', 'pastors', 'prayer-requests', 'messages', 'social-links', 'notifications', 'sections'
];
const slugToResource = (slug) => slug.replace(/-([a-z])/g, (_, c) => c.toUpperCase());

export default function AdminApp() {
  const { token, user, refreshUser } = useAuth();

  useEffect(() => {
    if (token && !user) refreshUser();
  }, [token, user, refreshUser]);

  if (!token) return <AdminAuth />;
  // A stale persisted token is cleared by refreshUser, which re-renders the login form.
  if (token && !user) return <div className="flex min-h-screen items-center justify-center bg-[#0a0e1a] text-white"><Spinner size={30} /></div>;

  return (
    <Routes>
      <Route element={<AdminShell />}>
        <Route index element={<Dashboard />} />
        {RESOURCE_ROUTES.map((slug) => <Route key={slug} path={slug} element={<ResourcePage resource={slugToResource(slug)} />} />)}
        <Route path="users" element={<UsersPage />} />
        <Route path="themes" element={<ThemeStudio />} />
        <Route path="section-builder" element={<SectionBuilder />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Route>
    </Routes>
  );
}
