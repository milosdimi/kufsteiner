// HTML-Templates. Jede Funktion gibt einen HTML-String zurück.
import { SITE, LANGS, LANG_META, ROUTES, UI, QUOTE } from './content/site.mjs';
import { SERVICES } from './content/services.mjs';
import { HOME, ABOUT, FAQ } from './content/pages.mjs';

// ---------------------------------------------------------------------------
// Helfer
// ---------------------------------------------------------------------------
export const usedIcons = new Set();
export let IMAGES = {}; // wird von build.mjs gesetzt: name → { w, h, widths, ext }
export const setImages = (m) => { IMAGES = m; };
export let MODIFIED = new Date().toISOString().slice(0, 10); // letzte Inhaltsänderung (build.mjs setzt Git-Datum)
export const setModified = (d) => { MODIFIED = d; };

export const esc = (s = '') => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const strip = (s) => String(s).replace(/<[^>]+>/g, '');

export function icon(name, cls = '') {
  usedIcons.add(name);
  return `<svg class="i${cls ? ' ' + cls : ''}" aria-hidden="true"><use href="/assets/icons.svg#${name}"></use></svg>`;
}

export function url(page, lang, slug) {
  if (page === 'service') return ROUTES.services[lang] + slug + '/';
  return ROUTES[page][lang];
}
export const abs = (p) => SITE.url + p;

/** <picture> mit AVIF + WebP, responsive srcset */
export function picture(name, alt, { sizes = '100vw', eager = false, cls = '' } = {}) {
  const m = IMAGES[name];
  if (!m) throw new Error('Bild fehlt: ' + name);
  const set = (ext) => m.widths.map((w) => `/assets/img/${name}-${w}.${ext} ${w}w`).join(', ');
  const largest = m.widths[m.widths.length - 1];
  const mid = m.widths[Math.min(1, m.widths.length - 1)];
  return `<picture${cls ? ` class="${cls}"` : ''}><source type="image/avif" srcset="${set('avif')}" sizes="${sizes}"><img src="/assets/img/${name}-${mid}.webp" srcset="${set('webp')}" sizes="${sizes}" width="${largest}" height="${Math.round(largest * m.h / m.w)}" alt="${esc(alt)}"${eager ? ' fetchpriority="high"' : ' loading="lazy" decoding="async"'}></picture>`;
}

const svc = (key) => SERVICES.find((s) => s.key === key);

