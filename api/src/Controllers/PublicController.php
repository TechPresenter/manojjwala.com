<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Core\DB;
use App\Core\Env;
use App\Core\HttpError;
use App\Core\RateLimiter;
use App\Core\Html;
use App\Core\Jwt;
use App\Core\Request;
use App\Core\Settings;
use App\Services\IndexNow;
use App\Services\Resources;
use App\Services\ShareImage;
use App\Services\Traffic;

/** Read-only endpoints for the website. */
final class PublicController
{
    /** Everything the layout needs, in one call. */
    public static function bootstrap(): array
    {
        $out = [];
        foreach (Settings::schema() as $name => $def) if (!empty($def['public'])) $out[$name] = Settings::get($name);
        $out['spam'] = ['turnstile_site_key' => Settings::get('spam')['turnstile_site_key'] ?: null];
        $out['seo']['og_share'] = ShareImage::cuts(['seo' => ['og_image' => $out['seo']['og_image'] ?? null]], 'articles');
        $out['watch_ask'] = Traffic::watch()['ask'];
        $out['menus'] = [];
        foreach (DB::all('SELECT location,items FROM menus') as $menu) $out['menus'][$menu['location']] = json_decode($menu['items'], true) ?: [];
        $out['popups'] = array_map(static fn($p) => ['body' => Html::clean((string) $p['body'])] + $p, DB::all("SELECT id,type,title,body,image,button_label,button_url,form_slug,trigger_type,trigger_value,frequency,show_on FROM popups WHERE status='published' AND deleted_at IS NULL AND (starts_at IS NULL OR starts_at<=NOW()) AND (ends_at IS NULL OR ends_at>=NOW()) ORDER BY id DESC"));
        $now = "status='published' AND deleted_at IS NULL AND (starts_at IS NULL OR starts_at<=NOW()) AND (ends_at IS NULL OR ends_at>=NOW()) ORDER BY sort,id DESC";
        $out['announcements'] = DB::all("SELECT id,text,link_label,link_url,icon,color,show_on,closable,IF(countdown=1,ends_at,NULL) until FROM announcements WHERE $now");
        $out['banners'] = array_map(static fn($b) => ['buttons' => json_decode((string) $b['buttons'], true) ?: [], 'shade' => (int) $b['shade'], 'zoom' => (bool) $b['zoom']] + $b, DB::all("SELECT id,place,kicker,title,title_accent,text,image,image_mobile,COALESCE(NULLIF(image_alt,''),(SELECT m.alt FROM media m WHERE m.url=banners.image)) image_alt,focus,buttons,layout,tone,shade,height,effect,zoom FROM banners WHERE $now"));
        $out['shelf'] = DB::all("SELECT id,slug,title,cover FROM books WHERE deleted_at IS NULL AND " . Resources::LIVE . ' ORDER BY sort,id LIMIT 12');
        $out['policies'] = DB::all("SELECT slug,title FROM pages WHERE slug IN ('terms','refunds','shipping','privacy') AND kind='page' AND deleted_at IS NULL AND " . Resources::LIVE . " ORDER BY FIELD(slug,'terms','refunds','shipping','privacy')");
        $out['alts'] = self::alts($out['seo']['og_image'] ?? '', $out['seo']['person_image'] ?? '', $out['article_page']['author_image'] ?? '');
        return $out;
    }

    private static function def(Request $r): array
    {
        $def = Resources::get($r->params['resource']);
        return $def['public'] ? $def : throw new HttpError(404, 'Not found.');
    }

    /** A preview link opens what it was made for and nothing else. */
    private static function pass(Request $r, string $for): ?array
    {
        $token = $r->query('preview');
        $pass = $token === null ? null : Jwt::verify($token, 'preview');
        return ($pass['for'] ?? null) === $for ? $pass : null;
    }

    public static function index(Request $r): array
    {
        $def = self::def($r);
        $filters = [];
        foreach ($def['filters'] as $key) if ($r->query($key) !== null) $filters[$key] = $r->query($key);
        $result = Resources::paginate($def, [
            'live' => true, 'q' => $r->query('q'), 'sort' => $r->query('sort'), 'page' => $r->int('page', 1, 1, 10000), 'per_page' => $r->int('per_page', 12, 1, 60),
            'category' => $r->query('category'), 'tag' => $r->query('tag'), 'year' => (int) $r->query('year', '0'), 'when' => $r->query('when'), 'featured' => $r->query('featured') === '1', 'filters' => $filters, 'exclude' => (int) $r->query('exclude', '0'),
        ]);
        $result['items'] = array_map(static fn($row) => Resources::toPublic($def, $row), $result['items']);
        if ($r->query('full') === '1' && isset($def['fields']['content'])) $result['items'] = self::withText($def, $result['items']);
        return $result + ['alts' => self::alts($result['items'])];
    }

