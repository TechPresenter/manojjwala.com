<?php
declare(strict_types=1);

namespace App\Services;

use App\Core\Auth;
use App\Core\DB;
use App\Core\Html;
use App\Core\Settings;

/** Every public page of the website with what search engines get to see of it. */
final class SeoPages
{
    /** Addresses that are not kept in the database. */
    private const FIXED = ['/cart', '/checkout', '/search', '/track-order', '/unsubscribe', '/feed.xml', '/sitemap.xml', '/robots.txt', '/llms.txt', '/manifest.webmanifest'];
    private static ?array $rows = null;

    /** @return list<array{type:string,id:int,title:string,url:string,edit:string,seo:array,text:string,image:?string,words:?int,updated:string,html:string}> */
    public static function all(bool $fresh = false): array
    {
        if (self::$rows !== null && !$fresh) return self::$rows;
        $rows = [];
        foreach (DB::all("SELECT id,title,slug,seo,blocks,updated_at FROM pages WHERE kind='page' AND status='published' AND deleted_at IS NULL") as $p) {
            $first = (json_decode((string) $p['blocks'], true) ?: [])[0]['props'] ?? [];
            $rows[] = ['type' => 'pages', 'id' => (int) $p['id'], 'title' => $p['title'], 'url' => $p['slug'] === 'home' ? '/' : "/{$p['slug']}", 'edit' => "/admin/builder/{$p['id']}", 'seo' => json_decode((string) $p['seo'], true) ?: [], 'text' => is_string($first['text'] ?? null) ? $first['text'] : '', 'image' => is_string($first['image'] ?? null) ? $first['image'] : null, 'words' => null, 'updated' => $p['updated_at'], 'html' => ''];
        }
        foreach (array_keys(Resources::all()) as $name) {
            $def = Resources::get($name);
            if (!$def['public'] || empty($def['path'])) continue;
            [$where, $params] = Resources::liveWhere($def);
            foreach (DB::all('SELECT id,title,slug,excerpt,content,cover,updated_at,' . (isset($def['fields']['clipping']) ? 'clipping' : 'NULL clipping') . ',seo FROM ' . DB::ident($def['table']) . ' t WHERE ' . implode(' AND ', $where), $params) as $row) {
                $rows[] = ['type' => $name, 'id' => (int) $row['id'], 'title' => $row['title'], 'url' => str_replace('{slug}', $row['slug'], $def['path']), 'edit' => "/admin/content/$name/{$row['id']}", 'seo' => json_decode((string) $row['seo'], true) ?: [], 'text' => (string) $row['excerpt'], 'image' => $row['cover'] ?: $row['clipping'], 'words' => count(preg_split('/\s+/u', Html::text($row['content'], 100000), -1, PREG_SPLIT_NO_EMPTY)), 'updated' => $row['updated_at'], 'html' => (string) $row['content']];
            }
        }
        return self::$rows = $rows;
    }

    /** The same rules as web/src/lib/seo.tsx: an own title is used as it is, others go through the pattern of their kind. */
    public static function shownTitle(array $x): string
    {
        $seo = Settings::get('seo'); $site = Settings::get('site')['name'];
        if (($x['seo']['title'] ?? '') !== '') return $x['seo']['title'];
        if ($x['url'] === '/') return $seo['home_title'] ?: $site;
        $own = is_array($seo['title_patterns']) ? (string) ($seo['title_patterns'][$x['type']] ?? '') : '';
        return str_replace('%s', $x['title'], $own !== '' ? $own : ($seo['title_template'] ?: "%s | $site"));
    }

    public static function shownText(array $x): string
    {
        return ($x['seo']['description'] ?? '') ?: (Html::text($x['text'], 158) ?: ($x['url'] === '/' ? (string) Settings::get('seo')['description'] : ''));
    }

    /** A text for comparing: Devanagari letters with a dot are stored in two ways, and capitals, joiners and signs do not count. */
    public static function plain(string $s): string
    {
        $s = class_exists(\Normalizer::class) ? (\Normalizer::normalize($s, \Normalizer::FORM_C) ?: $s) : $s;
        $s = strtr($s, ["\u{958}" => "क\u{93C}", "\u{959}" => "ख\u{93C}", "\u{95A}" => "ग\u{93C}", "\u{95B}" => "ज\u{93C}", "\u{95C}" => "ड\u{93C}", "\u{95D}" => "ढ\u{93C}", "\u{95E}" => "फ\u{93C}", "\u{95F}" => "य\u{93C}", "न\u{93C}" => "\u{929}", "र\u{93C}" => "\u{931}", "ळ\u{93C}" => "\u{934}"]);
        return trim((string) preg_replace(['/[\x{200B}-\x{200D}\x{FEFF}]+/u', '/[^\p{L}\p{M}\p{N}]+/u'], ['', ' '], mb_strtolower($s)));
    }

