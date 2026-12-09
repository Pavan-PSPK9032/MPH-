import { StrictMode, Suspense, lazy, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { SiteProvider, useSite } from './context/SiteContext';
import PublicLayout from './components/PublicLayout';
import Intro from './components/Intro';
import { Toasts } from './components/ui';
import Home from './pages/Home';
const publicPage = (name) => lazy(() => import('./pages/PublicPages').then((m) => ({ default: m[name] })));
const About = publicPage('About');
const Events = publicPage('Events');
const EventDetail = publicPage('EventDetail');
const Sermons = publicPage('Sermons');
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
const memberPage = (name) => lazy(() => import('./pages/MemberPages').then((m) => ({ default: m[name] })));
const MemberPortal = memberPage('MemberPortal');
const MemberReset = memberPage('MemberReset');
const CheckIn = memberPage('CheckIn');
const AdminApp = lazy(() => import('./admin/AdminApp'));
import './index.css';

function OpeningExperience() {
  const { settings, loading } = useSite();
  const location = useLocation();
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (loading || !settings.introEnabled) return;
    if (location.pathname !== '/') return;
    if (sessionStorage.getItem('gcc_intro_seen')) return;
    const t = setTimeout(() => setShow(true), 300);
    return () => clearTimeout(t);
  }, [loading, settings.introEnabled, location.pathname]);

  return show ? <Intro onFinish={() => setShow(false)} /> : null;
}

function App() {
  return (
    <>
      <Suspense fallback={<div className="flex min-h-screen items-center justify-center bg-canvas"><div className="skeleton h-12 w-56" /></div>}>
      <Routes>
        <Route path="/admin/*" element={<AdminApp />} />
        <Route element={<PublicLayout />}>
          <Route path="/" element={<Home />} />
          <Route path="/about" element={<About />} />
          <Route path="/services" element={<Services />} />
          <Route path="/events" element={<Events />} />
          <Route path="/events/:slug" element={<EventDetail />} />
          <Route path="/sermons" element={<Sermons />} />
          <Route path="/sermons/:slug" element={<SermonDetail />} />
          <Route path="/ministries" element={<Ministries />} />
          <Route path="/gallery" element={<Gallery />} />
          <Route path="/donations" element={<Donations />} />
          <Route path="/donations/success" element={<DonationSuccess />} />
          <Route path="/bible" element={<BibleAssistant />} />
          <Route path="/reading-plan" element={<ReadingPlanPage />} />
          <Route path="/prayer" element={<Prayer />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/member" element={<MemberPortal />} />
          <Route path="/member/reset" element={<MemberReset />} />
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
      <SiteProvider><App /></SiteProvider>
    </BrowserRouter>
  </StrictMode>
);
