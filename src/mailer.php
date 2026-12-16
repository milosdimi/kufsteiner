<?php
/**
 * Kufsteiner – Anfrage-Mailer
 * - GET  /mailer.php?token=1  → liefert ein signiertes Zeit-Token (Bot-Schutz)
 * - POST /mailer.php          → prüft, sendet E-Mail an info@, Bestätigung an Kunden, sichert CSV
 *
 * Kein Composer, keine Abhängigkeiten. Läuft mit PHP 7.4+ auf cPanel.
 */
declare(strict_types=1);
ini_set('display_errors', '0'); // Warnungen nie in die JSON-Antwort schreiben

// ------------------------------------------------------------------ Einstellungen
const MAIL_TO      = 'info@kufsteiner.rs';
const MAIL_FROM    = 'info@kufsteiner.rs';   // muss ein Postfach der eigenen Domain sein (SPF/DKIM)
const FROM_NAME    = 'Kufsteiner Website';
const RATE_LIMIT   = 5;                      // max. Anfragen pro IP …
const RATE_WINDOW  = 3600;                   // … pro Stunde
const MIN_SECONDS  = 4;                      // schneller ausgefüllt = Bot
const MAX_AGE      = 7200;                   // Token 2 h gültig
const ALLOWED_HOSTS = ['kufsteiner.rs', 'www.kufsteiner.rs', 'localhost', '127.0.0.1'];

// Beschriftungen (werden beim Build aus src/content eingefügt)
$LABELS = json_decode('/*LABELS*/', true) ?: [];

// ------------------------------------------------------------------ Helfer
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Robots-Tag: noindex');

function out(int $code, array $data): void { http_response_code($code); echo json_encode($data, JSON_UNESCAPED_UNICODE); exit; }
function secret(): string {
    $file = dirname(__DIR__) . '/kufsteiner-secret.txt';           // optional, außerhalb public_html
    if (is_readable($file)) return trim((string) file_get_contents($file));
    return hash('sha256', __DIR__ . php_uname('n') . 'kufsteiner-2026');
}
function sign(string $ts): string { return hash_hmac('sha256', $ts, secret()); }
function clean(string $v, int $max): string {
    $v = trim(str_replace(["\r", "\0"], '', $v));
    $v = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', $v) ?? '';
    return u_sub($v, $max);
}
// UTF-8-Helfer ohne mbstring-Erweiterung
function u_sub(string $v, int $max): string { return preg_match('/^.{0,' . $max . '}/us', $v, $m) ? $m[0] : substr($v, 0, $max); }
function u_len(string $v): int { return (int) preg_match_all('/./us', $v); }
function mime(string $v): string { return preg_match('/[^\x20-\x7E]/', $v) ? '=?UTF-8?B?' . base64_encode($v) . '?=' : $v; }
function oneLine(string $v): string { return trim(preg_replace('/\s+/', ' ', $v) ?? ''); }
function h(string $v): string { return htmlspecialchars($v, ENT_QUOTES, 'UTF-8'); }
function clientIp(): string { return $_SERVER['REMOTE_ADDR'] ?? '0.0.0.0'; }
function isDev(): bool { return in_array($_SERVER['SERVER_NAME'] ?? '', ['localhost', '127.0.0.1'], true); }

// ------------------------------------------------------------------ Token
if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    if (isset($_GET['token'])) { $ts = (string) time(); out(200, ['t' => $ts . '.' . sign($ts)]); }
    out(405, ['ok' => false]);
}
if ($_SERVER['REQUEST_METHOD'] !== 'POST') out(405, ['ok' => false]);

// ------------------------------------------------------------------ Herkunft prüfen
$origin = $_SERVER['HTTP_ORIGIN'] ?? ($_SERVER['HTTP_REFERER'] ?? '');
$host = $origin ? (parse_url($origin, PHP_URL_HOST) ?: '') : '';
if ($host === '' || !in_array($host, ALLOWED_HOSTS, true)) out(403, ['ok' => false, 'error' => 'origin']);