    /** Letters as wide as they are read. Signs above and below a Devanagari letter need no room of their own. */
    public static function wide(string $s): int
    {
        return mb_strlen((string) preg_replace('/[\p{Mn}\x{200B}-\x{200D}]+/u', '', $s));
    }

    /** Titles and descriptions of every page, judged. This is what the meta editor lists. */
    public static function judged(): array
    {
        $rows = self::all();
        // Other pages with the same text, by name; two pages for one search word stand in each other's way.
        $group = static function (callable $of) use ($rows): \Closure {
            $by = [];
            foreach ($rows as $x) if (($k = self::plain($of($x))) !== '') $by[$k][] = $x;
            return static function (array $x) use ($by, $of): string { $all = array_values(array_filter($by[self::plain($of($x))] ?? [], static fn($y) => $y['url'] !== $x['url'])); return $all ? implode(', ', array_map(static fn($y) => '“' . mb_strimwidth($y['title'], 0, 60, '…') . "” ({$y['url']})", array_slice($all, 0, 2))) . (count($all) > 2 ? ' and ' . (count($all) - 2) . ' more' : '') : ''; };
        };
        $titles = $group(self::shownTitle(...)); $texts = $group(self::shownText(...)); $words = $group(static fn($x) => (string) ($x['seo']['focus'] ?? ''));
        $items = []; $points = 0;
        foreach ($rows as $x) {
            $title = self::shownTitle($x); $text = self::shownText($x); $long = self::wide($title); $size = self::wide($text); $issues = [];
            $add = static function (string $code, string $level, string $say) use (&$issues) { $issues[] = ['code' => $code, 'level' => $level, 'text' => $say]; };
            if ($long > 65) $add('title_long', 'warn', "Title is $long letters long; Google may cut it after about 60.");
            if ($long < 10) $add('title_short', 'warn', 'Title is very short.');
            if ($other = $titles($x)) $add('title_double', 'error', "The same title: $other.");
            if ($text === '') $add('text_missing', 'error', 'No description of its own; the general one is used.');
            elseif ($size < 50) $add('text_short', 'warn', 'Description is shorter than 50 letters.');
            elseif ($size > 170) $add('text_long', 'warn', "Description is $size letters long; Google may cut it after about 158.");
            if ($other = $texts($x)) $add('text_double', 'warn', "The same description: $other.");
            if ($other = $words($x)) $add('focus_double', 'warn', "The same focus keyword: $other. Choose one page for it.");
            if (!$x['image'] && empty($x['seo']['og_image']) && $x['type'] !== 'pages') $add('image_missing', 'warn', 'No cover or share image.');
            if ($x['words'] !== null && $x['words'] < 80 && in_array($x['type'], ['articles', 'news'], true)) $add('thin', 'warn', "Only {$x['words']} words of text.");
            if (!empty($x['seo']['noindex'])) $add('hidden', 'info', 'Hidden from search engines (noindex).');
            $score = max(0, 100 - array_sum(array_map(static fn($i) => ['error' => 30, 'warn' => 12, 'info' => 0][$i['level']], $issues)));
            $points += $score;
            $items[] = ['type' => $x['type'], 'id' => $x['id'], 'title' => $x['title'], 'url' => $x['url'], 'edit' => $x['edit'], 'score' => $score, 'issues' => $issues, 'shown_title' => $title, 'shown_description' => $text, 'image' => ($x['seo']['og_image'] ?? '') ?: ($x['image'] ?: null), 'seo' => ['title' => $x['seo']['title'] ?? '', 'description' => $x['seo']['description'] ?? '', 'noindex' => !empty($x['seo']['noindex']), 'focus' => (string) ($x['seo']['focus'] ?? ''), 'keywords' => (string) ($x['seo']['keywords'] ?? '')]];
        }
        usort($items, static fn($a, $b) => $a['score'] <=> $b['score']);
        return ['score' => $items ? (int) round($points / count($items)) : 0, 'items' => $items];
    }

