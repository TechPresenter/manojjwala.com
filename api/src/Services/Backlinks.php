<?php
declare(strict_types=1);

namespace App\Services;

use App\Core\DB;
use App\Core\Env;
use App\Core\HttpClient;
use App\Core\HttpError;
use App\Core\Settings;

/** Links on other websites: brought in from Search Console and Bing, seen through visitors, and looked at again now and then. */
final class Backlinks
{
    private const SEARCH = '(^|[.])(google|bing|duckduckgo|yahoo|ecosia|yandex|baidu|brave|qwant|startpage)[.]';
    private const NOT_LINKS = '(^|[.])(razorpay|cashfree|paypal|localhost|vercel|clarity)([.]|$)';

    /* ---------- Bringing in ---------- */

    /** Understands the exports of Search Console: latest links, sample links, top linking sites and top linked pages. */
    public static function read(string $csv): array
    {
        $csv = preg_replace('/^\xEF\xBB\xBF/', '', $csv);
        if (!mb_check_encoding($csv, 'UTF-8')) $csv = mb_convert_encoding($csv, 'UTF-8', str_starts_with($csv, "\xFF\xFE") ? 'UTF-16' : 'Windows-1252');
        if (str_starts_with($csv, 'PK')) throw new HttpError(422, 'This is a ZIP or Excel file. Open it and choose the CSV file inside.');
        $lines = array_values(array_filter(preg_split('/\r\n|\n|\r/', $csv), static fn($l) => trim($l) !== ''));
        if (!$lines) throw new HttpError(422, 'The file is empty.');
        $mark = ','; $most = -1;
        foreach ([',', ';', "\t"] as $m) if (($n = substr_count($lines[0], $m)) > $most) { $most = $n; $mark = $m; }
        $rows = array_map(static fn($l) => array_map('trim', str_getcsv($l, $mark, '"', '')), array_slice($lines, 0, 100001));
        $address = static fn(string $s) => (bool) preg_match('#^https?://\S+#i', $s); $number = static fn(string $s) => (int) preg_replace('/\D/', '', $s);
        $head = $address($rows[0][0] ?? '') ? null : array_map('mb_strtolower', array_shift($rows));
        $first = $rows[0][0] ?? ''; $columns = count($rows[0] ?? []);
        if ($first === '') throw new HttpError(422, 'There are no rows in this file.');
        if ($address($first) && Fetch::own($first) !== null) {
            return ['kind' => 'pages', 'label' => 'Your pages others link to most', 'rows' => array_values(array_filter(array_map(static fn($r) => ($p = Fetch::own($r[0] ?? '')) === null ? null : ['name' => $p, 'links' => $number($r[1] ?? '0'), 'others' => $number($r[2] ?? '0')], $rows)))];
        }
        if ($address($first)) {
            $date = 1;
            foreach ($head ?? [] as $i => $h) if (str_contains($h, 'crawl') || str_contains($h, 'date')) $date = $i;
            return ['kind' => 'links', 'label' => 'Pages that link to you', 'rows' => array_values(array_filter(array_map(static function ($r) use ($address, $date) {
                if (!$address($r[0] ?? '') || Fetch::own($r[0]) !== null) return null;
                $t = strtotime((string) ($r[$date] ?? '')); $target = null;
                foreach (array_slice($r, 1) as $cell) if ($address($cell) && ($own = Fetch::own($cell)) !== null) $target = $own;
                return ['source' => mb_substr($r[0], 0, 1000), 'seen' => $t ? date('Y-m-d', $t) : null, 'target' => $target];
            }, $rows)))];
        }
        if ($columns >= 2 && preg_match('/^[a-z0-9.-]+\.[a-z]{2,}$/i', $first)) {
            return ['kind' => 'sites', 'label' => 'Websites that link to you most', 'rows' => array_values(array_filter(array_map(static fn($r) => preg_match('/^[a-z0-9.-]+\.[a-z]{2,}$/i', $r[0] ?? '') ? ['name' => strtolower($r[0]), 'links' => $number($r[1] ?? '0'), 'others' => $number($r[2] ?? '0')] : null, $rows)))];
        }
        throw new HttpError(422, 'This does not look like a links export of Search Console. The first column has to hold web addresses or website names.');
    }

    public static function preview(string $csv): array
    {
        $x = self::read($csv); $new = 0;
        if ($x['kind'] === 'links') { $known = array_flip(array_column(DB::all('SELECT hash FROM seo_backlinks'), 'hash')); foreach ($x['rows'] as $r) if (!isset($known[self::hash($r['source'])])) $new++; }
        return ['kind' => $x['kind'], 'label' => $x['label'], 'total' => count($x['rows']), 'new' => $x['kind'] === 'links' ? $new : count($x['rows']), 'sample' => array_slice($x['rows'], 0, 6)];
    }

