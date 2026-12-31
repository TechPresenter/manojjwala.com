<?php
declare(strict_types=1);

use App\Core\Env;
use App\Core\HttpError;
use App\Core\Request;
use App\Core\Router;
use App\Services\Firewall;
use App\Services\Revalidator;

require __DIR__ . '/../src/bootstrap.php';

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: DENY');
header('Referrer-Policy: same-origin');
header('X-Robots-Tag: noindex'); // data for the website, not pages for search engines
header("Content-Security-Policy: default-src 'none'; frame-ancestors 'none'");
header('Cache-Control: no-store');
header_remove('X-Powered-By');

$send = static function (int $status, array $body): void {
    http_response_code($status);
    $json = json_encode($body, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE | JSON_PRESERVE_ZERO_FRACTION);
    if (!headers_sent() && !ini_get('zlib.output_compression') && !ob_get_length()) header('Content-Length: ' . strlen((string) $json));
    echo $json;
};

try {
    $request = new Request();
    $router = new Router();
    (require __DIR__ . '/../config/routes.php')($router);
    Firewall::check($request);
    $data = $router->dispatch($request);
    if ($request->method !== 'GET' && str_starts_with($request->path, '/admin/') && !preg_match('#[/-]look$#', $request->path)) Revalidator::queue(); // a preview changes nothing
    $send(200, ['data' => $data]);
} catch (HttpError $e) {
    $send($e->status, ['error' => $e->getMessage()] + ($e->errors ? ['fields' => $e->errors] : []));
} catch (Throwable $e) {
    $id = bin2hex(random_bytes(4));
    error_log("[$id] " . $e);
    $send(500, ['error' => Env::bool('APP_DEBUG') ? $e->getMessage() . ' @ ' . basename($e->getFile()) . ':' . $e->getLine() : "Something went wrong on our side. Reference: $id"]);
}
