<?php
// Lokaler Router für `php -S localhost:8080 -t dist build/router.php`
// Bildet .htaccess nach: Ordner → index.html, 404-Seite, mailer.php.
$root = realpath(__DIR__ . '/../dist');
$path = urldecode(parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH));

if ($path === '/mailer.php') { require $root . '/mailer.php'; return true; }

$file = $root . $path;
if (is_dir($file)) {
    if (substr($path, -1) !== '/') { header('Location: ' . $path . '/', true, 301); return true; }
    $file .= 'index.html';
}
if (is_file($file)) {
    $types = ['avif' => 'image/avif', 'webp' => 'image/webp', 'woff2' => 'font/woff2', 'svg' => 'image/svg+xml', 'webmanifest' => 'application/manifest+json', 'webm' => 'video/webm', 'mp4' => 'video/mp4', 'css' => 'text/css', 'js' => 'application/javascript', 'html' => 'text/html; charset=utf-8', 'xml' => 'application/xml', 'txt' => 'text/plain; charset=utf-8', 'jpg' => 'image/jpeg', 'png' => 'image/png', 'ico' => 'image/x-icon'];
    $ext = pathinfo($file, PATHINFO_EXTENSION);
    header('Content-Type: ' . ($types[$ext] ?? 'application/octet-stream'));
    header('Cache-Control: ' . ($ext === 'html' ? 'no-cache' : 'public, max-age=31536000, immutable'));
    // GZIP wie auf dem Server (mod_deflate)
    if (in_array($ext, ['html', 'css', 'js', 'svg', 'xml', 'txt', 'webmanifest'], true) && strpos($_SERVER['HTTP_ACCEPT_ENCODING'] ?? '', 'gzip') !== false) {
        header('Content-Encoding: gzip');
        echo gzencode((string) file_get_contents($file), 6);
        return true;
    }
    readfile($file);
    return true;
}
http_response_code(404);
readfile($root . '/404.html');
return true;
