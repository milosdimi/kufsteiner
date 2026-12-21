// Baut die komplette statische Website nach dist/
// Aufruf: npm run build
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execSync } from 'node:child_process';
import sharp from 'sharp';
import * as esbuild from 'esbuild';
import { transform as cssTransform } from 'lightningcss';

import { SITE, LANGS, LANG_META, ROUTES, REDIRECTS, UI } from '../src/content/site.mjs';
import { SERVICES } from '../src/content/services.mjs';
import { HOME, FAQ, IMPRINT, PRIVACY } from '../src/content/pages.mjs';
import * as T from '../src/templates.mjs';

const DIST = 'dist';
const CACHE = '.cache/img';
const t0 = Date.now();

// ---------------------------------------------------------------------------
// 0) dist leeren
// ---------------------------------------------------------------------------
fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(DIST, { recursive: true });
const write = (p, content) => { const f = path.join(DIST, p); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, content); };
const copy = (src, dest) => { const f = path.join(DIST, dest); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.copyFileSync(src, f); };

// ---------------------------------------------------------------------------
// 1) Bilder → AVIF + WebP in mehreren Breiten (mit Cache)
// ---------------------------------------------------------------------------
const IMG_SOURCES = {
  'about-1': 'img/about-1.jpg', 'about-2': 'img/about-2.jpg', 'about-3': 'img/about-3.jpg',
  'krusevac': 'img/krusevac.jpg', 'kufstein-bg': 'img/kufstein-bg.jpg', 'donzonkula': 'img/donzonkula.jpg',
  'carousel-1': 'img/carousel-1.jpg', 'carousel-2': 'img/carousel-2.jpg',
};
for (const s of SERVICES) IMG_SOURCES[s.img] = `img/services/${s.img}.jpg`;
const WIDTHS = [480, 800, 1200, 1600];

fs.mkdirSync(CACHE, { recursive: true });
const imageMeta = {};
await Promise.all(Object.entries(IMG_SOURCES).map(async ([name, src]) => {
  const meta = await sharp(src).metadata();
  const widths = WIDTHS.filter((w) => w <= meta.width);
  if (!widths.length) widths.push(meta.width);
  const srcTime = fs.statSync(src).mtimeMs;
  for (const w of widths) {
    for (const ext of ['avif', 'webp']) {
      const out = path.join(CACHE, `${name}-${w}.${ext}`);
      if (!fs.existsSync(out) || fs.statSync(out).mtimeMs < srcTime) {
        const img = sharp(src).resize({ width: w, withoutEnlargement: true });
        await (ext === 'avif' ? img.avif({ quality: 52, effort: 4 }) : img.webp({ quality: 74 })).toFile(out);
      }
      copy(out, `assets/img/${name}-${w}.${ext}`);
    }
  }
  // JPG 1200 für Social-Media-Vorschau (og:image)
  const jpg = path.join(CACHE, `${name}-1200.jpg`);
  if (!fs.existsSync(jpg)) await sharp(src).resize(1200, 630, { fit: 'cover' }).jpeg({ quality: 80, mozjpeg: true }).toFile(jpg);
  copy(jpg, `assets/img/${name}-1200.jpg`);
  imageMeta[name] = { w: meta.width, h: meta.height, widths };
}));
T.setImages(imageMeta);

// Datum der letzten Inhaltsänderung (Git) für lastmod/dateModified
const today = new Date().toISOString().slice(0, 10);
let modified = today;
try { modified = execSync('git log -1 --format=%cs -- src img build', { encoding: 'utf8' }).trim() || today; } catch { /* kein Git */ }
T.setModified(modified);
copy('src/assets/img/video-poster.jpg', 'assets/img/video-poster.jpg');
await sharp('src/assets/img/video-poster.jpg').webp({ quality: 70 }).toFile(path.join(DIST, 'assets/img/video-poster.webp'));
copy('src/assets/video/hero.webm', 'assets/video/hero.webm');
copy('src/assets/video/hero.mp4', 'assets/video/hero.mp4');
copy('src/assets/video/hero-sm.webm', 'assets/video/hero-sm.webm');
copy('src/assets/video/hero-sm.mp4', 'assets/video/hero-sm.mp4');

// ---------------------------------------------------------------------------
// 2) Schriften lokal (kein Google Fonts)
// ---------------------------------------------------------------------------
const FO = 'node_modules/@fontsource/outfit/files';
for (const sub of ['latin', 'latin-ext']) {
  for (const w of [500, 600, 700]) copy(`${FO}/outfit-${sub}-${w}-normal.woff2`, `assets/fonts/outfit-${sub}-${w}.woff2`);
}