// ---------------------------------------------------------------------------
// JSON-LD (Schema.org) – wichtig für SEO + GEO
// ---------------------------------------------------------------------------
function orgSchema(lang) {
  const id = SITE.url + '/#business';
  return {
    '@type': ['LocalBusiness', 'CleaningService'],
    '@id': id,
    name: SITE.name,
    legalName: SITE.legalName,
    alternateName: 'Kufsteiner čišćenje',
    url: SITE.url + '/',
    logo: abs('/assets/brand/logo-full.png'),
    image: [abs('/assets/og/og-' + lang + '.jpg'), abs('/assets/img/krusevac-1200.jpg'), abs('/assets/img/about-1-1200.jpg')],
    description: strip(HOME[lang].lead),
    slogan: HOME[lang].h1.join(''),
    knowsAbout: SERVICES.map((s) => s[lang].name),
    taxID: SITE.pib,
    identifier: { '@type': 'PropertyValue', propertyID: 'Matični broj (MB)', value: SITE.mb },
    telephone: SITE.phoneIntl,
    email: SITE.email,
    foundingDate: SITE.founded,
    priceRange: '$$',
    currenciesAccepted: 'RSD, EUR',
    paymentAccepted: 'Cash, Bank transfer',
    knowsLanguage: ['sr', 'de', 'en'],
    address: { '@type': 'PostalAddress', streetAddress: SITE.address.street, postalCode: SITE.address.zip, addressLocality: SITE.address.city, addressRegion: SITE.address.region, addressCountry: SITE.address.country },
    geo: { '@type': 'GeoCoordinates', latitude: SITE.geo.lat, longitude: SITE.geo.lng },
    hasMap: SITE.maps,
    openingHoursSpecification: [{ '@type': 'OpeningHoursSpecification', dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'], opens: SITE.hours.opens, closes: SITE.hours.closes }],
    areaServed: SITE.areas.map((a) => ({ '@type': 'City', name: a })).concat([{ '@type': 'Country', name: 'Serbia' }]),
    sameAs: [SITE.social.facebook, SITE.social.instagram, SITE.maps],
    contactPoint: [{ '@type': 'ContactPoint', telephone: SITE.phoneIntl, contactType: 'customer service', availableLanguage: ['Serbian', 'German', 'English'], areaServed: 'RS' }],
    employee: { '@type': 'Person', name: SITE.at.ceo, jobTitle: { sr: 'Direktor', de: 'Geschäftsführung', en: 'Managing Director' }[lang] }, // Geschäftsführung beider Firmen
    parentOrganization: { '@type': 'Organization', '@id': SITE.at.url + '/#business', name: SITE.at.name, url: SITE.at.url + '/', address: { '@type': 'PostalAddress', streetAddress: SITE.at.street, postalCode: SITE.at.zip, addressLocality: SITE.at.city, addressCountry: 'AT' } },
    hasOfferCatalog: {
      '@type': 'OfferCatalog',
      name: UI[lang].nav.services,
      itemListElement: SERVICES.map((s) => ({ '@type': 'Offer', itemOffered: { '@type': 'Service', name: s[lang].name, url: abs(url('service', lang, s.slug[lang])) } })),
    },
  };
}

function breadcrumbSchema(items) {
  return { '@type': 'BreadcrumbList', itemListElement: items.map(([name, href], i) => ({ '@type': 'ListItem', position: i + 1, name, item: abs(href) })) };
}
function faqSchema(items) {
  return { '@type': 'FAQPage', mainEntity: items.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };
}

// ---------------------------------------------------------------------------
// Layout
// ---------------------------------------------------------------------------
export function layout({ lang, page, title, desc, alternates, body, schema = [], noindex = false, ogImage, ogAlt, pageType, slugKey }) {
  const L = LANG_META[lang];
  const t = UI[lang];
  const canonical = abs(alternates[lang]);
  const og = ogImage || abs(`/assets/og/og-${lang}.jpg`);
  const ogA = ogAlt || title;
  const crumb = schema.find((x) => x['@type'] === 'BreadcrumbList');
  if (crumb) crumb['@id'] = canonical + '#breadcrumb';
  const hreflangs = LANGS.map((l) => `<link rel="alternate" hreflang="${LANG_META[l].hreflang}" href="${abs(alternates[l])}">`).join('')
    + `<link rel="alternate" hreflang="x-default" href="${abs(alternates.sr)}">`;

  const graph = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'WebSite', '@id': SITE.url + '/#website', url: SITE.url + '/', name: SITE.name, alternateName: ['Kufsteiner čišćenje', 'Kufsteiner Kruševac'], inLanguage: LANGS, publisher: { '@id': SITE.url + '/#business' } },
      { '@type': pageType ? ['WebPage', pageType] : 'WebPage', '@id': canonical + '#webpage', url: canonical, name: title, description: desc, inLanguage: L.hreflang, isPartOf: { '@id': SITE.url + '/#website' }, about: { '@id': SITE.url + '/#business' }, primaryImageOfPage: { '@type': 'ImageObject', url: og, width: 1200, height: 630 }, dateModified: MODIFIED, ...(crumb ? { breadcrumb: { '@id': crumb['@id'] } } : {}) },
      orgSchema(lang),
      ...schema,
    ],
  };

  // Seiten ohne Formular: „Angebot“-Links führen zur Kontaktseite
  const fix = (html) => body.includes('id="ponuda"') ? html : html.replaceAll('href="#ponuda"', `href="${url('contact', lang)}#ponuda"`);

  return fix(`<!doctype html>
<html lang="${L.html}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta name="robots" content="${noindex ? 'noindex, follow' : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1'}">
<link rel="canonical" href="${canonical}">
${noindex ? '' : hreflangs}
<meta name="theme-color" content="${SITE.brand.navy}">
<meta name="author" content="${SITE.name}">
<meta name="application-name" content="Kufsteiner">
<meta name="apple-mobile-web-app-title" content="Kufsteiner">
<meta name="geo.region" content="RS-21">
<meta name="geo.placename" content="${SITE.address.city}">
<meta name="geo.position" content="${SITE.geo.lat};${SITE.geo.lng}">
<meta name="ICBM" content="${SITE.geo.lat}, ${SITE.geo.lng}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${SITE.name}">
<meta property="og:locale" content="${L.og}">
${LANGS.filter((l) => l !== lang).map((l) => `<meta property="og:locale:alternate" content="${LANG_META[l].og}">`).join('')}
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${canonical}">
<meta property="og:image" content="${og}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:alt" content="${esc(ogA)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(desc)}">
<meta name="twitter:image" content="${og}">
<meta name="twitter:image:alt" content="${esc(ogA)}">
<link rel="icon" href="/favicon.ico" sizes="32x32">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">
<link rel="preload" href="/assets/fonts/outfit-latin-700.woff2" as="font" type="font/woff2" crossorigin>
<style>__CSS__</style>
<script type="application/ld+json">${JSON.stringify(graph)}</script>
</head>
<body class="page-${page}">
<a class="skip" href="#main">${t.skip}</a>
${header(lang, page, alternates)}
<main id="main">
${body}
</main>
${footer(lang)}
${mobileBar(lang)}
<script src="/assets/js/main.js?v=__V__" defer></script>
</body>
</html>`);
}

function langSwitch(lang, alternates, cls = '') {
  return `<nav class="lang ${cls}" aria-label="${UI[lang].language}">${LANGS.map((l) => `<a href="${alternates[l]}" hreflang="${LANG_META[l].hreflang}" lang="${LANG_META[l].html}"${l === lang ? ' aria-current="true"' : ''} title="${LANG_META[l].label}">${LANG_META[l].short}</a>`).join('')}</nav>`;
}

function header(lang, page, alternates) {
  const t = UI[lang];
  const nav = ['home', 'services', 'about', 'faq', 'contact'];
  const items = nav.map((p) => {
    if (p === 'services') {
      return `<li class="has-sub"><a href="${url('services', lang)}"${page === 'services' || page === 'service' ? ' aria-current="page"' : ''}>${t.nav.services}${icon('chevron-down', 'i--sm')}</a>
<div class="sub"><ul>${SERVICES.map((s) => `<li><a href="${url('service', lang, s.slug[lang])}">${icon(s.icon)}<span>${esc(s[lang].nav)}</span></a></li>`).join('')}</ul><a class="sub__all" href="${url('services', lang)}">${t.allServices} ${icon('arrow-right', 'i--sm')}</a></div></li>`;
    }
    return `<li><a href="${url(p, lang)}"${page === p ? ' aria-current="page"' : ''}>${t.nav[p]}</a></li>`;
  }).join('');

  return `<header class="hdr" data-header>
<div class="hdr__in wrap">
<a class="hdr__logo" href="${url('home', lang)}" aria-label="${SITE.name} – ${t.nav.home}">__LOGO__</a>
<nav class="hdr__nav" id="nav" aria-label="Main">
<ul>${items}</ul>
${langSwitch(lang, alternates, 'lang--mobile')}
<div class="hdr__mobile-cta"><a class="btn btn--primary btn--block" href="${url('contact', lang)}#ponuda">${t.cta}</a><a class="btn btn--ghost btn--block" href="tel:${SITE.phone}">${icon('phone')} ${SITE.phoneDisplay}</a></div>
</nav>
<div class="hdr__actions">
${langSwitch(lang, alternates, 'lang--desk')}
<a class="hdr__phone" href="tel:${SITE.phone}" aria-label="${t.call}: ${SITE.phoneIntl}">${icon('phone')}<span>${SITE.phoneDisplay}</span></a>
<a class="btn btn--primary btn--sm hdr__cta" href="#ponuda" data-quote-link>${t.cta}</a>
<button class="hdr__burger" type="button" aria-controls="nav" aria-expanded="false" aria-label="${t.menu}" data-menu><span></span><span></span><span></span></button>
</div>
</div>
</header>`;
}

