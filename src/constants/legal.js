// Textos legales base (LSSI-CE y RGPD). Revísalos con un asesor antes de publicar.
import { brand, contact, onlinePayments, tracking } from "./index";

// Titular del sitio: la LSSI obliga a publicar nombre, NIF/NIE, domicilio y email
const owner = {
  name: "iOS Craft Spain",
  taxId: "Z0550250A",
  address: "C/ Madrid, 8, Benetússer (Valencia)",
};
const email = contact.email;

// La política de cookies cambia según las herramientas de medición configuradas
const usesGoogle = Boolean(tracking.gaId || tracking.adsId);
const usesMeta = Boolean(tracking.metaPixelId);
const usesOpenAI = Boolean(tracking.openaiPixelId);
const tools = [tracking.gaId && "Google Analytics", tracking.adsId && "Google Ads", usesMeta && "Meta Pixel", usesOpenAI && "OpenAI Ads (ChatGPT)"].filter(Boolean);
const providerNames = [usesGoogle && "Google Ireland Ltd.", usesMeta && "Meta Platforms Ireland Ltd.", usesOpenAI && "OpenAI Ireland Ltd."].filter(Boolean);
// "A, B y C" / "A, B, and C"
const list = (items, lang) => new Intl.ListFormat(lang, { type: "conjunction" }).format(items);
const providers = { es: list(providerNames, "es"), en: list(providerNames, "en") };
const several = providerNames.length > 1;

const cookiesBody = tools.length
  ? {
      es: [
        "Almacenamiento técnico: el sitio guarda en tu navegador (localStorage) tu decisión sobre las cookies, para no volver a preguntarte. Es necesario y no requiere consentimiento.",
        `Cookies de análisis y publicidad: solo si las aceptas en el aviso de cookies, se cargan ${list(tools, "es")}. Sirven para contar visitas y saber qué anuncios nos traen contactos. ${several ? "Las gestionan" : "Las gestiona"} ${providers.es}, que ${several ? "pueden" : "puede"} tratar datos fuera de la UE con las garantías del RGPD para transferencias internacionales (Marco de Privacidad de Datos UE-EE. UU. o cláusulas contractuales tipo).`,
        "Puedes aceptarlas, rechazarlas o cambiar de opinión cuando quieras desde «Preferencias de cookies», al pie de cada página, o borrando los datos de este sitio en tu navegador.",
      ],
      en: [
        "Technical storage: the site saves your cookie choice in your browser (localStorage) so it doesn't ask again. It is necessary and does not require consent.",
        `Analytics and advertising cookies: only if you accept them in the cookie notice, ${list(tools, "en")} are loaded. They count visits and tell us which ads bring us enquiries. They are managed by ${providers.en}, which may process data outside the EU under the GDPR safeguards for international transfers (EU-US Data Privacy Framework or standard contractual clauses).`,
        "You can accept, reject or change your mind at any time from \"Cookie preferences\" at the bottom of every page, or by clearing this site's data in your browser.",
      ],
    }
  : {
      es: [
        "Este sitio no usa cookies de análisis ni de publicidad, ni guarda datos en tu navegador.",
        "Si en el futuro se añaden herramientas de analítica, se pedirá tu consentimiento previo.",
      ],
      en: [
        "This site does not use analytics or advertising cookies, nor does it store data in your browser.",
        "If analytics tools are added in the future, your prior consent will be requested.",
      ],
    };

