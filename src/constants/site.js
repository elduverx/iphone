// Dominio y marca: canonical, Open Graph, sitemap y los emails del formulario salen de aquí.
// Sin dependencias de Vite para que también lo puedan importar los scripts y la función /api/contact.
export const SITE_URL = "https://ioscraft.app";
export const BRAND_NAME = "Swiftcraft";

// Pago online con Stripe de los servicios de precio cerrado. false: se solicitan por el formulario y no se muestran
// el botón de pago, las condiciones de contratación online ni las menciones a Stripe.
// Para activarlo: true, STRIPE_SECRET_KEY y STRIPE_WEBHOOK_SECRET en el .env del servidor y make release.
export const ONLINE_PAYMENTS = false;

// Precios públicos por idioma (euros en español, dólares en inglés). false: no sale ninguna cifra (tarjetas, cabeceras,
// FAQ, Google), desaparece la página /precios (redirige a servicios) y el coste se habla en la llamada gratuita.
// Las cifras siguen en PRICES (src/content/services.js) para volver a publicarlas poniendo true.
export const SHOW_PRICES = { es: false, en: false };