function footer(lang) {
  const t = UI[lang];
  const y = new Date().getFullYear();
  return `<footer class="ftr">
<div class="wrap ftr__grid">
<div class="ftr__brand">
<img src="/assets/brand/logo-horizontal-white.svg" width="200" height="38" alt="${SITE.name}" loading="lazy">
<p>${t.footerAbout}</p>
<div class="ftr__social">
<a href="${SITE.social.facebook}" target="_blank" rel="noopener" aria-label="Facebook">${icon('si-facebook')}</a>
<a href="${SITE.social.instagram}" target="_blank" rel="noopener" aria-label="Instagram">${icon('si-instagram')}</a>
<a href="https://wa.me/${SITE.whatsapp}" target="_blank" rel="noopener" aria-label="WhatsApp">${icon('si-whatsapp')}</a>
<a href="viber://chat?number=%2B${SITE.whatsapp}" aria-label="Viber">${icon('si-viber')}</a>
</div>
</div>
<div><h2 class="ftr__h">${t.footerServices}</h2><ul class="ftr__list">${SERVICES.slice(0, 7).map((s) => `<li><a href="${url('service', lang, s.slug[lang])}">${esc(s[lang].nav)}</a></li>`).join('')}<li><a href="${url('services', lang)}">${t.allServices} →</a></li></ul></div>
<div><h2 class="ftr__h">${t.footerCompany}</h2><ul class="ftr__list"><li><a href="${url('about', lang)}">${t.nav.about}</a></li><li><a href="${url('faq', lang)}">${t.nav.faq}</a></li><li><a href="${url('contact', lang)}">${t.nav.contact}</a></li><li><a href="${url('imprint', lang)}">${lang === 'sr' ? 'Impresum' : lang === 'de' ? 'Impressum' : 'Imprint'}</a></li><li><a href="${url('privacy', lang)}">${lang === 'sr' ? 'Politika privatnosti' : lang === 'de' ? 'Datenschutz' : 'Privacy policy'}</a></li></ul></div>
<div><h2 class="ftr__h">${t.footerContact}</h2>
<address class="ftr__contact">
<a href="${SITE.maps}" target="_blank" rel="noopener">${icon('map-pin')}<span>${SITE.address.street}<br>${SITE.address.zip} ${SITE.address.city}</span></a>
<a href="tel:${SITE.phone}">${icon('phone')}<span>${SITE.phoneIntl}</span></a>
<a href="mailto:${SITE.email}">${icon('mail')}<span>${SITE.email}</span></a>
<span>${icon('clock')}<span>${t.hoursShort}</span></span>
</address></div>
</div>
<div class="wrap ftr__bottom"><span>© ${SITE.founded}–${y} ${SITE.name} ${t.rights}</span><span>MB ${SITE.mb} · PIB ${SITE.pib}</span><span class="ftr__credit">${t.credit} <a href="https://dimit.at" target="_blank" rel="noopener">dimit</a></span></div>
</footer>`;
}

function mobileBar(lang) {
  const t = UI[lang];
  return `<div class="mbar" aria-label="Quick contact">
<a href="tel:${SITE.phone}">${icon('phone')}<span>${t.call}</span></a>
<a href="https://wa.me/${SITE.whatsapp}" target="_blank" rel="noopener">${icon('si-whatsapp')}<span>WhatsApp</span></a>
<a href="#ponuda" class="mbar__cta" data-quote-link>${icon('sparkles')}<span>${t.ctaShort}</span></a>
</div>`;
}

// ---------------------------------------------------------------------------
// Bausteine
// ---------------------------------------------------------------------------
const section = (cls, inner, id = '') => `<section class="sec ${cls}"${id ? ` id="${id}"` : ''}>${inner}</section>`;
const head = (eyebrow, title, lead = '', center = true, tag = 'h2') =>
  `<div class="sec__head${center ? ' sec__head--center' : ''}" data-reveal><p class="eyebrow">${eyebrow}</p><${tag} class="h2">${title}</${tag}>${lead ? `<p class="lead">${lead}</p>` : ''}</div>`;

function breadcrumb(lang, items) {
  return `<nav class="crumbs" aria-label="Breadcrumb"><ol>${items.map(([n, h], i) => i < items.length - 1 ? `<li><a href="${h}">${esc(n)}</a></li>` : `<li aria-current="page">${esc(n)}</li>`).join('')}</ol></nav>`;
}

function serviceCard(s, lang, big = false, eager = false) {
  const t = UI[lang];
  const d = s[lang];
  if (big) {
    return `<a class="scard" href="${url('service', lang, s.slug[lang])}" data-reveal>
${picture(s.img, d.name, { sizes: '(min-width: 1100px) 360px, (min-width: 700px) 45vw, 92vw', cls: 'scard__img', eager })}
<span class="scard__icon">${icon(s.icon)}</span>
<span class="scard__body"><h3 class="h4">${esc(d.nav)}</h3><p>${esc(d.short)}</p><span class="link">${t.learnMore} ${icon('arrow-right', 'i--sm')}</span></span></a>`;
  }
  return `<a class="stile" href="${url('service', lang, s.slug[lang])}" data-reveal><span class="stile__icon">${icon(s.icon)}</span><span><strong>${esc(d.nav)}</strong><small>${esc(d.short)}</small></span>${icon('arrow-up-right', 'stile__arrow')}</a>`;
}

function faqList(items, open = 0) {
  return `<div class="faq">${items.map(([q, a], i) => `<details class="faq__item" data-reveal${i < open ? ' open' : ''}><summary>${esc(q)}${icon('chevron-down')}</summary><div class="faq__a"><p>${esc(a)}</p></div></details>`).join('')}</div>`;
}

