import { Link } from 'react-router-dom';
import Icon from '../components/Icon';
import { useI18n } from '../i18n';

function LegalPage({ titleKey, prefix }) {
  const { t } = useI18n();
  const paragraphs = ['p1', 'p2', 'p3', 'p4', 'p5']
    .map((p) => t(`legal.${prefix}.${p}`))
    .filter((text) => text && !text.startsWith(`legal.${prefix}.`));
  return (
    <div className="min-h-screen bg-canvas pb-20 pt-28">
      <div className="mx-auto max-w-3xl px-5 sm:px-8">
        <span className="eyebrow">{t('brand.name')}</span>
        <h1 className="mt-3 font-display text-4xl sm:text-5xl">{t(titleKey)}</h1>
        <p className="mt-3 text-sm text-muted">{t('legal.intro')}</p>
        <div className="card mt-8 space-y-5 p-7 text-sm leading-relaxed text-muted sm:p-9">
          {paragraphs.map((text, i) => <p key={i}>{text}</p>)}
        </div>
        <Link to="/" className="btn btn-outline mt-8"><Icon name="ChevronLeft" size={15} /> {t('common.backHome')}</Link>
      </div>
    </div>
  );
}

export function Privacy() {
  return <LegalPage titleKey="legal.privacy.title" prefix="privacy" />;
}

export function Terms() {
  return <LegalPage titleKey="legal.terms.title" prefix="terms" />;
}
