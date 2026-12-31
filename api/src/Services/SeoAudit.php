<?php
declare(strict_types=1);

namespace App\Services;

use App\Core\DB;
use App\Core\HttpError;
use App\Core\Settings;

/** Reads the website's own pages the way a search engine does and lists what is wrong with them. */
final class SeoAudit
{
    /** code => [severity, area, what is wrong, why it matters and what to do] */
    public const PROBLEMS = [
        'site_hidden' => ['important', 'technology', 'The whole website is hidden from search engines', 'Search engines are asked to stay away from every page. Switch this off under Files, robots.txt.'],
        'http_error' => ['important', 'technology', 'Pages that do not open', 'Visitors and search engines get an error here. Repair the page or redirect its address.'],
        'broken_link' => ['important', 'technology', 'Links to pages that do not exist', 'Change the link on the page, or redirect the missing address.'],
        'sitemap_error' => ['important', 'technology', 'The sitemap lists addresses search engines cannot use', 'An address in the sitemap has to open directly and may not be hidden.'],
        'title_missing' => ['important', 'content', 'Pages without a title', 'The title is the blue line in Google.'],
        'ld_broken' => ['medium', 'technology', 'Structured data that cannot be read', 'The JSON-LD on the page has a mistake, so search engines ignore it.'],
        'canonical_bad' => ['important', 'technology', 'Canonical address that does not open', 'The page names another address as the real one, but that one does not work.'],
        'sitemap_missing' => ['medium', 'technology', 'Pages missing from the sitemap', 'Search engines find these only through links.'],
        'slow' => ['medium', 'technology', 'Pages the server answers slowly', 'The first byte took longer than 1.5 seconds.'],
        'orphan' => ['medium', 'technology', 'Pages without any link to them', 'Link to them from a page on the same subject.'],
        'title_double' => ['medium', 'content', 'Pages with the same title', 'Search engines cannot tell these pages apart.'],
        'text_missing' => ['medium', 'content', 'Pages without a description', 'Google then picks a sentence from the page by itself.'],
        'h1_missing' => ['medium', 'content', 'Pages without a main heading', 'Every page needs one heading of the first level (h1).'],
        'thin' => ['medium', 'content', 'Pages with very little text', 'A page with only a few sentences is hard to find for anything.'],
        'alt_missing' => ['medium', 'content', 'Pictures without a description', 'The description is read by screen readers and by Google Images.'],
        'image_heavy' => ['medium', 'technology', 'Pictures that are too heavy', 'More than 500 KB for one picture makes the page slow on a phone.'],
        'preview_missing' => ['medium', 'technology', 'Large pictures are not allowed in Google', 'Without max-image-preview:large in the robots line, Google shows small pictures only and no large card in Discover.'],
        'article_ld' => ['medium', 'technology', 'Articles without author, date or picture in the structured data', 'Google reads from it who wrote the text, when, and which picture belongs to it.'],
        'feed_missing' => ['medium', 'technology', 'The feed does not work', 'Feed readers, and people who follow the website in Discover, learn of new texts from /feed.xml.'],
        'share_small' => ['medium', 'content', 'Share pictures under 1,200 pixels', 'Google Discover shows a large picture only from 1,200 pixels in width.'],
        'share_missing' => ['small', 'content', 'Pages without a share picture', 'A link sent by WhatsApp or shown in Discover then has no picture.'],
        'share_size' => ['small', 'technology', 'Share pictures without their size', 'With og:image:width and og:image:height the picture is shown at once, also the first time a link is shared.'],
        'heading_skip' => ['small', 'content', 'Headings that skip a level', 'After a heading of the second level (h2) comes the third (h3), not the fourth. Screen readers use this order.'],
        'ld_reference' => ['small', 'technology', 'Structured data that points to nothing', 'An @id names an entry that stands neither on this page nor on another one.'],
        'ld_more' => ['small', 'technology', 'Structured data that could say more', 'Google recommends these details. Add what is known, and leave out what does not exist.'],
        'ld_incomplete' => ['small', 'technology', 'Structured data with missing details', 'Without these details Google does not show the richer result.'],
        'link_redirect' => ['small', 'technology', 'Links that take a detour', 'The link goes to an old address that redirects. Link to the new one.'],
        'canonical_other' => ['small', 'technology', 'Pages that name another address as the real one', 'Fine if you set this on purpose. This page will not appear in Google itself.'],
        'canonical_missing' => ['small', 'technology', 'Pages without a canonical address', 'It tells search engines which address of a page counts.'],
        'deep' => ['small', 'technology', 'Pages more than three clicks from the home page', 'Pages far from the home page are visited less often.'],
        'title_long' => ['small', 'content', 'Titles that are too long', 'Google cuts titles after about 60 characters.'],
        'title_short' => ['small', 'content', 'Titles that are very short', 'Say in the title what the page is about.'],
        'text_long' => ['small', 'content', 'Descriptions that are too long', 'Google cuts descriptions after about 160 characters.'],
        'text_short' => ['small', 'content', 'Descriptions that are very short', 'Use the space: 70 to 160 characters work best.'],
        'text_double' => ['small', 'content', 'Pages with the same description', 'Write one description for each page.'],
        'h1_many' => ['small', 'content', 'Pages with several main headings', 'One h1 is enough; use smaller headings below it.'],
        'noindex' => ['small', 'technology', 'Pages hidden from search engines', 'Fine if you hid them on purpose.'],
    ];
    private const WEIGHT = ['important' => 24, 'medium' => 11, 'small' => 4];
    /** Pages made for a visitor's own session. */
    private const PRIVATE = '#^/(admin|api|internal|media|fonts|_next|cart|checkout|order|donate/thank-you|search|unsubscribe|track-order|maintenance)(/|\?|$)#';