function ctaBand(lang) {
  const t = UI[lang];
  return `<section class="cta-band"><div class="wrap cta-band__in" data-reveal>
<div><h2 class="h2">${t.readyTitle}</h2><p>${t.readyText}</p></div>
<div class="cta-band__btns"><a class="btn btn--light" href="${url('contact', lang)}#ponuda">${t.cta} ${icon('arrow-right')}</a><a class="btn btn--outline-light" href="tel:${SITE.phone}">${icon('phone')} ${SITE.phoneDisplay}</a></div>
</div></section>`;
}

function contactCards(lang) {
  const t = UI[lang];
  return `<div class="ccards">
<a class="ccard" href="tel:${SITE.phone}" data-reveal><span class="ccard__icon">${icon('phone-call')}</span><span><small>${t.call}</small><strong>${SITE.phoneIntl}</strong><em>${t.hoursShort}</em></span></a>
<a class="ccard ccard--wa" href="https://wa.me/${SITE.whatsapp}" target="_blank" rel="noopener" data-reveal><span class="ccard__icon">${icon('si-whatsapp')}</span><span><small>WhatsApp · Viber</small><strong>${SITE.phoneIntl}</strong><em>${lang === 'sr' ? 'Pošaljite i fotografije' : lang === 'de' ? 'Auch Fotos senden' : 'Send photos too'}</em></span></a>
<a class="ccard" href="mailto:${SITE.email}" data-reveal><span class="ccard__icon">${icon('mail')}</span><span><small>E-mail</small><strong>${SITE.email}</strong><em>${lang === 'sr' ? 'Odgovaramo brzo' : lang === 'de' ? 'Schnelle Antwort' : 'Quick reply'}</em></span></a>
<a class="ccard" href="${SITE.maps}" target="_blank" rel="noopener" data-reveal><span class="ccard__icon">${icon('map-pin')}</span><span><small>${lang === 'sr' ? 'Adresa' : lang === 'de' ? 'Adresse' : 'Address'}</small><strong>${SITE.address.street}</strong><em>${SITE.address.zip} ${SITE.address.city}</em></span></a>
</div>`;
}

function mapBox(lang) {
  const t = UI[lang];
  return `<div class="map" data-map="${esc(SITE.mapsEmbed(lang))}" data-reveal>
<div class="map__ph">${icon('map-pinned', 'i--xl')}<p><strong>${SITE.address.street}, ${SITE.address.zip} ${SITE.address.city}</strong></p><p class="small">${t.mapConsent}</p>
<div class="map__btns"><button class="btn btn--primary btn--sm" type="button" data-map-load>${t.mapLoad}</button><a class="btn btn--ghost btn--sm" href="${SITE.maps}" target="_blank" rel="noopener">${t.mapOpen} ${icon('external-link', 'i--sm')}</a></div></div></div>`;
}

// ---------------------------------------------------------------------------
// Klick-Formular (Anfrage-Assistent)
// ---------------------------------------------------------------------------
const OBJECT_ICONS = { stan: 'building', kuca: 'house', kancelarija: 'briefcase-business', lokal: 'store', zgrada: 'building-2', hala: 'factory', vozilo: 'car', dvoriste: 'trees' };
const SIZE_ICONS = { s: 'square', m: 'square', l: 'square', xl: 'square', xxl: 'square', unknown: 'circle-help' };
const WHEN_ICONS = { urgent: 'zap', week: 'calendar', month: 'calendar-days', regular: 'repeat', flexible: 'clock' };

