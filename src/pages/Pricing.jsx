import { useGSAP } from '@gsap/react';
import { brand, onlinePayments, pricingFaqs, services } from '../constants';
import { getServicePage } from '../content/services';
import { useLanguage } from '../i18n/LanguageContext';
import { localizePath } from '../i18n/paths';
import { formatPrice } from '../utils';
import { animateBatch } from '../utils/animations';
import Seo, { breadcrumbLd, faqLd } from '../components/Seo';
import PageHeader from '../components/PageHeader';
import Faq from '../components/Faq';
import SmartLink from '../components/SmartLink';
import PriceTag from '../components/PriceTag';
import BuyButton from '../components/BuyButton';
import { ArrowRightIcon, CheckIcon } from '../components/Icons';

// Todos los servicios con su página. Arriba, los de precio cerrado (`checkout`), que se pagan online:
// primero los de pago único de menor a mayor y al final la suscripción. Abajo, los proyectos a medida.
const catalog = services.map((service) => ({ ...service, servicePage: getServicePage(service.page) }));
const online = catalog
  .filter(({ servicePage }) => servicePage.checkout)
  .sort((a, b) => (a.servicePage.price.per === 'month') - (b.servicePage.price.per === 'month') || a.servicePage.price.amount - b.servicePage.price.amount);
const projects = catalog.filter(({ servicePage }) => !servicePage.checkout);
const priceOf = (id) => catalog.find((item) => item.id === id).servicePage.price;