    /* ---------- Running ---------- */

    public static function start(string $origin = 'screen'): int
    {
        DB::run("UPDATE seo_audits SET status='stopped', finished_at=NOW(), note='A new check was started.' WHERE status='running'");
        $max = (int) Settings::get('seo_tools')['audit_pages'];
        $id = DB::insert('seo_audits', ['origin' => $origin, 'max_pages' => $max, 'started_at' => date('Y-m-d H:i:s'), 'touched_at' => date('Y-m-d H:i:s')]);
        self::queue($id, ['/'], null, $max);
        self::queue($id, SeoPages::open(), null, $max);
        return $id;
    }

    public static function running(): ?array
    {
        return DB::one("SELECT * FROM seo_audits WHERE status='running' ORDER BY id DESC LIMIT 1");
    }

    /** Reads pages for about this many seconds. Several calls after each other finish the check; two at once do no harm. */
    public static function work(int $id, int $seconds, int $together = 3): void
    {
        if (!DB::val("SELECT GET_LOCK(CONCAT('mj_seo_',DATABASE()),0)")) return;
        try {
            $until = microtime(true) + $seconds;
            $run = DB::one("SELECT * FROM seo_audits WHERE id=? AND status='running'", [$id]);
            if (!$run) return;
            if (!DB::val('SELECT 1 FROM seo_audit_pages WHERE audit_id=? AND in_sitemap=1 LIMIT 1', [$id]) && !$run['note']) self::readSitemap($id, (int) $run['max_pages']);
            do {
                $next = DB::all("SELECT id,path FROM seo_audit_pages WHERE audit_id=? AND state='waiting' ORDER BY id LIMIT " . max(1, $together), [$id]);
                if (!$next) { self::finish($id); return; }
                $got = Fetch::pages(array_column($next, 'path'), 25);
                foreach ($next as $row) self::store($id, (int) $row['id'], $row['path'], $got[$row['path']], (int) $run['max_pages']);
                DB::run("UPDATE seo_audits SET touched_at=NOW(), pages=(SELECT COUNT(*) FROM seo_audit_pages WHERE audit_id=? AND state='done') WHERE id=?", [$id, $id]);
            } while (microtime(true) < $until && DB::val('SELECT status FROM seo_audits WHERE id=?', [$id]) === 'running');
        } finally { DB::val("SELECT RELEASE_LOCK(CONCAT('mj_seo_',DATABASE()))"); }
    }

    /**
     * One step for the open screen. PHP's own test server answers one request at a time, and the website asks it for
     * its texts, so there the reading happens in a program of its own; a real web server does it right here.
     */
    public static function step(): void
    {
        $run = self::running();
        if (!$run) return;
        if (PHP_SAPI !== 'cli-server') { @set_time_limit(60); self::work((int) $run['id'], 6); return; }
        if (!DB::val("SELECT IS_FREE_LOCK(CONCAT('mj_seo_',DATABASE()))")) return;
        $file = API_ROOT . '/bin/seo.php';
        if (PHP_OS_FAMILY === 'Windows') pclose(popen('start /B "" "' . PHP_BINARY . '" "' . $file . '" > NUL 2>&1', 'r'));
        else exec(escapeshellarg(PHP_BINARY) . ' ' . escapeshellarg($file) . ' > /dev/null 2>&1 &');
    }

    private static function readSitemap(int $id, int $max): void
    {
        $r = Fetch::pages(['/sitemap.xml'], 25)['/sitemap.xml'];
        $paths = [];
        if ($r['status'] === 200 && preg_match_all('#<loc>(.*?)</loc>#s', $r['body'], $m)) foreach ($m[1] as $url) { $p = Fetch::own(html_entity_decode($url, ENT_QUOTES | ENT_XML1, 'UTF-8')); if ($p !== null) $paths[] = $p; }
        if (!$paths) { DB::update('seo_audits', ['note' => $r['status'] === 200 ? 'The sitemap is empty.' : 'The sitemap did not open.'], $id); return; }
        self::queue($id, $paths, null, $max);
        foreach (array_chunk(array_map('md5', $paths), 200) as $part) DB::run('UPDATE seo_audit_pages SET in_sitemap=1 WHERE audit_id=? AND hash IN (' . implode(',', array_fill(0, count($part), '?')) . ')', [$id, ...$part]);
    }

    private static function skipped(string $path): bool
    {
        if (preg_match(self::PRIVATE, $path) || preg_match('/\.(jpe?g|png|gif|webp|avif|svg|ico|pdf|epub|mp3|mp4|zip|xml|txt|webmanifest|css|js)(\?|$)/i', $path)) return true;
        static $rules = null;
        $rules ??= array_filter(array_map('trim', preg_split('/[\r\n,]+/', (string) Settings::get('seo_tools')['audit_skip'])));
        foreach ($rules as $rule) if ($rule === $path || (str_ends_with($rule, '*') && str_starts_with($path, substr($rule, 0, -1)))) return true;
        return false;
    }

