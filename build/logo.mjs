// Erzeugt das Logo-Kit als SVG (+ PNG/ICO-Favicons) aus Code.
// Aufruf: npm run logo  →  schreibt nach src/assets/brand/ und src/public/
import fs from 'node:fs';
import path from 'node:path';
import opentype from 'opentype.js';
import sharp from 'sharp';

const OUT = 'src/assets/brand';
const PUB = 'src/public';
fs.mkdirSync(OUT, { recursive: true });

export const BRAND = {
  navy: '#14285A',     // Schrift im Logo
  violet: '#7468EE',   // Bogen + Kleeblatt-Rand
  lilac: '#BDB7FB',    // Kleeblatt-Füllung
  blue: '#1E60AA',     // bisherige Website-Farbe
};

// ---- Schrift → Pfad -------------------------------------------------------
const buf = fs.readFileSync('node_modules/@fontsource/outfit/files/outfit-latin-700-normal.woff');
const font = opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length));

function wordmark(text, x, y, size, letterSpacing = 0) {
  let cx = x;
  const parts = [];
  for (const ch of text) {
    const g = font.charToGlyph(ch);
    parts.push(g.getPath(cx, y, size).toPathData(2));
    cx += (g.advanceWidth / font.unitsPerEm) * size + letterSpacing;
  }
  return { d: parts.join(''), width: cx - x - letterSpacing };
}

// ---- Kleeblatt ---------------------------------------------------------------
// Ein Blatt = Herzform, Spitze im Zentrum, zeigt nach oben. 4 Blätter, gedreht.
const LEAF = 'M0 0C-7-8-25-17-25-33C-25-46-9-50 0-38C9-50 25-46 25-33C25-17 7-8 0 0Z';
function clover({ x = 0, y = 0, scale = 1, rot = 12, fill = BRAND.lilac, stroke = BRAND.violet, stem = true } = {}) {
  const leaves = [0, 90, 180, 270].map((a) => `
      <g transform="rotate(${a + rot})">
        <path d="${LEAF}" fill="${fill}" stroke="${stroke}" stroke-width="4" stroke-linejoin="round"/>
        <path d="M0 -3V-36" stroke="${stroke}" stroke-width="2.6" stroke-linecap="round"/>
      </g>`).join('');
  const stemPath = stem
    ? `<path d="M-6 20C-10 34-18 42-30 48" fill="none" stroke="${stroke}" stroke-width="5" stroke-linecap="round"/>`
    : '';
  return `<g transform="translate(${x} ${y}) scale(${scale})">${stemPath}${leaves}</g>`;
}

// Bogen (Swoosh): Ellipse-Sichel, links dick, rechts spitz auslaufend
function swoosh(color = BRAND.violet) {
  return `<path d="M430 92C260 84 70 120 34 230C2 330 170 395 400 392C560 390 700 350 790 250C700 330 560 372 400 372C190 372 50 318 64 236C82 136 250 96 430 92Z" fill="${color}"/>`;
}