    /** Lists come without their texts. The feed asks for them, and for the sharing pictures. */
    private static function withText(array $def, array $items): array
    {
        if (!$items) return [];
        $ids = array_column($items, 'id');
        $more = array_column(DB::all('SELECT id,content,seo FROM ' . DB::ident($def['table']) . ' WHERE id IN (' . implode(',', array_fill(0, count($ids), '?')) . ')', $ids), null, 'id');
        $new = 0;
        return array_map(static function (array $row) use ($def, $more, &$new): array {
            $row = ['content' => $more[$row['id']]['content'] ?? null, 'seo' => json_decode((string) ($more[$row['id']]['seo'] ?? ''), true) ?: []] + $row;
            // Cutting pictures takes time, so one request makes a few of them and the next ones the rest.
            $from = ShareImage::source($row); $whole = $from && ShareImage::whole($def['name'], $from, ShareImage::size($from['url']));
            $row['share'] = $from && (ShareImage::made($from['url'], $row['seo']['share_focus'] ?? null, $whole) || $new++ < 3) ? ShareImage::cuts($row, $def['name']) : null;
            return $row;
        }, $items);
    }

    /** ALT texts from the media library for the pictures of an answer, so the website does not have to ask for each of them. */
    private static function alts(mixed ...$data): object
    {
        $urls = [];
        array_walk_recursive($data, static function ($v) use (&$urls) { if (is_string($v) && str_starts_with($v, '/media/') && strlen($v) < 256) $urls[$v] = true; });
        return (object) ($urls ? array_column(DB::all("SELECT url,alt FROM media WHERE alt<>'' AND url IN (" . implode(',', array_fill(0, count($urls), '?')) . ')', array_map('strval', array_keys($urls))), 'alt', 'url') : []);
    }

    /** What the delivery of one printed book costs, when every address is served. With several rates it is the highest, so nobody pays more than was said. */
    private static function delivery(float $price): ?float
    {
        $everywhere = false; $most = 0.0;
        foreach (DB::all('SELECT states,pincode_prefixes,base_rate,free_over FROM shipping_zones WHERE active=1') as $z) {
            $everywhere = $everywhere || (!array_filter(json_decode((string) $z['states'], true) ?: []) && trim((string) $z['pincode_prefixes']) === '');
            $most = max($most, $z['free_over'] !== null && $price >= (float) $z['free_over'] ? 0.0 : (float) $z['base_rate']);
        }
        return $everywhere ? $most : null;
    }

    /** Opens a short link. The campaign name travels along, so Analytics can add up what the link brought. */
    public static function go(Request $r): array
    {
        $link = DB::one('SELECT * FROM short_links WHERE code=? AND active=1', [$r->params['code']]) ?? throw new HttpError(404, 'Not found.');
        if (!Traffic::isBot(Request::userAgent())) DB::run('UPDATE short_links SET clicks=clicks+1, last_click_at=NOW(), updated_at=updated_at WHERE id=?', [$link['id']]);
        $own = str_starts_with($link['to_url'], '/') || parse_url($link['to_url'], PHP_URL_HOST) === parse_url(Env::get('WEB_URL', ''), PHP_URL_HOST);
        $tags = $own ? array_filter(['utm_source' => $link['utm_source'] ?: 'short-link', 'utm_medium' => $link['utm_medium'], 'utm_campaign' => $link['utm_campaign'] ?: $link['code']]) : [];
        [$url, $hash] = array_pad(explode('#', $link['to_url'], 2), 2, null);
        return ['url' => $url . ($tags ? (str_contains($url, '?') ? '&' : '?') . http_build_query($tags) : '') . ($hash ? "#$hash" : '')];
    }

    public static function indexNowKey(): array
    {
        return ['key' => Settings::get('seo')['indexnow'] ? IndexNow::key() : null];
    }