export function quoteForm(lang, { preselect = null, heading = 'h2' } = {}) {
  const q = QUOTE[lang];
  const radioTiles = (name, obj, icons, hints = {}) => Object.entries(obj).map(([k, v]) =>
    `<label class="tile tile--radio"><input type="radio" name="${name}" value="${k}"><span class="tile__icon">${icon(icons[k])}</span><span class="tile__label">${esc(v)}${hints[k] ? `<small>${esc(hints[k])}</small>` : ''}</span></label>`).join('');
  const stepHead = (n, title, hint = '') => `<legend class="qf__legend"><span class="qf__num">${n}</span><span>${title}${hint ? `<small>${hint}</small>` : ''}</span></legend>`;
  const nav = (n, last = false) => `<div class="qf__nav">${n > 1 ? `<button type="button" class="btn btn--ghost" data-prev>${icon('arrow-left')} ${q.back}</button>` : '<span></span>'}${last ? '' : `<button type="button" class="btn btn--primary" data-next>${q.next} ${icon('arrow-right')}</button>`}</div>`;
  const privacyLink = url('privacy', lang);

  return `<div class="quote" id="ponuda" data-quote data-lang="${lang}"${preselect ? ` data-preselect="${preselect}"` : ''}>
<div class="quote__head">
<${heading} class="h3 quote__title">${icon('sparkles')} ${q.title}</${heading}>
<p>${q.subtitle}</p>
<div class="qf__progress" role="progressbar" aria-label="${q.step} 1–5" aria-valuemin="1" aria-valuemax="5" aria-valuenow="1"><span></span></div>
<p class="qf__count" aria-live="polite">${q.step} <b data-step-now>1</b> ${q.of} 5</p>
</div>
<noscript><p class="notice">${q.noscript}</p></noscript>
<form class="qf" action="/mailer.php" method="post" novalidate data-form>
<fieldset class="qf__step is-active" data-step="1">${stepHead(1, q.s1, q.s1hint)}
<div class="tiles tiles--services">${SERVICES.map((s) => `<label class="tile"><input type="checkbox" name="services[]" value="${s.key}"${preselect === s.key ? ' checked' : ''}><span class="tile__icon">${icon(s.icon)}</span><span class="tile__label">${esc(s[lang].nav)}</span><span class="tile__check">${icon('check')}</span></label>`).join('')}
<label class="tile"><input type="checkbox" name="services[]" value="other"><span class="tile__icon">${icon('circle-help')}</span><span class="tile__label">${q.other}</span><span class="tile__check">${icon('check')}</span></label></div>
<p class="qf__err" data-err="services" hidden>${q.errService}</p>
${nav(1)}</fieldset>
<fieldset class="qf__step" data-step="2" hidden>${stepHead(2, q.s2)}<div class="tiles">${radioTiles('object', q.objects, OBJECT_ICONS)}</div>${nav(2)}</fieldset>
<fieldset class="qf__step" data-step="3" hidden>${stepHead(3, q.s3)}<div class="tiles tiles--sizes">${radioTiles('size', q.sizes, SIZE_ICONS)}</div>${nav(3)}</fieldset>
<fieldset class="qf__step" data-step="4" hidden>${stepHead(4, q.s4)}<div class="tiles">${radioTiles('when', q.when, WHEN_ICONS, q.whenHint)}</div>${nav(4)}</fieldset>
<fieldset class="qf__step" data-step="5" hidden>${stepHead(5, q.s5)}
<div class="qf__summary" data-summary aria-label="${q.summary}"></div>
<div class="qf__fields">
<label class="field field--full"><span>${q.name} *</span><input name="name" autocomplete="name" required maxlength="80"></label>
<label class="field"><span>${q.phone}</span><input name="phone" type="tel" autocomplete="tel" inputmode="tel" maxlength="30" placeholder="06x xxx xxxx"></label>
<label class="field"><span>${q.email}</span><input name="email" type="email" autocomplete="email" maxlength="120"></label>
<p class="qf__hint field--full">${q.phoneOrEmail}</p>
<label class="field field--full"><span>${q.city}</span><input name="city" autocomplete="address-level2" maxlength="60" placeholder="Kruševac"></label>
<div class="field field--full"><span>${q.prefer}</span><div class="chips">${Object.entries(q.prefs).map(([k, v], i) => `<label class="chip"><input type="radio" name="contact_pref" value="${k}"${i === 0 ? ' checked' : ''}><span>${v}</span></label>`).join('')}</div></div>
<details class="field field--full qf__more"><summary>${q.addMessage}</summary><textarea name="message" rows="3" maxlength="2000" aria-label="${q.message}"></textarea></details>
<label class="hp" aria-hidden="true">Website<input name="website" tabindex="-1" autocomplete="off"></label>
</div>
<p class="qf__err" data-err="form" role="alert" hidden></p>
<p class="qf__privacy small">${q.privacy.replace('{privacy}', privacyLink)}</p>
<div class="qf__nav"><button type="button" class="btn btn--ghost" data-prev>${icon('arrow-left')} ${q.back}</button><button type="submit" class="btn btn--primary btn--lg" data-submit>${icon('send')} <span>${q.send}</span></button></div>
<button type="button" class="qf__wa" data-wa>${icon('si-whatsapp')} ${q.orWhatsapp}</button>
</fieldset>
</form>
<div class="qf__success" data-success hidden tabindex="-1">
<svg class="tick" viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="24"/><path d="M15 27l7 7 15-16"/></svg>
<h3 class="h3">${q.successTitle}</h3><p>${q.successText}</p>
<button type="button" class="btn btn--ghost" data-again>${q.successAgain}</button>
</div>
<script type="application/json" data-i18n>${JSON.stringify({ errName: q.errName, errContact: q.errContact, errEmail: q.errEmail, errService: q.errService, errSend: q.errSend, sending: q.sending, send: q.send, waIntro: q.waIntro, labels: { services: Object.fromEntries(SERVICES.map((s) => [s.key, s[lang].nav]).concat([['other', q.other]])), object: q.objects, size: q.sizes, when: q.when, contact_pref: q.prefs }, objectFor: Object.fromEntries(SERVICES.filter((s) => s.object).map((s) => [s.key, s.object])) }).replace(/</g, '\\u003c')}</script>
</div>`;
}

const quoteSection = (lang, eyebrow, opts = {}) => section('sec--quote', `<div class="wrap quote-wrap">
<div class="quote-aside" data-reveal><p class="eyebrow">${eyebrow}</p><h2 class="h2">${UI[lang].readyTitle}</h2><p class="lead">${UI[lang].readyText}</p>
<ul class="checks">${HOME[lang].trust.map((x) => `<li>${icon('circle-check')} ${x}</li>`).join('')}<li>${icon('circle-check')} ${UI[lang].hoursLong}</li></ul>
<div class="quote-aside__alt"><a class="btn btn--ghost" href="tel:${SITE.phone}">${icon('phone')} ${SITE.phoneDisplay}</a><a class="btn btn--wa" href="https://wa.me/${SITE.whatsapp}" target="_blank" rel="noopener">${icon('si-whatsapp')} WhatsApp</a></div></div>
${quoteForm(lang, opts)}
</div>`);

