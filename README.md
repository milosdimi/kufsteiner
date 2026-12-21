<div align="center">

# Kufsteiner d.o.o.

**Website für ein Reinigungsunternehmen in Kruševac, Serbien: schnell, dreisprachig, ohne Framework und ohne Cookies.**

[![Deployment](https://github.com/milosdimi/kufsteiner/actions/workflows/deploy.yml/badge.svg)](https://github.com/milosdimi/kufsteiner/actions/workflows/deploy.yml)
![PageSpeed](https://img.shields.io/badge/PageSpeed-100%20%2F%20100%20%2F%20100%20%2F%20100-0cce6b)
![Sprachen](https://img.shields.io/badge/Sprachen-SR%20%2F%20DE%20%2F%20EN-14285A)
![Cookies](https://img.shields.io/badge/Cookies-keine-7468EE)

### [→ kufsteiner.rs](https://kufsteiner.rs)

<img src="docs/desktop.webp" alt="Startseite am Desktop" width="100%">

</div>

## Das Projekt

Kufsteiner d.o.o. reinigt in Kruševac und Umgebung Häuser, Büros, Fassaden und Objekte nach Bauarbeiten. Das Unternehmen hat österreichische Wurzeln und Kunden, die Serbisch, Deutsch oder Englisch sprechen. Ich habe die Website komplett neu gebaut, mit einem Ziel: Besucher sollen in rund 60 Sekunden ein Angebot anfragen können, in ihrer Sprache und auch am Handy.

| | |
|---|---|
| **Umfang** | 60 Seiten, 13 Leistungen, Serbisch, Deutsch und Englisch |
| **PageSpeed (mobil)** | 100 in Leistung, Barrierefreiheit, Best Practices und SEO (Dezember 2026) |
| **Datenschutz** | Keine Cookies, kein Tracking, Schriften lokal, Google Maps erst nach Klick |
| **Betrieb** | Jeder Push auf `main` wird getestet und automatisch veröffentlicht |

## Einblicke

<table>
<tr>
<td width="33%"><img src="docs/mobil-start.webp" alt="Startseite am Handy"></td>
<td width="33%"><img src="docs/mobil-formular.webp" alt="Klick-Formular am Handy"></td>
<td width="34%" valign="top">

**Klicken statt tippen**

Das Anfrageformular führt in fünf Schritten zum Angebot. Leistung, Objekt, Größe und Termin werden angeklickt, getippt wird erst am Ende. Auf jeder Leistungsseite ist die passende Leistung schon ausgewählt.

Alternativ geht die fertige Anfrage per WhatsApp raus.

</td>
</tr>
</table>

## Technik

| Bereich | Lösung |
|---|---|
| **Build** | Eigener Static-Site-Generator in Node.js, Inhalte als JS-Module, Ausgabe als reines HTML |
| **Mehrsprachigkeit** | Eine Quelle für alle Texte, eigene URLs pro Sprache, hreflang |
| **Frontend** | HTML, CSS und Vanilla JavaScript, gebündelt mit esbuild und Lightning CSS |
| **Bilder** | AVIF und WebP in mehreren Größen, erzeugt mit sharp |
| **Formular** | Eigener PHP-Mailer mit signiertem Zeit-Token, Honeypot, Rate-Limit und Bestätigung in der Sprache des Kunden |
| **SEO** | JSON-LD (LocalBusiness, Service, FAQ, Breadcrumbs), hreflang, Bild-Sitemap, IndexNow |
| **KI-Suche** | `llms.txt` und `llms-full.txt` mit allen Inhalten als Text |
| **Tests** | Prüfung von Links, Bildern, SEO-Tags und Schema, dazu ein Formular-Test im echten Browser |
| **Deployment** | GitHub Actions, Upload per FTPS. Schlägt ein Test fehl, bleibt die alte Version online |

## Lokal starten

Voraussetzungen: Node.js 24 und PHP 8.

```bash
npm install
npm run dev        # baut die Seite und startet http://localhost:8080
npm test           # Build und Prüfung
npm run test:e2e   # Formular-Test, während npm run dev läuft
```

Lokal verschickt das Formular keine E-Mails, sondern speichert sie als `.eml`-Dateien im Temp-Ordner.

## Aufbau

```
src/content/        Texte, Leistungen und Firmendaten (SR/DE/EN)
src/templates.mjs   HTML-Bausteine
src/assets/         CSS, JavaScript, Logo, Videos
src/mailer.php      Formularversand
build/              Generator, Prüfungen und Browser-Test
img/                Originalbilder für den Build
```

## Verwandtes Projekt

Auf derselben Grundlage läuft die Website des österreichischen Schwesterunternehmens: [kufsteiner-at](https://github.com/milosdimi/kufsteiner-at), online unter [kufsteiner-gebaeudereinigung.at](https://kufsteiner-gebaeudereinigung.at).

## Rechte

Entwickelt von [Milos](https://github.com/milosdimi), [dimit.at](https://dimit.at). Der Code ist zur Ansicht öffentlich. Logo, Texte und Bilder gehören der Kufsteiner d.o.o. beziehungsweise den jeweiligen Rechteinhabern und dürfen nicht weiterverwendet werden.
