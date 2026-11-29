import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useSite } from '../context/SiteContext';

const PARTICLES = Array.from({ length: 28 }, (_, i) => ({
  id: i, left: `${(i * 37) % 100}%`, size: 1 + (i % 4), duration: 6 + (i % 5), delay: (i % 7) * 0.7
}));

export default function Intro({ onFinish }) {
  const { settings } = useSite();
  const duration = Math.min(12000, Math.max(1500, Number(settings.introDuration) || 4200));
  const [leaving, setLeaving] = useState(false);

  const finish = () => {
    sessionStorage.setItem('gcc_intro_seen', '1');
    setLeaving(true);
    setTimeout(onFinish, 650);
  };

  useEffect(() => {
    const timer = setTimeout(finish, duration);
    return () => clearTimeout(timer);
  }, [duration]);

  const media = settings.introBackground || settings.heroImage;
  const isVideo = /\.(mp4|webm|mov)(\?|$)/i.test(media || '');

  return (
    <AnimatePresence>
      {!leaving && (
        <motion.div
          className="fixed inset-0 z-[500] overflow-hidden bg-[#070b16]"
          initial={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.65 }}
        >
          {media && (isVideo
            ? <video src={media} autoPlay muted loop playsInline className="absolute inset-0 h-full w-full object-cover opacity-45" />
            : <img src={media} alt="" className="absolute inset-0 h-full w-full object-cover opacity-45" />
          )}
          <div className="absolute inset-0 bg-gradient-to-b from-[#070b16]/75 via-[#070b16]/55 to-[#070b16]" />
          <div className="pulse-soft absolute left-1/2 top-1/2 h-[62vmin] w-[62vmin] -translate-x-1/2 -translate-y-1/2 rounded-full bg-amber-300/20 blur-[100px]" />
          {PARTICLES.map((p) => (
            <span key={p.id} className="particle" style={{ left: p.left, width: p.size, height: p.size, animationDuration: `${p.duration}s`, animationDelay: `${p.delay}s` }} />
          ))}

          <div className="relative flex h-full flex-col items-center justify-center px-6 text-center text-white">
            <motion.div initial={{ opacity: 0, scale: 0.7, rotate: -8 }} animate={{ opacity: 1, scale: 1, rotate: 0 }} transition={{ duration: 1.4, ease: 'easeOut' }}>
              <svg className="glow-cross h-20 w-20 sm:h-28 sm:w-28" viewBox="0 0 100 100" fill="none">
                <path d="M42 8h16v34h34v16H58v34H42V58H8V42h34z" fill="url(#g)" />
                <defs><linearGradient id="g" x1="0" y1="0" x2="100" y2="100"><stop stopColor="#fff8dc" /><stop offset=".5" stopColor="#e6c35a" /><stop offset="1" stopColor="#fff8dc" /></linearGradient></defs>
              </svg>
            </motion.div>
            <motion.p initial={{ opacity: 0, letterSpacing: '0.8em' }} animate={{ opacity: 1, letterSpacing: '0.28em' }} transition={{ delay: 0.6, duration: 1.4 }}
              className="mt-8 text-[0.65rem] font-semibold uppercase tracking-[0.28em] text-amber-200/80 sm:text-xs">
              Welcome to
            </motion.p>
            <motion.h1 initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.9, duration: 1.1 }}
              className="mt-3 max-w-4xl font-display text-4xl leading-tight sm:text-6xl lg:text-7xl">
              {settings.introText || settings.churchName}
            </motion.h1>
            <motion.div initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ delay: 1.2, duration: 1 }} className="mt-7 h-px w-40 bg-gradient-to-r from-transparent via-amber-300 to-transparent" />
            <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.4, duration: 1 }} className="mt-6 text-sm text-white/70 sm:text-base">
              {settings.introSubtext}
            </motion.p>
          </div>

          <button onClick={finish} className="absolute right-5 top-5 z-10 rounded-full border border-white/25 bg-white/10 px-4 py-2 text-xs font-medium text-white/80 backdrop-blur transition hover:bg-white/20 sm:right-8 sm:top-8">
            Skip intro
          </button>
          <motion.div className="absolute bottom-0 left-0 h-[3px] bg-gradient-to-r from-amber-300 to-yellow-500" initial={{ width: 0 }} animate={{ width: '100%' }} transition={{ duration: duration / 1000, ease: 'linear' }} />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