// ---------------------------------------------------------------------------
// 3) CSS + JS minifizieren
// ---------------------------------------------------------------------------
const css = cssTransform({
  filename: 'main.css',
  code: fs.readFileSync('src/assets/css/main.css'),
  minify: true,
  targets: { chrome: 100 << 16, firefox: 100 << 16, safari: (15 << 16) | (4 << 8), edge: 100 << 16 },
}).code;
write('assets/css/main.css', css);

const js = await esbuild.build({
  entryPoints: ['src/assets/js/main.js'], bundle: true, minify: true, format: 'iife', target: ['es2019'], write: false,
});
write('assets/js/main.js', js.outputFiles[0].text);
// Logo als Inline-SVG (Name kommt vom Link-Label)
const LOGO = fs.readFileSync('src/assets/brand/logo-horizontal.svg', 'utf8').trim()
  .replace(/<title>.*?<\/title>/, '').replace(' role="img"', ' aria-hidden="true" focusable="false" width="180" height="34"').replace(/ aria-label="[^"]*"/, '');
const finalize = (html) => html.replaceAll('__V__', V).replace('__CSS__', () => css.toString()).replace('__LOGO__', () => LOGO);
const V = crypto.createHash('md5').update(css).update(js.outputFiles[0].text).digest('hex').slice(0, 8);

// ---------------------------------------------------------------------------
// 4) Seiten rendern
// ---------------------------------------------------------------------------
const pages = []; // { path, alternates, noindex }
function emit(lang, page, alternates, out, extra = {}) {
  const html = finalize(T.layout({ lang, page, alternates, ...out, ...extra }));
  const file = alternates[lang].endsWith('/') ? alternates[lang] + 'index.html' : alternates[lang];
  write(file, html);
  // Bilder der Seite für die Bild-Sitemap (max. 6, als 1200er-JPG)
  const imgs = [...new Set([...html.matchAll(/\/assets\/img\/([\w-]+?)-\d+\.(?:webp|avif)/g)].map((m) => m[1]))].filter((n) => imageMeta[n]).slice(0, 6);
  if (!extra.noindex) pages.push({ path: alternates[lang], alternates, lang, imgs });
}
const alt = (page) => Object.fromEntries(LANGS.map((l) => [l, T.url(page, l)]));

for (const lang of LANGS) {
  emit(lang, 'home', alt('home'), T.homePage(lang));
  emit(lang, 'services', alt('services'), T.servicesPage(lang));
  for (const s of SERVICES) {
    const a = Object.fromEntries(LANGS.map((l) => [l, T.url('service', l, s.slug[l])]));
    emit(lang, 'service', a, T.servicePage(lang, s));
  }
  emit(lang, 'about', alt('about'), T.aboutPage(lang));
  emit(lang, 'contact', alt('contact'), T.contactPage(lang));
  emit(lang, 'faq', alt('faq'), T.faqPage(lang));
  emit(lang, 'imprint', alt('imprint'), T.legalPage(lang, IMPRINT[lang], 'imprint'));
  emit(lang, 'privacy', alt('privacy'), T.legalPage(lang, PRIVACY[lang], 'privacy'));
}
// 404
{
  const nf = T.notFoundPage();
  write('404.html', finalize(T.layout({ lang: 'sr', page: '404', alternates: alt('home'), noindex: true, ...nf })));
}

// ---------------------------------------------------------------------------
// 5) Icon-Sprite (nur benutzte Icons)
// ---------------------------------------------------------------------------
let symbols = '';
for (const name of [...T.usedIcons].sort()) {
  if (name.startsWith('si-')) {
    const svg = fs.readFileSync(`node_modules/simple-icons/icons/${name.slice(3)}.svg`, 'utf8');
    const d = svg.match(/<path d="([^"]+)"/)[1];
    symbols += `<symbol id="${name}" viewBox="0 0 24 24"><path fill="currentColor" d="${d}"/></symbol>`;
  } else {
    const file = `node_modules/lucide-static/icons/${name}.svg`;
    if (!fs.existsSync(file)) throw new Error('Icon fehlt: ' + name);
    const inner = fs.readFileSync(file, 'utf8').replace(/<!--.*?-->/s, '').replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '').replace(/\s+/g, ' ').trim();
    symbols += `<symbol id="${name}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${inner}</symbol>`;
  }
}
write('assets/icons.svg', `<svg xmlns="http://www.w3.org/2000/svg">${symbols}</svg>`);