    private static function queue(int $id, array $paths, ?string $from, int $max): void
    {
        $room = $max - (int) DB::val('SELECT COUNT(*) FROM seo_audit_pages WHERE audit_id=?', [$id]);
        foreach (array_unique($paths) as $path) {
            if ($room <= 0) return;
            if (self::skipped($path)) continue;
            $room -= DB::run('INSERT IGNORE INTO seo_audit_pages (audit_id,hash,path,found_on) VALUES (?,?,?,?)', [$id, md5($path), mb_substr($path, 0, 700), $from])->rowCount();
        }
    }

    private static function store(int $id, int $row, string $path, array $r, int $max): void
    {
        $data = ['state' => 'done', 'status' => $r['status'], 'ms' => $r['ms'], 'bytes' => $r['bytes'], 'location' => null, 'details' => null];
        if ($r['status'] >= 300 && $r['status'] < 400 && $r['location']) {
            $to = Fetch::own($r['location'], $path);
            $data['location'] = mb_substr($to ?? $r['location'], 0, 700);
            if ($to !== null) self::queue($id, [$to], $path, $max);
        } elseif ($r['status'] === 200 && str_contains($r['type'], 'html')) {
            $p = self::parse($r['body'], $path);
            self::queue($id, array_values(array_filter(array_column($p['links'], 0), static fn($to) => SeoPages::exists($to) || !str_contains($to, '?') || preg_match('/\.[a-z0-9]{2,5}\?/i', $to))), $path, $max);
            $cut = static fn(?string $s, int $n) => $s === null ? null : mb_substr($s, 0, $n);
            $data = ['title' => $cut($p['title'], 500), 'description' => $cut($p['description'], 1000), 'h1' => $cut($p['h1'], 500), 'h1_count' => min(999, $p['h1_count']), 'words' => $p['words'], 'noindex' => (int) ($p['noindex'] || str_contains($r['robots'], 'noindex')), 'canonical' => $cut($p['canonical'], 700),
                'details' => json_encode(['links' => $p['links'], 'out' => $p['out'], 'noalt' => $p['noalt'], 'heavy' => $p['heavy'], 'ld' => $p['ld'], 'preview' => $p['preview'], 'share' => $p['share'], 'skips' => $p['skips'], 'feed' => $p['feed']], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE)] + $data;
        }
        DB::update('seo_audit_pages', $data, $row);
    }

    /* ---------- Reading one page ---------- */

    public static function parse(string $html, string $path): array
    {
        $doc = new \DOMDocument(); $before = libxml_use_internal_errors(true);
        $doc->loadHTML('<?xml encoding="utf-8"?>' . ($html ?: '<html></html>'), LIBXML_NONET | LIBXML_COMPACT | LIBXML_BIGLINES);
        libxml_clear_errors(); libxml_use_internal_errors($before);
        $x = new \DOMXPath($doc);
        $tidy = static fn(?string $s) => $s === null ? null : trim((string) preg_replace('/\s+/u', ' ', $s));
        $attr = static fn(string $q) => ($n = $x->query($q)->item(0)) ? $tidy($n->nodeValue) : null;
        $title = $x->query('//title[not(ancestor::svg)]')->item(0);
        $h1 = $x->query('//h1');
        $robots = strtolower((string) $attr('//meta[translate(@name,"ROBTS","robts")="robots"]/@content'));
        $ld = ['types' => [], 'broken' => [], 'missing' => [], 'recommended' => [], 'article' => null, 'ids' => [], 'refs' => []];
        foreach ($x->query('//script[@type="application/ld+json"]') as $s) { $one = self::ld((string) $s->textContent) + self::graph((string) $s->textContent, $path); $ld['article'] = $one['article'] ?? $ld['article']; foreach ($ld as $k => $v) if (is_array($v) && $k !== 'article') $ld[$k] = array_values(array_unique([...$v, ...$one[$k]])); }
        $ld['refs'] = array_values(array_diff($ld['refs'], $ld['ids']));
        preg_match('/max-image-preview\s*:\s*(\w+)/', $robots . ',' . strtolower((string) $attr('//meta[translate(@name,"GOLEBT","golebt")="googlebot"]/@content')), $preview);

        // The picture shown when a link is shared: its real size when it is one of ours, otherwise what the page says.
        $share = null;
        if ($src = $attr('//meta[@property="og:image" or @property="og:image:url"]/@content')) {
            $said = [(int) $attr('//meta[@property="og:image:width"]/@content'), (int) $attr('//meta[@property="og:image:height"]/@content')]; $own = Fetch::own($src) ?? '';
            $real = str_starts_with($own, '/media/') && !str_contains($own, '..') && is_file($disk = PUBLIC_ROOT . $own) ? @getimagesize($disk) : null;
            $share = ['url' => $own ?: $src, 'width' => $real[0] ?? $said[0], 'height' => $real[1] ?? $said[1], 'said' => $said[0] > 0 && $said[1] > 0];
        }
        $skips = []; $level = 0;
        foreach ($x->query('//*[self::h1 or self::h2 or self::h3 or self::h4 or self::h5 or self::h6][not(ancestor::svg) and not(ancestor::template)]') as $h) {
            $n = (int) $h->nodeName[1];
            if ($level && $n > $level + 1) $skips[] = "h$n after h$level: " . mb_substr((string) $tidy($h->textContent), 0, 80);
            $level = $n;
        }

        $links = []; $out = 0;
        foreach ($x->query('//a[@href]') as $a) {
            $href = trim($a->getAttribute('href')); $to = Fetch::own($href, $path);
            // A file such as calendar.ics?type=activities is another one without its question.
            if ($to !== null && preg_match('/\.[a-z0-9]{2,5}$/i', $to) && ($ask = parse_url($href, PHP_URL_QUERY))) $to .= "?$ask";
            if ($to === null) { if (preg_match('#^https?://#i', $href)) $out++; continue; }
            $links[$to] ??= [$to, mb_substr((string) $tidy($a->textContent), 0, 80), $x->query('ancestor::main', $a)->length > 0 ? 1 : 0];
            if ($x->query('ancestor::main', $a)->length > 0) $links[$to][2] = 1;
        }
        $noalt = []; $heavy = [];
        foreach ($x->query('//img[@src]') as $img) {
            $src = trim($img->getAttribute('src'));
            if ($src === '' || str_starts_with($src, 'data:')) continue;
            if (!$img->hasAttribute('alt')) $noalt[] = $src;
            // What a phone would load: the 800 pixel copy when there are several sizes.
            $file = preg_match('#(/media/\S+-800\.webp)#', $img->getAttribute('srcset'), $m) ? $m[1] : (Fetch::own($src) ?? '');
            if (str_starts_with($file, '/media/') && !str_contains($file, '..') && is_file($disk = PUBLIC_ROOT . $file) && ($kb = (int) round(filesize($disk) / 1024)) > 500) $heavy[] = [$file, $kb];
        }
        foreach (iterator_to_array($x->query('//script|//style|//noscript|//template|//svg|//nav')) as $n) $n->parentNode?->removeChild($n);
        $main = $x->query('//main')->item(0) ?? $x->query('//body')->item(0);
        $text = '';
        if ($main) foreach ($x->query('.//text()', $main) as $t) $text .= ' ' . $t->nodeValue;
        return ['title' => $title ? $tidy($title->textContent) : null, 'description' => $attr('//meta[translate(@name,"DESCRIPTON","descripton")="description"]/@content'), 'h1' => $h1->length ? $tidy($h1->item(0)->textContent) : null, 'h1_count' => $h1->length,
            'words' => count(preg_split('/\s+/u', $text, -1, PREG_SPLIT_NO_EMPTY) ?: []), 'noindex' => str_contains($robots, 'noindex') || $robots === 'none', 'canonical' => $attr('//link[@rel="canonical"]/@href'), 'links' => array_values($links), 'out' => $out, 'noalt' => array_slice(array_values(array_unique($noalt)), 0, 40), 'heavy' => array_slice(array_values(array_unique($heavy, SORT_REGULAR)), 0, 40), 'ld' => $ld,
            'preview' => $preview[1] ?? '', 'share' => $share, 'skips' => array_slice($skips, 0, 10), 'feed' => $x->query('//link[@rel="alternate" and (@type="application/rss+xml" or @type="application/atom+xml")]')->length > 0];
    }

