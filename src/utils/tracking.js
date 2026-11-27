import { tracking } from '../constants';

// Medición de campañas: Google Analytics 4, Google Ads, Meta Pixel y el píxel de anuncios de ChatGPT (OpenAI).
// Nada se carga hasta que el visitante acepta en el aviso de cookies (modo básico, RGPD/LSSI).

const CONSENT_KEY = 'swiftcraft-consent';
export const CONSENT_OPEN_EVENT = 'swiftcraft:consent-open';

export const hasTracking = Boolean(tracking.gaId || tracking.adsId || tracking.metaPixelId || tracking.openaiPixelId);

let tagsLoaded = false;

// Origen de la visita (UTM, gclid, oppref de ChatGPT…). Vive en memoria, sin cookies: viaja con el formulario
// para saber qué campaña trajo cada contacto, aunque el visitante rechace las cookies.
const attribution = {};
const ATTRIBUTION_PARAMS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'gclid', 'gbraid', 'wbraid', 'fbclid', 'oppref'];

const captureAttribution = () => {
  const params = new URLSearchParams(window.location.search);
  ATTRIBUTION_PARAMS.forEach((key) => {
    const value = params.get(key);
    if (value) attribution[key] = value.slice(0, 200);
  });
  attribution.landing = window.location.pathname;
  if (document.referrer && !document.referrer.startsWith(window.location.origin)) {
    attribution.referrer = document.referrer.slice(0, 200);
  }
};

export const getAttribution = () => attribution;

export const getConsent = () => {
  try {
    return localStorage.getItem(CONSENT_KEY);
  } catch {
    return null;
  }
};

const loadScript = (src) => {
  const script = document.createElement('script');
  script.async = true;
  script.src = src;
  document.head.appendChild(script);
};

const googleConsent = (state) => ({ ad_storage: state, analytics_storage: state, ad_user_data: state, ad_personalization: state });

// identificador de cada conversión, para que OpenAI no la cuente dos veces si también llega por servidor
const eventId = () => (crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`);

const loadTags = () => {
  if (tagsLoaded || !hasTracking) return;
  tagsLoaded = true;

  const googleIds = [tracking.gaId, tracking.adsId].filter(Boolean);
  if (googleIds.length) {
    window.dataLayer = window.dataLayer || [];
    // gtag.js necesita el objeto arguments tal cual
    window.gtag = function gtag() {
      window.dataLayer.push(arguments);
    };
    window.gtag('consent', 'default', googleConsent('granted'));
    window.gtag('js', new Date());
    googleIds.forEach((id) => window.gtag('config', id));
    loadScript(`https://www.googletagmanager.com/gtag/js?id=${googleIds[0]}`);
  }

  if (tracking.metaPixelId) {
    // equivalente al snippet oficial de Meta: encola llamadas hasta que carga fbevents.js
    const fbq = function fbq(...args) {
      fbq.callMethod ? fbq.callMethod(...args) : fbq.queue.push(args);
    };
    fbq.push = fbq;
    fbq.loaded = true;
    fbq.version = '2.0';
    fbq.queue = [];
    window.fbq = fbq;
    window._fbq = fbq;
    loadScript('https://connect.facebook.net/en_US/fbevents.js');
    fbq('init', tracking.metaPixelId);
    fbq('track', 'PageView');
  }

  if (tracking.openaiPixelId) {
    // equivalente al snippet oficial de OpenAI: encola llamadas hasta que carga oaiq.min.js.
    // No cuenta visitas por sí solo: cada evento se lanza a mano (page_viewed, lead_created…)
    const oaiq = function oaiq() {
      oaiq.q.push(arguments);
    };
    oaiq.q = [];
    window.oaiq = oaiq;
    loadScript('https://bzrcdn.openai.com/sdk/oaiq.min.js');
    oaiq('init', { pixelId: tracking.openaiPixelId, debug: import.meta.env.DEV });
    oaiq('measure', 'page_viewed', { type: 'contents' });
  }
};