// ------------------------------------------------------------------ Bot-Schutz
// Honeypot: echte Menschen sehen das Feld nicht → so tun als ob ok
if (!empty($_POST['website'])) out(200, ['ok' => true]);

$t = (string) ($_POST['t'] ?? '');
[$ts, $sig] = array_pad(explode('.', $t, 2), 2, '');
if (!ctype_digit($ts) || !hash_equals(sign($ts), $sig)) out(400, ['ok' => false, 'error' => 'token']);
$age = time() - (int) $ts;
if ($age < MIN_SECONDS || $age > MAX_AGE) out(400, ['ok' => false, 'error' => 'timing']);

// Rate-Limit pro IP (Datei im temp-Ordner, IP nur als Hash)
$rlFile = sys_get_temp_dir() . '/kuf_rl_' . substr(hash('sha256', clientIp() . secret()), 0, 24);
$hits = is_readable($rlFile) ? array_filter(array_map('intval', explode(',', (string) file_get_contents($rlFile))), fn($x) => $x > time() - RATE_WINDOW) : [];
if (count($hits) >= RATE_LIMIT) out(429, ['ok' => false, 'error' => 'rate']);

// ------------------------------------------------------------------ Daten prüfen
$lang = in_array($_POST['lang'] ?? '', ['sr', 'de', 'en'], true) ? $_POST['lang'] : 'sr';
$L = $LABELS[$lang] ?? ['services' => [], 'object' => [], 'size' => [], 'when' => [], 'contact_pref' => []];

$services = array_values(array_intersect((array) ($_POST['services'] ?? []), array_keys($L['services'])));
$pick = fn(string $k) => (isset($_POST[$k]) && isset($L[$k][$_POST[$k]])) ? (string) $_POST[$k] : '';
$object = $pick('object'); $size = $pick('size'); $when = $pick('when'); $pref = $pick('contact_pref');

$name    = oneLine(clean((string) ($_POST['name'] ?? ''), 80));
$phone   = oneLine(clean((string) ($_POST['phone'] ?? ''), 30));
$email   = oneLine(clean((string) ($_POST['email'] ?? ''), 120));
$city    = oneLine(clean((string) ($_POST['city'] ?? ''), 60));
$message = clean((string) ($_POST['message'] ?? ''), 2000);
$page    = oneLine(clean((string) ($_POST['page'] ?? ''), 200));

$errors = [];
if (u_len($name) < 2) $errors[] = 'name';
if ($phone === '' && $email === '') $errors[] = 'contact';
if ($phone !== '' && strlen(preg_replace('/\D/', '', $phone)) < 6) $errors[] = 'phone';
if ($email !== '' && !filter_var($email, FILTER_VALIDATE_EMAIL)) $errors[] = 'email';
if (!$services) $errors[] = 'services';
if (preg_match_all('~https?://|www\.~i', $message . ' ' . $name) > 2) $errors[] = 'spam';
if ($errors) out(422, ['ok' => false, 'error' => implode(',', $errors)]);

// ------------------------------------------------------------------ E-Mail an Kufsteiner
$svcNames = array_map(fn($k) => $L['services'][$k], $services);
$rows = [
    'Usluge / Leistungen'  => implode(', ', $svcNames),
    'Objekat / Objekt'     => $object ? $L['object'][$object] : '–',
    'Površina / Fläche'    => $size ? $L['size'][$size] : '–',
    'Kada / Wann'          => $when ? $L['when'][$when] : '–',
    'Ime / Name'           => $name,
    'Telefon'              => $phone ?: '–',
    'E-mail'               => $email ?: '–',
    'Mesto / Ort'          => $city ?: '–',
    'Kontakt putem'        => $pref ? $L['contact_pref'][$pref] : '–',
    'Jezik / Sprache'      => strtoupper($lang),
    'Stranica / Seite'     => $page,
];