    /**
     * What Google asks for before it shows the richer result, and what it recommends on top. "a|b" means one of them is
     * enough. For kinds Google has no result for (Book, Person, WebPage) it is what makes them understood.
     */
    private const LD = [
        'Article' => [['headline', 'image', 'datePublished', 'author'], ['dateModified']], 'NewsArticle' => [['headline', 'image', 'datePublished'], ['author', 'dateModified']], 'BlogPosting' => [['headline', 'image', 'datePublished', 'author'], ['dateModified']],
        'Product' => [['name', 'image', 'offers|review|aggregateRating'], ['description', 'brand', 'sku|isbn|gtin|gtin13|mpn']], 'Book' => [['name', 'author'], ['url', 'image', 'inLanguage', 'publisher', 'isbn']], 'Offer' => [['price', 'priceCurrency'], ['availability', 'hasMerchantReturnPolicy', 'shippingDetails']],
        'MerchantReturnPolicy' => [['applicableCountry', 'returnPolicyCategory'], []], 'OfferShippingDetails' => [['deliveryTime', 'shippingDestination', 'shippingRate'], []],
        'Event' => [['name', 'startDate', 'location'], ['endDate', 'eventStatus', 'image', 'description', 'organizer']], 'VideoObject' => [['name', 'thumbnailUrl', 'uploadDate'], ['description', 'contentUrl|embedUrl', 'duration']], 'ImageObject' => [['contentUrl|url'], ['width', 'height']],
        'ProfilePage' => [['mainEntity'], ['dateCreated', 'dateModified']], 'Person' => [['name'], ['url', 'image', 'description', 'sameAs']], 'Organization' => [['name'], ['url', 'logo']],
        'WebSite' => [['name', 'url'], ['inLanguage', 'publisher|author']], 'WebPage' => [['name'], ['url', 'description', 'inLanguage']], 'BreadcrumbList' => [['itemListElement'], []], 'FAQPage' => [['mainEntity'], []], 'Question' => [['name', 'acceptedAnswer'], []],
        'PodcastEpisode' => [['name', 'url'], ['datePublished', 'associatedMedia']], 'AggregateRating' => [['ratingValue', 'reviewCount|ratingCount'], []], 'Review' => [['author', 'reviewRating'], []],
    ];
    /** Kinds of one another: a CollectionPage is asked for the same as a WebPage. */
    private const LIKE = ['AboutPage' => 'WebPage', 'ContactPage' => 'WebPage', 'CollectionPage' => 'WebPage', 'ItemPage' => 'WebPage', 'OpinionNewsArticle' => 'NewsArticle', 'AnalysisNewsArticle' => 'NewsArticle', 'ReportageNewsArticle' => 'NewsArticle', 'ReviewNewsArticle' => 'NewsArticle', 'TechArticle' => 'Article', 'ScholarlyArticle' => 'Article', 'EducationEvent' => 'Event', 'LiteraryEvent' => 'Event', 'SocialEvent' => 'Event', 'NewsMediaOrganization' => 'Organization'];