// ---------------------------------------------------------------------------
// 6) Branding, Favicons, Manifest, OG-Bilder
// ---------------------------------------------------------------------------
for (const f of fs.readdirSync('src/assets/brand')) copy(`src/assets/brand/${f}`, `assets/brand/${f}`);
for (const f of fs.readdirSync('src/public')) {
  const p = path.join('src/public', f);
  if (fs.statSync(p).isFile()) copy(p, f);
}
write('site.webmanifest', JSON.stringify({
  name: SITE.name, short_name: 'Kufsteiner', lang: 'sr', start_url: '/', display: 'standalone',
  background_color: '#ffffff', theme_color: SITE.brand.navy,
  icons: [
    { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
    { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
    { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
}, null, 2));

// OG-Bild pro Sprache: Foto + Verlauf + Logo + Slogan (1200×630)
const OG_CACHE = '.cache/og';
fs.mkdirSync(OG_CACHE, { recursive: true });
for (const lang of LANGS) {
  const out = path.join(OG_CACHE, `og-${lang}.jpg`);
  const h = HOME[lang];
  const headline = (h.h1.join('')).replace(/&/g, '&amp;');
  const sub = h.eyebrow.replace(/&/g, '&amp;');
  const overlay = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
<defs><linearGradient id="g" x1="0" x2="1"><stop offset="0" stop-color="#14285A" stop-opacity=".96"/><stop offset=".55" stop-color="#14285A" stop-opacity=".82"/><stop offset="1" stop-color="#7468EE" stop-opacity=".25"/></linearGradient></defs>
<rect width="1200" height="630" fill="url(#g)"/>
<text x="72" y="300" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="68" fill="#fff">${headline}</text>
<text x="72" y="360" font-family="Arial, Helvetica, sans-serif" font-size="30" fill="#C9C4FF">${sub}</text>
<rect x="72" y="430" width="330" height="64" rx="32" fill="#fff"/>
<text x="237" y="472" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="28" fill="#14285A">${SITE.phoneIntl}</text>
<text x="72" y="560" font-family="Arial, Helvetica, sans-serif" font-size="24" fill="#ffffffcc">kufsteiner.rs</text>
</svg>`);
  const logo = await sharp('src/assets/brand/logo-horizontal-white.svg', { density: 300 }).resize({ width: 420 }).png().toBuffer();
  await sharp('img/about-2.jpg').resize(1200, 630, { fit: 'cover' })
    .composite([{ input: overlay }, { input: logo, left: 72, top: 90 }])
    .jpeg({ quality: 82, mozjpeg: true }).toFile(out);
  copy(out, `assets/og/og-${lang}.jpg`);
}

// ---------------------------------------------------------------------------
// 7) sitemap.xml (mit hreflang), robots.txt, llms.txt, .htaccess
// ---------------------------------------------------------------------------
const prio = (p) => (p === '/' || p === '/de/' || p === '/en/') ? '1.0' : /impres|imprint|privacy|datenschutz|privatnosti/.test(p) ? '0.3' : '0.8';
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${pages.map((p) => `<url><loc>${T.abs(p.path)}</loc><lastmod>${modified}</lastmod><priority>${prio(p.path)}</priority>
${LANGS.map((l) => `<xhtml:link rel="alternate" hreflang="${LANG_META[l].hreflang}" href="${T.abs(p.alternates[l])}"/>`).join('')}<xhtml:link rel="alternate" hreflang="x-default" href="${T.abs(p.alternates.sr)}"/>${p.imgs.map((n) => `<image:image><image:loc>${T.abs(`/assets/img/${n}-1200.jpg`)}</image:loc></image:image>`).join('')}</url>`).join('\n')}
</urlset>
`);

const AI_BOTS = ['GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-SearchBot', 'Claude-User', 'PerplexityBot', 'Perplexity-User', 'Google-Extended', 'Applebot', 'Applebot-Extended', 'Bingbot', 'DuckAssistBot', 'MistralAI-User', 'CCBot', 'Amazonbot', 'meta-externalagent'];
write('robots.txt', `# Suchmaschinen und KI-Suchmaschinen sind ausdrücklich erlaubt (SEO + GEO)
User-agent: *
${AI_BOTS.map((b) => `User-agent: ${b}`).join('\n')}
Allow: /
Disallow: /mailer.php

Sitemap: ${SITE.url}/sitemap.xml
`);

// llms.txt – kompakte Zusammenfassung für KI-Systeme, llms-full.txt – alle Inhalte als Text
const md = (x) => String(x).replace(/<a [^>]*href="([^"]+)"[^>]*>([^<]*)<\/a>/g, '[$2]($1)').replace(/<[^>]+>/g, '');
write('llms.txt', `# ${SITE.name} – Cleaning company in Kruševac, Serbia

> Family-run professional cleaning company (čišćenje objekata) in Kruševac, Serbia, with Austrian roots (Kufsteiner GmbH, Kufstein, Tyrol, cleaning facades and buildings since ${SITE.founded}). Serves Kruševac and the Rasina District (${SITE.areas.join(', ')}); larger projects across Serbia. Languages: Serbian, German, English. Free quotes, EU equipment and cleaning products.

## Contact
- Phone / WhatsApp / Viber: ${SITE.phoneIntl}
- Email: ${SITE.email}
- Address: ${SITE.address.street}, ${SITE.address.zip} ${SITE.address.city}, Serbia
- Opening hours: Monday–Friday 08:00–17:00 (weekends by arrangement)
- Quote request: ${SITE.url}${ROUTES.contact.en}

## Services
${SERVICES.map((s) => `- [${s.en.name}](${SITE.url}${T.url('service', 'en', s.slug.en)}): ${s.en.short} (Serbian: [${s.sr.name}](${SITE.url}${T.url('service', 'sr', s.slug.sr)}))`).join('\n')}

## Pages
- [Home (Serbian)](${SITE.url}/) · [German](${SITE.url}/de/) · [English](${SITE.url}/en/)
- [About us](${SITE.url}${ROUTES.about.en})
- [FAQ](${SITE.url}${ROUTES.faq.en})
- [Contact](${SITE.url}${ROUTES.contact.en})
- [Full content as text (llms-full.txt)](${SITE.url}/llms-full.txt)

## FAQ
${FAQ.en.items.map(([q, a]) => `- **${md(q)}** ${md(a)}`).join('\n')}

## Company facts
- Legal name: ${SITE.legalName}
- Registration no. (MB): ${SITE.mb}, Tax ID (PIB): ${SITE.pib}
- Austrian parent company: ${SITE.at.name}, ${SITE.at.street}, ${SITE.at.zip} ${SITE.at.city}, ${SITE.at.url}
- Managing director of both companies: ${SITE.at.ceo}
`);

const FULL = {
  sr: ['Usluge (srpski)', 'Obuhvata', 'Prednosti', 'Idealno za', 'Česta pitanja'],
  de: ['Leistungen (Deutsch)', 'Leistungen', 'Vorteile', 'Ideal für', 'Häufige Fragen'],
  en: ['Services (English)', 'Included', 'Benefits', 'Ideal for', 'FAQ'],
};
const list = (a) => a.map((x) => `- ${md(x)}`).join('\n');
const qa = (a) => a.map(([q, x]) => `- **${md(q)}** ${md(x)}`).join('\n');
const fullLang = (l) => `## ${FULL[l][0]}

${md(HOME[l].lead)}

${SERVICES.map((s) => `### ${s[l].name}
${SITE.url}${T.url('service', l, s.slug[l])}

${md(s[l].intro)}

**${FULL[l][1]}:**
${list(s[l].includes)}

**${FULL[l][2]}:**
${list(s[l].benefits)}

**${FULL[l][3]}:** ${md(s[l].ideal)}

**${FULL[l][4]}:**
${qa(s[l].faq)}
`).join('\n')}
### ${FULL[l][4]}
${qa(FAQ[l].items)}
`;
write('llms-full.txt', `# ${SITE.name} – full content (srpski / Deutsch / English)

> Short version: ${SITE.url}/llms.txt

- Legal name: ${SITE.legalName}
- Phone / WhatsApp / Viber: ${SITE.phoneIntl}
- Email: ${SITE.email}
- Address: ${SITE.address.street}, ${SITE.address.zip} ${SITE.address.city}, Serbia
- Service area: ${SITE.areas.join(', ')}

${LANGS.map(fullLang).join('\n')}`);

// IndexNow: Schlüsseldatei, damit Bing & Co. neue Inhalte sofort erfahren (Ping im Deploy-Workflow)
write(`${SITE.indexnow}.txt`, SITE.indexnow);

const redirects = Object.entries(REDIRECTS).map(([from, to]) => `RewriteRule ^${from.slice(1).replace(/\./g, '\\.')}$ ${to} [R=301,L]`).join('\n');
write('.htaccess', fs.readFileSync('src/htaccess.txt', 'utf8').replace('# {{REDIRECTS}}', redirects));

// mailer: Beschriftungen aus den Inhalten einsetzen (eine Quelle für alles)
const { QUOTE } = await import('../src/content/site.mjs');
const labels = Object.fromEntries(LANGS.map((l) => [l, {
  services: Object.fromEntries(SERVICES.map((s) => [s.key, s[l].nav]).concat([['other', QUOTE[l].other]])),
  object: QUOTE[l].objects, size: QUOTE[l].sizes, when: QUOTE[l].when, contact_pref: QUOTE[l].prefs,
}]));
const labelJson = JSON.stringify(labels).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
write('mailer.php', fs.readFileSync('src/mailer.php', 'utf8').replace("'/*LABELS*/'", `'${labelJson}'`));

console.log(`✓ ${pages.length} Seiten, ${T.usedIcons.size} Icons, ${Object.keys(imageMeta).length} Bilder → dist/ (${((Date.now() - t0) / 1000).toFixed(1)} s, v=${V})`);