$subject = 'Novi upit: ' . implode(', ', array_slice($svcNames, 0, 2)) . (count($svcNames) > 2 ? ' +' . (count($svcNames) - 2) : '') . ' – ' . $name . ($city ? " ($city)" : '');
$urgent = $when === 'urgent';
if ($urgent) $subject = '⚡ HITNO – ' . $subject;

$text = '';
foreach ($rows as $k => $v) $text .= str_pad($k . ':', 24) . $v . "\n";
if ($message !== '') $text .= "\nNapomena / Anmerkung:\n" . $message . "\n";

$waNum = preg_replace('/\D/', '', $phone);
if ($waNum !== '' && strpos($waNum, '0') === 0) $waNum = '381' . substr($waNum, 1);

$html = '<!doctype html><html><body style="margin:0;background:#f3f5fb;font-family:Arial,Helvetica,sans-serif;color:#142041">'
  . '<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px">'
  . '<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;background:#fff;border-radius:14px;overflow:hidden">'
  . '<tr><td style="background:#14285A;background:linear-gradient(120deg,#1E60AA,#7468EE);padding:22px 28px;color:#fff;font-size:20px;font-weight:bold">'
  . ($urgent ? '⚡ HITNO · ' : '') . 'Novi upit sa sajta</td></tr><tr><td style="padding:24px 28px">'
  . '<table role="presentation" width="100%" cellpadding="8" cellspacing="0" style="font-size:15px;border-collapse:collapse">';
foreach ($rows as $k => $v) {
    $html .= '<tr><td style="color:#5a6683;width:42%;border-bottom:1px solid #eef1f7;vertical-align:top">' . h($k) . '</td><td style="border-bottom:1px solid #eef1f7;font-weight:bold">' . nl2br(h($v)) . '</td></tr>';
}
$html .= '</table>';
if ($message !== '') $html .= '<p style="margin:20px 0 6px;color:#5a6683">Napomena / Anmerkung:</p><div style="background:#f7f9fd;border-radius:10px;padding:14px;white-space:pre-wrap">' . h($message) . '</div>';
$html .= '<p style="margin:26px 0 0">';
if ($phone !== '') $html .= '<a href="tel:' . h($phone) . '" style="display:inline-block;background:#1E60AA;color:#fff;text-decoration:none;padding:11px 18px;border-radius:30px;margin:0 8px 8px 0">📞 Pozovi</a>';
if ($waNum !== '') $html .= '<a href="https://wa.me/' . h($waNum) . '" style="display:inline-block;background:#1fa855;color:#fff;text-decoration:none;padding:11px 18px;border-radius:30px;margin:0 8px 8px 0">WhatsApp</a>';
if ($email !== '') $html .= '<a href="mailto:' . h($email) . '" style="display:inline-block;background:#7468EE;color:#fff;text-decoration:none;padding:11px 18px;border-radius:30px;margin:0 8px 8px 0">✉ Odgovori</a>';
$html .= '</p></td></tr><tr><td style="padding:14px 28px;background:#f7f9fd;color:#8a93ab;font-size:12px">' . date('d.m.Y H:i') . ' · kufsteiner.rs</td></tr></table></td></tr></table></body></html>';

function sendMail(string $to, string $subject, string $text, string $html, string $replyTo = ''): bool {
    $boundary = 'b' . bin2hex(random_bytes(12));
    $headers = [
        'From: ' . mime(FROM_NAME) . ' <' . MAIL_FROM . '>',
        'MIME-Version: 1.0',
        'Content-Type: multipart/alternative; boundary="' . $boundary . '"',
        'X-Mailer: Kufsteiner',
    ];
    if ($replyTo !== '' && filter_var($replyTo, FILTER_VALIDATE_EMAIL)) $headers[] = 'Reply-To: ' . $replyTo;
    $body = "--$boundary\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n" . chunk_split(base64_encode($text))
          . "--$boundary\r\nContent-Type: text/html; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n" . chunk_split(base64_encode($html))
          . "--$boundary--";
    $subj = mime($subject);

    if (isDev()) { // lokal: E-Mail als Datei speichern statt senden
        $dir = sys_get_temp_dir() . '/kufsteiner-mails';
        @mkdir($dir);
        return (bool) file_put_contents($dir . '/' . date('Ymd-His') . '-' . substr(md5($to), 0, 6) . '.eml', "To: $to\r\nSubject: $subj\r\n" . implode("\r\n", $headers) . "\r\n\r\n" . $body);
    }
    return mail($to, $subj, $body, implode("\r\n", $headers), '-f' . MAIL_FROM);
}

