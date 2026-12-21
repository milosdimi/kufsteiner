// Prüft den fertigen Build in dist/ – bricht mit Fehler ab, wenn etwas kaputt ist.
// Aufruf: npm run check  (nach npm run build)
import fs from 'node:fs';
import path from 'node:path';

const DIST = 'dist';
const errors = [];
const fail = (file, msg) => errors.push(`${file}: ${msg}`);

const htmlFiles = [];
(function walk(dir) {
  for (const f of fs.readdirSync(dir)) {
    const p = path.join(dir, f);
    if (fs.statSync(p).isDirectory()) walk(p);
    else if (f.endsWith('.html')) htmlFiles.push(p);
  }
})(DIST);

const exists = (urlPath) => {
  const clean = decodeURI(urlPath.split('#')[0].split('?')[0]);
  if (clean === '' || clean === '/mailer.php') return true;
  const p = path.join(DIST, clean);
  if (fs.existsSync(p) && fs.statSync(p).isFile()) return true;
  return fs.existsSync(path.join(p, 'index.html'));
};

const titles = new Map();
for (const file of htmlFiles) {
  const rel = '/' + path.relative(DIST, file).replace(/\\/g, '/');
  const html = fs.readFileSync(file, 'utf8');
  const is404 = rel === '/404.html';

  // Platzhalter aus dem Build dürfen nicht übrig sein
  for (const ph of ['__V__', '__CSS__', '__LOGO__', 'undefined', '[object Object]']) {
    if (html.includes(ph)) fail(rel, `Platzhalter/Fehlerwert gefunden: ${ph}`);
  }

  // Interne Links + Ressourcen
  for (const [, url] of html.matchAll(/(?:href|src)="(\/[^"]*)"/g)) {
    if (!exists(url)) fail(rel, `kaputter Link: ${url}`);
  }
  for (const [, set] of html.matchAll(/srcset="([^"]+)"/g)) {
    for (const part of set.split(',')) {
      const url = part.trim().split(/\s+/)[0];
      if (url.startsWith('/') && !exists(url)) fail(rel, `fehlendes Bild: ${url}`);
    }
  }

  // SEO-Grundlagen
  const title = (html.match(/<title>([^<]*)<\/title>/) || [])[1];
  const desc = (html.match(/<meta name="description" content="([^"]*)"/) || [])[1];
  const h1 = (html.match(/<h1[\s>]/g) || []).length;
  if (!title) fail(rel, 'kein <title>');
  else {
    if (title.length > 70) fail(rel, `Title zu lang (${title.length})`);
    if (!is404) { if (titles.has(title)) fail(rel, `doppelter Title wie ${titles.get(title)}`); titles.set(title, rel); }
  }
  if (!desc) fail(rel, 'keine Meta-Description');
  else if (desc.length > 170) fail(rel, `Description zu lang (${desc.length})`);
  if (h1 !== 1) fail(rel, `${h1}× <h1> (soll genau 1 sein)`);
  if (!is404 && !html.includes('rel="canonical"')) fail(rel, 'kein Canonical');
  if (!is404 && (html.match(/hreflang=/g) || []).length < 4) fail(rel, 'hreflang unvollständig');

  // Bilder brauchen alt-Attribut
  for (const [tag] of html.matchAll(/<img\b[^>]*>/g)) {
    if (!/\salt="/.test(tag)) fail(rel, `Bild ohne alt: ${tag.slice(0, 80)}`);
  }

  // JSON-LD muss gültiges JSON sein
  for (const [, json] of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    try { JSON.parse(json); } catch (e) { fail(rel, 'JSON-LD ungültig: ' + e.message); }
  }
}

// Pflichtdateien
for (const f of ['robots.txt', 'sitemap.xml', 'llms.txt', 'llms-full.txt', '.htaccess', 'mailer.php', 'site.webmanifest', 'favicon.ico', '404.html', 'assets/icons.svg']) {
  if (!fs.existsSync(path.join(DIST, f))) fail(f, 'Datei fehlt');
}
// Sitemap-URLs müssen existieren
const sitemap = fs.readFileSync(path.join(DIST, 'sitemap.xml'), 'utf8');
for (const [, loc] of sitemap.matchAll(/<loc>https:\/\/kufsteiner\.rs([^<]*)<\/loc>/g)) {
  if (!exists(loc)) fail('sitemap.xml', `URL ohne Seite: ${loc}`);
}
// Mailer: Beschriftungen müssen eingesetzt sein
if (fs.readFileSync(path.join(DIST, 'mailer.php'), 'utf8').includes('/*LABELS*/')) fail('mailer.php', 'Beschriftungen nicht eingesetzt');

if (errors.length) {
  console.error(`✗ ${errors.length} Fehler:\n` + errors.map((e) => '  - ' + e).join('\n'));
  process.exit(1);
}
console.log(`✓ Prüfung bestanden: ${htmlFiles.length} Seiten, alle Links, Bilder, SEO-Tags und Schema in Ordnung`);
