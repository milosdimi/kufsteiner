# kufsteiner.rs – Modernisierung

Status-Legende: `[x]` erledigt · `[ ]` offen · `[?]` wartet auf Info vom Kunden

---

## So arbeitest du jetzt (neu!)

```
src/content/site.mjs      ← Firmendaten, Telefon, Routen, alle UI-Texte (SR/DE/EN)
src/content/services.mjs  ← 13 Leistungen × 3 Sprachen
src/content/pages.mjs     ← Startseite, Über uns, FAQ, Impressum, Datenschutz
src/templates.mjs         ← HTML-Bausteine (Header, Footer, Seiten, Formular)
src/assets/css|js         ← Design + Skript
src/mailer.php            ← Formular-Versand
img/                      ← Original-Fotos (Quelle für den Build)
dist/                     ← FERTIGE WEBSITE (wird erzeugt – nie von Hand ändern!)
```

| Befehl | Was passiert |
|---|---|
| `npm run build` | baut `dist/` neu (60 Seiten, Bilder, Sitemap …) |
| `npm run serve` | lokaler Server → http://localhost:8080 (inkl. mailer.php) |
| `npm run logo` | Logo-Kit + Favicons neu erzeugen |
| `node build/test-form.mjs` | klickt das Formular automatisch durch (Server muss laufen) |

