// Dominio y marca: canonical, Open Graph, sitemap y los emails del formulario salen de aquí.
// Sin dependencias de Vite para que también lo puedan importar los scripts y la función /api/contact.
export const SITE_URL = "https://ioscraft.app";
export const BRAND_NAME = "Swiftcraft";

// Pago online con Stripe de los servicios de precio cerrado. false: se solicitan por el formulario y no se muestran
// el botón de pago, las condiciones de contratación online ni las menciones a Stripe.
// Para activarlo: true, STRIPE_SECRET_KEY y STRIPE_WEBHOOK_SECRET en el .env del servidor y make release.
export const ONLINE_PAYMENTS = false;
