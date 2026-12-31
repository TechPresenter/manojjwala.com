<?php
declare(strict_types=1);

namespace App\Services;

use App\Core\DB;
use App\Core\Env;
use App\Core\HttpClient;
use App\Core\HttpError;
use App\Core\Settings;

/** Tells Bing, Yandex and other IndexNow search engines about new and changed pages. Google does not take part. */
final class IndexNow
{
    private const TRIES = 5;

    public static function key(): string
    {
        $row = DB::val("SELECT v FROM settings WHERE k='indexnow_key'");
        $key = $row ? (string) json_decode($row, true) : '';
        return preg_match('/^[A-Za-z0-9-]{8,128}$/', $key) ? $key : self::setKey('');
    }

    /** An own key, or a new random one. */
    public static function setKey(string $key): string
    {
        $key = trim($key) ?: bin2hex(random_bytes(16));
        if (!preg_match('/^[A-Za-z0-9-]{8,128}$/', $key)) throw new HttpError(422, 'A key has 8 to 128 letters, digits or hyphens.', ['key' => 'A key has 8 to 128 letters, digits or hyphens.']);
        DB::run("REPLACE INTO settings (k,v) VALUES ('indexnow_key',?)", [json_encode($key)]);
        return $key;
    }

    public static function enabled(): bool
    {
        return Settings::get('seo')['indexnow'] && Settings::get('seo')['indexing'] && Fetch::online();
    }

    /** @param string[] $paths */
    public static function submit(array $paths): int
    {
        $web = Fetch::web(); $key = self::key(); $paths = array_slice(array_values(array_unique($paths)), 0, 1000);
        if (!$paths) return 0;
        $r = HttpClient::json('POST', Env::get('INDEXNOW_URL', 'https://api.indexnow.org/indexnow'), ['host' => parse_url($web, PHP_URL_HOST), 'key' => $key, 'keyLocation' => "$web/$key.txt", 'urlList' => array_map(static fn($p) => $web . Fetch::encode($p), $paths)]);
        $ok = $r['status'] >= 200 && $r['status'] <= 202; $later = $r['status'] === 0 || $r['status'] === 429 || $r['status'] >= 500;
        $say = match (true) { $r['status'] === 0 => 'No answer, it is tried again', $r['status'] === 200 => 'Accepted', $r['status'] === 202 => 'Accepted, the key is still being checked', $r['status'] === 400 => 'The list was not understood', $r['status'] === 403 => 'The key file was not found on the website', $r['status'] === 422 => 'The addresses do not belong to this website', $r['status'] === 429 => 'Too many at once, it is tried again', default => "Answer {$r['status']}" };
        self::write($paths, $ok ? 'sent' : ($later ? 'waiting' : 'failed'), $say);
        if (!$ok) throw new HttpError(502, "IndexNow did not accept the list: $say.");
        return count($paths);
    }

    /** One line for each address: what was waiting is brought up to date, everything else is new. */
    private static function write(array $paths, string $state, string $answer): void
    {
        if (!SeoStore::ready()) return;
        foreach ($paths as $path) {
            $path = mb_substr($path, 0, 700); $old = DB::one("SELECT id,tries FROM seo_indexnow WHERE path=? AND state='waiting' LIMIT 1", [$path]); $tries = 1 + (int) ($old['tries'] ?? 0);
            $row = ['state' => $state === 'waiting' && $tries >= self::TRIES ? 'failed' : $state, 'answer' => $answer, 'tries' => $tries, 'sent_at' => $state === 'sent' ? date('Y-m-d H:i:s') : null];
            if ($old) DB::update('seo_indexnow', $row, (int) $old['id']); else DB::insert('seo_indexnow', ['path' => $path] + $row);
        }
    }

    /** After the reply was sent, so saving never waits for it. */
    public static function later(string $path): void
    {
        if (!self::enabled()) return;
        register_shutdown_function(static function () use ($path) {
            try { if (SeoPages::hidden($path)) self::write([$path], 'skipped', 'Hidden from search engines'); else self::submit([$path]); } catch (\Throwable $e) { error_log('IndexNow: ' . $e->getMessage()); }
        });
    }

    /** For cron: what was not accepted the first time. */
    public static function retry(): int
    {
        if (!SeoStore::ready() || !self::enabled()) return 0;
        $paths = array_column(DB::all("SELECT DISTINCT path FROM seo_indexnow WHERE state='waiting' LIMIT 500"), 'path');
        return $paths ? self::submit($paths) : 0;
    }

    /** Public pages changed in the last week that were not sent since. */
    public static function changed(): array
    {
        $sent = array_column(DB::all("SELECT path, MAX(sent_at) at FROM seo_indexnow WHERE state='sent' GROUP BY path"), 'at', 'path'); $out = [];
        foreach (SeoPages::all() as $x) if (empty($x['seo']['noindex']) && $x['updated'] > date('Y-m-d H:i:s', time() - 7 * 86400) && $x['updated'] > ($sent[$x['url']] ?? '')) $out[] = $x['url'];
        return $out;
    }

    public static function table(string $state, int $page): array
    {
        $counts = array_column(DB::all('SELECT state, COUNT(*) n FROM seo_indexnow GROUP BY state'), 'n', 'state');
        [$where, $args] = in_array($state, ['waiting', 'sent', 'failed', 'skipped'], true) ? ['WHERE state=?', [$state]] : ['', []];
        return [
            'on' => (bool) Settings::get('seo')['indexnow'], 'online' => Fetch::online(), 'enabled' => self::enabled(), 'key' => self::key(), 'file' => Fetch::web() . '/' . self::key() . '.txt',
            'month' => (int) DB::val("SELECT COUNT(*) FROM seo_indexnow WHERE state='sent' AND sent_at>DATE_SUB(NOW(), INTERVAL 30 DAY)"), 'counts' => array_map('intval', $counts) + ['waiting' => 0, 'sent' => 0, 'failed' => 0, 'skipped' => 0], 'changed' => self::changed(), 'pages' => count(SeoPages::open()),
            'items' => array_map(static fn($x) => ['id' => (int) $x['id'], 'path' => $x['path'], 'title' => SeoPages::name($x['path']), 'state' => $x['state'], 'answer' => $x['answer'], 'tries' => (int) $x['tries'], 'at' => $x['sent_at'] ?? $x['created_at']], DB::all("SELECT * FROM seo_indexnow $where ORDER BY id DESC LIMIT 50 OFFSET " . max(0, ($page - 1) * 50), $args)),
            'total' => (int) DB::val("SELECT COUNT(*) FROM seo_indexnow $where", $args), 'page' => $page, 'per_page' => 50,
        ];
    }
}