    /** Every entry of structured data, with whether it stands inside another one. */
    private static function entries(array $data, callable $see): void
    {
        $walk = static function (array $node, bool $inner) use (&$walk, $see): void {
            if (array_is_list($node)) { foreach ($node as $n) if (is_array($n)) $walk($n, $inner); return; }
            // A short reference to something described elsewhere needs no details of its own.
            $see($node, array_values(array_filter((array) ($node['@type'] ?? []), 'is_string')), $inner, isset($node['@id']) && count(array_diff(array_keys($node), ['@id', '@type', '@context'])) === 0);
            foreach ($node as $key => $n) if (is_array($n)) $walk($n, $inner || $key !== '@graph');
        };
        $walk($data, false);
    }

    private static function lacks(array $node, array $wanted): array
    {
        return array_map(static fn($w) => str_replace('|', ' or ', $w), array_values(array_filter($wanted, static fn($w) => !array_filter(explode('|', $w), static fn($k) => !in_array($node[$k] ?? null, [null, '', []], true)))));
    }

    /** "missing" and "recommended" name the kind first, such as "Article: dateModified". @return array{types:string[],broken:string[],missing:string[],recommended:string[]} */
    public static function ld(string $json): array
    {
        $out = ['types' => [], 'broken' => [], 'missing' => [], 'recommended' => []];
        $data = json_decode($json, true);
        if (!is_array($data)) { $out['broken'][] = json_last_error() === JSON_ERROR_NONE ? 'It is not an object.' : json_last_error_msg(); return $out; }
        self::entries($data, static function (array $node, array $types, bool $inner, bool $pointer) use (&$out): void {
            foreach ($types as $type) {
                if (!$inner) $out['types'][] = $type;
                if ($pointer) continue;
                [$must, $may] = self::LD[self::LIKE[$type] ?? $type] ?? [[], []];
                foreach (self::lacks($node, $must) as $k) $out['missing'][] = "$type: $k";
                // Somebody named inside another entry, such as a publisher, is described well enough by the name.
                if (!$inner || $type === 'Offer') foreach (self::lacks($node, $may) as $k) $out['recommended'][] = "$type: $k";
            }
        });
        return array_map(static fn($l) => array_values(array_unique($l)), $out);
    }

    /** Which entries a block describes, which it only points to, and what its article leaves out. @return array{ids:string[],refs:string[],article:?string[]} */
    private static function graph(string $json, string $path): array
    {
        $out = ['ids' => [], 'refs' => [], 'article' => null]; $data = json_decode($json, true);
        if (is_array($data)) self::entries($data, static function (array $node, array $types, bool $inner, bool $pointer) use (&$out, $path): void {
            if (is_string($id = $node['@id'] ?? null) && $id !== '') $out[$pointer ? 'refs' : 'ids'][] = $id[0] === '#' ? Fetch::web() . Fetch::encode($path) . $id : ($id[0] === '/' ? Fetch::web() . $id : $id);
            if (!$inner && !$pointer && array_filter($types, static fn($t) => in_array(self::LIKE[$t] ?? $t, ['Article', 'NewsArticle', 'BlogPosting'], true))) $out['article'] = self::lacks($node, ['author', 'datePublished', 'image']);
        });
        return $out;
    }

    /* ---------- Judging ---------- */