    public static function import(string $csv): array
    {
        $x = self::read($csv); $n = 0;
        DB::tx(static function () use ($x, &$n) {
            if ($x['kind'] === 'links') { foreach ($x['rows'] as $r) $n += self::keep($r['source'], $r['target'], null, 'google', $r['seen']); return; }
            $kind = $x['kind'] === 'sites' ? 'site' : 'page';
            DB::run('DELETE FROM seo_link_counts WHERE kind=?', [$kind]);
            foreach ($x['rows'] as $r) $n += DB::run('REPLACE INTO seo_link_counts (kind,name,hash,links,others,updated_at) VALUES (?,?,?,?,?,NOW())', [$kind, mb_substr($r['name'], 0, 500), md5($r['name']), $r['links'], $r['others']]) ? 1 : 0;
        });
        SeoStore::put('links:read', date('Y-m-d H:i:s'), 86400 * 400);
        return ['kind' => $x['kind'], 'label' => $x['label'], 'saved' => $n, 'total' => count($x['rows'])];
    }

    private static function hash(string $source): string { return md5(strtolower(rtrim(preg_replace('#^https?://(www\.)?#i', '', $source), '/'))); }

    private static function keep(string $source, ?string $target, ?string $anchor, string $origin, ?string $seen = null): int
    {
        $host = preg_replace('/^www\./', '', strtolower((string) parse_url($source, PHP_URL_HOST)));
        if ($host === '') return 0;
        $n = DB::run('INSERT INTO seo_backlinks (hash,source,host,target,anchor,origin,google_seen) VALUES (?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE google_seen=COALESCE(VALUES(google_seen),google_seen), target=COALESCE(target,VALUES(target)), anchor=COALESCE(anchor,VALUES(anchor))', [self::hash($source), mb_substr($source, 0, 1000), mb_substr($host, 0, 190), $target === null ? null : mb_substr($target, 0, 700), $anchor === null ? null : mb_substr($anchor, 0, 500), $origin, $seen])->rowCount();
        return $n === 1 ? 1 : 0;
    }

    public static function addOwn(string $url): void
    {
        if (!preg_match('#^https?://[^\s/]+\.[^\s/]+#i', $url) || Fetch::own($url) !== null) throw new HttpError(422, 'Enter the full address of a page on another website.', ['url' => 'Enter the full address of a page on another website.']);
        self::keep($url, null, null, 'own');
        self::check((int) DB::val('SELECT id FROM seo_backlinks WHERE hash=?', [self::hash($url)]));
    }

    /* ---------- Bing ---------- */

    private static function bing(string $method, array $query): array
    {
        $key = Settings::get('seo_tools')['bing_api_key'];
        if ($key === '') throw new HttpError(409, 'Enter the Bing API key first.');
        // Bing takes the key only as part of the address; it is never written to a log here.
        $r = HttpClient::json('GET', Env::get('BING_BASE', 'https://ssl.bing.com/webmaster/api.svc/json') . "/$method?" . http_build_query($query + ['apikey' => $key]), null, [], null, 25);
        if ($r['status'] === 200 && array_key_exists('d', $r['body'])) return is_array($r['body']['d']) ? $r['body']['d'] : [];
        $say = str_replace($key, '…', (string) ($r['body']['Message'] ?? ''));
        throw new HttpError($r['status'] === 0 ? 502 : 422, $r['status'] === 0 ? 'Bing did not answer. Try again in a minute.' : 'Bing does not accept the request' . ($say ? ": $say" : '. Check the API key.'));
    }

    public static function testBing(): string
    {
        $sites = array_map(static fn($s) => rtrim((string) ($s['Url'] ?? ''), '/'), self::bing('GetUserSites', []));
        return in_array(Fetch::web(), $sites, true) ? 'Bing accepts the key and knows this website.' : 'Bing accepts the key, but this website is not in your list yet. Add it in Bing Webmaster Tools.';
    }

    /** The pages others link to, and for each of them the links Bing knows. */
    public static function fromBing(int $seconds = 20): int
    {
        $n = 0; $until = time() + $seconds; $site = Fetch::web() . '/';
        foreach (array_slice(self::bing('GetLinkCounts', ['siteUrl' => $site, 'page' => 0])['Links'] ?? [], 0, 100) as $row) {
            if (time() >= $until) break;
            $target = Fetch::own((string) ($row['Url'] ?? ''));
            if ($target === null) continue;
            foreach (self::bing('GetUrlLinks', ['siteUrl' => $site, 'link' => $row['Url'], 'page' => 0])['Details'] ?? [] as $l) if (!empty($l['Url']) && Fetch::own($l['Url']) === null) $n += self::keep((string) $l['Url'], $target, (string) ($l['AnchorText'] ?? '') ?: null, 'bing');
        }
        SeoStore::put('links:bing', date('Y-m-d H:i:s'), 86400 * 400);
        return $n;
    }