    /** Categories and years that actually have published items, for filter controls. */
    public static function facets(Request $r): array
    {
        $def = self::def($r);
        [$where, $params] = Resources::liveWhere($def);
        $sql = $where ? ' WHERE ' . implode(' AND ', $where) : '';
        $table = DB::ident($def['table']);
        $out = ['categories' => [], 'years' => []];
        if (isset($def['fields']['category_id'])) $out['categories'] = DB::all("SELECT c.name,c.slug,COUNT(*) count FROM $table t JOIN categories c ON c.id=t.category_id$sql GROUP BY c.id,c.name,c.slug,c.sort ORDER BY c.sort,c.name", $params);
        $date = isset($def['fields']['starts_at']) ? 'starts_at' : (isset($def['fields']['published_at']) ? 'published_at' : (isset($def['fields']['taken_on']) ? 'taken_on' : null));
        if ($date) $out['years'] = array_map('intval', array_column(DB::all("SELECT DISTINCT YEAR(t.$date) y FROM $table t$sql AND t.$date IS NOT NULL ORDER BY y DESC", $params), 'y'));
        return $out;
    }

    public static function show(Request $r): array
    {
        $def = self::def($r);
        if (!isset($def['fields']['slug'])) throw new HttpError(404, 'Not found.');
        $pass = self::pass($r, $def['name']);
        $row = isset($pass['key']) ? Resources::working($def, $pass['key']) : Resources::findLive($def, $r->params['slug'], $pass !== null);
        if ($row && isset($pass['id']) && (int) $row['id'] !== (int) $pass['id']) $row = Resources::findLive($def, $r->params['slug'], false);
        if (!$row) throw new HttpError(404, 'Not found.');
        $reading = in_array($def['name'], ['articles', 'news'], true) ? Settings::get('article_page') : null;
        $count = $reading ? max(1, min(9, (int) $reading['related'])) : 3;
        $related = Resources::paginate($def, ['live' => true, 'per_page' => $count, 'exclude' => $row['id'], 'category' => $row['category_slug'] ?? null]);
        if (!$related['items'] && !empty($row['category_slug'])) $related = Resources::paginate($def, ['live' => true, 'per_page' => $count, 'exclude' => $row['id']]);
        if ($pass === null && ($share = ShareImage::cuts($row, $def['name']))) $row['share'] = $share;
        $out = ['item' => $row, 'related' => array_map(static fn($x) => Resources::toPublic($def, $x), $related['items'])];
        if ($reading) {
            // The neighbours by date; items of the same day follow the order in which they were added.
            foreach (['prev' => ['<', 'DESC'], 'next' => ['>', 'ASC']] as $side => [$sign, $order]) $out[$side] = DB::one("SELECT id,slug,title FROM {$def['table']} WHERE deleted_at IS NULL AND id<>" . (int) $row['id'] . ' AND ' . Resources::LIVE . " AND (COALESCE(published_at,created_at) $sign ? OR (COALESCE(published_at,created_at)=? AND id $sign ?)) ORDER BY COALESCE(published_at,created_at) $order, id $order LIMIT 1", [$at = $row['published_at'] ?? $row['updated_at'], $at, $row['id']]);
            $out['questions'] = $reading['faq_shared'] ? DB::all("SELECT question,answer FROM faqs WHERE topic='articles' AND deleted_at IS NULL AND " . Resources::LIVE . ' ORDER BY sort,id LIMIT 12') : [];
        }
        if ($def['name'] === 'books' && Settings::get('shop')['reviews']) {
            $all = DB::one("SELECT COUNT(*) n, AVG(rating) average FROM book_reviews WHERE book_id=? AND status='published'", [$row['id']]);
            $out['reviews'] = ['count' => (int) $all['n'], 'average' => $all['n'] ? round((float) $all['average'], 1) : null, 'spread' => (object) array_map('intval', array_column(DB::all("SELECT rating,COUNT(*) AS n FROM book_reviews WHERE book_id=? AND status='published' GROUP BY rating", [$row['id']]), 'n', 'rating')), 'items' => array_map(static fn($x) => ['rating' => (int) $x['rating'], 'verified' => (bool) $x['verified']] + $x, DB::all("SELECT id,name,rating,body,reply,verified,created_at FROM book_reviews WHERE book_id=? AND status='published' ORDER BY id DESC LIMIT 30", [$row['id']]))];
        }
        if ($def['name'] === 'books') $out['testimonials'] = array_map(static fn($t) => ['id' => $t['id'], 'name' => $t['name'], 'designation' => $t['designation'], 'quote' => $t['quote'], 'photo' => $t['photo'], 'source' => $t['source']], Resources::paginate(Resources::get('testimonials'), ['live' => true, 'filters' => ['book_id' => $row['id']], 'per_page' => 20])['items']);
        if ($def['name'] === 'books' && Settings::get('seo')['offer_policy'] && $row['has_print']) $out['delivery'] = self::delivery((float) ($row['sale_price'] ?: $row['price']));
        return $out + ['alts' => self::alts($out)];
    }

