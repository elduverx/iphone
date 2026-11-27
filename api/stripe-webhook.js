import Stripe from 'stripe';
import { BRAND_NAME } from '../src/constants/site.js';
import { getServicePage } from '../src/content/services.js';
import { ATTRIBUTION, detailsHtml, escapeHtml, getTransporter, line, mailSetup } from './_lib/mail.js';

// Aviso de venta: Stripe llama aquí cuando se completa un pago (evento checkout.session.completed) y te llega un
// email con el servicio, el importe, el cliente y la campaña de origen. Usa la firma estándar Request/Response para
// recibir el cuerpo sin procesar, que es lo que Stripe firma.
// Variables (solo servidor): STRIPE_SECRET_KEY y STRIPE_WEBHOOK_SECRET (whsec_…, al crear el endpoint
// https://<dominio>/api/stripe-webhook en Stripe › Desarrolladores › Webhooks).

const money = (cents, currency) =>
  new Intl.NumberFormat('es-ES', { style: 'currency', currency: currency.toUpperCase() }).format((cents ?? 0) / 100);

const notifySale = async (session) => {
  const setup = mailSetup();
  if (!setup) {
    console.error('[stripe-webhook] Sin SMTP configurado: la venta está en Stripe pero no se ha enviado el aviso');
    return;
  }

  const page = getServicePage(session.metadata?.service ?? '');
  const product = page?.checkout?.product.es ?? session.metadata?.service ?? 'Servicio';
  const monthly = session.mode === 'subscription' ? ' / mes' : '';
  const customer = session.customer_details ?? {};
  const taxIds = (customer.tax_ids ?? []).map((taxId) => taxId.value).join(', ');
  const dashboard = `https://dashboard.stripe.com/${session.livemode ? '' : 'test/'}${
    session.mode === 'subscription' ? `subscriptions/${session.subscription}` : `payments/${session.payment_intent}`
  }`;

  const details = [
    ['Servicio', product],
    ['Importe', `${money(session.amount_total, session.currency)}${monthly} (IVA: ${money(session.total_details?.amount_tax, session.currency)})`],
    ['Cliente', line(customer.name)],
    ['Email', line(customer.email)],
    ['NIF / IVA', taxIds],
    ['País', line(customer.address?.country)],
    ['Idioma', line(session.metadata?.lang)],
    ...ATTRIBUTION.map((key) => [key, line(session.metadata?.[key])]),
  ].filter(([, value]) => value);

  const test = session.livemode ? '' : '[PRUEBA] ';
  const plain = `${test}Nueva venta online.\n\n${details.map(([key, value]) => `${key}: ${value}`).join('\n')}\n\nStripe: ${dashboard}`;
  const html = `
    <p style="font-size:16px"><strong>${escapeHtml(test)}Nueva venta online.</strong> Escribe al cliente para empezar.</p>
    ${detailsHtml(details)}
    <p><a href="${escapeHtml(dashboard)}">Ver el pago en Stripe</a></p>`;

  await getTransporter().sendMail({
    from: { name: `Web ${BRAND_NAME}`, address: setup.sender },
    to: setup.recipient,
    // al darle a "Responder" le escribes directamente al cliente
    ...(customer.email && { replyTo: { name: line(customer.name) || customer.email, address: customer.email } }),
    subject: `${test}${BRAND_NAME} · Venta: ${product} · ${money(session.amount_total, session.currency)}${monthly}`,
    text: plain,
    html,
  });
};

export async function POST(request) {
  const { STRIPE_SECRET_KEY: key, STRIPE_WEBHOOK_SECRET: secret } = process.env;
  if (!key || !secret) {
    console.error('[stripe-webhook] Faltan STRIPE_SECRET_KEY o STRIPE_WEBHOOK_SECRET');
    return new Response('config', { status: 500 });
  }

  let event;
  try {
    event = await new Stripe(key).webhooks.constructEventAsync(await request.text(), request.headers.get('stripe-signature'), secret);
  } catch (error) {
    console.error('[stripe-webhook] Firma no válida:', error.message);
    return new Response('invalid signature', { status: 400 });
  }

  if (event.type === 'checkout.session.completed') {
    try {
      await notifySale(event.data.object);
    } catch (error) {
      // un 500 hace que Stripe reintente el aviso más tarde
      console.error('[stripe-webhook] No se pudo enviar el aviso:', error.code, error.message);
      return new Response('mail error', { status: 500 });
    }
  }
  return Response.json({ received: true });
}
