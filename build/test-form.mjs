// E2E-Test des Klick-Formulars: npm run build && npm run serve, dann: node build/test-form.mjs [screenshot-ordner]
import puppeteer from 'puppeteer-core';
const EDGE = process.env.CHROME_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const OUT = process.argv[2]; // optional: Ordner für Screenshots
const shot = (name) => OUT ? page.screenshot({ path: OUT + '/' + name }) : null;
const browser = await puppeteer.launch({ executablePath: EDGE, headless: true, args: ['--no-sandbox'] });
const page = await browser.newPage();
await page.setViewport({ width: 390, height: 844, isMobile: true, deviceScaleFactor: 2 });
// Ohne sanftes Scrollen, sonst klickt der Test während der Bewegung daneben
await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.goto('http://localhost:8080/usluge/pranje-prozora-i-fasada/', { waitUntil: 'networkidle0' });
const q = '[data-quote]';
await page.$eval(q, (el) => el.scrollIntoView());
const pre = await page.$eval('input[value="prozori-fasade"]', (i) => i.checked);
await page.click('label.tile:has(input[value="ozon"])');
await page.click('[data-step="1"] [data-next]');
await new Promise((r) => setTimeout(r, 400));
await shot('f2.png');
await page.click('label.tile:has(input[value="kuca"])');
await new Promise((r) => setTimeout(r, 600));
await page.click('label.tile:has(input[value="l"])');
await new Promise((r) => setTimeout(r, 600));
await page.click('label.tile:has(input[value="week"])');
await new Promise((r) => setTimeout(r, 1500)); // sanftes Scrollen abwarten
await shot('f5.png');
// leer absenden → Fehler
await page.click('[data-submit]');
const err1 = await page.$eval('[data-err="form"]', (e) => e.textContent);
await page.type('input[name="name"]', 'Marko Marković');
await page.type('input[name="phone"]', '066 111 2222');
await page.type('input[name="city"]', 'Kruševac');
await new Promise((r) => setTimeout(r, 4500));
await page.click('[data-submit]');
await page.waitForSelector('[data-success]:not([hidden])', { timeout: 8000 });
await new Promise((r) => setTimeout(r, 1200));
await shot('f6.png');
console.log(JSON.stringify({ preselected: pre, emptyError: err1, errors }));
await browser.close();
if (!pre || !err1 || errors.length) process.exit(1);