    private static function finish(int $id): void
    {
        $rows = array_column(DB::all('SELECT * FROM seo_audit_pages WHERE audit_id=?', [$id]), null, 'path');
        $links = array_map(static fn($r) => (json_decode((string) $r['details'], true) ?: [])['links'] ?? [], $rows);
        // Clicks from the home page, following the links.
        $depth = ['/' => 0]; $line = ['/'];
        while ($line) {
            $at = array_shift($line);
            $next = array_column($links[$at] ?? [], 0);
            if (!empty($rows[$at]['location'])) $next[] = $rows[$at]['location'];
            foreach ($next as $to) if (isset($rows[$to]) && !isset($depth[$to])) { $depth[$to] = $depth[$at] + (empty($rows[$at]['location']) ? 1 : 0); $line[] = $to; }
        }
        $in = [];
        foreach ($links as $from => $list) foreach ($list as [$to]) if ($to !== $from) $in[$to] = ($in[$to] ?? 0) + 1;

        $found = []; $seo = Settings::get('seo');
        $add = static function (string $code, string $path, string $detail = '') use (&$found) { $found[] = [$code, $path, mb_substr($detail, 0, 1000)]; };
        if (!$seo['indexing']) $add('site_hidden', '/');
        $good = array_filter($rows, static fn($r) => (int) $r['status'] === 200 && $r['details'] !== null);
        $count = static fn(string $column) => array_count_values(array_filter(array_map(static fn($r) => $r['noindex'] || $r['canonical'] && Fetch::own($r['canonical']) !== $r['path'] ? '' : mb_strtolower((string) $r[$column]), $good)));
        $titles = $count('title'); $texts = $count('description');
        $kinds = SeoPages::byPath(); $known = []; $often = [];
        foreach ($good as $r) { $ld = json_decode((string) $r['details'], true)['ld'] ?? []; foreach ($ld['ids'] ?? [] as $x) $known[$x] = true; foreach ($ld['recommended'] ?? [] as $x) $often[$x] = ($often[$x] ?? 0) + 1; }
        // What is missing nearly everywhere stands in a part that every page has. It is one thing to do, not forty.
        $everywhere = count($good) > 5 ? array_keys(array_filter($often, static fn($n) => $n > 0.8 * count($good))) : [];
        if ($everywhere) $add('ld_more', '/', 'On every page: ' . implode(', ', $everywhere));
        $feed = Fetch::pages(['/feed.xml'], 25)['/feed.xml'];
        if ($feed['status'] !== 200 || !preg_match('/<(rss|feed)[\s>]/', $feed['body'])) $add('feed_missing', '/feed.xml', $feed['status'] === 200 ? 'This is not a feed.' : ($feed['status'] === 0 ? 'No answer within 25 seconds' : "Answer {$feed['status']}"));
        elseif (!preg_match('/<(item|entry)[\s>]/', $feed['body']) && array_filter($kinds, static fn($k) => $k['type'] === 'articles')) $add('feed_missing', '/feed.xml', 'There are articles, but the feed is empty.');
        elseif (isset($good['/']) && !(json_decode((string) $good['/']['details'], true)['feed'] ?? true)) $add('feed_missing', '/', 'The home page does not name the feed in its head.');
        foreach ($rows as $path => $r) {
            $status = (int) $r['status']; $d = json_decode((string) $r['details'], true) ?: [];
            if ($status === 0 || $status >= 400) $add('http_error', $path, $status === 0 ? 'No answer within 25 seconds' : "Answer $status" . ($r['found_on'] ? ", found on {$r['found_on']}" : ''));
            if ($r['in_sitemap'] && ($status !== 200 || $r['noindex'])) $add('sitemap_error', $path, $status !== 200 ? "Answer $status" : 'Hidden from search engines');
            if ($status !== 200 || $r['details'] === null) continue;
            $paged = str_contains($path, '?'); $shown = !$r['noindex'];
            if ((int) $r['ms'] > 1500) $add('slow', $path, number_format($r['ms'] / 1000, 1) . ' seconds');
            foreach ($d['links'] ?? [] as [$to, $text]) {
                $t = $rows[$to] ?? null;
                if ($t && ((int) $t['status'] >= 400)) $add('broken_link', $path, $to . ($text !== '' ? "  “{$text}”" : ''));
                elseif (!$t && (str_starts_with($to, '/media/') || str_starts_with($to, '/fonts/')) && !SeoPages::exists(strtok($to, '?'))) $add('broken_link', $path, $to . ($text !== '' ? "  “{$text}”" : ''));
                elseif ($t && $t['location']) $add('link_redirect', $path, "$to → {$t['location']}");
            }
            foreach ($d['ld']['broken'] ?? [] as $say) $add('ld_broken', $path, $say);
            $story = in_array($kinds[$path]['type'] ?? '', ['articles', 'news'], true);
            // Author, date and picture of an article have a line of their own further down.
            if ($less = array_filter($d['ld']['missing'] ?? [], static fn($m) => !$story || !preg_match('/^(\w*Article|BlogPosting): (author|datePublished|image)$/', $m))) $add('ld_incomplete', $path, implode(', ', $less));
            if (!empty($d['noalt'])) $add('alt_missing', $path, implode("\n", $d['noalt']));
            foreach ($d['heavy'] ?? [] as [$src, $kb]) $add('image_heavy', $path, "$src  $kb KB");
            if ($r['noindex']) { if (isset($kinds[$path]) && $seo['indexing']) $add('noindex', $path); }
            else {
                if (!$r['canonical']) $add('canonical_missing', $path);
                else {
                    $to = Fetch::own($r['canonical']);
                    if ($to !== $path) { $t = $to === null ? null : ($rows[$to] ?? null); $t && (int) $t['status'] !== 200 ? $add('canonical_bad', $path, $to) : $add('canonical_other', $path, $to ?? $r['canonical']); $shown = false; }
                }
            }
            if ($r['title'] === null || $r['title'] === '') $add('title_missing', $path);
            $dead = array_filter($d['ld']['refs'] ?? [], static fn($x) => !isset($known[$x]));
            if ($dead) $add('ld_reference', $path, implode("\n", $dead));
            if (!$shown || $paged) continue;
            if (($d['preview'] ?? 'large') !== 'large') $add('preview_missing', $path, $d['preview'] ? "max-image-preview:{$d['preview']}" : '');
            if (array_key_exists('share', $d)) {
                $pic = $d['share'];
                if (!$pic) $add('share_missing', $path);
                else {
                    if ($pic['width'] > 0 && ($pic['width'] < ShareImage::WIDTH || $pic['width'] * $pic['height'] <= ShareImage::PIXELS)) $add('share_small', $path, "{$pic['width']} × {$pic['height']} pixels: {$pic['url']}");
                    if (!$pic['said']) $add('share_size', $path);
                }
            }
            if (!empty($d['skips'])) $add('heading_skip', $path, implode("\n", $d['skips']));
            if ($less = array_diff($d['ld']['recommended'] ?? [], $everywhere)) $add('ld_more', $path, implode(', ', $less));
            if ($story && array_key_exists('article', $d['ld'] ?? []) && $d['ld']['article'] !== []) $add('article_ld', $path, $d['ld']['article'] === null ? 'No entry of the kind Article or NewsArticle' : 'Missing: ' . implode(', ', $d['ld']['article']));
            if (!$r['in_sitemap'] && !in_array($kinds[$path]['type'] ?? '', (array) ($seo['sitemap_skip'] ?: []), true)) $add('sitemap_missing', $path);
            if ($path !== '/' && !isset($depth[$path])) $add('orphan', $path, empty($in[$path]) ? '' : 'Only linked from pages nobody can reach');
            elseif (($depth[$path] ?? 0) > 3) $add('deep', $path, "{$depth[$path]} clicks");
            $n = SeoPages::wide((string) $r['title']);
            if ($n > 65) $add('title_long', $path, "$n letters: {$r['title']}"); elseif ($n > 0 && $n < 10) $add('title_short', $path, (string) $r['title']);
            if ($n && $titles[mb_strtolower($r['title'])] > 1) $add('title_double', $path, (string) $r['title']);
            $n = SeoPages::wide((string) $r['description']);
            if ($n === 0) $add('text_missing', $path); elseif ($n > 170) $add('text_long', $path, "$n letters"); elseif ($n < 50) $add('text_short', $path, (string) $r['description']);
            if ($n && $texts[mb_strtolower($r['description'])] > 1) $add('text_double', $path, (string) $r['description']);
            if (!$r['h1_count']) $add('h1_missing', $path); elseif ($r['h1_count'] > 1) $add('h1_many', $path, "{$r['h1_count']} headings");
            if ($r['words'] < (['articles' => 80, 'news' => 80, 'pages' => 40][$kinds[$path]['type'] ?? ''] ?? 0)) $add('thin', $path, "{$r['words']} words");
        }

        $total = max(1, count($good)); $lost = ['technology' => 0.0, 'content' => 0.0]; $many = ['important' => 0, 'medium' => 0, 'small' => 0]; $by = [];
        foreach ($found as [$code, $path]) { $by[$code][$path] = 1; $many[self::PROBLEMS[$code][0]]++; }
        foreach ($by as $code => $paths) { [$severity, $area] = self::PROBLEMS[$code]; if ($code === 'site_hidden') $lost[$area] += 70; else $lost[$area] += self::WEIGHT[$severity] * (0.25 + 0.75 * min(1, count($paths) / $total)); }
        $score = array_map(static fn($l) => (int) round(max(0, 100 - $l)), $lost);
        $home = $rows['/'] ?? null;
        DB::tx(static function () use ($id, $rows, $depth, $in, $found, $score, $many, $good, $home) {
            DB::run('DELETE FROM seo_audit_problems WHERE audit_id=?', [$id]);
            foreach (array_chunk($found, 200) as $part) { $args = []; foreach ($part as [$code, $path, $detail]) array_push($args, $id, $code, self::PROBLEMS[$code][0], $path, $detail ?: null); DB::run('INSERT INTO seo_audit_problems (audit_id,code,severity,path,detail) VALUES ' . implode(',', array_fill(0, count($part), '(?,?,?,?,?)')), $args); }
            foreach ($rows as $path => $r) DB::run('UPDATE seo_audit_pages SET depth=?, links_in=? WHERE id=?', [isset($depth[$path]) ? min(250, $depth[$path]) : null, min(60000, $in[$path] ?? 0), $r['id']]);
            $open = count(array_filter($good, static fn($r) => !$r['noindex']));
            $worked = $home && (int) $home['status'] === 200;
            DB::update('seo_audits', ['status' => 'done', 'pages' => count(array_filter($rows, static fn($r) => (int) $r['status'] !== 200 || $r['details'] !== null)), 'score' => $worked ? (int) round(array_sum($score) / 2) : null, 'technology' => $worked ? $score['technology'] : null, 'content' => $worked ? $score['content'] : null, 'searchable' => $open, 'hidden' => count($good) - $open, 'finished_at' => date('Y-m-d H:i:s'), 'touched_at' => date('Y-m-d H:i:s')] + $many + ($worked ? [] : ['note' => 'The home page did not open, so there is no score.']), $id);
            // The details of older checks are not needed any more; their scores stay as the history.
            DB::run('DELETE FROM seo_audit_pages WHERE audit_id<>?', [$id]); DB::run('DELETE FROM seo_audit_problems WHERE audit_id<>?', [$id]);
            DB::run("DELETE FROM seo_audits WHERE id<>? AND (status<>'done' OR id < (SELECT id FROM (SELECT id FROM seo_audits WHERE status='done' ORDER BY id DESC LIMIT 1 OFFSET 59) old))", [$id]);
        });
    }