export const legal = {
  legal: {
    title: { es: "Aviso legal", en: "Legal notice" },
    description: {
      es: `Aviso legal de ${brand.name}: titular del sitio, condiciones de uso y propiedad intelectual.`,
      en: `${brand.name} legal notice: site owner, terms of use and intellectual property.`,
    },
    body: {
      es: [
        `Titular: ${owner.name} · NIF: ${owner.taxId} · Domicilio: ${owner.address} · Email: ${email}.`,
        "Este sitio web informa sobre los servicios de desarrollo de software de Swiftcraft. El acceso es gratuito y no requiere registro.",
        "Los contenidos, el diseño y el código del sitio son propiedad del titular o se usan con licencia. iPhone, iPad, Mac, Apple Watch, Apple TV, Vision Pro y CarPlay son marcas de Apple Inc.; Swiftcraft no está afiliado a Apple.",
        "El titular no se responsabiliza del uso indebido de los contenidos ni de los sitios de terceros enlazados.",
      ],
      en: [
        `Owner: ${owner.name} · Tax ID (NIF): ${owner.taxId} · Address: ${owner.address}, Spain · Email: ${email}.`,
        "This website provides information about Swiftcraft's software development services. Access is free and requires no registration.",
        "The site's content, design and code belong to the owner or are used under license. iPhone, iPad, Mac, Apple Watch, Apple TV, Vision Pro and CarPlay are trademarks of Apple Inc.; Swiftcraft is not affiliated with Apple.",
        "The owner is not liable for misuse of the content or for linked third-party sites.",
      ],
    },
  },
  privacy: {
    title: { es: "Política de privacidad", en: "Privacy policy" },
    description: {
      es: `Política de privacidad de ${brand.name}: qué datos tratamos cuando nos escribes, para qué y cómo ejercer tus derechos.`,
      en: `${brand.name} privacy policy: what data we process when you contact us, why, and how to exercise your rights.`,
    },
    body: {
      es: [
        `Responsable: ${owner.name}, NIF ${owner.taxId}, ${email}.`,
        "Datos: los que envías en el formulario de contacto (nombre, email y mensaje) o por WhatsApp. Junto al formulario se envía la página desde la que escribes y, si llegas desde un anuncio o un enlace con etiquetas de campaña, de qué campaña vienes.",
        "Finalidad y base legal: responder a tu solicitud y preparar un presupuesto, como medida precontractual a petición tuya (art. 6.1.b RGPD), y saber qué campañas funcionan, por interés legítimo (art. 6.1.f RGPD). Los datos se conservan mientras dure la relación comercial o hasta que pidas su supresión.",
        `Encargados: la web y el envío del formulario funcionan en un servidor de Hostinger International Ltd. situado en la Unión Europea (Francia), y el mensaje llega a nuestro buzón a través de nuestro proveedor de correo.${tools.length ? ` Si aceptas las cookies de medición, los proveedores de medición (${providers.es}) tratan datos de navegación según la política de cookies.` : ""} No se ceden datos a terceros salvo obligación legal.`,
        ...(onlinePayments ? ["Pagos: si contratas un servicio online, el pago lo procesa Stripe Payments Europe, Ltd. (Irlanda); nosotros no vemos ni guardamos los datos de tu tarjeta. Recibimos tu nombre, email, dirección de facturación y, si lo indicas, tu NIF, para prestar el servicio y emitir la factura (art. 6.1.b y 6.1.c RGPD). Los datos de facturación se conservan el tiempo que exige la normativa fiscal y mercantil."] : []),
        `Derechos: puedes ejercer acceso, rectificación, supresión, oposición, limitación y portabilidad escribiendo a ${email}, y reclamar ante la AEPD (aepd.es).`,
      ],
      en: [
        `Controller: ${owner.name}, Tax ID (NIF) ${owner.taxId}, ${email}.`,
        "Data: what you submit through the contact form (name, email and message) or via WhatsApp. The form also sends the page you write from and, if you arrive from an ad or a link with campaign tags, which campaign you came from.",
        "Purpose and legal basis: replying to your request and preparing a quote, as a pre-contractual step at your request (Art. 6.1.b GDPR), and learning which campaigns work, on the basis of legitimate interest (Art. 6.1.f GDPR). Data is kept for the duration of the business relationship or until you ask for its deletion.",
        `Processors: the website and form delivery run on a Hostinger International Ltd. server located in the European Union (France), and the message reaches our inbox through our email provider.${tools.length ? ` If you accept measurement cookies, the measurement providers (${providers.en}) process browsing data as described in the cookie policy.` : ""} Data is not shared with third parties unless legally required.`,
        ...(onlinePayments ? ["Payments: if you buy a service online, the payment is processed by Stripe Payments Europe, Ltd. (Ireland); we never see or store your card details. We receive your name, email, billing address and, if provided, your tax ID, to deliver the service and issue the invoice (Art. 6.1.b and 6.1.c GDPR). Billing data is kept for as long as tax and commercial law require."] : []),
        `Rights: you can request access, rectification, erasure, objection, restriction and portability at ${email}, and file a complaint with the Spanish DPA (aepd.es).`,
      ],
    },
  },
  // Condiciones de la contratación online (LSSI art. 27): servicios de precio cerrado pagados con Stripe
  terms: {
    title: { es: "Condiciones de contratación", en: "Terms of sale" },
    description: {
      es: `Condiciones de contratación online de ${brand.name}: precio, pago con Stripe, inicio del servicio, desistimiento y cancelación.`,
      en: `${brand.name} online terms of sale: price, payment with Stripe, service start, withdrawal and cancellation.`,
    },
    body: {
      es: [
        `Titular: ${owner.name} · NIF: ${owner.taxId} · Domicilio: ${owner.address} · Email: ${email}. Estas condiciones regulan la contratación de los servicios de precio cerrado que se pueden pagar en esta web.`,
        "Servicio y precio: el alcance de cada servicio es el descrito en su página. Los precios se muestran sin IVA; el impuesto aplicable se calcula al pagar según tu país y si contratas como empresa (con un NIF-IVA intracomunitario válido se aplica la inversión del sujeto pasivo).",
        "Pago: se realiza a través de Stripe, con tarjeta u otros métodos disponibles. No almacenamos los datos de tu tarjeta. Recibirás el justificante y la factura por email.",
        "Inicio y alcance: te escribimos en menos de 24 horas laborables para pedirte los accesos y empezar. Si al revisar tu caso vemos que necesita más alcance que el contratado, te enviamos un presupuesto antes de empezar; si no lo aceptas, te devolvemos el importe íntegro.",
        `Mantenimiento mensual: es una suscripción que se renueva cada mes. Puedes cancelarla en cualquier momento escribiendo a ${email}; deja de cobrarse a partir del siguiente periodo.`,
        `Desistimiento (consumidores): dispones de 14 días naturales desde la contratación. Si nos pides empezar antes de que termine ese plazo, pierdes el derecho una vez completado el servicio; si desistes con el servicio ya empezado, se abona la parte proporcional prestada. Para ejercerlo, escríbenos a ${email}.`,
        "Rechazos de App Store: la aprobación final es de Apple. Garantizamos el trabajo contratado: corregimos y reenviamos hasta resolver los motivos que indica App Review dentro de ese alcance.",
        "Legislación: se aplica la ley española. Si eres consumidor, son competentes los juzgados de tu domicilio; en el resto de casos, los de Valencia.",
      ],
      en: [
        `Provider: ${owner.name} · Tax ID (NIF): ${owner.taxId} · Address: ${owner.address}, Spain · Email: ${email}. These terms govern the purchase of the fixed-price services that can be paid for on this website.`,
        "Service and price: the scope of each service is the one described on its page. Prices are shown before VAT; any applicable tax is calculated at checkout based on your country and whether you buy as a business (with a valid EU VAT number, the reverse charge applies).",
        "Payment: made through Stripe, by card or other available methods. We never store your card details. You will receive the receipt and invoice by email.",
        "Start and scope: we email you within 24 business hours to get access and start. If, after reviewing your case, it needs more scope than purchased, we send you a quote before starting; if you don't accept it, we refund the full amount.",
        `Monthly maintenance: a subscription that renews every month. You can cancel it at any time by writing to ${email}; you won't be charged from the next period on.`,
        `Withdrawal (consumers): you have 14 calendar days from purchase. If you ask us to start before that period ends, you lose the right once the service is complete; if you withdraw after the service has started, you pay for the part already delivered. To exercise it, write to ${email}.`,
        "App Store rejections: final approval is Apple's. We guarantee the purchased work: we fix and resubmit until the issues raised by App Review within that scope are resolved.",
        "Law: Spanish law applies. Consumers may go to the courts of their place of residence; otherwise, the courts of Valencia (Spain) have jurisdiction.",
      ],
    },
  },
  cookies: {
    title: { es: "Política de cookies", en: "Cookie policy" },
    description: {
      es: `Política de cookies de ${brand.name}: qué guarda el sitio en tu navegador y cómo aceptar o rechazar la medición.`,
      en: `${brand.name} cookie policy: what the site stores in your browser and how to accept or reject measurement.`,
    },
    body: cookiesBody,
  },
};
