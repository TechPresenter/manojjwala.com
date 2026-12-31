<?php
declare(strict_types=1);

namespace App\Services;

use App\Core\DB;
use App\Core\Env;
use App\Core\Request;
use App\Core\Settings;

/**
 * The website's own visitor counter. No cookie, no stored address: a visitor is a hash that changes every day,
 * so "visitor" below always means one person on one day.
 */
final class Traffic
{
    /** Things worth counting besides page views. Those marked true may be reported by the browser; the rest only by the server. */
    public const GOALS = [
        'add_to_cart' => ['Added a book to the cart', true], 'order' => ['Placed an order', false], 'donation' => ['Started a donation', false], 'message' => ['Sent a form', false],
        'subscribe' => ['Joined the newsletter', false], 'review' => ['Wrote a review', false], 'download' => ['Downloaded an eBook', false], 'contact_click' => ['Pressed phone, email or WhatsApp', true], 'share' => ['Shared a page', true],
    ];
    private const EXTRA = ['search', 'outbound'];
    /** Pages that show something personal. Nothing that is clicked there is kept, and they are never recorded. */
    public const PRIVATE = '#^/(admin|checkout|order|track-order|donate/thank-you|unsubscribe)(/|$)#';
    private const SEARCH = '/(^|\.)(google|bing|duckduckgo|yahoo|ecosia|yandex|baidu|brave|qwant|startpage)\./';
    private const SOCIAL = '/(^|\.)(facebook|fb|instagram|threads|twitter|x|t|linkedin|lnkd|youtube|youtu|pinterest|reddit|quora|whatsapp|wa|telegram|sharechat|kooapp)\.(com|co|be|in|net|me|org)$/';

    public static function visitor(): string
    {
        return substr(hash_hmac('sha256', date('Y-m-d') . Request::ip() . Request::userAgent(), Env::require('APP_KEY')), 0, 32);
    }

    public static function isBot(string $ua): bool
    {
        return $ua === '' || (bool) preg_match('/bot|crawl|spider|slurp|headless|lighthouse|preview|monitor|curl|wget|python|axios/i', $ua);
    }

    /** Switched off, or an address that is not to be counted. */
    public static function skip(): bool
    {
        $cfg = Settings::get('traffic');
        if (!$cfg['enabled']) return true;
        $ip = Request::ip();
        foreach (preg_split('/[\s,;]+/', (string) $cfg['skip_ips'], -1, PREG_SPLIT_NO_EMPTY) as $x) if ($x === $ip || (str_ends_with($x, '*') && str_starts_with($ip, rtrim($x, '*'))) || (str_contains($x, '/') && self::within($ip, $x))) return true;
        return false;
    }

    private static function within(string $ip, string $net): bool
    {
        [$base, $bits] = explode('/', $net, 2); $a = @inet_pton($ip); $b = @inet_pton($base); $bits = (int) $bits;
        if ($a === false || $b === false || strlen($a) !== strlen($b) || $bits > strlen($a) * 8) return false;
        for ($i = 0; $i < strlen($a) && $bits > 0; $i++, $bits -= 8) { $m = $bits >= 8 ? 255 : (0xFF << (8 - $bits)) & 0xFF; if ((ord($a[$i]) & $m) !== (ord($b[$i]) & $m)) return false; }
        return true;
    }

    /** The place: from the city file when one is installed, from Cloudflare, otherwise the country of the device's time zone. */
    private static function place(string $zone): array
    {
        $file = GeoFile::find(Request::ip()) ?? ['country' => null, 'region' => null, 'city' => null];
        $code = strtoupper((string) ($_SERVER['HTTP_CF_IPCOUNTRY'] ?? ''));
        if (preg_match('/^[A-Z]{2}$/', $code) && $code !== 'XX') return ['country' => $code] + $file;
        if ($file['country']) return $file;
        if ($zone === 'Asia/Calcutta') return ['country' => 'IN'] + $file;
        try { $code = (new \DateTimeZone($zone ?: 'UTC'))->getLocation()['country_code'] ?? ''; } catch (\Throwable) { $code = ''; }
        return ['country' => preg_match('/^[A-Z]{2}$/', $code) ? $code : null] + $file;
    }

