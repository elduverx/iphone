// Servidor de producción para el VPS (sustituye a Vercel). Sin dependencias: solo node:http.
// - Sirve la web pre-renderizada de dist/ igual que vercel.json (cleanUrls y sin barra final).
// - Publica las funciones de api/ sin tocarlas: contact y checkout con la firma (req, res) de Vercel, y
//   stripe-webhook con la firma estándar Request/Response, que recibe el cuerpo sin procesar que firma Stripe.
// Arranque: npm run build && npm start → http://localhost:3000 (PORT y HOSTNAME para cambiarlo).

import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import contact from '../api/contact.js';
import checkout from '../api/checkout.js';
import { POST as stripeWebhook } from '../api/stripe-webhook.js';
import { SHOW_PRICES, SITE_URL } from '../src/constants/site.js';

const ROOT = fileURLToPath(new URL('../dist', import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOSTNAME || '0.0.0.0';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.mp4': 'video/mp4',
  '.wasm': 'application/wasm',
  '.glb': 'model/gltf-binary',
  '.webm': 'video/webm',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.webmanifest': 'application/manifest+json',
};

// los JS/CSS que genera Vite llevan hash en el nombre (assets/app-rk6VYK0Q.js): se pueden cachear para siempre.
// Lo copiado de public/assets/ (vídeos, capturas, logos) no lo lleva, así que se cachea poco.
const HASHED = /^\/assets\/[^/]+-[A-Za-z0-9_-]{8}\.(js|css)$/;

const cacheControl = (pathname, type) => {
  if (HASHED.test(pathname)) return 'public, max-age=31536000, immutable';
  if (type.startsWith('text/html') || type.startsWith('application/json')) return 'no-cache';
  // vídeos, imágenes y modelos: un día en caché y revalidación en segundo plano durante una semana
  return 'public, max-age=86400, stale-while-revalidate=604800';
};

// ---------- Seguridad ----------

// Cabeceras en todas las respuestas. La CSP deja pasar solo lo que la web usa: sus propios ficheros y, con
// consentimiento de cookies, las etiquetas de Google, Meta y OpenAI (src/utils/tracking.js). 'unsafe-inline' en
// script-src hace falta por el script de arranque del pre-render y el de Google; el resto de la política
// (sin object, sin <base> ajeno, sin iframes propios, formularios solo hacia aquí) sigue protegiendo.
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://www.googletagmanager.com https://connect.facebook.net https://bzrcdn.openai.com",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "media-src 'self' blob: data:",
  "font-src 'self' data:",
  "connect-src 'self' data: blob: https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com https://*.doubleclick.net https://www.google.com https://www.facebook.com https://connect.facebook.net https://*.openai.com",
  "frame-src https://www.googletagmanager.com https://*.doubleclick.net https://www.facebook.com",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  'upgrade-insecure-requests',
].join('; ');

const SECURITY_HEADERS = {
  'Content-Security-Policy': CSP,
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Strict-Transport-Security': 'max-age=31536000',
};

// IP del visitante. Delante va Caddy, que añade la IP real al final de X-Forwarded-For: se lee la última
// entrada (la que puso él) y no la primera (la que podría haber inventado el cliente). En IPv6 se agrupa por /64.
const clientIp = (req) => {
  const forwarded = String(req.headers['x-forwarded-for'] ?? '').split(',').pop().trim();
  const ip = forwarded || req.socket.remoteAddress || '?';
  return ip.includes(':') && !ip.startsWith('::ffff:') ? ip.split(':').slice(0, 4).join(':') : ip;
};

// Límite de peticiones en memoria (ventana fija). Devuelve 0 si pasa, o los segundos que faltan para volver a intentarlo.
const buckets = new Map();
const MAX_BUCKETS = 20000;
const hit = (key, max, windowMs) => {
  const now = Date.now();
  let bucket = buckets.get(key);
  if (!bucket || bucket.reset <= now) {
    if (buckets.size >= MAX_BUCKETS) buckets.clear();
    bucket = { count: 0, reset: now + windowMs };
    buckets.set(key, bucket);
  }
  bucket.count += 1;
  return bucket.count <= max ? 0 : Math.max(1, Math.ceil((bucket.reset - now) / 1000));
};
setInterval(() => {
  const now = Date.now();
  for (const [key, bucket] of buckets) if (bucket.reset <= now) buckets.delete(key);
}, 60_000).unref();

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
// [ruta, método] → límites por IP (y, si lo lleva, uno global). Un lead real manda uno o dos mensajes: 5 por hora sobra.
const LIMITS = {
  'POST /api/contact': { max: 5, windowMs: HOUR, globalMax: 100 },
  'POST /api/checkout': { max: 15, windowMs: 10 * MINUTE },
  'GET /api/checkout': { max: 60, windowMs: 10 * MINUTE },
  'POST /api/stripe-webhook': { max: 120, windowMs: MINUTE },
};