// ------------------------------------------------------------------ Sicherung als CSV (außerhalb public_html)
$csv = dirname(__DIR__) . '/kufsteiner-upiti.csv';
if (isDev()) $csv = sys_get_temp_dir() . '/kufsteiner-upiti.csv';
$fh = @fopen($csv, 'ab');
if ($fh) {
    if (flock($fh, LOCK_EX)) {
        if (filesize($csv) === 0) fputcsv($fh, array_merge(['Datum'], array_keys($rows), ['Napomena']), ',', '"', '');
        fputcsv($fh, array_merge([date('Y-m-d H:i')], array_values($rows), [$message]), ',', '"', '');
        flock($fh, LOCK_UN);
    }
    fclose($fh);
}

$sent = sendMail(MAIL_TO, $subject, $text, $html, $email);

// Rate-Limit-Zähler erst nach erfolgreicher Prüfung erhöhen
$hits[] = time();
@file_put_contents($rlFile, implode(',', $hits));

if (!$sent && !$fh) out(500, ['ok' => false, 'error' => 'mail']);

// ------------------------------------------------------------------ Bestätigung an den Kunden
if ($email !== '') {
    $C = [
        'sr' => ['Hvala na upitu – Kufsteiner', "Poštovani/a $name,\n\nhvala na vašem upitu. Primili smo ga i javićemo vam se u najkraćem roku – obično istog ili sledećeg radnog dana.\n\nVaš izbor: " . implode(', ', $svcNames) . "\n\nAko je hitno, pozovite nas: +381 66 269 269\n\nSrdačan pozdrav,\nKufsteiner d.o.o.\nFransa De Perea 18, 37000 Kruševac\nhttps://kufsteiner.rs"],
        'de' => ['Danke für Ihre Anfrage – Kufsteiner', "Guten Tag $name,\n\nvielen Dank für Ihre Anfrage. Wir haben sie erhalten und melden uns so schnell wie möglich – meist am selben oder nächsten Werktag.\n\nIhre Auswahl: " . implode(', ', $svcNames) . "\n\nWenn es dringend ist, rufen Sie uns an: +381 66 269 269\n\nFreundliche Grüße\nKufsteiner d.o.o.\nFransa De Perea 18, 37000 Kruševac, Serbien\nhttps://kufsteiner.rs/de/"],
        'en' => ['Thank you for your request – Kufsteiner', "Dear $name,\n\nthank you for your request. We have received it and will get back to you as soon as possible – usually the same or next business day.\n\nYour selection: " . implode(', ', $svcNames) . "\n\nIf it is urgent, call us: +381 66 269 269\n\nKind regards,\nKufsteiner d.o.o.\nFransa De Perea 18, 37000 Kruševac, Serbia\nhttps://kufsteiner.rs/en/"],
    ][$lang];
    $cHtml = '<!doctype html><html><body style="font-family:Arial,Helvetica,sans-serif;color:#142041;line-height:1.6;max-width:560px;margin:auto;padding:20px">'
           . '<img src="https://kufsteiner.rs/assets/brand/logo-horizontal.png" width="220" alt="Kufsteiner" style="margin-bottom:20px">'
           . nl2br(h($C[1])) . '</body></html>';
    sendMail($email, $C[0], $C[1], $cHtml, MAIL_TO);
}

out(200, ['ok' => true]);
