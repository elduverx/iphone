import { useGSAP } from '@gsap/react'
import { animateBatch, animateWithGsap } from '../utils/animations';
import { capabilities, onlinePayments, services, showPrices } from '../constants';
import { getServicePage } from '../content/services';
import { useLanguage } from '../i18n/LanguageContext';
import { ArrowRightIcon } from './Icons';
import SmartLink from './SmartLink';
import PriceTag from './PriceTag';

// En la portada, solo los servicios que más venden: el resto, en /servicios (la tarjeta "N servicios más").
// Cada tarjeta entera lleva a la página del servicio; las `featured` ocupan dos columnas. Con este orden
// (destacada, normal · normal, destacada · destacada, "más") las filas quedan completas a 3 columnas y a 2,
// y la de presupuesto ocupa la fila entera al final.
const HOME_SERVICES = ['new-app', 'rescue', 'rejection', 'digital', 'vision'];
const homeServices = HOME_SERVICES.map((id) => services.find((service) => service.id === id));
const otherServices = services.filter((service) => !HOME_SERVICES.includes(service.id));

const Services = () => {
  const { t, tr, lang } = useLanguage();

  useGSAP(() => {
    animateWithGsap('#services_title', { y: 0, opacity: 1 })
    return animateBatch('.g_service')
  }, []);

  return (
    <section id="servicios" className="common-padding">
      <div className="screen-max-width">
        <div className="mb-12 w-full">
          <h2 id="services_title" className="section-heading">{t('services.title')}</h2>
          <p className="text-gray-200 text-xl md:text-2xl font-semibold mt-4">{t('services.subtitle')}</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-5">
          {homeServices.map((service, i) => {
            const isFeatured = service.featured;
            const servicePage = getServicePage(service.page);
            return (
              <SmartLink
                key={service.id}
                to={`/servicios/${service.page}`}
                className={`platform-card spotlight group g_service overflow-hidden ${isFeatured ? 'md:col-span-2 bg-gradient-to-br from-[#1f0f06] via-neutral-950 to-neutral-950' : ''}`}
              >
                <div className="flex items-center justify-between gap-3 mb-3 md:mb-4">
                  <span className="text-forge text-sm font-semibold">{String(i + 1).padStart(2, '0')}</span>
                  {onlinePayments && servicePage.checkout && <span className="chip !bg-forge/15 !text-forge-light">{t('checkout.online')}</span>}
                </div>
                <h3 className={`font-semibold mb-3 ${isFeatured ? 'text-3xl md:text-4xl max-w-lg' : 'text-2xl'}`}>{tr(service.title)}</h3>
                <p className={`text-gray leading-relaxed mb-5 md:mb-6 ${isFeatured ? 'md:text-lg max-w-xl' : ''}`}>{tr(service.description)}</p>
                <PriceTag price={servicePage.price} className={`mt-auto mb-4 text-gray-200 ${isFeatured ? 'text-lg' : ''}`} />
                <span className="text-link flex items-center text-sm font-semibold">
                  {t('pages.viewService')}
                  <ArrowRightIcon className="ml-1 transition-transform group-hover:translate-x-1" />
                </span>
              </SmartLink>
            );
          })}

          <SmartLink to="/servicios" className="platform-card spotlight group g_service md:col-span-2 lg:col-span-1">
            <span className="text-forge text-sm font-semibold mb-3 md:mb-4">+{otherServices.length}</span>
            <h3 className="text-2xl font-semibold mb-3">{t('services.moreCount')}</h3>
            <p className="text-gray leading-relaxed mb-5 md:mb-6">{otherServices.map((service) => tr(service.title)).join(' · ')}</p>
            <span className="mt-auto text-link flex items-center text-sm font-semibold">
              {t('services.all')}
              <ArrowRightIcon className="ml-1 transition-transform group-hover:translate-x-1" />
            </span>
          </SmartLink>

          <div className="g_service opacity-0 translate-y-[60px] md:col-span-2 lg:col-span-3 flex flex-col sm:flex-row sm:items-end justify-between gap-6 rounded-3xl p-6 md:p-8 border border-forge/40 bg-gradient-to-br from-forge/15 via-neutral-950 to-neutral-950 shadow-[0_0_80px_-30px_rgba(255,106,26,0.5)]">
            <div>
              <h3 className="text-2xl md:text-3xl font-semibold">{t('services.ctaTitle')}</h3>
              <p className="text-gray-200 mt-3 max-w-xl leading-relaxed">{t('services.ctaText')}</p>
            </div>
            <a href="#contacto" className="btn !my-0 shrink-0">
              {t('hero.cta')}
              <ArrowRightIcon />
            </a>
          </div>
        </div>

        {showPrices[lang] && (
          <SmartLink to="/precios" className="group text-link inline-flex items-center gap-1 mt-8 text-lg font-semibold">
            {t('pricing.seeAll')}
            <ArrowRightIcon className="transition-transform group-hover:translate-x-1" />
          </SmartLink>
        )}

        <p className="text-gray text-sm font-semibold mt-14 mb-4">{t('services.more')}</p>
        <ul className="flex flex-wrap gap-2">
          {capabilities.map((capability) => (
            <li key={capability.en} className="chip !text-sm !px-4 !py-2">{tr(capability)}</li>
          ))}
        </ul>
      </div>
    </section>
  )
}

export default Services