// Un navegador manda siempre Origin en los POST entre sitios: si no es esta web, se rechaza (evita que otra página
// dispare el formulario o el pago desde el navegador de un visitante). Sin Origin (curl, servidores) lo frena el límite.
const sameOrigin = (req) => {
  const origin = req.headers.origin;
  if (!origin) return true;
  try {
    const { host, hostname } = new URL(origin);
    const site = new URL(SITE_URL).hostname;
    return hostname === site || hostname === `www.${site}` || host === req.headers.host;
  } catch {
    return false;
  }
};

// Ruta local segura para un Location: una sola barra al principio. Con "//evil.com" el navegador saltaría a otro sitio.
const localPath = (value) => `/${value.replace(/^[/\\]+/, '')}`;

// ---------- API ----------

class TooLarge extends Error {}

const readBody = (req, limit) =>
  new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      // se sigue leyendo (y descartando) para poder contestar 413 en vez de cortar la conexión
      if (size > limit) return reject(new TooLarge());
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });

const sendJson = (res, status, data) => {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(data));
};

// Firma de Vercel para Node: req.body, req.query, res.status() y res.json().
// El cuerpo llega como texto: las funciones ya hacen JSON.parse y responden 400 si no es válido.
const vercelHandler = (handler, limit) => async (req, res, url) => {
  const raw = req.method === 'GET' || req.method === 'HEAD' ? Buffer.alloc(0) : await readBody(req, limit);
  req.query = Object.fromEntries(url.searchParams);
  req.body = raw.length ? raw.toString('utf8') : undefined;
  res.status = (code) => {
    res.statusCode = code;
    return res;
  };
  res.json = (data) => {
    if (!res.hasHeader('Content-Type')) res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify(data));
    return res;
  };
  await handler(req, res);
};

// Firma estándar: un Request con el cuerpo tal cual (la firma de Stripe se calcula sobre esos bytes).
const webHandler = (handlers, limit) => async (req, res, url) => {
  const handler = handlers[req.method];
  if (!handler) {
    res.setHeader('Allow', Object.keys(handlers).join(', '));
    return sendJson(res, 405, { ok: false });
  }
  const body = await readBody(req, limit);
  const headers = new Headers();
  for (const [key, value] of Object.entries(req.headers)) {
    for (const item of [].concat(value)) headers.append(key, item);
  }
  const response = await handler(new Request(url, { method: req.method, headers, body: body.length ? body : undefined }));
  res.writeHead(response.status, Object.fromEntries(response.headers));
  res.end(Buffer.from(await response.arrayBuffer()));
};

const API = {
  '/api/contact': vercelHandler(contact, 100 * 1024),
  '/api/checkout': vercelHandler(checkout, 100 * 1024),
  '/api/stripe-webhook': webHandler({ POST: stripeWebhook }, 1024 * 1024),
};

// ---------- Web estática ----------

// /servicios/x → dist/servicios/x/index.html (dirStyle "nested" de vite-react-ssg), o el fichero tal cual
const findFile = async (pathname) => {
  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return null;
  }
  if (decoded.includes('\0')) return null;
  // nada oculto (.env, .git…): solo /.well-known/ (security.txt)
  if (decoded.split('/').some((part) => part.startsWith('.') && part !== '.well-known' && part !== '')) return null;
  const base = path.join(ROOT, decoded);
  if (base !== ROOT && !base.startsWith(ROOT + path.sep)) return null;

  for (const file of [base, path.join(base, 'index.html'), `${base}.html`]) {
    try {
      const info = await stat(file);
      if (info.isFile()) return { file, info };
    } catch {
      // no existe: siguiente candidato
    }
  }
  return null;
};

// Range de un solo tramo (bytes=inicio-fin): Safari no reproduce un <video> sin respuestas 206
const parseRange = (header, size) => {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header ?? '');
  if (!match || (!match[1] && !match[2])) return null;
  let start;
  let end;
  if (match[1]) {
    start = Number(match[1]);
    end = match[2] ? Math.min(Number(match[2]), size - 1) : size - 1;
  } else {
    start = Math.max(size - Number(match[2]), 0);
    end = size - 1;
  }
  return start <= end && start < size ? { start, end } : 'invalid';
};

const sendFile = (req, res, { file, info }, pathname, status = 200) => {
  const type = TYPES[path.extname(file).toLowerCase()] ?? 'application/octet-stream';
  const etag = `W/"${info.size.toString(16)}-${Math.floor(info.mtimeMs).toString(16)}"`;
  res.setHeader('Content-Type', type);
  res.setHeader('Cache-Control', status === 200 ? cacheControl(pathname, type) : 'no-cache');
  res.setHeader('Last-Modified', info.mtime.toUTCString());
  res.setHeader('ETag', etag);
  res.setHeader('Accept-Ranges', 'bytes');

  if (status === 200 && req.headers['if-none-match'] === etag) {
    res.statusCode = 304;
    return res.end();
  }

  let start = 0;
  let end = info.size - 1;
  const range = status === 200 && req.headers.range ? parseRange(req.headers.range, info.size) : null;
  if (range === 'invalid') {
    res.statusCode = 416;
    res.setHeader('Content-Range', `bytes */${info.size}`);
    return res.end();
  }
  if (range) {
    ({ start, end } = range);
    res.statusCode = 206;
    res.setHeader('Content-Range', `bytes ${start}-${end}/${info.size}`);
  } else {
    res.statusCode = status;
  }
  res.setHeader('Content-Length', info.size ? end - start + 1 : 0);
  if (req.method === 'HEAD' || !info.size) return res.end();

  createReadStream(file, { start, end })
    .on('error', (error) => {
      console.error('[server] Error leyendo', file, error.message);
      res.destroy();
    })
    .pipe(res);
};

