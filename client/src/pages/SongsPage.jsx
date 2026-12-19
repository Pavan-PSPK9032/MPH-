import Icon from '../components/Icon';
import { useI18n } from '../i18n';

// Official MPH Songs application. The site sends no X-Frame-Options or
// frame-ancestors policy, so it can be shown in this full-page frame.
export const SONGS_URL = 'https://mph-songs.vercel.app/';

export default function SongsPage() {
  const { t } = useI18n();
  return (
    <div className="bg-canvas pt-[84px]">
      <div className="flex h-[calc(100svh-84px)] min-h-[540px] flex-col">
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[color-mix(in_srgb,var(--muted)_15%,transparent)] bg-surface px-4 py-2 text-xs sm:px-6">
          <span className="min-w-0 truncate font-semibold">{t('songsPage.title')}</span>
          <a
            href={SONGS_URL}
            target="_blank"
            rel="noreferrer"
            title={t('songsPage.fallback')}
            className="inline-flex shrink-0 items-center gap-1.5 font-semibold text-primary hover:underline"
          >
            <Icon name="ExternalLink" size={13} /> {t('songsPage.openNewTab')}
          </a>
        </div>
        <iframe
          src={SONGS_URL}
          title={t('songsPage.title')}
          className="block min-h-0 w-full flex-1 border-0 bg-white"
          allow="clipboard-write; fullscreen"
          referrerPolicy="strict-origin-when-cross-origin"
        />
      </div>
    </div>
  );
}
