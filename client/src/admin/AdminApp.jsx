import { useEffect } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import AdminAuth from './AdminAuth';
import AdminShell from './AdminShell';
import Dashboard from './Dashboard';
import ResourcePage from './ResourcePage';
import UsersPage from './UsersPage';
import ThemeStudio from './ThemeStudio';
import ThemeManagerPage from './ThemeManagerPage';
import SectionBuilder from './SectionBuilder';
import SettingsPage from './SettingsPage';
import MembersPage from './MembersPage';
import DonationsPage from './DonationsPage';
import AttendancePage from './AttendancePage';
import ReportsPage from './ReportsPage';
import AiToolsPage from './AiToolsPage';
import LanguagesPage from './LanguagesPage';
import AdminIntegrationsPage from './AdminIntegrationsPage';
import AdminDailyVersePage from './AdminDailyVersePage';
import AdminBackgroundsPage from './AdminBackgroundsPage';
import { useAuth } from '../store/auth';
import { Spinner } from '../components/ui';

const RESOURCE_ROUTES = [
  'events', 'announcements', 'sermons', 'ministries', 'gallery', 'albums', 'services',
  'pages', 'testimonials', 'verses', 'pastors', 'prayer-requests', 'messages',
  'social-links', 'notifications', 'sections', 'volunteers', 'reading-plans'
];
const slugToResource = (slug) => slug.replace(/-([a-z])/g, (_, c) => c.toUpperCase());

export default function AdminApp() {
  const { token, user, refreshUser } = useAuth();

  useEffect(() => {
    if (token && !user) refreshUser();
  }, [token, user, refreshUser]);

  const staffAdmin = ['superadmin', 'admin'].includes(user?.role);
  useEffect(() => {
    // A staff account without admin rights must not stay in the admin portal.
    if (token && user && !staffAdmin) useAuth.getState().logout();
  }, [token, user, staffAdmin]);

  if (!token) return <AdminAuth />;
  // A stale persisted token is cleared by refreshUser, which re-renders the login form.
  if (token && !user) return <div className="flex min-h-screen items-center justify-center bg-[#0a0e1a] text-white"><Spinner size={30} /></div>;
  if (!staffAdmin) return <AdminAuth />;

  return (
    <Routes>
      <Route element={<AdminShell />}>
        <Route index element={<Dashboard />} />
        {RESOURCE_ROUTES.map((slug) => <Route key={slug} path={slug} element={<ResourcePage resource={slugToResource(slug)} />} />)}
        <Route path="members" element={<MembersPage />} />
        <Route path="attendance" element={<AttendancePage />} />
        <Route path="donations" element={<DonationsPage />} />
        <Route path="reports" element={<ReportsPage />} />
        <Route path="ai-tools" element={<AiToolsPage />} />
        <Route path="users" element={<UsersPage />} />
        <Route path="themes" element={<ThemeStudio />} />
        <Route path="theme-manager" element={<ThemeManagerPage />} />
        <Route path="section-builder" element={<SectionBuilder />} />
        <Route path="languages" element={<LanguagesPage />} />
        <Route path="daily-verses" element={<AdminDailyVersePage />} />
        <Route path="integrations" element={<AdminIntegrationsPage />} />
        <Route path="backgrounds" element={<AdminBackgroundsPage />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Route>
    </Routes>
  );
}