    public static function page(Request $r): array
    {
        $slug = trim($r->query('slug', 'home') ?? 'home', '/');
        DesignController::publishDue();
        $page = DB::one("SELECT id,title,slug,status,blocks,draft_blocks,seo,created_at,updated_at FROM pages WHERE slug=? AND kind='page' AND deleted_at IS NULL", [$slug === '' ? 'home' : $slug]);
        $pass = self::pass($r, 'pages');
        $preview = $page && $pass && (int) ($pass['id'] ?? 0) === (int) $page['id'];
        if (!$page || (!$preview && $page['status'] !== 'published')) throw new HttpError(404, 'Not found.');
        $page['blocks'] = DesignController::expand(json_decode($preview && $page['draft_blocks'] ? $page['draft_blocks'] : $page['blocks'], true) ?: [], $preview);
        $page['seo'] = json_decode((string) $page['seo'], true) ?: [];
        unset($page['draft_blocks']);
        return $page + ['alts' => self::alts($page['blocks'], $page['seo'])];
    }

    public static function search(Request $r): array
    {
        $q = trim((string) $r->query('q', ''));
        if (mb_strlen($q) < 2) return ['groups' => [], 'total' => 0];
        $groups = []; $total = 0;
        foreach (['books', 'articles', 'news', 'videos', 'podcasts', 'interviews', 'events', 'activities'] as $name) {
            $def = Resources::get($name);
            $found = Resources::paginate($def, ['live' => true, 'q' => $q, 'per_page' => $r->int('per_type', 6, 1, 20)]);
            if (!$found['total']) continue;
            $total += $found['total'];
            $groups[] = ['type' => $name, 'label' => $def['label'], 'total' => $found['total'], 'items' => array_map(static fn($i) => ['id' => $i['id'], 'title' => $i['title'], 'excerpt' => $i['excerpt'], 'cover' => $i['cover'] ?? null, 'url' => str_replace('{slug}', $i['slug'], $def['path'])], $found['items'])];
        }
        $pages = DB::all("SELECT id,title,slug FROM pages WHERE kind='page' AND status='published' AND deleted_at IS NULL AND slug<>'home' AND title LIKE ? LIMIT 5", [DB::like($q)]);
        if ($pages) { $groups[] = ['type' => 'pages', 'label' => 'Pages', 'total' => count($pages), 'items' => array_map(static fn($p) => ['id' => (int) $p['id'], 'title' => $p['title'], 'excerpt' => null, 'cover' => null, 'url' => '/' . $p['slug']], $pages)]; $total += count($pages); }
        return ['groups' => $groups, 'total' => $total];
    }