    public static function agent(): array
    {
        $ua = Request::userAgent();
        return [
            'device' => self::isBot($ua) ? 'bot' : (preg_match('/iPad|Tablet|(?=.*Android)(?!.*Mobile)/i', $ua) ? 'tablet' : (preg_match('/Mobi|iPhone|Android/i', $ua) ? 'mobile' : 'desktop')),
            'browser' => match (true) { str_contains($ua, 'Edg/') => 'Edge', str_contains($ua, 'OPR/') => 'Opera', str_contains($ua, 'SamsungBrowser') => 'Samsung Internet', str_contains($ua, 'Firefox/') => 'Firefox', str_contains($ua, 'Chrome/') => 'Chrome', str_contains($ua, 'Safari/') => 'Safari', default => 'Other' },
            'os' => match (true) { str_contains($ua, 'Android') => 'Android', (bool) preg_match('/iPhone|iPad/', $ua) => 'iOS', str_contains($ua, 'Windows') => 'Windows', str_contains($ua, 'Mac OS') => 'macOS', str_contains($ua, 'Linux') => 'Linux', default => 'Other' },
            'visitor' => self::visitor(),
        ];
    }

    /** Half an hour without a step begins a new visit. */
    private static function visit(string $visitor): string
    {
        return DB::val('SELECT visit FROM analytics_events WHERE visitor=? AND created_at>=DATE_SUB(NOW(), INTERVAL 30 MINUTE) ORDER BY id DESC LIMIT 1', [$visitor]) ?: bin2hex(random_bytes(8));
    }

    /** @param array $new columns of migration 005; left out while the database does not have them yet */
    private static function write(array $row, array $new): void
    {
        try { DB::insert('analytics_events', $row + $new + ['visit' => self::visit($row['visitor'])]); }
        catch (\PDOException $e) { if ($e->getCode() !== '42S22') throw $e; DB::insert('analytics_events', $row); }
    }

    /** @return string the device kind that was recorded */
    public static function record(Request $r): string
    {
        $type = $r->str('type', 30) ?: 'pageview';
        $path = mb_substr((string) strtok($r->str('path', 500), '?'), 0, 255); $title = $r->str('title') ?: null;
        // The number in the address of one person's order or donation does not belong in statistics.
        if (preg_match('#^/(order|donate/thank-you|track-order|unsubscribe)/.#', $path, $m)) { $path = "/$m[1]"; $title = null; }
        if (!str_starts_with($path, '/') || str_starts_with($path, '/admin') || self::skip() || ($r->input('staff') && Settings::get('traffic')['skip_team'])) return '';
        if ($type !== 'pageview' && !in_array($type, self::EXTRA, true) && empty(self::GOALS[$type][1])) return '';
        $host = strtolower((string) parse_url($r->str('referrer', 500), PHP_URL_HOST));
        $own = strtolower((string) parse_url(Env::get('WEB_URL', ''), PHP_URL_HOST));
        $agent = self::agent(); $place = self::place($r->str('zone', 60));
        $first = $type === 'pageview'; $key = $r->str('view', 12); $lang = strtolower($r->str('lang', 12)); $screen = (int) $r->input('screen', 0);
        self::write($agent + [
            'type' => $type, 'path' => $path, 'title' => $title, 'label' => $r->str('label', 190) ?: null,
            'referrer_host' => $first && $host !== '' && $host !== $own ? mb_substr(preg_replace('/^www\./', '', $host), 0, 190) : null,
            'utm_source' => $first ? ($r->str('utm_source', 120) ?: null) : null, 'utm_medium' => $first ? ($r->str('utm_medium', 120) ?: null) : null, 'utm_campaign' => $first ? ($r->str('utm_campaign', 120) ?: null) : null,
            'country' => $place['country'],
        ], [
            'region' => $place['region'], 'city' => $place['city'], 'view_key' => $first && preg_match('/^[a-z0-9]{12}$/', $key) ? $key : null, 'lang' => preg_match('/^[a-z]{2,3}(-[a-z0-9]{2,8})?$/', $lang) ? $lang : null,
            'screen' => $screen > 0 && $screen < 20000 ? $screen : null, 'returning_visitor' => $first && Settings::get('traffic')['returning'] && $r->input('back') !== null ? (int) (bool) $r->input('back') : null,
        ]);
        return $agent['device'];
    }