    /* ---------- For the screens ---------- */

    public static function latest(): ?array
    {
        $x = SeoStore::ready() ? DB::one("SELECT * FROM seo_audits WHERE status='done' ORDER BY id DESC LIMIT 1") : null;
        return $x ? self::numbers($x) : null;
    }

    private static function numbers(array $x): array
    {
        foreach (['id', 'max_pages', 'pages', 'score', 'technology', 'content', 'important', 'medium', 'small', 'searchable', 'hidden'] as $k) if ($x[$k] !== null) $x[$k] = (int) $x[$k];
        return $x;
    }

    /** @return list<array{code:string,severity:string,area:string,title:string,help:string,places:int,pages:int}> worst first */
    public static function problems(int $id): array
    {
        $out = [];
        foreach (DB::all('SELECT code, COUNT(*) places, COUNT(DISTINCT path) pages FROM seo_audit_problems WHERE audit_id=? GROUP BY code', [$id]) as $x) {
            [$severity, $area, $title, $help] = self::PROBLEMS[$x['code']] ?? ['small', 'technology', $x['code'], ''];
            $out[] = ['code' => $x['code'], 'severity' => $severity, 'area' => $area, 'title' => $title, 'help' => $help, 'places' => (int) $x['places'], 'pages' => (int) $x['pages']];
        }
        usort($out, static fn($a, $b) => [self::WEIGHT[$b['severity']], $b['pages']] <=> [self::WEIGHT[$a['severity']], $a['pages']]);
        return $out;
    }

