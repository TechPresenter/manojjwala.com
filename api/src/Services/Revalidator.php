<?php
declare(strict_types=1);

namespace App\Services;

use App\Core\Env;
use App\Core\HttpClient;

/** Tells the Next.js site to refresh its cached content after a change, so edits go live at once. */
final class Revalidator
{
    private static bool $queued = false;

    public static function queue(): void
    {
        if (self::$queued || PHP_SAPI === 'cli') return;
        self::$queued = true;
        register_shutdown_function(static fn() => self::now());
    }

    public static function now(): bool
    {
        $url = Env::get('WEB_INTERNAL_URL');
        $secret = Env::get('REVALIDATE_SECRET');
        if (!$url || !$secret) return false;
        return HttpClient::json('POST', rtrim($url, '/') . '/internal/revalidate', ['tag' => 'cms'], ["X-Revalidate-Secret: $secret"], null, 3)['status'] === 200;
    }
}
