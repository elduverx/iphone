import { portfolio } from '../constants';
import { SITE_URL } from '../constants/site';
import { useLanguage } from '../i18n/LanguageContext';
import { localizePath } from '../i18n/paths';
import Seo, { breadcrumbLd } from '../components/Seo';
import PageHeader from '../components/PageHeader';
import Portfolio from '../components/Portfolio';

// Proyectos: todas las apps, filtrables por Vision Pro, juegos, Apple Watch e iPhone/iPad.
const CasesIndex = () => {
  const { t, tr, lang } = useLanguage();
  const crumbs = [{ name: t('pages.home'), path: '/' }, { name: t('pages.cases'), path: '/casos' }];

  // lista de proyectos para Google: cada app, con su caso o su ficha de la App Store
  const itemListLd = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: t('pages.casesTitle'),
    itemListElement: portfolio.map((item, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      item: {
        '@type': 'SoftwareApplication',
        name: item.name,
        description: tr(item.summary),
        operatingSystem: item.platforms.join(', '),
        applicationCategory: item.categories.includes('games') ? 'GameApplication' : 'MobileApplication',
        ...(item.caseSlug ? { url: `${SITE_URL}${localizePath(`/casos/${item.caseSlug}`, lang)}` } : item.appStoreUrl ? { url: item.appStoreUrl } : {}),
        ...(item.image ? { image: `${SITE_URL}${item.image}` } : {}),
      },
    })),
  };

  return (
    <>
      <Seo title={t('pages.casesTitle')} description={t('pages.casesDescription')} path="/casos" jsonLd={[breadcrumbLd(crumbs, lang), itemListLd]} />
      <PageHeader crumbs={crumbs} eyebrow={t('pages.cases')} title={t('pages.casesH1')} subtitle={t('pages.casesSubtitle')} />
      <Portfolio />
    </>
  );
};

export default CasesIndex;
