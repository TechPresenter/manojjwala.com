<?php
declare(strict_types=1);

namespace App\Services;

use App\Core\DB;
use App\Core\HttpError;
use App\Core\Settings;

/** Asks Google page by page whether it is in the index, a few each day. */
final class Indexing
{
    /** Google's sentence => [what it means, what to do]. */
    private const PLAIN = [
        'Submitted and indexed' => ['In Google', ''],
        'Indexed, not submitted in sitemap' => ['In Google, but missing from the sitemap', 'Nothing urgent. Check that the page is not left out of the sitemap.'],
        'URL is unknown to Google' => ['Google has not found this page yet', 'Link to it from other pages. New websites need a few weeks.'],
        'Discovered - currently not indexed' => ['Google knows the address but has not read it yet', 'Usually a matter of time. Links from strong pages help.'],
        'Crawled - currently not indexed' => ['Google read the page but decided not to list it', 'Make the text longer and more useful, and link to it.'],
        'Duplicate without user-selected canonical' => ['Google sees it as a copy of another page', 'Give the page text of its own.'],
        'Duplicate, Google chose different canonical than user' => ['Google lists another page instead', 'The two pages are too alike. Make them different or join them.'],
        'Alternate page with proper canonical tag' => ['Another address counts for this page', 'Correct if you set it so.'],
        "Excluded by 'noindex' tag" => ['Hidden by your own setting', 'Remove “Hide from search engines” if the page should be found.'],
        'Blocked by robots.txt' => ['Blocked by robots.txt', 'Look at the rules under Files, robots.txt.'],
        'Not found (404)' => ['Google got “page not found”', 'Check the address, or redirect it.'],
        'Soft 404' => ['The page looks empty to Google', 'Add real text to it.'],
        'Server error (5xx)' => ['The website gave an error when Google came', 'Look at the page now. If it opens, Google tries again by itself.'],
        'Page with redirect' => ['The address redirects', 'The new address is listed instead.'],
        'Blocked due to unauthorized request (401)' => ['Google had to sign in', 'The page is not public.'],
        'Blocked due to access forbidden (403)' => ['Google was refused', 'A firewall may be blocking Google.'],
    ];

    public static function plain(string $reason): array
    {
        return self::PLAIN[$reason] ?? [$reason !== '' ? $reason : 'No answer yet', ''];
    }

    public static function ask(string $path): void
    {
        $r = SearchConsole::inspect($path);
        DB::run('REPLACE INTO seo_index (hash,path,verdict,reason,crawled_at,google_canonical,error,checked_at) VALUES (?,?,?,?,?,?,NULL,NOW())', [md5($path), $path, mb_substr((string) ($r['verdict'] ?? ''), 0, 20), mb_substr((string) ($r['coverageState'] ?? ''), 0, 190), !empty($r['lastCrawlTime']) ? date('Y-m-d H:i:s', strtotime($r['lastCrawlTime'])) : null, isset($r['googleCanonical']) ? mb_substr(Fetch::own($r['googleCanonical']) ?? $r['googleCanonical'], 0, 700) : null]);
    }

    /** Never asked first, then those asked longest ago. */
    public static function next(int $n): array
    {
        $seen = array_column(DB::all('SELECT path,checked_at FROM seo_index'), 'checked_at', 'path'); $all = SeoPages::open();
        usort($all, static fn($a, $b) => ($seen[$a] ?? '') <=> ($seen[$b] ?? ''));
        return array_slice($all, 0, $n);
    }

    public static function today(): int
    {
        return (int) DB::val('SELECT COUNT(*) FROM seo_index WHERE checked_at>=CURDATE()');
    }

    /** @return int pages asked about */
    public static function portion(int $seconds): int
    {
        if (!SearchConsole::configured() || !Fetch::online()) return 0;
        $left = (int) Settings::get('seo_tools')['inspect_daily'] - self::today(); $until = time() + $seconds; $n = 0;
        foreach (self::next(max(0, $left)) as $path) {
            if (time() >= $until) break;
            if (DB::val('SELECT 1 FROM seo_index WHERE hash=? AND checked_at>=CURDATE()', [md5($path)])) break; // all done for today
            self::ask($path); $n++;
        }
        return $n;
    }

    public static function table(): array
    {
        $kept = array_column(DB::all('SELECT * FROM seo_index'), null, 'path'); $items = [];
        foreach (SeoPages::all() as $p) {
            $x = $kept[$p['url']] ?? null; [$say, $do] = $x ? self::plain($x['reason']) : ['Not asked yet', ''];
            $items[] = ['path' => $p['url'], 'title' => $p['title'], 'edit' => SeoPages::edit($p['url']), 'state' => !$x ? (!empty($p['seo']['noindex']) ? 'hidden' : 'unknown') : ($x['verdict'] === 'PASS' ? 'in' : (!empty($p['seo']['noindex']) ? 'hidden' : 'out')), 'say' => $x || empty($p['seo']['noindex']) ? $say : 'Hidden by your own setting', 'do' => $do, 'google' => $x['reason'] ?? null, 'crawled_at' => $x['crawled_at'] ?? null, 'other' => $x && $x['google_canonical'] && $x['google_canonical'] !== $p['url'] ? $x['google_canonical'] : null, 'checked_at' => $x['checked_at'] ?? null];
        }
        $rank = ['out' => 0, 'unknown' => 1, 'hidden' => 2, 'in' => 3];
        usort($items, static fn($a, $b) => [$rank[$a['state']], $a['path']] <=> [$rank[$b['state']], $b['path']]);
        return $items;
    }

    /** Share of the pages asked about that are in Google, or null. */
    public static function share(): ?int
    {
        if (!SeoStore::ready()) return null;
        $open = array_flip(SeoPages::open()); $n = $in = 0;
        foreach (DB::all("SELECT path,verdict FROM seo_index WHERE verdict<>''") as $x) if (isset($open[$x['path']])) { $n++; $in += (int) ($x['verdict'] === 'PASS'); }
        return $n >= 5 ? (int) round(100 * $in / $n) : null;
    }
}