// páginas que cambiaron de dirección: 301, para que Google y los enlaces antiguos pasen a la nueva
const MOVED = {
  '/casos/duvifit': '/casos/kova-fit', // DuviFit se llama Kova Fit en la App Store
  '/en/case-studies/duvifit': '/en/case-studies/kova-fit',
};

const PRICING_FALLBACK = {
  '/precios': { lang: 'es', to: '/servicios' },
  '/en/pricing': { lang: 'en', to: '/en/services' },
};

const serveStatic = async (req, res, url) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    res.statusCode = 405;
    return res.end();
  }

  const { pathname, search } = url;
  // como vercel.json: sin barra final (trailingSlash: false) ni extensión .html (cleanUrls: true)
  let clean = pathname;
  if (clean.endsWith('/index.html')) clean = clean.slice(0, -'index.html'.length);
  else if (clean.endsWith('.html')) clean = clean.slice(0, -'.html'.length);
  if (clean.length > 1 && clean.endsWith('/')) clean = clean.replace(/\/+$/, '') || '/';
  if (clean !== pathname) {
    res.statusCode = 308;
    res.setHeader('Location', localPath(clean) + search);
    return res.end();
  }

  if (MOVED[pathname]) {
    res.statusCode = 301;
    res.setHeader('Location', MOVED[pathname] + search);
    return res.end();
  }

  // sin precios publicados no existe /precios: los enlaces antiguos (anuncios, Google) van a servicios.
  // 302 y no 301 para que los navegadores no lo recuerden si se vuelven a publicar (constants/site.js)
  const hiddenPricing = PRICING_FALLBACK[pathname];
  if (hiddenPricing && !SHOW_PRICES[hiddenPricing.lang]) {
    res.statusCode = 302;
    res.setHeader('Location', hiddenPricing.to + search);
    return res.end();
  }

  const found = await findFile(pathname);
  if (found) return sendFile(req, res, found, pathname);

  const notFound = await findFile('/404.html');
  if (notFound) return sendFile(req, res, notFound, pathname, 404);
  res.statusCode = 404;
  res.end('Not found');
};

// ---------- Servidor ----------

const server = createServer(
  // contra conexiones lentas que acaparan el servidor (slowloris): cabeceras y cuerpo con tiempo, y cabeceras pequeñas
  { maxHeaderSize: 16 * 1024, headersTimeout: 15_000, requestTimeout: 30_000, keepAliveTimeout: 5_000 },
  async (req, res) => {
    for (const [name, value] of Object.entries(SECURITY_HEADERS)) res.setHeader(name, value);
    try {
      const url = new URL(req.url, `http://${req.headers.host ?? 'localhost'}`);
      const api = API[url.pathname];
      if (api) {
        res.setHeader('Cache-Control', 'no-store');
        const limit = LIMITS[`${req.method} ${url.pathname}`];
        if (limit) {
          const wait =
            hit(`${req.method} ${url.pathname} ${clientIp(req)}`, limit.max, limit.windowMs) ||
            (limit.globalMax ? hit(`${req.method} ${url.pathname} *`, limit.globalMax, limit.windowMs) : 0);
          if (wait) {
            res.setHeader('Retry-After', String(wait));
            return sendJson(res, 429, { ok: false, error: 'rate_limited' });
          }
        }
        if (req.method === 'POST' && url.pathname !== '/api/stripe-webhook' && !sameOrigin(req)) {
          return sendJson(res, 403, { ok: false, error: 'forbidden' });
        }
        return await api(req, res, url);
      }
      if (url.pathname.startsWith('/api/')) return sendJson(res, 404, { ok: false, error: 'not_found' });
      return await serveStatic(req, res, url);
    } catch (error) {
      if (error instanceof TooLarge) {
        if (!res.headersSent) {
          res.setHeader('Connection', 'close');
          sendJson(res, 413, { ok: false, error: 'too_large' });
        }
        // se corta la subida en cuanto se contesta, para no seguir recibiendo un cuerpo enorme
        res.once('finish', () => req.destroy());
        return;
      }
      console.error('[server] Error en', req.method, req.url, error);
      if (!res.headersSent) sendJson(res, 500, { ok: false, error: 'server' });
      else res.destroy();
    }
  },
);
// cierra las conexiones sin actividad (lectura muy lenta de un vídeo, por ejemplo)
server.timeout = 120_000;

server.listen(PORT, HOST, () => console.log(`[server] Swiftcraft en http://${HOST}:${PORT}`));

// docker stop manda SIGTERM: se cierran las conexiones abiertas con calma
for (const signal of ['SIGTERM', 'SIGINT']) {
  process.on(signal, () => {
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 5000).unref();
  });
}