export const setConsent = (value) => {
  try {
    localStorage.setItem(CONSENT_KEY, value);
  } catch {
    // sin persistencia: se volverá a preguntar en la próxima visita
  }
  if (value === 'granted') {
    // si ya estaban cargadas en esta visita (se habían revocado), se reactivan
    if (tagsLoaded) {
      window.gtag?.('consent', 'update', googleConsent('granted'));
      window.fbq?.('consent', 'grant');
      window.oaiq?.('consent', true);
    }
    loadTags();
  } else if (tagsLoaded) {
    window.gtag?.('consent', 'update', googleConsent('denied'));
    window.fbq?.('consent', 'revoke');
    // además borra sus cookies (__oppref, __obref)
    window.oaiq?.('consent', false);
  }
};

export const openConsent = () => window.dispatchEvent(new Event(CONSENT_OPEN_EVENT));

const canTrack = () => tagsLoaded && getConsent() === 'granted';

const adsConversion = (label) => {
  if (tracking.adsId && label) window.gtag?.('event', 'conversion', { send_to: `${tracking.adsId}/${label}` });
};

// Formulario enviado: la conversión principal de las campañas
export const trackLead = (params = {}) => {
  if (!canTrack()) return;
  window.gtag?.('event', 'generate_lead', params);
  adsConversion(tracking.adsLeadLabel);
  window.fbq?.('track', 'Lead', params);
  window.oaiq?.('measure', 'lead_created', { type: 'customer_action' }, { event_id: eventId() });
};

// Contacto directo: whatsapp | email | phone
export const trackContact = (method) => {
  if (!canTrack()) return;
  window.gtag?.('event', 'contact', { method });
  adsConversion(tracking.adsContactLabel);
  window.fbq?.('track', 'Contact', { method });
  window.oaiq?.('measure', 'custom', { type: 'custom' }, { custom_event_name: `contact_${method}`, event_id: eventId() });
};

// Empieza el pago online (antes de ir a Stripe). Las monedas van en ISO en mayúsculas (Stripe las da en minúsculas).
export const trackCheckoutStart = ({ service, value, currency: rawCurrency }) => {
  if (!canTrack()) return;
  const currency = rawCurrency.toUpperCase();
  window.gtag?.('event', 'begin_checkout', { value, currency, items: [{ item_id: service }] });
  window.fbq?.('track', 'InitiateCheckout', { value, currency, content_ids: [service] });
  window.oaiq?.('measure', 'checkout_started', { type: 'contents', amount: Math.round(value * 100), currency }, { event_id: eventId() });
};

// Venta completada (página de pago completado). El id de la sesión de Stripe evita contarla dos veces.
export const trackPurchase = ({ service, value, currency: rawCurrency, transactionId, subscription }) => {
  if (!canTrack()) return;
  const currency = rawCurrency.toUpperCase();
  window.gtag?.('event', 'purchase', { transaction_id: transactionId, value, currency, items: [{ item_id: service }] });
  if (tracking.adsId && tracking.adsPurchaseLabel) {
    window.gtag?.('event', 'conversion', { send_to: `${tracking.adsId}/${tracking.adsPurchaseLabel}`, value, currency, transaction_id: transactionId });
  }
  window.fbq?.('track', subscription ? 'Subscribe' : 'Purchase', { value, currency, content_ids: [service] }, { eventID: transactionId });
  const amount = Math.round(value * 100);
  if (subscription) {
    window.oaiq?.('measure', 'subscription_created', { type: 'plan_enrollment', plan_id: service, amount, currency }, { event_id: transactionId });
  } else {
    window.oaiq?.('measure', 'order_created', { type: 'contents', amount, currency }, { event_id: transactionId });
  }
};

// GA4 ya mide los cambios de ruta (medición mejorada); Meta y OpenAI necesitan el aviso explícito
export const trackPageView = () => {
  if (!canTrack()) return;
  window.fbq?.('track', 'PageView');
  window.oaiq?.('measure', 'page_viewed', { type: 'contents' });
};

// Clics en enlaces de WhatsApp, email o teléfono, estén donde estén
const contactMethod = (href) => {
  if (href.startsWith('https://wa.me/')) return 'whatsapp';
  if (href.startsWith('mailto:')) return 'email';
  if (href.startsWith('tel:')) return 'phone';
  return null;
};

export const initTracking = () => {
  captureAttribution();
  document.addEventListener('click', (e) => {
    const method = contactMethod(e.target.closest?.('a[href]')?.getAttribute('href') ?? '');
    if (method) trackContact(method);
  });
  if (getConsent() === 'granted') loadTags();
};
