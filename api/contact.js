import { BRAND_NAME, SITE_URL } from '../src/constants/site.js';
import { ATTRIBUTION, detailsHtml, escapeHtml, getTransporter, isEmail, line, mailSetup, text } from './_lib/mail.js';

// Formulario de contacto. Vercel lo publica como función (POST /api/contact) y envía cada lead
// a tu buzón por SMTP con Nodemailer (configuración en api/_lib/mail.js).

const NEEDS = { 'new-app': 'App nueva', 'fix-app': 'Mejorar o arreglar una app', other: 'Otra cosa' };
// presupuesto aproximado (opcional): rangos en euros en la web en español y en dólares en la inglesa (ver `budgets` en src/constants)
const BUDGETS = {
  es: { xs: 'Menos de 3.000 €', s: '3.000 – 10.000 €', m: '10.000 – 25.000 €', l: 'Más de 25.000 €', unknown: 'Aún no lo sabe' },
  en: { xs: 'Menos de 5.000 $', s: '5.000 – 15.000 $', m: '15.000 – 40.000 $', l: 'Más de 40.000 $', unknown: 'Aún no lo sabe' },
};
// un humano tarda más que esto en rellenar el formulario; los bots lo envían al instante
const MIN_FILL_MS = 1500;

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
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

  // trampas anti-spam: se responde "ok" para que el bot no lo reintente
  if (body.website || !(Number(body.elapsed) >= MIN_FILL_MS)) {
    return res.status(200).json({ ok: true });
  }

  const name = line(body.name, 120);
  const email = line(body.email, 200);
  const message = text(body.message, 5000);
  if (!name || !isEmail(email) || !message) {
    return res.status(400).json({ ok: false, error: 'invalid' });
  }

  const setup = mailSetup();
  if (!setup) {
    console.error('[contact] Revisa SMTP_HOST, SMTP_USER/MAIL_FROM y MAIL_TO: falta alguna o no es un email válido');
    return res.status(500).json({ ok: false, error: 'config' });
  }

  const need = Object.hasOwn(NEEDS, body.need) ? NEEDS[body.need] : NEEDS.other;
  // solo valores conocidos: lo que llega del navegador no se mete tal cual en el asunto
  const budgets = Object.hasOwn(BUDGETS, body.language) ? BUDGETS[body.language] : BUDGETS.es;
  const budget = Object.hasOwn(budgets, body.budget) ? budgets[body.budget] : '';
  const details = [
    ['Necesidad', need],
    ['Presupuesto', budget],
    ['Idioma', line(body.language, 5)],
    ['Página', line(body.page)],
    ...ATTRIBUTION.map((key) => [key, line(body[key])]),
  ].filter(([, value]) => value);

  const plain = `${message}\n\n— ${name} <${email}>\n\n${details.map(([key, value]) => `${key}: ${value}`).join('\n')}`;
  const html = `
    <p style="font-size:16px;white-space:pre-wrap">${escapeHtml(message)}</p>
    <p><strong>${escapeHtml(name)}</strong> · <a href="mailto:${escapeHtml(email)}">${escapeHtml(email)}</a></p>
    ${detailsHtml(details)}
    <p style="font-size:12px;color:#999">Enviado desde el formulario de ${escapeHtml(SITE_URL)}</p>`;

  try {
    await getTransporter().sendMail({
      from: { name: `Web ${BRAND_NAME}`, address: setup.sender },
      to: setup.recipient,
      // al darle a "Responder" le escribes directamente al cliente
      replyTo: { name, address: email },
      subject: [BRAND_NAME, name, need, budget].filter(Boolean).join(' · '),
      text: plain,
      html,
    });
    return res.status(200).json({ ok: true });
  } catch (error) {
    console.error('[contact] No se pudo enviar el email:', error.code, error.responseCode, error.message);
    // solo el código (EAUTH, ECONNECTION, EENVELOPE…): sirve para diagnosticar sin exponer nada sensible
    return res.status(502).json({ ok: false, error: 'smtp', code: error.code, responseCode: error.responseCode });
  }
}
