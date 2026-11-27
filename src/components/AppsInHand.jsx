import { useEffect, useRef, useState } from 'react';
import { useGSAP } from '@gsap/react';
import { phoneApps, phoneColors } from '../constants';
import { useLanguage } from '../i18n/LanguageContext';
import { animateWithGsap } from '../utils/animations';

// iPhone 3D que muestra apps reales. three.js (y el modelo) se cargan solo cuando la sección se acerca a la pantalla;
// hasta entonces, en el HTML pre-renderizado o sin WebGL, se ve un iPhone en CSS con la misma captura.
const MODEL_SOURCE = 'https://sketchfab.com/3d-models/apple-iphone-15-pro-max-black-df17520841214c1792fb8a44c6783ee7';

const AppsInHand = () => {
  const { t, tr } = useLanguage();
  const [app, setApp] = useState(phoneApps[0]);
  const [color, setColor] = useState(phoneColors[0]);
  const [ready, setReady] = useState(false);
  const stageRef = useRef(null);
  const canvasRef = useRef(null);
  const phoneRef = useRef(null);
  const latest = useRef({ app, color });
  latest.current = { app, color };

  useGSAP(() => {
    animateWithGsap('#inhand-title', { y: 0, opacity: 1 });
  }, []);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || typeof IntersectionObserver === 'undefined') return undefined;
    let cancelled = false;
    const observer = new IntersectionObserver(async ([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      try {
        const { mountPhone } = await import('./three/phoneScene');
        if (cancelled || !canvasRef.current) return;
        phoneRef.current = mountPhone(canvasRef.current, {
          screen: latest.current.app.screen,
          color: latest.current.color.hex,
          reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
          onReady: () => { if (!cancelled) setReady(true); },
        });
      } catch {
        // sin WebGL o sin red: se queda el iPhone en CSS
      }
    }, { rootMargin: '400px 0px' });
    observer.observe(stage);
    return () => {
      cancelled = true;
      observer.disconnect();
      phoneRef.current?.dispose();
      phoneRef.current = null;
    };
  }, []);

  useEffect(() => { phoneRef.current?.setScreen(app.screen); }, [app]);
  useEffect(() => { phoneRef.current?.setColor(color.hex); }, [color]);

  return (
    <section id="en-tu-mano" className="common-padding overflow-hidden">
      {/* móvil: título, iPhone y controles; escritorio: el iPhone a la derecha ocupando las dos filas */}
      <div className="screen-max-width grid md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] md:grid-rows-[auto_1fr] gap-x-10 gap-y-6">
        <div className="order-1 md:order-none md:col-start-1 md:row-start-1 md:self-end">
          <h2 id="inhand-title" className="section-heading">{t('inHand.title')}</h2>
          <p className="text-gray-200 text-lg leading-relaxed mt-2 max-w-md">{t('inHand.subtitle')}</p>
        </div>

        <div className="order-3 md:order-none md:col-start-1 md:row-start-2">
          <p id="inhand-apps" className="text-sm font-semibold text-gray mt-2 md:mt-6 mb-3">{t('inHand.appLabel')}</p>
          <div role="radiogroup" aria-labelledby="inhand-apps" className="flex flex-col gap-2 max-w-sm">
            {phoneApps.map((item) => {
              const active = item.id === app.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setApp(item)}
                  className={`text-left rounded-2xl px-5 py-4 border transition-all ${active ? 'bg-white/[0.08] border-forge/60 shadow-[0_0_40px_-15px_rgba(255,106,26,0.7)]' : 'bg-white/[0.02] border-white/10 hover:border-white/25'}`}
                >
                  <span className="block font-semibold text-white">{item.name}</span>
                  <span className="block text-sm text-gray mt-0.5">{tr(item.caption)}</span>
                </button>
              );
            })}
          </div>

          <p id="inhand-colors" className="text-sm font-semibold text-gray mt-8 mb-3">
            {t('inHand.colorLabel')}: <span className="text-gray-200 font-normal">{tr(color.label)}</span>
          </p>
          <div role="radiogroup" aria-labelledby="inhand-colors" className="flex gap-3">
            {phoneColors.map((item) => {
              const active = item.id === color.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  aria-label={tr(item.label)}
                  title={tr(item.label)}
                  onClick={() => setColor(item)}
                  className={`w-9 h-9 rounded-full border-2 transition-all ${active ? 'border-white scale-110' : 'border-white/20 hover:border-white/50'}`}
                  style={{ backgroundColor: item.hex }}
                />
              );
            })}
          </div>
        </div>

        <div ref={stageRef} className="order-2 md:order-none relative h-[520px] md:h-[680px] md:col-start-2 md:row-start-1 md:row-span-2 md:self-center">
          <div className="absolute inset-0 rounded-full bg-[radial-gradient(closest-side,rgba(255,106,26,0.22),transparent)] blur-2xl pointer-events-none" aria-hidden="true" />
          <canvas
            ref={canvasRef}
            role="img"
            aria-label={`${t('inHand.canvasLabel')}: ${app.name}`}
            className={`absolute inset-0 w-full h-full cursor-grab active:cursor-grabbing transition-opacity duration-700 ${ready ? 'opacity-100' : 'opacity-0'}`}
          />
          {/* iPhone en CSS: HTML pre-renderizado, carga y navegadores sin WebGL */}
          <div aria-hidden="true" className={`absolute inset-0 flex-center pointer-events-none transition-opacity duration-500 ${ready ? 'opacity-0' : 'opacity-100'}`}>
            <div className="h-[74%] aspect-[1320/2868] rounded-[2.6rem] border-[9px] border-neutral-700 bg-black overflow-hidden shadow-[0_40px_80px_-20px_rgba(0,0,0,0.8)]">
              <img src={app.screen} alt="" loading="lazy" className="w-full h-full object-cover" />
            </div>
          </div>
          <p className="absolute bottom-0 inset-x-0 text-center text-xs text-gray">
            {t('inHand.drag')} · {t('inHand.credit')}{' '}
            <a href={MODEL_SOURCE} target="_blank" rel="noopener" className="underline hover:text-gray-200">polyman</a>,{' '}
            <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener license" className="underline hover:text-gray-200">CC BY 4.0</a>
          </p>
        </div>
      </div>
    </section>
  );
};

export default AppsInHand;
