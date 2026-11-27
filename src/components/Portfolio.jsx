import { useState } from 'react';
import { portfolio, portfolioCategories } from '../constants';
import { useLanguage } from '../i18n/LanguageContext';
import SmartLink from './SmartLink';
import { ArrowRightIcon } from './Icons';

// Todos los proyectos, filtrables por categoría. Cada tarjeta lleva a su caso de estudio o a la App Store.
const Portfolio = () => {
  const { t, tr } = useLanguage();
  const [category, setCategory] = useState('all');
  const items = category === 'all' ? portfolio : portfolio.filter((item) => item.categories.includes(category));
  const count = (id) => (id === 'all' ? portfolio.length : portfolio.filter((item) => item.categories.includes(id)).length);

  return (
    <section id="proyectos" className="sm:px-10 px-5 pb-24">
      <div className="screen-max-width">
        <div role="group" aria-label={t('portfolio.filter')} className="flex gap-2 overflow-x-auto pb-2 mb-8 -mx-5 px-5 sm:mx-0 sm:px-0 sm:flex-wrap">
          {portfolioCategories.map((item) => {
            const active = item.id === category;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={active}
                onClick={() => setCategory(item.id)}
                className={`shrink-0 rounded-full px-5 py-2.5 text-sm font-semibold border transition-all ${active ? 'bg-white text-black border-white' : 'bg-white/[0.04] text-gray-200 border-white/10 hover:border-white/30'}`}
              >
                {tr(item.label)} <span className={active ? 'text-black/50' : 'text-gray'}>{count(item.id)}</span>
              </button>
            );
          })}
        </div>

        <p className="sr-only" aria-live="polite">{items.length} {t('portfolio.results')}</p>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-5">
          {items.map((item, i) => (
            <article
              key={`${category}-${item.id}`}
              className="glass-card spotlight group flex flex-col overflow-hidden hover:border-white/20 transition-colors animate-fade-up"
              style={{ animationDelay: `${Math.min(i, 8) * 45}ms` }}
            >
              <div className="relative aspect-video overflow-hidden bg-black">
                {item.image ? (
                  <img src={item.image} alt="" loading="lazy" className="w-full h-full object-cover object-right transition-transform duration-700 group-hover:scale-105" />
                ) : (
                  <div className="w-full h-full flex-center bg-[radial-gradient(circle_at_50%_60%,rgba(255,106,26,0.35),transparent_60%),linear-gradient(to_bottom,#1c1c1e,#0b0b0c)]">
                    <img src={item.icon} alt="" loading="lazy" className="w-24 h-24 rounded-[22%] shadow-[0_20px_50px_-10px_rgba(0,0,0,0.9)] transition-transform duration-700 group-hover:scale-110" />
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-[#0c0c0d] via-transparent to-transparent" />
                {item.client && <span className="absolute top-4 left-4 chip !bg-white !text-black">{t('portfolio.client')}</span>}
              </div>

              <div className="flex flex-col flex-1 p-6 md:p-7">
                <div className="flex items-center gap-3 mb-3">
                  <img src={item.icon} alt="" width={40} height={40} loading="lazy" className="w-10 h-10 rounded-[22%] border border-white/10" />
                  <h3 className="text-xl font-semibold">{item.name}</h3>
                </div>
                <p className="text-gray-200 leading-relaxed mb-5">{tr(item.summary)}</p>
                <div className="flex flex-wrap gap-1.5 mb-6">
                  {item.platforms.map((platform) => (
                    <span key={platform} className="chip !bg-forge/15 !text-forge-light">{platform}</span>
                  ))}
                </div>
                <div className="mt-auto flex flex-wrap gap-x-6 gap-y-2 text-sm font-semibold">
                  {item.caseSlug && (
                    <SmartLink to={`/casos/${item.caseSlug}`} className="text-link flex items-center">
                      {t('pages.viewCase')}
                      <ArrowRightIcon className="ml-1 transition-transform group-hover:translate-x-1" />
                    </SmartLink>
                  )}
                  {item.appStoreUrl && (
                    <a href={item.appStoreUrl} target="_blank" rel="noopener" className="text-link flex items-center">
                      {t('highlights.appStore')}
                      <ArrowRightIcon className="ml-1" />
                    </a>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
};

export default Portfolio;
