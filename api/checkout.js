import Stripe from 'stripe';
import { SITE_URL } from '../src/constants/site.js';
import { getServicePage } from '../src/content/services.js';
import { localizePath } from '../src/i18n/paths.js';
import { ATTRIBUTION, line } from './_lib/mail.js';

// Pago online de los servicios de precio cerrado (los que tienen `checkout` en src/content/services.js).
//   POST /api/checkout { service, lang, attribution } → { url } de Stripe Checkout
//   GET  /api/checkout?session_id=cs_…               → estado del pago, para la página de pago completado
// Variable de entorno (solo servidor): STRIPE_SECRET_KEY. El IVA lo calcula Stripe Tax (actívalo en Stripe › Tax).

const SESSION_ID = /^cs_(test|live)_[A-Za-z0-9]+$/;

let stripe;
const getStripe = () => (stripe ??= new Stripe(process.env.STRIPE_SECRET_KEY));

// origen de la visita, solo las claves conocidas y como texto (límites de metadata de Stripe)
const pickAttribution = (attribution) =>
  Object.fromEntries(ATTRIBUTION.map((key) => [key, line(attribution?.[key], 200)]).filter(([, value]) => value));

// Parámetros de la sesión de Checkout. El precio sale siempre de src/content/services.js, nunca del navegador:
// euros sin IVA en español; dólares en inglés (USA/UK). Con price.per "month" es una suscripción.
export const sessionParams = (page, lang, attribution = {}) => {
  const en = lang === 'en';
  const { price, checkout } = page;
  const recurring = price.per === 'month';
  const metadata = { service: page.slug, lang, ...pickAttribution(attribution) };
  const termsUrl = `${SITE_URL}${localizePath('/condiciones', lang)}`;

  return {
    mode: recurring ? 'subscription' : 'payment',
    line_items: [{
      quantity: 1,
      price_data: {
        currency: en ? 'usd' : 'eur',
        unit_amount: (en ? price.usd : price.amount) * 100,
        // "+ IVA": el impuesto se suma al precio publicado
        tax_behavior: 'exclusive',
        product_data: { name: checkout.product[lang], description: checkout.description[lang], metadata: { service: page.slug } },
        ...(recurring && { recurring: { interval: 'month' } }),
      },
    }],
    automatic_tax: { enabled: true },
    // empresas: NIF-IVA en la factura (y, si es de otro país de la UE, inversión del sujeto pasivo)
    tax_id_collection: { enabled: true },
    billing_address_collection: 'required',
    locale: en ? 'en' : 'es',
    metadata,
    ...(recurring
      ? { subscription_data: { metadata } }
      : { customer_creation: 'always', invoice_creation: { enabled: true, invoice_data: { metadata } }, payment_intent_data: { metadata } }),
    success_url: `${SITE_URL}${localizePath('/pago-completado', lang)}?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${SITE_URL}${localizePath(`/servicios/${page.slug}`, lang)}?checkout=cancelled`,
    custom_text: {
      submit: {
        message: en
          ? `By paying you accept our [terms of sale](${termsUrl}).`
          : `Al pagar aceptas las [condiciones de contratación](${termsUrl}).`,
      },
    },
  };
};

// GET: ¿se ha pagado? Solo lo necesario para la conversión (sin datos personales del cliente)
const paymentStatus = async (req, res) => {
  const id = String(req.query?.session_id ?? '');
  if (!SESSION_ID.test(id)) return res.status(400).json({ ok: false, error: 'invalid' });
  try {
    const session = await getStripe().checkout.sessions.retrieve(id);
    const paid = session.status === 'complete' && ['paid', 'no_payment_required'].includes(session.payment_status);
    return res.status(200).json({
      ok: true,
      paid,
      service: session.metadata?.service ?? null,
      mode: session.mode,
      currency: session.currency,
      // valor sin impuestos: es lo que interesa a las campañas
      value: (session.amount_subtotal ?? 0) / 100,
    });
  } catch (error) {
    console.error('[checkout] No se pudo consultar la sesión:', error.type, error.code, error.message);
    return res.status(404).json({ ok: false, error: 'not_found' });
  }
};

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!process.env.STRIPE_SECRET_KEY) {
    console.error('[checkout] Falta STRIPE_SECRET_KEY en las variables de entorno');
    return res.status(500).json({ ok: false, error: 'config' });
  }
  if (req.method === 'GET') return paymentStatus(req, res);
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ ok: false });
  }

  let body = req.body ?? {};
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      return res.status(400).json({ ok: false, error: 'invalid' });
    }
  }

  const page = getServicePage(String(body.service ?? ''));
  if (!page?.checkout) return res.status(400).json({ ok: false, error: 'invalid' });
  const lang = body.lang === 'en' ? 'en' : 'es';

  try {
    const session = await getStripe().checkout.sessions.create(sessionParams(page, lang, body.attribution));
    return res.status(200).json({ ok: true, url: session.url });
  } catch (error) {
    console.error('[checkout] Stripe no pudo crear el pago:', error.type, error.code, error.message);
    // solo el código (p. ej. falta activar Stripe Tax): sirve para diagnosticar sin exponer nada sensible
    return res.status(502).json({ ok: false, error: 'stripe', code: error.code ?? error.type });
  }
}