    /** What the page may watch after it was counted: clicks for the heatmaps, and a recording once the visitor has agreed. */
    public static function watch(): array
    {
        $cfg = Settings::get('traffic');
        return ['heat' => (bool) $cfg['heat'], 'back' => (bool) $cfg['returning'], 'replay' => $cfg['replay'] ? ['share' => (int) $cfg['replay_sample'], 'minutes' => (int) $cfg['replay_minutes']] : null, 'ask' => $cfg['replay'] || $cfg['returning'] ? $cfg['ask'] : ''];
    }

    /** The end of a page view: how long it was in front of the visitor, how far it was read, what was clicked. Sent more than once; the largest number counts. */
    public static function leave(Request $r): bool
    {
        $key = $r->str('view', 12);
        if (!preg_match('/^[a-z0-9]{12}$/', $key) || self::skip()) return false;
        $agent = self::agent();
        if ($agent['device'] === 'bot') return false;
        $view = DB::one('SELECT id,path,title,device,visit,country FROM analytics_events WHERE view_key=? AND visitor=? AND created_at>=DATE_SUB(NOW(), INTERVAL 12 HOUR) LIMIT 1', [$key, $agent['visitor']]);
        if (!$view) return false;
        DB::run('UPDATE analytics_events SET seconds=GREATEST(COALESCE(seconds,0),?), scroll=GREATEST(COALESCE(scroll,0),?) WHERE id=?', [max(0, min(14400, (int) $r->input('seconds', 0))), max(0, min(100, (int) $r->input('scroll', 0))), $view['id']]);
        $clicks = $r->input('clicks'); $errors = $r->input('errors');
        if (is_array($clicks) && $clicks) Heat::add($view, array_slice($clicks, 0, 60));
        if (is_array($errors)) foreach (array_slice($errors, 0, 3) as $e) if (is_string($e) && trim($e) !== '') self::write($agent + ['type' => 'js_error', 'path' => $view['path'], 'title' => $view['title'], 'label' => mb_substr(trim($e), 0, 190), 'country' => $view['country']], []);
        return true;
    }

    /** Counts something the server itself saw happen, such as an order. */
    public static function goal(string $type, string $path, ?string $label = null, ?float $value = null): void
    {
        if (PHP_SAPI === 'cli') return;
        // An order or a message must never fail because of the statistics.
        try {
            $agent = self::agent();
            if ($agent['device'] === 'bot' || self::skip()) return;
            $country = DB::val('SELECT country FROM analytics_events WHERE visitor=? AND country IS NOT NULL ORDER BY id LIMIT 1', [$agent['visitor']]);
            self::write($agent + ['type' => $type, 'path' => mb_substr($path, 0, 255), 'label' => $label === null ? null : mb_substr($label, 0, 190), 'value' => $value, 'country' => $country ?: null], []);
        } catch (\Throwable $e) { error_log("statistics: {$e->getMessage()}"); }
    }

    /** Where today's visitor first came from: [source, campaign]. */
    public static function origin(): array
    {
        $row = DB::one("SELECT utm_source,utm_campaign,referrer_host FROM analytics_events WHERE visitor=? AND type='pageview' AND (utm_source IS NOT NULL OR utm_campaign IS NOT NULL OR referrer_host IS NOT NULL) ORDER BY id LIMIT 1", [self::visitor()]);
        return ['source' => $row ? mb_substr((string) ($row['utm_source'] ?: $row['referrer_host']), 0, 120) ?: null : null, 'campaign' => $row['utm_campaign'] ?? null];
    }