    /** Every address that search engines may know, with its name, pictures and video. The sitemap, the page with all links and the guide for AI use it. */
    public static function sitemap(): array
    {
        $urls = []; $lists = []; $newest = [];
        DesignController::publishDue();
        $hidden = static function (array $seo, string $url): bool {
            // A page that names another one as the original does not belong in a sitemap.
            $main = trim((string) ($seo['canonical'] ?? ''));
            return !empty($seo['noindex']) || ($main !== '' && rtrim((string) parse_url($main, PHP_URL_PATH), '/') !== rtrim($url, '/'));
        };
        foreach (DB::all("SELECT title,slug,updated_at,seo,blocks FROM pages WHERE kind='page' AND status='published' AND deleted_at IS NULL ORDER BY id") as $p) {
            $seo = json_decode((string) $p['seo'], true) ?: []; $url = $p['slug'] === 'home' ? '/' : '/' . $p['slug'];
            if ($hidden($seo, $url)) continue;
            $blocks = DesignController::expand(json_decode((string) $p['blocks'], true) ?: []);
            $urls[] = ['url' => $url, 'updated_at' => $p['updated_at'], 'kind' => 'pages', 'title' => $p['title'], 'text' => $seo['description'] ?? '', 'date' => null, 'images' => self::pictures($blocks)];
            if ($shown = self::lists($blocks)) $lists[array_key_last($urls)] = $shown;
        }
        foreach (Resources::all() as $name => $_) {
            $def = Resources::get($name);
            if (!$def['public'] || empty($def['path'])) continue;
            [$where, $params] = Resources::liveWhere($def);
            $day = isset($def['fields']['starts_at']) ? 'starts_at' : 'published_at'; $sort = $def['defaultSort'];
            foreach (DB::all('SELECT t.* FROM ' . DB::ident($def['table']) . ' t WHERE ' . implode(' AND ', $where) . ' ORDER BY t.' . DB::ident(ltrim($sort, '-')) . ($sort[0] === '-' ? ' DESC' : '') . ',t.id DESC', $params) as $row) {
                $url = str_replace('{slug}', $row['slug'], $def['path']);
                if ($hidden(json_decode((string) $row['seo'], true) ?: [], $url)) continue;
                preg_match_all('~<img\b[^>]*\bsrc="(/media/[^"]+)"~i', (string) $row['content'], $inside);
                $newest[$name] = max($newest[$name] ?? '', $row['updated_at']);
                $urls[] = ['url' => $url, 'updated_at' => $row['updated_at'], 'kind' => $name, 'title' => $row['title'], 'text' => (string) $row['excerpt'], 'date' => $name === 'books' ? null : $row[$day], 'images' => self::pictures([$row['cover'], $row['clipping'] ?? null, json_decode((string) ($row['gallery'] ?? ''), true) ?: [], $inside[1]])]
                    + (empty($row['embed_url']) ? [] : ['video' => ['embed_url' => $row['embed_url'], 'cover' => $row['cover'], 'duration' => $row['duration'], 'published_at' => $row['published_at']]]);
            }
        }
        // A page that lists entries changes with them.
        foreach ($lists as $n => $names) $urls[$n]['updated_at'] = max($urls[$n]['updated_at'], ...array_map(static fn($name) => $name === '*' ? max(['', ...$newest]) : $newest[$name] ?? '', $names));
        return $urls;
    }

    /** The kinds of entries the blocks of a page list. @return string[] */
    private static function lists(array $blocks): array
    {
        $found = [];
        foreach ($blocks as $b) {
            $name = match ($b['type'] ?? '') { 'collection' => (string) ($b['props']['resource'] ?? ''), 'books', 'shop' => 'books', 'siteMap' => '*', default => '' };
            $found = [...$found, ...($name === '' ? [] : [$name]), ...self::lists($b['children'] ?? [])];
        }
        return array_values(array_unique($found));
    }

    /** The pictures a page shows, without backgrounds. A gallery block brings the photographs it is set to. @return string[] */
    private static function pictures(array $parts): array
    {
        $found = [];
        $walk = static function (array $x) use (&$walk, &$found): void {
            if (($x['type'] ?? null) === 'gallery' && is_array($p = $x['props'] ?? null)) foreach (Resources::paginate(Resources::get('photos'), ['live' => true, 'per_page' => (int) ($p['limit'] ?? 12) ?: 12, 'featured' => !empty($p['featured']), 'category' => $p['album'] ?? null])['items'] as $photo) $found[$photo['image']] = true;
            foreach ($x as $key => $v) {
                if (is_array($v)) { if ($key !== 'style') $walk($v); }
                elseif (is_string($v) && $key !== 'bg_image' && preg_match('~^/media/\S+\.(webp|jpe?g|png|avif|gif)$~i', $v)) $found[$v] = true;
            }
        };
        $walk($parts);
        return array_keys($found);
    }

    public static function redirects(): array
    {
        Resources::freeAddresses();
        return DB::all('SELECT from_path,to_url,code FROM redirects WHERE active=1');
    }

    public static function notFound(Request $r): array
    {
        RateLimiter::hit('missing:' . Request::ip(), 60, 600);
        $path = $r->str('path');
        if (str_starts_with($path, '/') && mb_strlen($path) < 250 && !preg_match('/\.(php|env|git|sql|bak|zip|asp|aspx|cgi)|wp-/i', $path)) {
            DB::run('INSERT INTO not_found (path,hits,referrer,last_seen) VALUES (?,1,?,NOW()) ON DUPLICATE KEY UPDATE hits=hits+1,last_seen=NOW(),referrer=COALESCE(VALUES(referrer),referrer)', [$path, $r->str('referrer', 500) ?: null]);
        }
        return ['ok' => true];
    }

    public static function redirectHit(Request $r): array
    {
        DB::run('UPDATE redirects SET hits=hits+1 WHERE from_path=?', [$r->str('path')]);
        return ['ok' => true];
    }
}