// ---------------------------------------------------------------------------
// Seiten
// ---------------------------------------------------------------------------
export function homePage(lang) {
  const h = HOME[lang];
  const t = UI[lang];
  const featured = ['posle-gradnje', 'prozori-fasade', 'kancelarije', 'domacinstva'].map(svc);
  const rest = SERVICES.filter((s) => !featured.includes(s));

  const body = `
<section class="hero">
<div class="hero__bg" aria-hidden="true"><span class="blob blob--1"></span><span class="blob blob--2"></span><span class="blob blob--3"></span></div>
<div class="wrap hero__grid">
<div class="hero__text">
<p class="eyebrow eyebrow--pill">${icon('map-pin', 'i--sm')} ${h.eyebrow}</p>
<h1 class="h1">${h.h1[0]}<span class="grad">${h.h1[1]}</span>${h.h1[2]}</h1>
<p class="lead">${h.lead}</p>
<div class="hero__btns"><a class="btn btn--primary btn--lg" href="#ponuda" data-quote-link>${t.cta} ${icon('arrow-right')}</a><a class="btn btn--ghost btn--lg" href="tel:${SITE.phone}">${icon('phone')} ${SITE.phoneDisplay}</a></div>
<ul class="hero__trust">${h.trust.map((x) => `<li>${icon('circle-check')} ${x}</li>`).join('')}</ul>
</div>
<div class="hero__media">
${picture('about-2', h.eyebrow, { sizes: '(min-width: 1000px) 540px, 92vw', eager: true, cls: 'hero__img' })}
<div class="float float--a"><img src="/assets/brand/logo-icon.svg" width="40" height="40" alt=""><span><strong>${h.badge[0]}</strong> ${h.badge[1]}</span></div>
<div class="float float--b">${icon('sparkles')}<span><strong>60 s</strong> ${lang === 'de' ? t.cta : t.cta.toLowerCase()}</span></div>
</div>
</div>
</section>

${section('sec--services', `<div class="wrap">${head(h.servicesEyebrow, h.servicesTitle, h.servicesLead)}
<div class="scards">${featured.map((s) => serviceCard(s, lang, true)).join('')}</div>
<div class="stiles">${rest.map((s) => serviceCard(s, lang)).join('')}</div>
<p class="center"><a class="btn btn--ghost" href="${url('services', lang)}">${t.allServices} ${icon('arrow-right')}</a></p></div>`)}

${section('sec--why', `<div class="wrap why">
<div class="why__media" data-reveal>${picture('about-1', h.whyTitle, { sizes: '(min-width: 1000px) 520px, 92vw', cls: 'why__img1' })}${picture('about-3', '', { sizes: '(min-width: 1000px) 260px, 45vw', cls: 'why__img2' })}<div class="why__stamp"><strong>20+</strong><span>${lang === 'sr' ? 'godina iskustva' : lang === 'de' ? 'Jahre Erfahrung' : 'years experience'}</span></div></div>
<div>${head(h.whyEyebrow, h.whyTitle, h.whyText, false)}
<div class="features">${h.why.map(([ic, ti, tx]) => `<div class="feature" data-reveal><span class="feature__icon">${icon(ic)}</span><div><h3 class="h5">${ti}</h3><p>${tx}</p></div></div>`).join('')}</div>
<a class="link" href="${url('about', lang)}">${t.nav.about} ${icon('arrow-right', 'i--sm')}</a></div>
</div>`)}

${section('sec--process', `<div class="wrap">${head(h.processEyebrow, h.processTitle)}
<ol class="steps">${h.process.map(([ic, ti, tx], i) => `<li class="step" data-reveal style="--d:${i * 90}ms"><span class="step__icon">${icon(ic)}<b>${i + 1}</b></span><h3 class="h5">${ti}</h3><p>${tx}</p></li>`).join('')}</ol></div>`)}

<section class="vband" data-video>
<video class="vband__video" muted loop playsinline preload="none" data-poster="/assets/img/video-poster.webp" aria-hidden="true"><source data-src="/assets/video/hero.webm" type="video/webm"><source data-src="/assets/video/hero.mp4" type="video/mp4"></video>
<div class="wrap vband__in" data-reveal><p class="eyebrow eyebrow--light">${lang === 'sr' ? 'Brz izlazak na teren' : lang === 'de' ? 'Schnell vor Ort' : 'Fast response'}</p>
<h2 class="h2">${lang === 'sr' ? 'Hitno vam treba čišćenje?' : lang === 'de' ? 'Sie brauchen dringend eine Reinigung?' : 'Need cleaning urgently?'}</h2>
<p>${lang === 'sr' ? 'Pozovite nas ili pošaljite poruku – dogovaramo termin u najkraćem roku.' : lang === 'de' ? 'Rufen Sie an oder schreiben Sie uns – wir finden schnell einen Termin.' : 'Call or message us – we will find a slot as soon as possible.'}</p>
<div class="hero__btns"><a class="btn btn--light btn--lg" href="tel:${SITE.phone}">${icon('phone')} ${SITE.phoneDisplay}</a><a class="btn btn--wa btn--lg" href="https://wa.me/${SITE.whatsapp}" target="_blank" rel="noopener">${icon('si-whatsapp')} WhatsApp</a></div></div>
</section>

${quoteSection(lang, h.quoteEyebrow)}

${section('sec--faq', `<div class="wrap wrap--narrow">${head(h.faqEyebrow, h.faqTitle)}${faqList(FAQ[lang].items.slice(0, 5), 1)}<p class="center"><a class="btn btn--ghost" href="${url('faq', lang)}">${h.allFaq} ${icon('arrow-right')}</a></p></div>`)}

${section('sec--area', `<div class="wrap area">
<div>${head(h.areaEyebrow, h.areaTitle, h.areaText, false)}
<ul class="pills">${SITE.areas.map((a) => `<li>${icon('map-pin', 'i--sm')} ${a}</li>`).join('')}</ul>
${contactCards(lang)}</div>
${mapBox(lang)}
</div>`)}
`;
  return {
    title: h.title, desc: h.desc, body,
    schema: [faqSchema(FAQ[lang].items.slice(0, 5))],
  };
}

