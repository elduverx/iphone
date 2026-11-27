# Swiftcraft

Web del estudio **Swiftcraft**: desarrollo de apps nativas en Swift para iPhone, iPad, Mac, Apple Watch, Apple TV, Vision Pro y CarPlay.

Bilingüe (ES/EN). Pensada para captar clientes desde anuncios: mensaje claro arriba, prueba real (apps publicadas en la App Store y grabaciones de los proyectos), servicios con su propia landing, y un formulario corto o WhatsApp en todas las páginas.

## Stack

- React 18 + Vite, con React Router y pre-render estático (`vite-react-ssg`)
- Tailwind CSS
- GSAP + ScrollTrigger · Lenis (scroll suave)

## Arrancar

```bash
npm install
cp .env.example .env   # SMTP del formulario y, si hay campañas, los IDs de Google/Meta
npm run dev            # http://localhost:5173 (sin pre-render, para desarrollar)
npm run build          # HTML estático por página en dist/ + sitemap.xml y robots.txt
```

> Para probar el build usa un servidor estático (p. ej. `cd dist && python3 -m http.server`).
> `vite preview` no resuelve bien las rutas sin barra final y da falsos errores de hidratación.

## Páginas

| Ruta | Contenido |
|---|---|
| `/` | Home |
| `/servicios` y `/servicios/<slug>` | 13 páginas de servicio, cada una landing de su campaña (`src/content/services.js`) |
| `/casos` y `/casos/<slug>` | Casos de estudio de Tipson Audit, DuviFit y Horda Neón (`src/content/cases.js`) |
| `/aviso-legal`, `/privacidad`, `/cookies` | Textos legales (`src/constants/legal.js`) |
| `/en/...` | Versión en inglés de todas las páginas, pre-renderizada (secciones y slugs traducidos en `src/i18n/paths.js` y `enSlug`) |

Cada página tiene su título, descripción, canonical, `hreflang` (es/en), Open Graph y datos estructurados (`src/components/Seo.jsx`).

## Idiomas y mercados

El idioma lo marca la URL: español en la raíz (mercado España) e inglés en `/en` (USA/UK). Cada idioma se pre-renderiza en su propio HTML, así que Google indexa los dos y los anuncios aterrizan sin parpadeo de idioma. En el código las rutas se escriben siempre en español; `SmartLink` y `Seo` las traducen solas.

- Precios "desde" en `PRICES` (`src/content/services.js`): `amount` en euros + IVA para España y `usd` en dólares, sin IVA, para USA/UK. `showPrices` (`src/constants/index.js`) los oculta por idioma si hace falta.
- Imagen para redes: `public/og.png` (español, con precio) y `public/og-en.png` (inglés).
- Anuncios en USA/UK: apunta a `/en/services/<enSlug>`.

## Dominio y despliegue

- El dominio se cambia en un solo sitio: `src/constants/site.js`. De ahí salen el canonical, el Open Graph y el sitemap.
- **VPS** (`root@187.127.232.55`, carpeta `/opt/swiftcraft`), igual que el resto de webs del servidor:
  - `server/index.js` sirve `dist/` con URLs limpias y sin barra final (`/servicios/x` → `servicios/x/index.html`; `/casos/` → 308 a `/casos`) y publica `api/contact`, `api/checkout` y `api/stripe-webhook`.
  - Docker (`Dockerfile` + `docker-compose.yml`) lo deja solo en `172.17.0.1:3070`; el Caddy compartido del servidor (`/opt/tipson/Caddyfile`, contenedor `tipson-caddy-1`) pone el dominio y el HTTPS.
  - Desde tu Mac: `make release` (sube el código y reconstruye). La primera vez, en el servidor: `make env`, rellenar el `.env` y `make deploy`; luego añadir el bloque de `make caddy-config` al Caddyfile, `docker exec tipson-caddy-1 caddy validate --config /etc/caddy/Caddyfile` y, si valida, `caddy reload`.
  - Los `VITE_*` se meten en el HTML al compilar: si cambias alguno en el `.env`, `make deploy`. Si cambias `SMTP_*` o `STRIPE_*`, basta con `make restart`.