    /** The channel of a visit's first page, as SQL. */
    public static function channelSql(string $t): string
    {
        $medium = "LOWER(COALESCE($t.utm_medium,''))"; $re = static fn(string $x) => str_replace('\\', '\\\\', trim($x, '/'));
        return "CASE WHEN $t.utm_source IS NOT NULL OR $t.utm_campaign IS NOT NULL THEN CASE WHEN $medium LIKE '%email%' THEN 'Email' WHEN $medium LIKE '%cpc%' OR $medium LIKE '%paid%' THEN 'Paid ads' WHEN $medium LIKE '%social%' THEN 'Social media' ELSE 'Campaign links' END WHEN COALESCE($t.referrer_host,'')='' THEN 'Direct' WHEN $t.referrer_host REGEXP '" . $re(self::SEARCH) . "' THEN 'Search engines' WHEN $t.referrer_host REGEXP '" . $re(self::SOCIAL) . "' THEN 'Social media' ELSE 'Other websites' END";
    }

    public static function daily(string $from, string $to, string $extra = '', array $params = []): array
    {
        $rows = array_column(DB::all("SELECT DATE(created_at) day, SUM(type='pageview') views, COUNT(DISTINCT visitor) visitors FROM analytics_events WHERE created_at>=? AND created_at<DATE_ADD(?, INTERVAL 1 DAY) AND device<>'bot'$extra GROUP BY 1", [$from, $to, ...$params]), null, 'day');
        // Single visits of these days may be gone; their totals are kept.
        if ($extra === '') try { $rows += array_column(DB::all('SELECT day,views,visitors FROM traffic_days WHERE day BETWEEN ? AND ?', [$from, $to]), null, 'day'); } catch (\PDOException) {}
        $out = [];
        for ($t = strtotime($from); $t <= strtotime($to); $t = strtotime('+1 day', $t)) { $day = date('Y-m-d', $t); $out[] = ['day' => $day, 'views' => (int) ($rows[$day]['views'] ?? 0), 'visitors' => (int) ($rows[$day]['visitors'] ?? 0)]; }
        return $out;
    }

    /** Called by cron: totals of finished days are kept for good, single visits only as long as the settings say. */
    public static function tidy(): int
    {
        $n = Replays::tidy(); $today = date('Y-m-d');
        if (json_decode((string) DB::val("SELECT v FROM settings WHERE k='_traffic'"), true) === $today) return $n;
        $months = max(1, min(60, (int) Settings::get('traffic')['keep_months']));
        $first = DB::val("SELECT MIN(DATE(created_at)) FROM analytics_events"); $yesterday = date('Y-m-d', strtotime('-1 day'));
        if ($first && $first <= $yesterday) {
            $last = DB::val('SELECT MAX(day) FROM traffic_days');
            // The last week once more: orders are often paid some days later.
            Visits::keepTotals($last ? max($first, date('Y-m-d', strtotime("$last -7 days"))) : $first, $yesterday);
        }
        // The daily code of a visitor is mixed with a random word nobody keeps, so it can no longer be traced to an address.
        DB::run("UPDATE analytics_events SET visitor=MD5(CONCAT(visitor,?)) WHERE created_at<CURDATE() AND created_at>=DATE_SUB(CURDATE(), INTERVAL 8 DAY)", [bin2hex(random_bytes(16))]);
        $n += DB::run("DELETE FROM analytics_events WHERE created_at<DATE_SUB(CURDATE(), INTERVAL $months MONTH)")->rowCount() + DB::run("DELETE FROM heat_clicks WHERE day<DATE_SUB(CURDATE(), INTERVAL $months MONTH)")->rowCount();
        DB::run("INSERT INTO settings (k,v) VALUES ('_traffic',?) ON DUPLICATE KEY UPDATE v=VALUES(v)", [json_encode($today)]);
        return $n;
    }
}