export function servicesPage(lang) {
  const t = UI[lang];
  const h = HOME[lang];
  const body = `
<section class="phero"><div class="wrap">${breadcrumb(lang, [[t.breadcrumbHome, url('home', lang)], [t.nav.services, url('services', lang)]])}
<p class="eyebrow">${h.servicesEyebrow}</p><h1 class="h1">${h.servicesTitle}</h1><p class="lead">${h.servicesLead}</p></div></section>
${section('', `<div class="wrap"><h2 class="sr-only">${t.allServices}</h2><div class="scards scards--all">${SERVICES.map((s, i) => serviceCard(s, lang, true, i === 0)).join('')}</div></div>`)}
${section('sec--process', `<div class="wrap">${head(h.processEyebrow, h.processTitle)}
<ol class="steps">${h.process.map(([ic, ti, tx], i) => `<li class="step" data-reveal style="--d:${i * 90}ms"><span class="step__icon">${icon(ic)}<b>${i + 1}</b></span><h3 class="h5">${ti}</h3><p>${tx}</p></li>`).join('')}</ol></div>`)}
${quoteSection(lang, h.quoteEyebrow)}`;
  return {
    title: { sr: 'Usluge čišćenja u Kruševcu – 13 usluga | Kufsteiner', de: 'Reinigungsleistungen in Kruševac – 13 Bereiche | Kufsteiner', en: 'Cleaning services in Kruševac – 13 services | Kufsteiner' }[lang],
    desc: { sr: 'Sve usluge čišćenja na jednom mestu: kuće i stanovi, kancelarije, prozori i fasade, posle gradnje, dubinsko pranje, ozon, dvorišta i automobili. Kruševac.', de: 'Alle Reinigungsleistungen aus einer Hand: Häuser, Büros, Fenster & Fassaden, Baureinigung, Polster, Ozon, Garten und Fahrzeuge. Kruševac, Serbien.', en: 'All cleaning services in one place: homes, offices, windows & facades, post-construction, upholstery, ozone, gardens and cars. Kruševac, Serbia.' }[lang],
    body,
    pageType: 'CollectionPage',
    schema: [breadcrumbSchema([[t.breadcrumbHome, url('home', lang)], [t.nav.services, url('services', lang)]]),
      { '@type': 'ItemList', itemListElement: SERVICES.map((s, i) => ({ '@type': 'ListItem', position: i + 1, name: s[lang].name, url: abs(url('service', lang, s.slug[lang])) })) }],
  };
}

export function servicePage(lang, s) {
  const t = UI[lang];
  const d = s[lang];
  const href = url('service', lang, s.slug[lang]);
  const crumbs = [[t.breadcrumbHome, url('home', lang)], [t.nav.services, url('services', lang)], [d.nav, href]];
  const idx = SERVICES.indexOf(s);
  const related = [1, 2, 3].map((n) => SERVICES[(idx + n) % SERVICES.length]);

  const body = `
<section class="phero phero--service"><div class="wrap phero__grid">
<div>${breadcrumb(lang, crumbs)}
<p class="eyebrow eyebrow--pill">${icon(s.icon, 'i--sm')} ${t.nav.services}</p>
<h1 class="h1">${esc(d.name)}</h1>
<p class="lead">${esc(d.intro)}</p>
<div class="hero__btns"><a class="btn btn--primary btn--lg" href="#ponuda" data-quote-link>${t.cta} ${icon('arrow-right')}</a><a class="btn btn--ghost btn--lg" href="tel:${SITE.phone}">${icon('phone')} ${SITE.phoneDisplay}</a></div>
</div>
<div class="phero__media" data-reveal>${picture(s.img, d.name, { sizes: '(min-width: 1000px) 520px, 92vw', eager: true })}</div>
</div></section>

${section('', `<div class="wrap detail">
<div class="detail__box" data-reveal><h2 class="h3">${t.included}</h2><ul class="checks checks--lg">${d.includes.map((x) => `<li>${icon('circle-check')} ${esc(x)}</li>`).join('')}</ul></div>
<div class="detail__side">
<div class="detail__box detail__box--tint" data-reveal><h2 class="h4">${t.benefits}</h2><ul class="benefits">${d.benefits.map((x) => `<li>${icon('sparkles')} ${esc(x)}</li>`).join('')}</ul></div>
<div class="detail__box" data-reveal><h2 class="h4">${t.idealFor}</h2><p>${esc(d.ideal.charAt(0).toUpperCase() + d.ideal.slice(1))}</p></div>
</div></div>`)}

${quoteSection(lang, HOME[lang].quoteEyebrow, { preselect: s.key })}

${section('sec--faq', `<div class="wrap wrap--narrow">${head(t.questions, esc(d.nav) + ' – ' + (lang === 'de' ? t.questions : t.questions.toLowerCase()))}${faqList(d.faq, 1)}</div>`)}

${section('', `<div class="wrap">${head(t.nav.services, t.related)}<div class="scards scards--3">${related.map((r) => serviceCard(r, lang, true)).join('')}</div></div>`)}
`;
  return {
    title: d.title + ' | Kufsteiner', desc: d.desc, body,
    ogImage: abs(`/assets/img/${s.img}-1200.jpg`), ogAlt: d.name,
    schema: [
      breadcrumbSchema(crumbs),
      { '@type': 'Service', name: d.name, serviceType: d.nav, description: d.desc, url: abs(href), image: abs(`/assets/img/${s.img}-1200.jpg`), provider: { '@id': SITE.url + '/#business' }, areaServed: SITE.areas.map((a) => ({ '@type': 'City', name: a })).concat([{ '@type': 'Country', name: 'Serbia' }]), audience: { '@type': 'Audience', audienceType: d.ideal }, hasOfferCatalog: { '@type': 'OfferCatalog', name: d.name, itemListElement: d.includes.map((x) => ({ '@type': 'Offer', itemOffered: { '@type': 'Service', name: x } })) } },
      faqSchema(d.faq),
    ],
  };
}

export function aboutPage(lang) {
  const a = ABOUT[lang];
  const t = UI[lang];
  const crumbs = [[t.breadcrumbHome, url('home', lang)], [t.nav.about, url('about', lang)]];
  const body = `
<section class="phero"><div class="wrap">${breadcrumb(lang, crumbs)}<p class="eyebrow">${a.eyebrow}</p><h1 class="h1">${a.h1}</h1><p class="lead">${a.lead}</p></div></section>
${section('', `<div class="wrap why">
<div class="why__media" data-reveal>${picture('about-1', a.h1, { sizes: '(min-width: 1000px) 520px, 92vw', cls: 'why__img1', eager: true })}${picture('about-2', '', { sizes: '(min-width: 1000px) 260px, 45vw', cls: 'why__img2' })}<div class="why__stamp"><strong>${SITE.founded}</strong><span>Kufstein · Tirol</span></div></div>
<div class="prose">${a.story.map(([h, p]) => `<h2 class="h3" data-reveal>${h}</h2><p data-reveal>${p}</p>`).join('')}</div>
</div>`)}
${section('sec--facts', `<div class="wrap"><ul class="facts">${a.facts.map(([n, l]) => `<li data-reveal><strong>${n}</strong><span>${l}</span></li>`).join('')}</ul></div>`)}
${section('', `<div class="wrap">${head(a.eyebrow, a.valuesTitle)}<div class="features features--4">${a.values.map(([ic, ti, tx]) => `<div class="feature feature--card" data-reveal><span class="feature__icon">${icon(ic)}</span><div><h3 class="h5">${ti}</h3><p>${tx}</p></div></div>`).join('')}</div></div>`)}
${section('sec--places', `<div class="wrap">${head(a.eyebrow, a.placesTitle)}<div class="places">${a.places.map(([img, ti, tx]) => `<figure class="place" data-reveal>${picture(img, ti, { sizes: '(min-width: 900px) 560px, 92vw' })}<figcaption><strong>${ti}</strong><span>${tx}</span></figcaption></figure>`).join('')}</div></div>`)}
${ctaBand(lang)}`;
  return { title: a.title, desc: a.desc, body, pageType: 'AboutPage', schema: [breadcrumbSchema(crumbs)] };
}