Lokal werden Mails **nicht gesendet**, sondern als `.eml` in `%TEMP%\kufsteiner-mails\` gespeichert.

### Deployment (GitHub Actions → FTPS, wie fakturio.at)
Push auf `main` → GitHub: build → `npm run check` → PHP-Lint → Formular-E2E-Test → **nur wenn grün**: Upload `dist/` per FTPS nach `/home/kufstein/public_html`.
`dist/` wird **nicht** committet. Workflow: [.github/workflows/deploy.yml](.github/workflows/deploy.yml)

Lokal vor dem Push: `npm test` (build + check).

**Einrichtung (einmalig):**
- [x] Sicherung `public_html` als ZIP + cPanel-PHP-Block in `.htaccess` übernommen
- [x] cPanel → FTP Accounts: `deploy@kufsteiner.rs`, Verzeichnis `public_html`
- [x] GitHub Secrets: `FTP_SERVER`, `FTP_USERNAME`, `FTP_PASSWORD`
- [x] Commit + Push → Actions grün, **live seit 16.12.2026**
- [ ] Danach: in cPanel › Git Version Control das alte Repo in `public_html` **nie mehr „Update from Remote"** (am besten aus der Liste entfernen)

---

## Erledigt

- [x] **Soforthilfe alte Seite**: `js/cookie-mailer.js` stürzte auf SR/DE-Kontaktseite ab (nichts gesendet) → repariert, Honeypot + Zeit-Falle + Leer-Prüfung; `send_mail.html` noindex
- [x] Neues Build-System (Node), Ergebnis = reines statisches HTML
- [x] Ohne Bootstrap, jQuery, Owl, WOW, Font Awesome – **0 externe Requests** (DSGVO)
- [x] Schrift Outfit lokal (Überschriften), Systemschrift für Fließtext
- [x] Icon-Sprite (nur 48 benutzte Icons, Lucide + Simple Icons)
- [x] Bilder → AVIF + WebP, responsive `srcset`, Lazy-Loading
- [x] Video 22 MB → 0,7 MB (WebM) / 1,2 MB (MP4), lädt erst beim Scrollen, nicht auf Mobil
- [x] **Logo-Kit SVG** (`src/assets/brand/`): voll, horizontal, weiß, mono, Icon, App-Icon, Profilbild 1024 px, Favicons, OG-Bilder je Sprache
- [x] Neues Design: Navy + Violett aus dem Logo + Blau #1E60AA, Animationen (Reveal, Hover, Hero), `prefers-reduced-motion`
- [x] Mobile: Burger-Menü, Sticky-Leiste unten (Anrufen · WhatsApp · Angebot)
- [x] **Klick-Formular** (5 Schritte, Kacheln, Auto-Weiter, Zusammenfassung, Sitzung merkt Auswahl, Vorauswahl auf Leistungsseiten, „per WhatsApp senden")
- [x] **mailer.php**: Token, Honeypot, Zeit-Falle, Origin-Check, Rate-Limit, Link-Spam-Filter, HTML-Mail mit Buttons (Anrufen/WhatsApp/Antworten), Bestätigung an Kunden in seiner Sprache, **CSV-Sicherung außerhalb public_html** (`kufsteiner-upiti.csv`)
- [x] Saubere URLs + **13 eigene Leistungsseiten** pro Sprache (vorher 1 Seite mit Modals)
- [x] 301-Weiterleitungen von allen alten `.html`-Adressen
- [x] SEO: Title/Description je Seite, Canonical, hreflang (+ x-default), OG/Twitter, Breadcrumbs
- [x] Schema.org: LocalBusiness + CleaningService, Service, FAQPage, BreadcrumbList, OfferCatalog, Öffnungszeiten, sameAs
- [x] GEO: `llms.txt`, KI-Crawler in robots.txt erlaubt, FAQ-Seite, Geo-Meta
- [x] Sitemap mit hreflang-Alternativen (60 URLs)
- [x] `.htaccess`: HTTPS + ohne www, GZIP, Cache 1 Jahr, Security-Header (HSTS, CSP …)
- [x] Google Maps erst nach Klick → **kein Cookie-Banner mehr nötig**
- [x] Datenschutz an neue Technik angepasst (kein Formspree, keine Cookies, lokale Schriften)
- [x] Entfernt: Fake-Team („Max Mustermann"), Fake-Bewertungen, unbelegte Zahlen (50/500/1000), Widerspruch „24/7" vs. Mo–Fr
- [x] Lighthouse mobil (lokal): **Performance 97–99 · Barrierefreiheit 100 · Best Practices 100 · SEO 100**

---

## Offen – Kunde / Milos

- [x] Ozon-Reinigung ist richtig (kein Trockeneisstrahlen in Serbien)
- [x] Zahlen 50 / 500 / 1000 waren erfunden → bleiben draußen
- [x] Notdienst / Wochenende „nach Vereinbarung" bleibt so
- [x] Einsatzgebiet bestätigt (Kruševac, Trstenik, Aleksandrovac, Brus, Varvarin, Ćićevac)
- [?] Genaue Koordinaten der Adresse (Google Maps → Rechtsklick auf Pin) → `site.mjs` → `geo`
- [?] Zweite Nummer +381 66 808 3635 – öffentlich zeigen? (aktuell nur Kontaktseite)
- [ ] Echte Fotos vom Team / von Einsätzen + **Vorher/Nachher** → dann Slider einbauen
- [ ] Bilder mit eingebranntem serbischem Text (apartmani, dubinsko, hoteli, kosenje) ersetzen

## Offen – Go-Live

> ⚠️ Live-Server nie mit vielen curl-Anfragen testen – SkyHosting-Firewall sperrt sonst die eigene IP. Lieber im Browser oder mit PageSpeed Insights.


- [x] PHP 8.4 aktiv
- [x] Email Deliverability: SPF, DKIM, DMARC, PTR gültig
- [x] Testanfrage live: Mail an info@ ✓, Bestätigung an Kunden ✓
- [x] Weiterleitungen alt → neu + 404-Seite im Browser geprüft
- [x] Google Search Console (Domain-Property): `https://kufsteiner.rs/sitemap.xml` eingereicht → Erfolgreich (alte www-Sitemap entfernen)
- [x] Rich-Results-Test FAQ-Seite: 3 gültige Elemente (Navigationspfade, Lokales Unternehmen, Unternehmen), 0 Fehler
- [x] PageSpeed live (Mobil, 16.12.2026): 100 / 100 / 100 / 100, LCP 1,2 s
- [x] Alte Repo-Verbindung in cPanel → Git Version Control entfernt, `.git` in public_html gelöscht
- [x] Alte Dateien im Repo gelöscht (Root-HTML, de/, en/, css/, js/, robots.txt, sitemap.xml)
- [x] Alte Dateien auf dem Server gelöscht (css/, js/, img/, alte *.html im Root + de/ + en/) – Weiterleitungen laufen weiter über .htaccess
- [ ] Optional: Leistungs-Karten-Bilder kleiner ausliefern (PageSpeed-Hinweis ~46 KB)
- [x] Formspree-Formular gelöscht
- [x] Footer-Credit „Izrada sajta / Webdesign / Website by dimit" → dimit.at
- [x] Kontrast-Design: dunkle Hero-/Seiten-Hero-Bereiche, „Warum wir" dunkel, getönter Seitenhintergrund, Punkt-Texturen
- Entschieden: kein Hell/Dunkel-Schalter (Header zu voll, kaum Nutzen)
- [x] Genaue Geo-Koordinaten (43.57337, 21.33411) + Google-Maps-Embed des Firmeneintrags je Sprache (sr-Latn / de / en)

## Danach (Wachstum)

- [ ] **Google Business Profile**: Website-Link auf neue Seiten, alle 13 Leistungen eintragen, Fotos, Öffnungszeiten
- [ ] Bewertungen sammeln (Link nach jedem Auftrag per WhatsApp schicken) → dann Bewertungs-Bereich + `aggregateRating` im Schema
- [ ] Vorher/Nachher-Galerie
- [ ] Optional: Ratgeber-Artikel (z. B. „Čišćenje posle renoviranja – checklist") für mehr SEO/GEO-Reichweite