    public static function state(): array
    {
        $run = self::running(); $last = self::latest();
        $progress = null;
        if ($run) { $n = DB::one("SELECT COUNT(*) total, SUM(state='done') done FROM seo_audit_pages WHERE audit_id=?", [$run['id']]); $progress = ['id' => (int) $run['id'], 'done' => (int) $n['done'], 'total' => (int) $n['total'], 'started_at' => $run['started_at'], 'now' => DB::val("SELECT path FROM seo_audit_pages WHERE audit_id=? AND state='waiting' ORDER BY id LIMIT 1", [$run['id']])]; }
        $history = array_map(self::numbers(...), DB::all("SELECT * FROM seo_audits WHERE status='done' AND score IS NOT NULL ORDER BY id DESC LIMIT 30"));
        $tools = Settings::get('seo_tools');
        return ['running' => $progress, 'last' => $last, 'problems' => $last ? self::problems($last['id']) : [], 'history' => array_reverse(array_map(static fn($x) => ['id' => $x['id'], 'at' => $x['finished_at'], 'score' => $x['score'], 'pages' => $x['pages'], 'problems' => $x['important'] + $x['medium'] + $x['small']], $history)), 'options' => ['audit_pages' => (int) $tools['audit_pages'], 'audit_every' => $tools['audit_every'], 'audit_skip' => $tools['audit_skip']]];
    }

    public static function places(string $code): array
    {
        $last = self::latest() ?? throw new HttpError(404, 'There is no finished check yet.');
        return array_map(static fn($x) => ['path' => $x['path'], 'title' => SeoPages::name($x['path']), 'detail' => $x['detail'], 'edit' => SeoPages::edit($x['path'])], DB::all('SELECT path,detail FROM seo_audit_problems WHERE audit_id=? AND code=? ORDER BY id LIMIT 500', [$last['id'], $code]));
    }

    public static function pages(string $q, string $kind, int $page): array
    {
        $last = self::latest() ?? throw new HttpError(404, 'There is no finished check yet.');
        $where = 'audit_id=?'; $args = [$last['id']];
        if ($q !== '') { $where .= ' AND (path LIKE ? OR title LIKE ?)'; array_push($args, DB::like($q), DB::like($q)); }
        $where .= ['error' => ' AND (status=0 OR status>=400)', 'redirect' => ' AND status BETWEEN 300 AND 399', 'hidden' => ' AND noindex=1', 'slow' => ' AND ms>1500', 'far' => ' AND depth>3', 'few' => ' AND links_in<2 AND status=200'][$kind] ?? '';
        $rows = DB::all("SELECT path,status,ms,bytes,title,words,noindex,depth,links_in,location,in_sitemap,(SELECT COUNT(*) FROM seo_audit_problems p WHERE p.audit_id=a.audit_id AND p.path=a.path) problems FROM seo_audit_pages a WHERE $where ORDER BY problems DESC, path LIMIT 50 OFFSET " . max(0, ($page - 1) * 50), $args);
        return ['items' => array_map(static fn($x) => ['path' => $x['path'], 'title' => $x['title'], 'location' => $x['location'], 'noindex' => (bool) $x['noindex'], 'in_sitemap' => (bool) $x['in_sitemap'], 'depth' => $x['depth'] === null ? null : (int) $x['depth'], 'edit' => SeoPages::edit($x['path'])] + array_map('intval', array_intersect_key($x, array_flip(['status', 'ms', 'bytes', 'words', 'links_in', 'problems']))), $rows), 'total' => (int) DB::val("SELECT COUNT(*) FROM seo_audit_pages a WHERE $where", $args), 'page' => $page, 'per_page' => 50];
    }

    public static function table(): array
    {
        $last = self::latest() ?? throw new HttpError(404, 'There is no finished check yet.');
        return array_map(static fn($x) => ['Severity' => ucfirst($x['severity']), 'Problem' => self::PROBLEMS[$x['code']][2] ?? $x['code'], 'Page' => Fetch::web() . $x['path'], 'Details' => (string) $x['detail'], 'What to do' => self::PROBLEMS[$x['code']][3] ?? ''], DB::all("SELECT * FROM seo_audit_problems WHERE audit_id=? ORDER BY FIELD(severity,'important','medium','small'), code, path LIMIT 20000", [$last['id']]));
    }

    /** For cron: starts a check when it is time and carries on with one that is not finished. */
    public static function auto(int $seconds = 45): string
    {
        if (!SeoStore::ready()) return 'not set up';
        $run = self::running();
        if (!$run) {
            $every = Settings::get('seo_tools')['audit_every'];
            if ($every === 'off') return 'off';
            $last = DB::val("SELECT MAX(started_at) FROM seo_audits");
            if ($last && strtotime($last) > time() - ($every === 'month' ? 30 : 7) * 86400) return 'not due';
            $run = ['id' => self::start('cron')];
        }
        self::work((int) $run['id'], $seconds);
        $now = DB::one('SELECT status,pages FROM seo_audits WHERE id=?', [$run['id']]);
        return "{$now['status']}, {$now['pages']} pages";
    }
}