- Probar el build de producción en local: `npm run build && npm start` (http://localhost:3000, lee el `.env` si existe) o `docker compose up --build` (http://localhost:3070).
- Tras publicar, da de alta el dominio en Google Search Console (por DNS o con `VITE_GOOGLE_SITE_VERIFICATION`) y envía `/sitemap.xml`.

## Dónde se edita cada cosa

| Qué | Dónde |
|---|---|
| Textos de la interfaz (ES/EN) | `src/i18n/es.js`, `src/i18n/en.js` |
| Apps (carrusel y App Store), servicios, proceso, FAQ, contacto, medición | `src/constants/index.js` |
| Maquetas de dispositivos (iPhone, Watch, Vision Pro, Mac, iPad, TV) | `src/components/devices/` |
| Capturas del escaparate por dispositivo | `public/assets/showcase/` |
| Textos legales | `src/constants/legal.js` |
| Testimonios (se muestran solo si hay) | `testimonials` en `src/constants/index.js` |
| Logo | `public/assets/brand/` |
| SEO por página (title, descripción, Open Graph, JSON-LD) | `src/components/Seo.jsx` y cada página; sitemap y robots en `scripts/sitemap.mjs` |
| Precios de partida | `PRICES` en `src/content/services.js`, en euros y en dólares (si cambias el del MVP en euros, regenera `public/og.png`, que lo lleva escrito) |
| Iconos | `public/favicon.svg`, `public/apple-touch-icon.png` (180 px) y `public/logo.png` (512 px, el logo para Google) |

Los valores provisionales están marcados con `TODO` en el código.

## Añadir una app

1. Crea `public/assets/apps/<id>/` con:
   - `preview.mp4` — vídeo H.264 de 4–6 s, < 3 MB (para el carrusel)
   - `poster.jpg` — primer fotograma del vídeo
   - `icon.png` — icono cuadrado de 256 px
2. Añade un objeto al array `apps` de `src/constants/index.js` (carrusel de la home).
3. Si está publicada, añádela también a `publishedApps` (sección App Store).

Para comprimir un screen recording:

```bash
ffmpeg -i grabacion.mov -vf "scale=1920:-2" -c:v libx264 -crf 28 -preset slow -an -movflags +faststart preview.mp4
```

## Formulario de contacto

Lo envía la función `api/contact.js` (`server/index.js` la publica como `POST /api/contact`) con [Nodemailer](https://nodemailer.com) por SMTP a tu buzón. Configura en el `.env` del servidor `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_TO` y, si quieres, `MAIL_FROM` (ver `.env.example`). Son variables solo de servidor: nunca con prefijo `VITE_`.

- El email llega con *Responder a* el cliente, así que contestas directamente desde tu correo.
- Incluye la necesidad marcada, el idioma, la página desde la que se escribió y el origen de la visita (`utm_*`, `gclid`, `fbclid`, referrer). El origen se guarda solo en memoria, sin cookies, así que funciona aunque el visitante rechace las cookies.
- Anti-spam: un campo trampa invisible y un tiempo mínimo de relleno. A los bots se les responde "ok" sin enviar nada.
- En local, `npm run dev` no ejecuta funciones: para probar el envío usa `npm run build && npm start` con un `.env`.
- El código de correo compartido (SMTP, remitente, tablas de detalles) está en `api/_lib/mail.js`; `server/index.js` solo publica las tres rutas de `api/`, nunca `_lib`.

## Pago online (Stripe)

Los servicios de precio cerrado (los que tienen `checkout` en `src/content/services.js`: rechazo de App Store, QA, auditoría de rescate, auditoría de accesibilidad y mantenimiento mensual) muestran **«Pagar y empezar ya»** además de **«Solicitar información»**. El resto se sigue pidiendo por el formulario.

1. `BuyButton` llama a `POST /api/checkout` con el servicio y el origen de la visita. El servidor crea la sesión de Stripe Checkout con el precio de `PRICES` (euros + IVA en español, dólares en inglés; el mantenimiento es una suscripción mensual). Stripe Tax calcula el IVA, se pide el NIF-IVA de empresa y se genera la factura.
2. Al pagar, Stripe vuelve a `/pago-completado` (`/en/payment-complete`), que confirma el pago con `GET /api/checkout?session_id=…` y envía la venta a Google (`purchase`), Meta (`Purchase`/`Subscribe`) y ChatGPT (`order_created`/`subscription_created`) con el id de la sesión para no duplicarla.
3. `POST /api/stripe-webhook` recibe `checkout.session.completed` y te envía un email con el servicio, el importe, el cliente, su NIF y la campaña de origen.

Configuración en Stripe y en el `.env` del servidor:

| Dónde | Qué |
|---|---|
| Stripe › Desarrolladores › Claves de API | `STRIPE_SECRET_KEY` en el `.env` |
| Stripe › Tax | Activar Stripe Tax con la dirección de origen y el registro de España (sin esto, el pago da error) |
| Stripe › Desarrolladores › Webhooks | Endpoint `https://ioscraft.app/api/stripe-webhook` con el evento `checkout.session.completed` → `STRIPE_WEBHOOK_SECRET` en el `.env` |
| Stripe › Configuración › Correos | Enviar recibos y facturas a los clientes |

Las condiciones de contratación están en `/condiciones` (`src/constants/legal.js`, `terms`). Para probar sin cobrar, usa claves `sk_test_…` y la tarjeta `4242 4242 4242 4242`.

## Medición de campañas

Variables en `.env.example`: Google Analytics 4, Google Ads (ID + etiqueta de conversión), Meta Pixel y el píxel de anuncios de ChatGPT (OpenAI, ya configurado por defecto en `src/constants/index.js`). Sin ninguno, no se carga nada y no aparece el aviso de cookies. Con alguno:

- Aparece un aviso de cookies con «Aceptar» y «Rechazar» al mismo nivel. Nada se carga hasta que se acepta; se puede cambiar desde «Preferencias de cookies» en el pie (al revocar, OpenAI borra sus cookies `__oppref`/`__obref`).
- La política de cookies y la de privacidad se adaptan solas a las herramientas configuradas.
- Eventos al enviar el formulario: `generate_lead` / conversión de Google Ads / `Lead` de Meta / `lead_created` de OpenAI. Al pulsar WhatsApp, email o teléfono: `contact` / `Contact` / evento personalizado `contact_<canal>` de OpenAI. OpenAI no cuenta visitas por sí solo: la web le envía `page_viewed` en cada página.
- Los anuncios de ChatGPT añaden `oppref` al enlace; el píxel lo guarda para atribuir la conversión y también llega en el email del lead.

Para anuncios, usa como destino la página del servicio (`/servicios/<slug>`) que corresponda a cada grupo de anuncios y etiqueta las URL con `utm_source`, `utm_medium` y `utm_campaign`.

## Créditos

- iPhone, iPad, Mac, Apple Watch, Apple TV, Vision Pro y CarPlay son marcas de Apple Inc. Swiftcraft es un estudio independiente sin relación con Apple.
# iphoneweb
# ioscraft
# ioscraft
