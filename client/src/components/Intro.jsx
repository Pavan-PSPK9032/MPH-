import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { api } from '../lib/api';
import { useMember } from '../store/member';
import { useI18n } from '../i18n';

/**
 * Cinematic splash screen.
 *
 * The media is the exact file set in admin (image, GIF or video). Layers give
 * depth without changing the media itself: a parallax glow, a soft vignette and
 * a gentle 3D push-in. The intro never repeats on page navigation, can be
 * skipped, replayed, and is disabled for reduced-motion visitors.
 */

const PARTICLE_COUNT = 22;
const CACHE_KEY = 'gcc_splash_cfg';

const particles = Array.from({ length: PARTICLE_COUNT }, (_, i) => ({
  id: i,
  left: `${(i * 41) % 100}%`,
  size: 1 + (i % 4),
  duration: 7 + (i % 6),
  delay: (i % 8) * 0.6
}));

async function loadConfig() {
  try {
    const cached = sessionStorage.getItem(CACHE_KEY);
    if (cached) return JSON.parse(cached);
  } catch { /* no cache */ }
  const data = await api.get('/public/splash');
  try { sessionStorage.setItem(CACHE_KEY, JSON.stringify(data)); } catch { /* private mode */ }
  return data;
}

export default function Intro({ onFinish, force = false }) {
  const { t } = useI18n();
  const member = useMember((s) => s.member);
  const reduced = useReducedMotion();
  const [config, setConfig] = useState(null);
  const [phase, setPhase] = useState('loading'); // loading | playing | leaving | done
  const [mediaFailed, setMediaFailed] = useState(false);
  const videoRef = useRef(null);
  const timerRef = useRef(null);

  const remember = () => { try { sessionStorage.setItem('gcc_splash_seen', '1'); } catch { /* ignore */ } };

  const close = useCallback((instant = false) => {
    remember();
    setPhase(instant ? 'done' : 'leaving');
    window.setTimeout(onFinish, instant ? 0 : 620);
  }, [onFinish]);

  useEffect(() => {
    let cancelled = false;
    loadConfig().then((data) => {
      if (cancelled) return;
      setConfig(data);
      const alreadySeen = (() => { try { return sessionStorage.getItem('gcc_splash_seen') === '1'; } catch { return false; } })();
      const memberOff = member?.preferences?.introEnabled === false;
      if (!data.enabled || memberOff) { close(true); return; }
      if (reduced && !force) { close(true); return; }
      if (data.showOncePerSession && alreadySeen && !force) { close(true); return; }
      setPhase('playing');
    }).catch(() => close(true));
    return () => { cancelled = true; };
  }, [close, force, member, reduced]);

  // Auto-advance. A video waits for its own end, up to the configured limit.
  useEffect(() => {
    if (phase !== 'playing' || !config) return undefined;
    const duration = Math.min(20000, Math.max(1000, Number(config.durationMs) || 4200));
    timerRef.current = window.setTimeout(() => close(false), duration);
    return () => window.clearTimeout(timerRef.current);
  }, [phase, config, close]);

  const finishNow = () => close(false);

  if (!config || phase === 'loading' || phase === 'done') return null;

  const media = config.mediaUrl || '';
  const isVideo = config.mediaType === 'video' || /\.(mp4|webm|mov)(\?|$)/i.test(media);
  const isGif = config.mediaType === 'gif' || /\.gif(\?|$)/i.test(media);
  const showFallback = !media || mediaFailed;
  const title = config.title || '';
  const subtitle = config.subtitle || '';
  const skippable = config.skippable !== false;

  return (
    <AnimatePresence>
      <motion.div
        className="fixed inset-0 z-[500] overflow-hidden bg-[#060912]"
        initial={{ opacity: 1 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        role="dialog"
        aria-modal="true"
        aria-label={t('splash.aria')}
        style={{ perspective: '1200px' }}
      >
        {/* Media layer with a slow cinematic push-in */}
        <motion.div
          className="absolute inset-0"
          initial={{ scale: 1.14, rotateX: 2.5, opacity: 0 }}
          animate={{ scale: 1.02, rotateX: 0, opacity: 1 }}
          transition={{ duration: 2.2, ease: [0.22, 0.61, 0.36, 1] }}
          style={{ transformOrigin: 'center 45%' }}
        >
          {media && !mediaFailed && (isVideo ? (
            <video
              ref={videoRef}
              src={media}
              poster={config.poster || undefined}
              autoPlay muted playsInline preload="auto"
              className="h-full w-full object-cover"
              onError={() => setMediaFailed(true)}
              onEnded={finishNow}
            />
          ) : (
            <img
              src={media}
              alt=""
              className="h-full w-full object-cover"
              loading="eager"
              decoding="async"
              onError={() => setMediaFailed(true)}
            />
          ))}
        </motion.div>

        {/* Depth + legibility layers */}
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_35%,rgba(255,255,255,0.08),transparent_55%)]" />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#060912]/70 via-[#060912]/35 to-[#060912]" />
        <motion.div
          className="pointer-events-none absolute left-1/2 top-1/2 h-[66vmin] w-[66vmin] -translate-x-1/2 -translate-y-1/2 rounded-full bg-amber-300/15 blur-[110px]"
          animate={reduced ? {} : { scale: [0.95, 1.08, 0.95], opacity: [0.5, 0.8, 0.5] }}
          transition={{ duration: 7, repeat: Infinity, ease: 'easeInOut' }}
        />
        {!reduced && particles.map((p) => (
          <span key={p.id} className="particle" style={{ left: p.left, width: p.size, height: p.size, animationDuration: `${p.duration}s`, animationDelay: `${p.delay}s` }} />
        ))}

        <div className="relative flex h-full flex-col items-center justify-center px-6 text-center text-white">
          <motion.div
            initial={{ opacity: 0, scale: 0.8, rotateX: 18 }}
            animate={{ opacity: 1, scale: 1, rotateX: 0 }}
            transition={{ duration: 1.3, ease: 'easeOut' }}
            className="glow-cross"
          >
            {config.logo ? (
              <img src={config.logo} alt={t('brand.name')} className="h-28 w-28 rounded-2xl object-contain drop-shadow-[0_0_28px_rgba(212,175,55,0.55)] sm:h-36 sm:w-36" />
            ) : showFallback ? (
              <svg className="h-24 w-24 sm:h-32 sm:w-32" viewBox="0 0 100 100" fill="none" aria-hidden="true">
                <path d="M42 8h16v34h34v16H58v34H42V58H8V42h34z" fill="url(#splashGold)" />
                <defs>
                  <linearGradient id="splashGold" x1="0" y1="0" x2="100" y2="100">
                    <stop stopColor="#fff8dc" /><stop offset=".5" stopColor="#e6c35a" /><stop offset="1" stopColor="#fff8dc" />
                  </linearGradient>
                </defs>
              </svg>
            ) : null}
          </motion.div>

          {title && (
            <motion.p
              initial={{ opacity: 0, letterSpacing: '0.5em' }}
              animate={{ opacity: 1, letterSpacing: '0.24em' }}
              transition={{ delay: 0.5, duration: 1.2 }}
              className="mt-7 text-[0.62rem] font-semibold uppercase tracking-[0.24em] text-amber-200/85 sm:text-xs"
            >
              {t('splash.welcome')}
            </motion.p>
          )}
          <motion.h1
            initial={{ opacity: 0, y: 26 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.7, duration: 1.1 }}
            className="mt-3 max-w-4xl font-display text-4xl leading-tight drop-shadow-[0_10px_30px_rgba(0,0,0,0.55)] sm:text-6xl lg:text-7xl"
          >
            {title || t('brand.name')}
          </motion.h1>
          {subtitle && (
            <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.05, duration: 1 }} className="mt-5 max-w-xl text-sm text-white/75 sm:text-base">
              {subtitle}
            </motion.p>
          )}
          {mediaFailed && (
            <p className="mt-6 rounded-full border border-white/20 bg-white/10 px-4 py-1.5 text-xs text-white/70 backdrop-blur">
              {t('splash.mediaError')}
            </p>
          )}
        </div>

        {skippable && (
          <button
            onClick={finishNow}
            className="absolute right-4 top-4 z-20 inline-flex items-center gap-2 rounded-full border border-white/25 bg-black/25 px-4 py-2 text-xs font-medium text-white/85 backdrop-blur transition hover:bg-white/20 sm:right-8 sm:top-8"
          >
            {t('splash.skip')}
          </button>
        )}

        <motion.div
          className="absolute bottom-0 left-0 h-[3px] bg-gradient-to-r from-amber-300 to-yellow-500"
          initial={{ width: '0%' }}
          animate={{ width: '100%' }}
          transition={{ duration: Math.min(20, Math.max(1, (Number(config.durationMs) || 4200) / 1000)), ease: 'linear' }}
        />
      </motion.div>
    </AnimatePresence>
  );
}