export function contactPage(lang) {
  const t = UI[lang];
  const crumbs = [[t.breadcrumbHome, url('home', lang)], [t.nav.contact, url('contact', lang)]];
  const T = {
    sr: ['Kontakt', 'Javite se – brzo odgovaramo', 'Pozovite nas, pišite na WhatsApp ili Viber, ili pošaljite upit klikom za 60 sekundi.', 'Kontakt i upit za čišćenje | Kufsteiner Kruševac', 'Kontaktirajte Kufsteiner d.o.o. u Kruševcu: telefon 066 269 269, WhatsApp, Viber, e-mail. Pošaljite upit za čišćenje za 60 sekundi.'],
    de: ['Kontakt', 'Melden Sie sich – wir antworten schnell', 'Rufen Sie an, schreiben Sie per WhatsApp oder Viber, oder senden Sie Ihre Anfrage in 60 Sekunden per Klick.', 'Kontakt & Reinigungsanfrage | Kufsteiner Kruševac', 'Kontaktieren Sie Kufsteiner d.o.o. in Kruševac: Telefon +381 66 269 269, WhatsApp, Viber, E-Mail. Anfrage in 60 Sekunden.'],
    en: ['Contact', 'Get in touch – we reply fast', 'Call us, message us on WhatsApp or Viber, or send your request in 60 seconds with a few clicks.', 'Contact & cleaning quote | Kufsteiner Kruševac', 'Contact Kufsteiner d.o.o. in Kruševac, Serbia: phone +381 66 269 269, WhatsApp, Viber, email. Request a quote in 60 seconds.'],
  }[lang];
  const body = `
<section class="phero"><div class="wrap">${breadcrumb(lang, crumbs)}<p class="eyebrow">${T[0]}</p><h1 class="h1">${T[1]}</h1><p class="lead">${T[2]}</p>${contactCards(lang)}</div></section>
${quoteSection(lang, HOME[lang].quoteEyebrow)}
${section('', `<div class="wrap area">
<div>${head(HOME[lang].areaEyebrow, HOME[lang].areaTitle, HOME[lang].areaText, false)}
<ul class="pills">${SITE.areas.map((a) => `<li>${icon('map-pin', 'i--sm')} ${a}</li>`).join('')}</ul>
<ul class="checks"><li>${icon('clock')} ${t.hoursLong}</li><li>${icon('calendar')} ${t.weekend}</li><li>${icon('phone')} ${SITE.phone2Display}</li></ul></div>
${mapBox(lang)}</div>`)}`;
  return { title: T[3], desc: T[4], body, pageType: 'ContactPage', schema: [breadcrumbSchema(crumbs)] };
}

export function faqPage(lang) {
  const f = FAQ[lang];
  const t = UI[lang];
  const crumbs = [[t.breadcrumbHome, url('home', lang)], [t.nav.faq, url('faq', lang)]];
  const all = f.items.concat(SERVICES.flatMap((s) => s[lang].faq.slice(0, 1)));
  const body = `
<section class="phero"><div class="wrap wrap--narrow">${breadcrumb(lang, crumbs)}<p class="eyebrow">${f.eyebrow}</p><h1 class="h1">${f.h1}</h1><p class="lead">${f.lead}</p></div></section>
${section('', `<div class="wrap wrap--narrow"><h2 class="h3">${HOME[lang].faqTitle}</h2>${faqList(f.items, 2)}
<h2 class="h3 mt">${t.nav.services}</h2>${faqList(SERVICES.flatMap((s) => s[lang].faq.slice(0, 1)))}</div>`)}
${ctaBand(lang)}`;
  return { title: f.title, desc: f.desc, body, schema: [breadcrumbSchema(crumbs), faqSchema(all)] };
}

export function legalPage(lang, data, page) {
  const t = UI[lang];
  const crumbs = [[t.breadcrumbHome, url('home', lang)], [data.h1, url(page, lang)]];
  const body = `
<section class="phero phero--slim"><div class="wrap wrap--narrow">${breadcrumb(lang, crumbs)}<h1 class="h1">${data.h1}</h1></div></section>
${section('', `<div class="wrap wrap--narrow prose legal">${data.sections.map(([h, html]) => `<h2 class="h4">${h}</h2>${html}`).join('')}</div>`)}`;
  return { title: data.title, desc: data.desc, body, schema: [breadcrumbSchema(crumbs)] };
}

export function notFoundPage() {
  const body = `<section class="phero phero--404"><div class="wrap wrap--narrow center">
<p class="big404 grad">404</p>
${LANGS.map((l) => `<div lang="${LANG_META[l].html}" class="nf"><h${l === 'sr' ? 1 : 2} class="h3">${UI[l].notFound}</h${l === 'sr' ? 1 : 2}><p>${UI[l].notFoundText}</p><a class="btn btn--primary btn--sm" href="${url('home', l)}">${UI[l].backHome}</a></div>`).join('')}
</div></section>`;
  return { title: '404 – ' + UI.sr.notFound + ' | Kufsteiner', desc: UI.sr.notFoundText, body };
}
