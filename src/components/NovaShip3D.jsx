import { useEffect, useRef, useState } from 'react';
import { useLanguage } from '../i18n/LanguageContext';
import SmartLink from './SmartLink';
import { ArrowRightIcon } from './Icons';

// Nave de NOVA RIFT en 3D. three.js y el modelo se cargan solo cuando la sección se acerca a la pantalla;
// mientras tanto (y sin WebGL) se ve el póster del juego.
const NovaShip3D = ({ showCaseLink = false }) => {
  const { t } = useLanguage();
  const [ready, setReady] = useState(false);
  const stageRef = useRef(null);
  const canvasRef = useRef(null);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || typeof IntersectionObserver === 'undefined') return undefined;
    let cancelled = false;
    let ship;
    const observer = new IntersectionObserver(async ([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      try {
        const { mountShip } = await import('./three/shipScene');
        if (cancelled || !canvasRef.current) return;
        ship = mountShip(canvasRef.current, {
          reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
          onReady: () => { if (!cancelled) setReady(true); },
        });
      } catch {
        // sin WebGL: se queda el póster
      }
    }, { rootMargin: '400px 0px' });
    observer.observe(stage);
    return () => {
      cancelled = true;
      observer.disconnect();
      ship?.dispose();
    };
  }, []);

  return (
    <section className="common-padding">
      <div className="screen-max-width">
        <div className="md:flex items-end justify-between gap-10 mb-8">
          <div className="max-w-2xl">
            <p className="text-forge-light font-semibold text-sm mb-3">{t('ship3d.eyebrow')}</p>
            <h2 className="text-3xl md:text-5xl font-semibold tracking-tight">{t('ship3d.title')}</h2>
            <p className="text-gray-200 text-lg leading-relaxed mt-4">{t('ship3d.subtitle')}</p>
          </div>
          {showCaseLink && (
            <SmartLink to="/casos/nova-rift" className="btn-ghost shrink-0">
              {t('ship3d.case')}
              <ArrowRightIcon />
            </SmartLink>
          )}
        </div>

        <div ref={stageRef} className="relative aspect-[4/5] sm:aspect-video rounded-[2.5rem] overflow-hidden border border-white/10 bg-[#04050a]">
          <img
            src="/assets/apps/nova-rift/poster.jpg"
            alt=""
            loading="lazy"
            className={`absolute inset-0 w-full h-full object-cover object-right transition-opacity duration-700 ${ready ? 'opacity-0' : 'opacity-60'}`}
          />
          <canvas
            ref={canvasRef}
            role="img"
            aria-label={t('ship3d.canvasLabel')}
            className={`absolute inset-0 w-full h-full cursor-grab active:cursor-grabbing transition-opacity duration-1000 ${ready ? 'opacity-100' : 'opacity-0'}`}
          />
          <div className="absolute bottom-0 inset-x-0 p-5 md:p-7 flex flex-wrap items-end justify-between gap-3 pointer-events-none bg-gradient-to-t from-black/70 to-transparent">
            <div>
              <p className="font-semibold tracking-[0.2em] text-sm">SOLARION V</p>
              <p className="text-xs text-gray-200 mt-1">{t('ship3d.stats')}</p>
            </div>
            <p className="text-xs text-gray">{t('ship3d.drag')}</p>
          </div>
        </div>
      </div>
    </section>
  );
};

export default NovaShip3D;