    /**
     * One row for each page, for a spreadsheet. Which kinds of structured data a page carries is only known from the
     * finished page, so that column comes from the last site audit.
     * @param array<string,string> $kinds
     */
    public static function report(array $kinds): array
    {
        $seo = Settings::get('seo'); $web = Fetch::web(); $last = SeoAudit::latest(); $judged = array_column(self::judged()['items'], null, 'url');
        $seen = $last ? array_column(DB::all('SELECT path,details FROM seo_audit_pages WHERE audit_id=?', [$last['id']]), 'details', 'path') : [];
        $full = static fn(string $url) => $url === '' || preg_match('#^https?://#i', $url) ? $url : $web . $url; $out = [];
        foreach (self::all() as $x) {
            $j = $judged[$x['url']]; $types = (json_decode((string) ($seen[$x['url']] ?? ''), true) ?: [])['ld']['types'] ?? null;
            $out[] = [
                'Address' => $web . $x['url'], 'Kind' => $kinds[$x['type']] ?? $x['type'], 'Name' => $x['title'], 'Title in search results' => $j['shown_title'], 'Title length' => self::wide($j['shown_title']), 'Own title' => $j['seo']['title'] !== '' ? 'yes' : 'automatic',
                'Description' => $j['shown_description'], 'Description length' => self::wide($j['shown_description']), 'Own description' => $j['seo']['description'] !== '' ? 'yes' : 'automatic', 'Focus keyword' => $j['seo']['focus'], 'Further keywords' => $j['seo']['keywords'],
                'Canonical address' => $full((string) ($x['seo']['canonical'] ?? '') ?: $x['url']), 'Robots' => $j['seo']['noindex'] || !$seo['indexing'] ? 'noindex, follow' : 'index, follow, max-video-preview:-1, max-image-preview:large, max-snippet:-1', 'Share picture' => $full((string) ($j['image'] ?: $seo['og_image'])),
                'Schema types (last site audit)' => is_array($types) ? implode(', ', $types) : ($last ? 'not read in the last audit' : 'no site audit yet'), 'Chosen schema type' => (string) ($x['seo']['schema'] ?? ''), 'Own code' => trim((string) ($x['seo']['jsonld'] ?? '')) !== '' ? 'yes' : 'no',
                'Last change' => $x['updated'], 'Points' => $j['score'], 'Remarks' => implode(' ', array_column($j['issues'], 'text')),
            ];
        }
        return $out;
    }

    /** @return array<string,array> the page behind each address */
    public static function byPath(): array
    {
        return array_column(self::all(), null, 'url');
    }

    /** @return string[] addresses search engines may list */
    public static function open(): array
    {
        return array_column(array_filter(self::all(), static fn($x) => empty($x['seo']['noindex'])), 'url');
    }

    public static function hidden(string $path): bool
    {
        $x = self::byPath()[$path] ?? null;
        return $x !== null && !empty($x['seo']['noindex']);
    }

    /** Where to change this page in the admin, if the person may do that. */
    public static function edit(string $path): ?string
    {
        $x = self::byPath()[strtok($path, '?')] ?? null;
        return $x && Auth::has("{$x['type']}.view") ? $x['edit'] : null;
    }

    public static function name(string $path): string
    {
        return self::byPath()[strtok($path, '?')]['title'] ?? $path;
    }

    /** Does this address open, as far as the database knows? */
    public static function exists(string $path): bool
    {
        $path = (string) strtok($path, '?');
        if (isset(self::byPath()[$path]) || in_array($path, self::FIXED, true)) return true;
        return (str_starts_with($path, '/media/') || str_starts_with($path, '/fonts/')) && !str_contains($path, '..') && (is_file(PUBLIC_ROOT . $path) || is_file(dirname(API_ROOT) . "/web/public$path"));
    }

    /** @return array<string,string> active redirects */
    public static function redirects(): array
    {
        static $map = null;
        return $map ??= array_column(DB::all('SELECT from_path,to_url FROM redirects WHERE active=1'), 'to_url', 'from_path');
    }

    /** The page a wrong address was most likely meant for. */
    public static function guess(string $path): ?array
    {
        $path = '/' . trim(rawurldecode((string) strtok($path, '?')), '/');
        if (isset(self::byPath()[$path])) return ['url' => $path, 'title' => self::byPath()[$path]['title']];
        $words = static fn(string $s) => array_values(array_filter(preg_split('/[^\p{L}\p{M}\p{N}]+/u', mb_strtolower(preg_replace('/\.(html?|php|aspx?)$/i', '', $s))), static fn($w) => mb_strlen($w) > 1));
        $slug = mb_strtolower(preg_replace('/\.(html?|php|aspx?)$/i', '', basename($path))); $want = $words($path); $best = null; $top = 0.0;
        if (!$want) return null;
        foreach (self::all() as $x) {
            $has = $words($x['url']); $title = $words($x['title']);
            similar_text($slug, mb_strtolower(basename($x['url'])), $alike);
            $shared = count(array_intersect($want, [...$has, ...$title])) / count($want);
            $score = 0.55 * $alike / 100 + 0.45 * $shared + (dirname($x['url']) === dirname($path) && $path !== '/' ? 0.05 : 0);
            if ($x['type'] === 'pages' && array_intersect($want, [...$has, ...array_map(static fn($w) => rtrim($w, 's'), $has)])) $score = max($score, 0.5);
            if ($score > $top) { $top = $score; $best = $x; }
        }
        if ($top >= 0.5) return ['url' => $best['url'], 'title' => $best['title']];
        // Nothing like it: the list it belonged to, if there is one.
        $list = '/' . explode('/', trim($path, '/'))[0];
        return $list !== $path && isset(self::byPath()[$list]) ? ['url' => $list, 'title' => self::byPath()[$list]['title']] : null;
    }
}
