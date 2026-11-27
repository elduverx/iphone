import { useState } from 'react';
import { useLanguage } from '../i18n/LanguageContext';
import { priceText } from '../utils';
import { getAttribution, trackCheckoutStart } from '../utils/tracking';
import { ArrowRightIcon } from './Icons';

const LockIcon = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <rect x="5" y="11" width="14" height="10" rx="2.5" />
    <path d="M8 11V8a4 4 0 0 1 8 0v3" />
  </svg>
);

// "Pagar y empezar ya · 290 € + IVA": pide a /api/checkout una sesión de Stripe para este servicio y lleva al
// cliente al pago. El precio lo pone el servidor; aquí solo se muestra (showPrice=false si ya se ve al lado).
const BuyButton = ({ page, className = '', showPrice = true, fullWidth = false }) => {
  const { t, lang } = useLanguage();
  const [status, setStatus] = useState('idle'); // idle | loading | error
  const label = priceText(page.price, lang, '', t('price.vat'));

  const buy = async () => {
    setStatus('loading');
    trackCheckoutStart({
      service: page.slug,
      value: lang === 'en' ? page.price.usd : page.price.amount,
      currency: lang === 'en' ? 'usd' : 'eur',
    });
    try {
      const response = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ service: page.slug, lang, attribution: getAttribution() }),
      });
      const data = await response.json();
      if (!response.ok || !data.url) throw new Error(data.code || response.statusText);
      window.location.assign(data.url);
    } catch {
      setStatus('error');
    }
  };

  return (
    <div className={className}>
      <button type="button" onClick={buy} disabled={status === 'loading'} className={`btn !my-0 disabled:opacity-60 ${fullWidth ? 'w-full' : ''}`}>
        <LockIcon />
        {status === 'loading' ? t('checkout.loading') : showPrice ? `${t('checkout.buy')} · ${label}` : t('checkout.buy')}
        {status !== 'loading' && <ArrowRightIcon />}
      </button>
      {status === 'error' && <p role="alert" className="text-sm text-red-400 mt-3 max-w-md">{t('checkout.error')}</p>}
    </div>
  );
};

export default BuyButton;
