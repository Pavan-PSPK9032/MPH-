import { StrictMode, Suspense, lazy, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { SiteProvider } from './context/SiteContext';
import { I18nProvider } from './i18n';
import PublicLayout from './components/PublicLayout';
import Intro from './components/Intro';
import { Toasts } from './components/ui';
import Home from './pages/Home';
import { bootstrapTheme } from './store/theme';
import { useMember } from './store/member';
import { useAuth } from './store/auth';
import { getMemberToken, getToken } from './lib/api';
const publicPage = (name) => lazy(() => import('./pages/PublicPages').then((m) => ({ default: m[name] })));
const About = publicPage('About');
const Events = publicPage('Events');
const EventDetail = publicPage('EventDetail');
const SermonDetail = publicPage('SermonDetail');
const Ministries = publicPage('Ministries');
const Gallery = publicPage('Gallery');
const Prayer = publicPage('Prayer');
const Contact = publicPage('Contact');
const DynamicPage = publicPage('DynamicPage');
const NotFound = publicPage('NotFound');
const extraPage = (name) => lazy(() => import('./pages/PublicExtras').then((m) => ({ default: m[name] })));
const Services = extraPage('Services');
const Donations = extraPage('Donations');
const DonationSuccess = extraPage('DonationSuccess');
const BibleAssistant = extraPage('BibleAssistant');
const ReadingPlanPage = extraPage('ReadingPlanPage');
const ThemeStudioPage = lazy(() => import('./pages/ThemeStudioPage'));
const digitalPage = (name) => lazy(() => import('./pages/DigitalPages').then((m) => ({ default: m[name] })));
const DigitalBible = digitalPage('DigitalBible');
const Videos = digitalPage('Videos');
// Show connected YouTube videos in the Sermons section/page.
const Sermons = Videos;
const Songbook = digitalPage('Songbook');
const VerseStudioPage = lazy(() => import('./pages/VerseStudioPage'));
const SongsPage = lazy(() => import('./pages/SongsPage'));
const legalPage = (name) => lazy(() => import('./pages/LegalPages').then((m) => ({ default: m[name] })));
const Privacy = legalPage('Privacy');
const Terms = legalPage('Terms');
const memberPage = (name) => lazy(() => import('./pages/MemberPages').then((m) => ({ default: m[name] })));
const MemberPortal = memberPage('MemberPortal');
const MemberReset = memberPage('MemberReset');
const CheckIn = memberPage('CheckIn');
const authPage = (name) => lazy(() => import('./pages/AuthPages').then((m) => ({ default: m[name] })));
const LoginPage = authPage('LoginPage');
const RegisterPage = authPage('RegisterPage');
const ForgotPasswordPage = authPage('ForgotPasswordPage');
const ResetPasswordPage = authPage('ResetPasswordPage');
const AdminApp = lazy(() => import('./admin/AdminApp'));
import './index.css';

function OpeningExperience() {
  const [active, setActive] = useState(true);
  const [force, setForce] = useState(false);
  const location = useLocation();

  useEffect(() => {
    const replay = () => {
      try { sessionStorage.removeItem('gcc_splash_seen'); } catch { /* ignore */ }
      setForce(true);
      setActive(true);
      window.dispatchEvent(new Event('gcc:replay-splash'));
    };
    window.addEventListener('gcc:replay-intro', replay);
    return () => window.removeEventListener('gcc:replay-intro', replay);
  }, []);

  // The intro belongs to the signed-in website, never to the admin or auth pages.
  const authPath = ['/admin', '/login', '/register', '/forgot-password', '/reset-password', '/member/reset']
    .some((path) => location.pathname === path || location.pathname.startsWith(`${path}/`));
  if (!active || authPath) return null;
  return <Intro force={force} onFinish={() => { setActive(false); setForce(false); }} />;
}

/** Mandatory website authentication gate. */
function RequireAuth({ children }) {
  const memberToken = useMember((s) => s.token);
  const staffToken = useAuth((s) => s.token);
  const location = useLocation();

  useEffect(() => {
    const onExpired = () => {
      useMember.getState().clearLocal();
      useAuth.getState().clearLocal();
    };
    window.addEventListener('mph:session-expired', onExpired);
    return () => window.removeEventListener('mph:session-expired', onExpired);
  }, []);

  // Validate any stored session against the backend; invalid tokens are cleared.
  useEffect(() => {
    if (memberToken) useMember.getState().refresh().catch(() => {});
    if (staffToken) useAuth.getState().refreshUser().catch(() => {});
  }, []); // once on mount

  if (!memberToken && !staffToken) {
    const next = encodeURIComponent(`${location.pathname}${location.search || ''}`);
    return <Navigate to={`/login?next=${next}`} replace state={{ from: location }} />;
  }
  return children;
}

function App() {
  useEffect(() => { bootstrapTheme(); }, []);
  return (
    <>
      <Suspense fallback={<div className="flex min-h-screen items-center justify-center bg-canvas"><div className="skeleton h-12 w-56" /></div>}>
      <Routes>
        <Route path="/admin/*" element={<AdminApp />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/member/reset" element={<ResetPasswordPage />} />
        <Route element={<RequireAuth><PublicLayout /></RequireAuth>}>
          <Route path="/" element={<Home />} />
          <Route path="/about" element={<About />} />
          <Route path="/services" element={<Services />} />
          <Route path="/events" element={<Events />} />
          <Route path="/events/:slug" element={<EventDetail />} />
          <Route path="/sermons" element={<Sermons />} />
          <Route path="/sermons/:slug" element={<SermonDetail />} />
          <Route path="/videos" element={<Videos />} />
          <Route path="/digital-bible" element={<DigitalBible />} />
          <Route path="/songbook" element={<Songbook />} />
          <Route path="/songs" element={<SongsPage />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/terms" element={<Terms />} />
          <Route path="/verse-studio" element={<VerseStudioPage />} />
          <Route path="/bible-verse-poster-studio" element={<VerseStudioPage />} />
          <Route path="/ministries" element={<Ministries />} />
          <Route path="/gallery" element={<Gallery />} />
          <Route path="/donations" element={<Donations />} />
          <Route path="/donations/success" element={<DonationSuccess />} />
          <Route path="/bible" element={<BibleAssistant />} />
          <Route path="/reading-plan" element={<ReadingPlanPage />} />
          <Route path="/theme-studio" element={<ThemeStudioPage />} />
          <Route path="/prayer" element={<Prayer />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/member" element={<MemberPortal />} />
          <Route path="/check-in/:token" element={<CheckIn />} />
          <Route path="/pages/:slug" element={<DynamicPage />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
      </Suspense>
      <OpeningExperience />
      <Toasts />
    </>
  );
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <SiteProvider><I18nProvider><App /></I18nProvider></SiteProvider>
    </BrowserRouter>
  </StrictMode>
);