const Pricing = () => {
  const { t, tr, lang } = useLanguage();
  const crumbs = [{ name: t('pages.home'), path: '/' }, { name: t('pricing.eyebrow'), path: '/precios' }];
  const price = (id) => formatPrice(priceOf(id), lang);
  const description = lang === 'en'
    ? `Clear pricing: App Store rejection fix ${price('rejection')}, QA ${price('qa')}, code audit ${price('rescue')}, maintenance ${price('maintenance')} and apps from ${price('new-app')}.`
    : `Precios claros: rechazo de App Store ${price('rejection')}, QA ${price('qa')}, auditoría ${price('rescue')}, mantenimiento ${price('maintenance')} y apps desde ${price('new-app')}. Sin IVA.`;

  const catalogLd = {
    '@context': 'https://schema.org',
    '@type': 'OfferCatalog',
    name: t('pricing.title'),
    url: `${brand.url}${localizePath('/precios', lang)}`,
    itemListElement: catalog.map(({ title, page, servicePage }) => ({
      '@type': 'Offer',
      name: tr(title),
      url: `${brand.url}${localizePath(`/servicios/${page}`, lang)}`,
      priceSpecification: {
        '@type': 'UnitPriceSpecification',
        minPrice: lang === 'en' ? servicePage.price.usd : servicePage.price.amount,
        priceCurrency: lang === 'en' ? 'USD' : 'EUR',
        valueAddedTaxIncluded: false,
        ...(servicePage.price.per && { unitCode: servicePage.price.per === 'month' ? 'MON' : 'HUR' }),
      },
    })),
  };
  const faqs = pricingFaqs.map((faq) => ({ q: tr(faq.q), a: tr(faq.a) }));

  useGSAP(() => animateBatch('.g_reveal'), []);

  return (
    <>
      <Seo title={t('pricing.title')} description={description} path="/precios" jsonLd={[catalogLd, breadcrumbLd(crumbs, lang), faqLd(faqs)]} />
      <PageHeader crumbs={crumbs} eyebrow={t('pricing.eyebrow')} title={t('pricing.h1')} subtitle={t(onlinePayments ? 'pricing.subtitle' : 'pricing.subtitleRequest')} />

      {/* precio cerrado: se contratan y pagan online */}
      <section className="sm:px-10 px-5 pb-20">
        <div className="screen-max-width">
          <h2 className="text-3xl md:text-4xl font-semibold">{t(onlinePayments ? 'pricing.onlineTitle' : 'pricing.fixedTitle')}</h2>
          <p className="text-gray-200 text-lg mt-2 mb-10 max-w-2xl">{t(onlinePayments ? 'pricing.onlineSubtitle' : 'pricing.fixedSubtitle')}</p>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-5">
            {online.map(({ id, page, servicePage }) => {
              const monthly = servicePage.price.per === 'month';
              return (
                <article key={id} className={`g_reveal glass-card spotlight opacity-0 translate-y-[60px] flex flex-col p-7 md:p-8 ${monthly ? '!border-forge/50 shadow-[0_0_80px_-25px_rgba(255,106,26,0.5)]' : ''}`}>
                  <span className="chip self-start !bg-forge/15 !text-forge-light">{monthly ? t('pricing.monthly') : t(onlinePayments ? 'checkout.online' : 'pricing.fixed')}</span>
                  <h3 className="text-2xl font-semibold mt-5">{tr(servicePage.checkout.product)}</h3>
                  <p className="text-gray mt-2 leading-relaxed">{tr(servicePage.checkout.description)}</p>
                  <p className="mt-6">
                    <span className="text-5xl font-semibold tracking-tight">{formatPrice(servicePage.price, lang)}</span>
                    {t('price.vat') && <span className="text-gray ml-2">{t('price.vat')}</span>}
                  </p>
                  <ul className="mt-6 flex flex-col gap-2.5">
                    {tr(servicePage).deliverables.slice(0, 4).map((item) => (
                      <li key={item} className="flex gap-2.5 text-sm text-gray-200 leading-snug"><CheckIcon width={16} height={16} className="shrink-0 mt-0.5 text-forge" />{item}</li>
                    ))}
                  </ul>
                  <div className="mt-auto pt-8 flex flex-col items-center gap-4">
                    {onlinePayments ? (
                      <BuyButton page={servicePage} showPrice={false} fullWidth className="w-full" />
                    ) : (
                      <a href="#contacto" className="btn !my-0 w-full">{t('pricing.request')}<ArrowRightIcon /></a>
                    )}
                    <SmartLink to={`/servicios/${page}`} className="text-link flex items-center text-sm font-semibold">
                      {t('pricing.details')}
                      <ArrowRightIcon className="ml-1" />
                    </SmartLink>
                  </div>
                </article>
              );
            })}

            <div className="g_reveal opacity-0 translate-y-[60px] flex flex-col justify-between gap-6 rounded-[2rem] p-7 md:p-8 border border-white/10 bg-gradient-to-br from-forge/15 via-neutral-950 to-neutral-950">
              <div>
                <h3 className="text-2xl font-semibold">{t('pricing.customTitle')}</h3>
                <p className="text-gray-200 mt-3 leading-relaxed">{t('pricing.customText')}</p>
              </div>
              <a href="#contacto" className="btn-ghost !my-0 self-start">{t('pricing.customCta')}<ArrowRightIcon /></a>
            </div>
          </div>
        </div>
      </section>

      {/* proyectos a medida: precio de partida y presupuesto cerrado tras la llamada */}
      <section className="common-padding bg-zinc">
        <div className="screen-max-width">
          <h2 className="text-3xl md:text-4xl font-semibold">{t('pricing.projectsTitle')}</h2>
          <p className="text-gray-200 text-lg mt-2 mb-10 max-w-2xl">{t('pricing.projectsSubtitle')}</p>
          <ul>
            {projects.map(({ id, page, title, description: text, servicePage }) => (
              <li key={id} className="g_reveal opacity-0 translate-y-[60px] grid grid-cols-1 md:grid-cols-[1fr_auto_auto] md:items-center gap-x-8 gap-y-3 py-6 border-t border-white/10">
                <SmartLink to={`/servicios/${page}`} className="group">
                  <span className="flex items-center gap-1 text-xl font-semibold group-hover:text-forge-light transition-colors">
                    {tr(title)}
                    <ArrowRightIcon className="transition-transform group-hover:translate-x-1" />
                  </span>
                  <span className="block text-gray mt-1 max-w-2xl">{tr(text)}</span>
                </SmartLink>
                <PriceTag price={servicePage.price} className="text-lg text-gray-200 md:text-right whitespace-nowrap" />
                <a href="#contacto" className="btn-ghost !my-0 !py-2.5 self-start md:self-center">{t('pricing.request')}</a>
              </li>
            ))}
          </ul>

          <h3 className="text-gray text-sm font-semibold mt-16 mb-4">{t('pricing.alwaysTitle')}</h3>
          <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {t('process.guarantees').map((item) => (
              <li key={item} className="glass-card !rounded-2xl flex items-center gap-3 p-5 font-semibold text-gray-200"><CheckIcon />{item}</li>
            ))}
          </ul>
        </div>
      </section>

      <Faq items={faqs} title={t('pricing.faqTitle')} />
    </>
  );
};

export default Pricing;