    /* ---------- Looking at a link ---------- */

    public static function check(int $id): array
    {
        $x = DB::one('SELECT * FROM seo_backlinks WHERE id=?', [$id]) ?? throw new HttpError(404, 'This link is no longer in the list.');
        $r = Fetch::outside($x['source']); $set = ['checked_at' => date('Y-m-d H:i:s'), 'note' => null];
        if ($r['status'] === 404 || $r['status'] === 410) $set = ['state' => 'gone', 'note' => 'The page itself is gone.'] + $set;
        elseif ($r['status'] !== 200) $set = ['state' => 'unreachable', 'note' => mb_substr($r['error'] ?: "The website answered {$r['status']}.", 0, 190)] + $set;
        else {
            $hit = self::find($r['body'], $x['target']);
            $set = ($hit ? ['state' => $hit['nofollow'] ? 'nofollow' : 'ok', 'target' => mb_substr($hit['target'], 0, 700), 'anchor' => mb_substr($hit['anchor'], 0, 500) ?: null] : ['state' => 'gone', 'note' => 'The page opens, but the link is not on it.']) + $set;
        }
        DB::update('seo_backlinks', $set, $id);
        return self::format(DB::one('SELECT * FROM seo_backlinks WHERE id=?', [$id]));
    }

    private static function find(string $html, ?string $want): ?array
    {
        $doc = new \DOMDocument(); $before = libxml_use_internal_errors(true);
        $doc->loadHTML((preg_match('/<meta[^>]+charset/i', $html) ? '' : '<?xml encoding="utf-8"?>') . ($html ?: '<p></p>'), LIBXML_NONET | LIBXML_COMPACT);
        libxml_clear_errors(); libxml_use_internal_errors($before);
        $best = null;
        foreach ($doc->getElementsByTagName('a') as $a) {
            $href = trim($a->getAttribute('href'));
            if (!preg_match('#^(https?:)?//#i', $href) || ($to = Fetch::own($href)) === null) continue;
            $hit = ['target' => $to, 'anchor' => trim((string) preg_replace('/\s+/u', ' ', $a->textContent)), 'nofollow' => (bool) preg_match('/\b(nofollow|ugc|sponsored)\b/i', $a->getAttribute('rel'))];
            if ($to === $want) return $hit;
            $best ??= $hit;
        }
        return $best;
    }

    /** Looks at the links nobody looked at for a month, a few at a time. */
    public static function portion(int $seconds, int $most = 25): int
    {
        $n = 0; $until = time() + $seconds;
        foreach (DB::all("SELECT id FROM seo_backlinks WHERE checked_at IS NULL OR checked_at<DATE_SUB(NOW(), INTERVAL 30 DAY) ORDER BY checked_at LIMIT $most") as $x) { if (time() >= $until) break; self::check((int) $x['id']); $n++; }
        return $n;
    }

    /* ---------- For the screens ---------- */

    private static function format(array $x): array
    {
        $dead = $x['target'] !== null && self::dead($x['target']);
        return ['id' => (int) $x['id'], 'source' => $x['source'], 'host' => $x['host'], 'target' => $x['target'], 'anchor' => $x['anchor'], 'origin' => $x['origin'], 'state' => $x['state'], 'note' => $x['note'], 'google_seen' => $x['google_seen'], 'created_at' => $x['created_at'], 'checked_at' => $x['checked_at'], 'dead' => $dead, 'guess' => $dead ? SeoPages::guess($x['target']) : null];
    }

    private static function dead(string $target): bool
    {
        $path = (string) strtok($target, '?');
        return !SeoPages::exists($path) && !isset(SeoPages::redirects()[$path]);
    }

    /** Links on other websites that lead to a page that does not exist. */
    public static function broken(): array
    {
        $out = [];
        foreach (DB::all("SELECT target, COUNT(*) n, MIN(host) host, MIN(source) source FROM seo_backlinks WHERE target IS NOT NULL AND state<>'gone' GROUP BY target") as $x) if (self::dead($x['target'])) $out[$x['target']] = ['target' => $x['target'], 'links' => (int) $x['n'], 'host' => $x['host'], 'source' => $x['source'], 'guess' => SeoPages::guess($x['target'])];
        foreach (DB::all("SELECT name,links FROM seo_link_counts WHERE kind='page'") as $x) if (!isset($out[$x['name']]) && self::dead($x['name'])) $out[$x['name']] = ['target' => $x['name'], 'links' => (int) $x['links'], 'host' => null, 'source' => null, 'guess' => SeoPages::guess($x['name'])];
        usort($out, static fn($a, $b) => $b['links'] <=> $a['links']);
        return $out;
    }

