import nodemailer from 'nodemailer';

// Correo compartido por las funciones (formulario de contacto y avisos de venta). Vercel no publica como
// función nada que empiece por "_". Variables de entorno, solo en el servidor (sin prefijo VITE_):
// SMTP_HOST, SMTP_PORT (465 = SSL), SMTP_USER, SMTP_PASS, MAIL_TO (quién recibe) y MAIL_FROM (remitente,
// por defecto SMTP_USER).

// origen de la visita que manda la web (ver src/utils/tracking.js)
export const ATTRIBUTION = ['landing', 'referrer', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'gclid', 'gbraid', 'wbraid', 'fbclid', 'oppref'];

// una línea (sin saltos, para cabeceras como el asunto) y texto libre, ambos con tope de longitud
export const line = (value, max = 300) => String(value ?? '').replace(/[\r\n]+/g, ' ').trim().slice(0, max);
export const text = (value, max) => String(value ?? '').trim().slice(0, max);
// sin comas, punto y coma, comillas dobles, paréntesis, corchetes ni <> : una sola dirección, nunca una lista
export const isEmail = (value) => value.length <= 254 && /^[^\s@,;:<>"()[\]\\]+@[^\s@,;:<>"()[\]\\]+\.[^\s@,;:<>"()[\]\\]+$/.test(value);
export const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

// Email de una variable de entorno tal como suele pegarse en Vercel: con espacios, entre comillas
// o con nombre ("Swiftcraft <info@ioscraft.app>"). Devuelve solo la dirección, o '' si no es válida.
const envEmail = (value) => {
  const raw = String(value ?? '').trim().replace(/^["']+|["']+$/g, '');
  const address = (raw.match(/<([^>]+)>/)?.[1] ?? raw).trim();
  return isEmail(address) ? address : '';
};

// remitente y destinatario de los avisos, o null si falta configuración
export const mailSetup = () => {
  const sender = envEmail(process.env.MAIL_FROM) || envEmail(process.env.SMTP_USER);
  const recipient = envEmail(process.env.MAIL_TO);
  return process.env.SMTP_HOST && sender && recipient ? { sender, recipient } : null;
};

let transporter;
export const getTransporter = () => {
  const port = Number(process.env.SMTP_PORT || 465);
  transporter ??= nodemailer.createTransport({
    host: process.env.SMTP_HOST.trim(),
    port,
    secure: port === 465,
    auth: { user: process.env.SMTP_USER?.trim(), pass: process.env.SMTP_PASS },
    // por debajo del límite de la función en Vercel, para responder con un error claro y no con un 504
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    socketTimeout: 8000,
  });
  return transporter;
};

// tabla de detalles [[clave, valor]] para el cuerpo HTML de los avisos
export const detailsHtml = (details) => `
    <table style="font-size:13px;color:#555;border-collapse:collapse">
      ${details.map(([key, value]) => `<tr><td style="padding:2px 12px 2px 0">${escapeHtml(key)}</td><td>${escapeHtml(value)}</td></tr>`).join('')}
    </table>`;