const svg = (w, h, body, title = 'Kufsteiner') =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="${title}"><title>${title}</title>${body}</svg>\n`;

// 1) Volles Logo (wie Original): Bogen + Kleeblatt oben rechts + Schriftzug
function fullLogo(textColor = BRAND.navy, swooshColor = BRAND.violet, leafFill = BRAND.lilac) {
  const wm = wordmark('KUFSTEINER', 0, 0, 96, 1.5);
  const tx = 418 - wm.width / 2;
  return svg(820, 420, `
    ${swoosh(swooshColor)}
    ${clover({ x: 585, y: 112, scale: 1.55, fill: leafFill, stroke: swooshColor })}
    <path transform="translate(${tx.toFixed(1)} 284)" d="${wm.d}" fill="${textColor}"/>`);
}

// 2) Horizontal (Header): Kleeblatt links + Schriftzug
function horizontalLogo(textColor = BRAND.navy, leafStroke = BRAND.violet, leafFill = BRAND.lilac) {
  const wm = wordmark('KUFSTEINER', 0, 0, 64, 1.5);
  const w = Math.ceil(118 + wm.width + 6);
  return svg(w, 112, `
    ${clover({ x: 52, y: 52, scale: 1.0, fill: leafFill, stroke: leafStroke })}
    <path transform="translate(118 80)" d="${wm.d}" fill="${textColor}"/>`);
}

// 3) Icon: nur Kleeblatt
function iconLogo({ bg = null, fill = BRAND.lilac, stroke = BRAND.violet } = {}) {
  const back = bg ? `<rect width="128" height="128" rx="28" fill="${bg}"/>` : '';
  return svg(128, 128, `${back}${clover({ x: 66, y: 60, scale: 0.98, fill, stroke })}`);
}

const files = {
  'logo-full.svg': fullLogo(),
  'logo-full-white.svg': fullLogo('#FFFFFF', '#FFFFFF', 'rgba(255,255,255,.35)'),
  'logo-horizontal.svg': horizontalLogo(),
  'logo-horizontal-white.svg': horizontalLogo('#FFFFFF', '#FFFFFF', 'rgba(255,255,255,.3)'),
  'logo-horizontal-mono.svg': horizontalLogo(BRAND.navy, BRAND.navy, '#FFFFFF'),
  'logo-icon.svg': iconLogo(),
  'logo-icon-app.svg': iconLogo({ bg: BRAND.navy, fill: 'rgba(255,255,255,.28)', stroke: '#FFFFFF' }),
};
for (const [name, content] of Object.entries(files)) fs.writeFileSync(path.join(OUT, name), content);

// ---- Favicons ----------------------------------------------------------------
fs.mkdirSync(PUB, { recursive: true });
fs.writeFileSync(path.join(PUB, 'favicon.svg'), files['logo-icon.svg']);
const app = Buffer.from(files['logo-icon-app.svg']);
const ico = Buffer.from(iconLogo({ bg: '#FFFFFF' }));
await sharp(ico, { density: 300 }).resize(180, 180).png().toFile(path.join(PUB, 'apple-touch-icon.png'));
await sharp(app, { density: 300 }).resize(192, 192).png().toFile(path.join(PUB, 'icon-192.png'));
await sharp(app, { density: 300 }).resize(512, 512).png().toFile(path.join(PUB, 'icon-512.png'));
// maskable: mehr Rand
const maskable = Buffer.from(svg(128, 128, `<rect width="128" height="128" fill="${BRAND.navy}"/>${clover({ x: 66, y: 60, scale: 0.72, fill: 'rgba(255,255,255,.28)', stroke: '#FFFFFF' })}`));
await sharp(maskable, { density: 300 }).resize(512, 512).png().toFile(path.join(PUB, 'icon-maskable-512.png'));

// favicon.ico (32px PNG im ICO-Container)
const png32 = await sharp(ico, { density: 300 }).resize(32, 32).png().toBuffer();
const header = Buffer.alloc(22);
header.writeUInt16LE(0, 0); header.writeUInt16LE(1, 2); header.writeUInt16LE(1, 4);
header.writeUInt8(32, 6); header.writeUInt8(32, 7); header.writeUInt8(0, 8); header.writeUInt8(0, 9);
header.writeUInt16LE(1, 10); header.writeUInt16LE(32, 12);
header.writeUInt32LE(png32.length, 14); header.writeUInt32LE(22, 18);
fs.writeFileSync(path.join(PUB, 'favicon.ico'), Buffer.concat([header, png32]));

// PNG-Vorschauen fürs Logo-Kit (z. B. für Social Media, Drucker)
await sharp(Buffer.from(files['logo-full.svg']), { density: 300 }).resize(1640).png().toFile(path.join(OUT, 'logo-full.png'));
await sharp(Buffer.from(files['logo-horizontal.svg']), { density: 300 }).resize(1200).png().toFile(path.join(OUT, 'logo-horizontal.png'));
await sharp(app, { density: 300 }).resize(1024, 1024).png().toFile(path.join(OUT, 'profile-picture.png'));

console.log('Logo-Kit erstellt:', Object.keys(files).join(', '));