    /** Websites visitors came from: proof of a link, even when no tool knows it. */
    public static function seen(): array
    {
        $own = preg_replace('/^www\./', '', Fetch::host());
        $rows = DB::all("SELECT referrer_host host, COUNT(DISTINCT visitor) visitors, MAX(created_at) last, SUBSTRING_INDEX(GROUP_CONCAT(path ORDER BY id DESC SEPARATOR '\\n'),'\\n',1) path FROM analytics_events WHERE type='pageview' AND device<>'bot' AND referrer_host IS NOT NULL AND created_at>DATE_SUB(NOW(), INTERVAL 365 DAY) AND referrer_host NOT REGEXP ? AND referrer_host NOT REGEXP ? AND referrer_host<>? GROUP BY referrer_host ORDER BY visitors DESC LIMIT 200", [self::SEARCH, self::NOT_LINKS, $own]);
        $known = array_flip(array_column(DB::all('SELECT DISTINCT host FROM seo_backlinks'), 'host'));
        return array_map(static fn($x) => ['host' => $x['host'], 'visitors' => (int) $x['visitors'], 'last' => $x['last'], 'path' => $x['path'], 'known' => isset($known[$x['host']]), 'social' => (bool) preg_match('/(^|\.)(facebook|fb|instagram|threads|twitter|x|t|linkedin|lnkd|youtube|youtu|pinterest|reddit|quora|whatsapp|wa|telegram|sharechat|kooapp)\.(com|co|be|in|net|me|org)$/', $x['host'])], $rows);
    }

    public static function overview(): array
    {
        $n = DB::one("SELECT COUNT(*) links, COUNT(DISTINCT host) sites, COALESCE(SUM(state IN ('ok','nofollow')),0) alive, COALESCE(SUM(state='gone'),0) gone, COALESCE(SUM(state='new'),0) fresh, COALESCE(SUM(created_at>DATE_SUB(NOW(), INTERVAL 30 DAY)),0) month FROM seo_backlinks");
        $counts = static fn(string $kind) => array_map(static fn($x) => ['name' => $x['name'], 'links' => (int) $x['links'], 'others' => (int) $x['others']], DB::all('SELECT name,links,others FROM seo_link_counts WHERE kind=? ORDER BY links DESC LIMIT 50', [$kind]));
        $sites = $counts('site') ?: array_map(static fn($x) => ['name' => $x['host'], 'links' => (int) $x['n'], 'others' => (int) $x['t']], DB::all('SELECT host, COUNT(*) n, COUNT(DISTINCT target) t FROM seo_backlinks GROUP BY host ORDER BY n DESC LIMIT 50'));
        $pages = $counts('page') ?: array_map(static fn($x) => ['name' => $x['target'], 'links' => (int) $x['n'], 'others' => (int) $x['h']], DB::all('SELECT target, COUNT(*) n, COUNT(DISTINCT host) h FROM seo_backlinks WHERE target IS NOT NULL GROUP BY target ORDER BY n DESC LIMIT 50'));
        return ['counts' => array_map('intval', $n), 'sites' => $sites, 'pages' => array_map(static fn($p) => $p + ['title' => SeoPages::name($p['name'])], $pages), 'seen' => self::seen(), 'broken' => self::broken(), 'read_at' => SeoStore::get('links:read'), 'bing' => ['key' => Settings::get('seo_tools')['bing_api_key'] !== '', 'at' => SeoStore::get('links:bing')]];
    }

    public static function table(string $q, string $state, int $page): array
    {
        $where = '1=1'; $args = [];
        if ($q !== '') { $where .= ' AND (source LIKE ? OR target LIKE ? OR anchor LIKE ?)'; array_push($args, DB::like($q), DB::like($q), DB::like($q)); }
        if (in_array($state, ['new', 'ok', 'nofollow', 'gone', 'unreachable'], true)) { $where .= ' AND state=?'; $args[] = $state; }
        return ['items' => array_map(self::format(...), DB::all("SELECT * FROM seo_backlinks WHERE $where ORDER BY COALESCE(google_seen,created_at) DESC, id DESC LIMIT 50 OFFSET " . max(0, ($page - 1) * 50), $args)), 'total' => (int) DB::val("SELECT COUNT(*) FROM seo_backlinks WHERE $where", $args), 'page' => $page, 'per_page' => 50];
    }
}
