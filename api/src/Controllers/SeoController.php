<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Core\Audit;
use App\Core\Auth;
use App\Core\DB;
use App\Core\Env;
use App\Core\Html;
use App\Core\HttpClient;
use App\Core\HttpError;
use App\Core\Request;
use App\Core\Settings;
use App\Services\Backlinks;
use App\Services\Csv;
use App\Services\Fetch;
use App\Services\Indexing;
use App\Services\IndexNow;
use App\Services\LdCheck;
use App\Services\Rankings;
use App\Services\Resources;
use App\Services\SearchConsole;
use App\Services\SeoAudit;
use App\Services\SeoPages;
use App\Services\SeoStore;
use App\Services\Speed;

final class SeoController
{
    private const SEARCH = '(^|[.])(google|bing|duckduckgo|yahoo|ecosia|yandex|baidu|brave|qwant|startpage)[.]';

    private static function need(): void
    {
        if (!SeoStore::ready()) throw new HttpError(503, 'The database needs the update for the SEO section first: php api/bin/migrate.php');
    }

    private static function path(Request $r, string $key = 'path'): string
    {
        $path = Fetch::own($r->str($key, 700));
        if ($path === null || preg_match('#^/(admin|api)(/|$)#', $path)) throw new HttpError(422, 'Enter an address of this website, such as /books.', [$key => 'Enter an address of this website, such as /books.']);
        return $path;
    }

    /* ---------- Overview ---------- */

    public static function overview(): array
    {
        $judged = SeoPages::judged(); $ready = SeoStore::ready(); $last = SeoAudit::latest(); $seo = Settings::get('seo');
        $areas = [
            ['key' => 'technology', 'label' => 'Technology', 'score' => $last['technology'] ?? null, 'weight' => 35, 'href' => '/admin/seo/audit', 'none' => 'Run the site audit'],
            ['key' => 'content', 'label' => 'Content', 'score' => $last['content'] ?? $judged['score'], 'weight' => 35, 'href' => '/admin/seo/meta', 'none' => ''],
            ['key' => 'speed', 'label' => 'Speed', 'score' => Speed::score(), 'weight' => 15, 'href' => '/admin/seo/speed', 'none' => 'No test yet'],
            ['key' => 'visibility', 'label' => 'Visibility', 'score' => Indexing::share(), 'weight' => 15, 'href' => '/admin/seo/indexing', 'none' => 'No data yet'],
        ];
        $with = array_filter($areas, static fn($a) => $a['score'] !== null);
        $score = $with ? (int) round(array_sum(array_map(static fn($a) => $a['score'] * $a['weight'], $with)) / array_sum(array_column($with, 'weight'))) : 0;
        $missing = self::missing(); $problems = $last ? SeoAudit::problems($last['id']) : []; $by = array_column($problems, null, 'code'); $broken = $ready ? Backlinks::broken() : [];
        $dead = ['inside' => $last ? ($by['broken_link']['places'] ?? 0) : null, 'outside' => $ready ? count($broken) : null, 'opened' => count($missing)];
        $connected = ['search_console' => SearchConsole::configured(), 'speed' => Settings::get('seo_tools')['pagespeed_key'] !== '', 'links' => $ready && (int) DB::val('SELECT COUNT(*) FROM seo_backlinks') > 0, 'words' => $ready ? (int) DB::val('SELECT COUNT(*) FROM seo_words') : 0];

        $todo = []; $add = static function (string $tone, string $title, string $text, string $href) use (&$todo) { $todo[] = compact('tone', 'title', 'text', 'href'); };
        if (!$seo['indexing']) $add('important', 'Let search engines in', 'The whole website asks search engines to stay away.', '/admin/seo/files?tab=robots');
        if (!$last) $add('important', 'Run the first site audit', 'It reads every page and lists what to repair. It takes a few minutes.', '/admin/seo/audit');
        foreach ($problems as $p) if ($p['severity'] === 'important' && $p['code'] !== 'site_hidden') $add('important', $p['title'], $p['help'] . ($p['places'] > 1 ? " {$p['places']} places." : ''), "/admin/seo/audit?problem={$p['code']}");
        if ($broken) $add('important', count($broken) === 1 ? 'A link from another website leads nowhere' : count($broken) . ' links from other websites lead nowhere', 'Redirect the old address, so the link counts again.', '/admin/seo/backlinks?tab=broken');
        if ($missing) $add('medium', count($missing) === 1 ? '1 address visitors did not find' : count($missing) . ' addresses visitors did not find', 'Send them to the right page.', '/admin/seo/not-found');
        if (!$connected['search_console']) $add('medium', 'Connect Google Search Console', 'Then you see words, clicks and which pages are in Google. It is free.', '/admin/seo/search');
        foreach ($problems as $p) if ($p['severity'] === 'medium') $add('medium', $p['title'], $p['help'] . " {$p['pages']} " . ($p['pages'] === 1 ? 'page.' : 'pages.'), "/admin/seo/audit?problem={$p['code']}");
        if (!$connected['speed']) $add('small', 'Add the free Google key for speed tests', 'Pages are then tested every week by themselves.', '/admin/seo/speed');
        if (!$connected['words'] && $connected['search_console']) $add('small', 'Choose the words you want to be found for', 'Their places in Google are kept day by day.', '/admin/seo/rankings');
        if (!$seo['indexnow'] && Fetch::online()) $add('small', 'Tell Bing about new pages at once', 'IndexNow is free and needs no account.', '/admin/seo/indexnow');
        if (!$connected['links']) $add('small', 'Bring in the links other websites have to you', 'Export them from Search Console and drop the file here.', '/admin/seo/backlinks?tab=import');
        if (($n = (int) DB::val("SELECT COUNT(*) FROM media WHERE kind='image' AND is_private=0 AND (alt IS NULL OR alt='')"))) $add('small', "Describe $n " . ($n === 1 ? 'picture' : 'pictures'), 'Google Images and screen readers use these texts.', '/admin/seo/alt?show=missing');
        foreach ($problems as $p) if ($p['severity'] === 'small' && $p['code'] !== 'noindex') $add('small', $p['title'], $p['help'] . " {$p['pages']} " . ($p['pages'] === 1 ? 'page.' : 'pages.'), "/admin/seo/audit?problem={$p['code']}");

        return ['score' => $score, 'areas' => $areas, 'todo' => $todo, 'items' => $judged['items'], 'dead' => $dead, 'audit' => $last, 'problems' => $problems, 'running' => $ready && SeoAudit::running() !== null, 'connected' => $connected, 'indexing' => (bool) $seo['indexing'], 'online' => Fetch::online(), 'ready' => $ready,
            'not_found' => array_map(static fn($x) => array_diff_key($x, ['guess' => 1]), $missing), 'search_console' => $connected['search_console'], 'indexnow' => IndexNow::enabled()];
    }

    /** Visits, orders and money that came from search engines, counted by the website itself. */
    public static function visits(Request $r): array
    {
        $days = $r->int('days', 28, 7, 90); $from = date('Y-m-d', strtotime('-' . ($days - 1) . ' days')); $before = date('Y-m-d', strtotime('-' . (2 * $days - 1) . ' days'));
        $rows = array_column(DB::all("SELECT DATE(created_at) day, COUNT(DISTINCT visitor) n FROM analytics_events WHERE type='pageview' AND device<>'bot' AND created_at>=? AND referrer_host REGEXP ? GROUP BY 1", [$before, self::SEARCH]), 'n', 'day');
        $line = []; $old = 0;
        for ($i = 2 * $days - 1; $i >= 0; $i--) { $day = date('Y-m-d', strtotime("-$i days")); if ($day < $from) $old += (int) ($rows[$day] ?? 0); else $line[] = ['day' => $day, 'visits' => (int) ($rows[$day] ?? 0)]; }
        $orders = static fn(string $a, string $b) => DB::one("SELECT COUNT(*) n, COALESCE(SUM(IF(payment_status='paid',total,0)),0) paid FROM orders WHERE created_at>=? AND created_at<? AND source REGEXP ?", [$a, $b, self::SEARCH]);
        $now = $orders($from, date('Y-m-d', strtotime('+1 day'))); $was = $orders($before, $from);
        $engines = DB::all("SELECT referrer_host host, COUNT(DISTINCT visitor) n FROM analytics_events WHERE type='pageview' AND device<>'bot' AND created_at>=? AND referrer_host REGEXP ? GROUP BY 1 ORDER BY 2 DESC LIMIT 6", [$from, self::SEARCH]);
        $pages = DB::all("SELECT path, COUNT(DISTINCT visitor) n FROM analytics_events WHERE type='pageview' AND device<>'bot' AND created_at>=? AND referrer_host REGEXP ? GROUP BY 1 ORDER BY 2 DESC LIMIT 8", [$from, self::SEARCH]);
        return ['days' => $line, 'visits' => array_sum(array_column($line, 'visits')), 'visits_before' => $old, 'orders' => (int) $now['n'], 'orders_before' => (int) $was['n'], 'revenue' => (float) $now['paid'], 'revenue_before' => (float) $was['paid'], 'engines' => array_map(static fn($x) => ['label' => $x['host'], 'views' => (int) $x['n']], $engines), 'pages' => array_map(static fn($x) => ['label' => $x['path'], 'title' => SeoPages::name($x['path']), 'views' => (int) $x['n']], $pages)];
    }

    /* ---------- Meta editor ---------- */

    /** @return array<string,string> */
    private static function kinds(): array
    {
        $kinds = ['pages' => 'Pages'];
        foreach (array_keys(Resources::all()) as $name) { $def = Resources::get($name); if ($def['public'] && !empty($def['path'])) $kinds[$name] = $def['label']; }
        return $kinds;
    }

    public static function meta(): array
    {
        $seo = Settings::get('seo'); $all = SeoPages::judged();
        $all['items'] = array_map(static fn($x) => $x + ['may' => Auth::has('seo.edit') && ResourceController::mayChange($x['type'], ['status' => 'published'])], $all['items']);
        return $all + ['kinds' => self::kinds(), 'patterns' => ['title_template' => $seo['title_template'], 'home_title' => $seo['home_title'], 'description' => $seo['description'], 'og_image' => $seo['og_image'], 'title_patterns' => (object) (is_array($seo['title_patterns']) ? $seo['title_patterns'] : [])], 'site' => Settings::get('site')['name']];
    }

    /** Title, description, search words and visibility of many pages at once. */
    public static function save(Request $r): array
    {
        $work = [];
        foreach (array_slice((array) $r->input('items', []), 0, 200) as $x) {
            $type = (string) ($x['type'] ?? ''); $table = $type === 'pages' ? 'pages' : Resources::get($type)['table'];
            Auth::can("$type.edit");
            $row = DB::one('SELECT * FROM ' . DB::ident($table) . ' WHERE id=? AND deleted_at IS NULL' . ($type === 'pages' ? " AND kind='page'" : ''), [(int) ($x['id'] ?? 0)]);
            if (!$row) continue;
            if (!ResourceController::mayChange($type, $row)) throw new HttpError(403, "“{$row['title']}” is on the website, and your role can only change drafts. Ask somebody who can publish.");
            $work[] = [$type, $table, (int) $row['id'], $row, $x];
        }
        foreach ($work as [$type, $table, $id, $row, $x]) {
            $seo = $was = json_decode((string) $row['seo'], true) ?: [];
            foreach (['title' => 200, 'description' => 400, 'focus' => 120, 'keywords' => 500] as $key => $max) if (array_key_exists($key, $x)) { $v = mb_substr(trim((string) preg_replace('/\s+/u', ' ', strip_tags((string) $x[$key]))), 0, $max); if ($v === '') unset($seo[$key]); else $seo[$key] = $v; }
            if (array_key_exists('noindex', $x)) { if ($x['noindex']) $seo['noindex'] = true; else unset($seo['noindex']); }
            if ($seo == $was) continue;
            // Search words and visibility are no change of the text, so its date stays.
            $same = ($seo['title'] ?? '') === ($was['title'] ?? '') && ($seo['description'] ?? '') === ($was['description'] ?? '');
            DB::update($table, ['seo' => json_encode((object) $seo, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)] + ($same ? ['updated_at' => $row['updated_at']] : []), $id);
            Audit::log('seo.update', $type, $id, "Edited search settings: {$row['title']}");
        }
        SeoPages::all(true);
        return self::meta();
    }

    public static function report(): never { Csv::send('seo-pages', SeoPages::report(self::kinds())); }

    /* ---------- Site audit ---------- */

    public static function audit(): array { self::need(); return SeoAudit::state(); }

    public static function auditStart(): array
    {
        self::need(); SeoAudit::start('screen'); Audit::log('seo.audit', 'seo', null, 'Started a site audit'); SeoAudit::step();
        return SeoAudit::state();
    }

    public static function auditStep(): array { self::need(); SeoAudit::step(); return SeoAudit::state(); }

    public static function auditStop(): array
    {
        self::need(); DB::run("UPDATE seo_audits SET status='stopped', finished_at=NOW() WHERE status='running'");
        return SeoAudit::state();
    }

    public static function auditPlaces(Request $r): array { self::need(); return SeoAudit::places((string) $r->query('code', '')); }

    public static function auditPages(Request $r): array { self::need(); return SeoAudit::pages((string) $r->query('q', ''), (string) $r->query('kind', ''), $r->int('page', 1, 1, 1000)); }

    public static function auditCsv(): never { self::need(); Csv::send('seo-problems', SeoAudit::table()); }

    /* ---------- Rankings ---------- */

    public static function rankings(): array
    {
        self::need();
        return ['connected' => SearchConsole::configured(), 'words' => Rankings::table(), 'read_at' => SeoStore::get('ranks:read'), 'pages' => array_map(static fn($x) => ['path' => $x['url'], 'title' => $x['title']], SeoPages::all())];
    }

    public static function rankingsAdd(Request $r): array
    {
        self::need(); $n = Rankings::add(array_slice((array) $r->input('words', []), 0, 200));
        if ($n) Audit::log('seo.words', 'seo', null, "Added $n search words");
        if ($n && SearchConsole::configured()) Rankings::refresh(28);
        return self::rankings();
    }

    public static function rankingsPage(Request $r): array
    {
        self::need(); $page = $r->str('page', 500);
        DB::run('UPDATE seo_words SET page=? WHERE id=?', [$page === '' ? null : self::path($r, 'page'), (int) $r->params['id']]);
        return self::rankings();
    }

    public static function rankingsDelete(Request $r): array { self::need(); DB::run('DELETE FROM seo_words WHERE id=?', [(int) $r->params['id']]); return self::rankings(); }

    public static function rankingsRefresh(): array { self::need(); self::console(); SeoStore::forget('gsc:report'); Rankings::refresh(28); return self::rankings(); }

    public static function suggestions(): array { self::need(); self::console(); return Rankings::suggestions(); }

    private static function console(): void { if (!SearchConsole::configured()) throw new HttpError(409, 'Search Console is not connected yet.'); }

    /* ---------- Indexing ---------- */

    public static function indexing(): array
    {
        self::need(); $items = Indexing::table();
        return ['connected' => SearchConsole::configured(), 'online' => Fetch::online(), 'daily' => (int) Settings::get('seo_tools')['inspect_daily'], 'today' => Indexing::today(), 'counts' => array_count_values(array_column($items, 'state')) + ['in' => 0, 'out' => 0, 'hidden' => 0, 'unknown' => 0], 'items' => $items];
    }

    /** One page, or the next few of today's portion. */
    public static function inspect(Request $r): array
    {
        self::need(); self::console();
        if (!Fetch::online()) throw new HttpError(409, 'Google can only answer once the website runs on its own domain.');
        if ($r->str('path')) Indexing::ask(self::path($r)); else foreach (Indexing::next(min(10, max(1, (int) $r->input('count', 5)))) as $path) Indexing::ask($path);
        return self::indexing();
    }

    /* ---------- Backlinks ---------- */

    public static function backlinks(): array { self::need(); return Backlinks::overview(); }

    public static function backlinksList(Request $r): array { self::need(); return Backlinks::table((string) $r->query('q', ''), (string) $r->query('state', ''), $r->int('page', 1, 1, 2000)); }

    public static function backlinksImport(Request $r): array
    {
        self::need(); $csv = $r->input('csv', '');
        if (!is_string($csv) || trim($csv) === '') throw new HttpError(422, 'Choose the CSV file first.');
        if (strlen($csv) > 12_000_000) throw new HttpError(413, 'The file is larger than 12 MB.');
        if (!$r->input('save')) return Backlinks::preview($csv);
        $x = Backlinks::import($csv); Audit::log('seo.backlinks', 'seo', null, "Brought in {$x['total']} rows: {$x['label']}");
        return $x;
    }

    public static function backlinksAdd(Request $r): array { self::need(); Backlinks::addOwn($r->str('url', 1000)); return ['ok' => true]; }

    public static function backlinksCheck(Request $r): array
    {
        self::need();
        if ($r->input('id')) return Backlinks::check((int) $r->input('id'));
        return ['checked' => Backlinks::portion(20, 5), 'left' => (int) DB::val('SELECT COUNT(*) FROM seo_backlinks WHERE checked_at IS NULL')];
    }

    public static function backlinksBing(): array { self::need(); return ['added' => Backlinks::fromBing()]; }

    public static function backlinksDelete(Request $r): array { self::need(); DB::run('DELETE FROM seo_backlinks WHERE id=?', [(int) $r->params['id']]); return ['ok' => true]; }

    /* ---------- Search Console and speed ---------- */

    public static function searchConsole(Request $r): array
    {
        if (!SearchConsole::configured()) return ['connected' => false];
        return ['connected' => true] + SearchConsole::report($r->int('days', 28, 7, 90), (string) $r->query('type', 'web'));
    }

    public static function speed(): array
    {
        self::need();
        return ['key' => Settings::get('seo_tools')['pagespeed_key'] !== '', 'online' => Fetch::online(), 'every' => Settings::get('seo_tools')['speed_every'], 'pages' => Speed::pages()];
    }

    public static function speedTest(Request $r): array
    {
        self::need(); @set_time_limit(100); $device = $r->str('device') === 'desktop' ? 'desktop' : 'mobile'; $path = self::path($r);
        return ['path' => $path, 'device' => $device, 'result' => Speed::test($path, $device)];
    }

    /* ---------- Page not found ---------- */

    /** Addresses visitors opened that still lead nowhere, with the page they probably meant. */
    private static function missing(bool $ignored = false): array
    {
        $ready = SeoStore::ready(); $out = [];
        foreach (DB::all("SELECT * FROM not_found WHERE path NOT LIKE '/admin%'" . ($ready ? ' AND ignored=' . (int) $ignored : '') . ' ORDER BY hits DESC, last_seen DESC LIMIT 300') as $x) {
            if (SeoPages::exists($x['path']) || isset(SeoPages::redirects()[$x['path']])) continue;
            $out[] = ['path' => $x['path'], 'hits' => (int) $x['hits'], 'referrer' => $x['referrer'], 'last_seen' => $x['last_seen'], 'guess' => SeoPages::guess($x['path'])];
        }
        return $out;
    }

    public static function notFound(): array
    {
        self::need();
        return ['items' => self::missing(), 'ignored' => self::missing(true), 'pages' => array_map(static fn($x) => ['path' => $x['url'], 'title' => $x['title']], SeoPages::all()), 'can_redirect' => Auth::has('redirects.edit')];
    }

    public static function notFoundDo(Request $r): array
    {
        self::need(); $path = $r->str('path', 255); $do = $r->str('action');
        if ($do === 'ignore' || $do === 'restore') DB::run('UPDATE not_found SET ignored=? WHERE path=?', [(int) ($do === 'ignore'), $path]);
        elseif ($do === 'redirect') self::redirect($path, $r->str('to', 500));
        else throw new HttpError(422, 'Unknown action.');
        return ['ok' => true];
    }

    private static function redirect(string $from, string $to): void
    {
        Auth::can('redirects.edit');
        $bad = static fn(string $say) => throw new HttpError(422, $say, ['to' => $say]);
        if (!str_starts_with($from, '/') || $from === '/') $bad('This address cannot be redirected.');
        if (SeoPages::exists($from)) $bad('There is a page at this address now.');
        $own = Fetch::own($to);
        if ($to === '' || ($own === null && !preg_match('#^https?://[^\s/]+\.[^\s/]+#i', $to))) $bad('Choose the page visitors should get.');
        if ($own !== null && ($own === $from || isset(SeoPages::redirects()[$own]))) $bad('The new address redirects itself. Choose the page it ends at.');
        if ($own !== null && !SeoPages::exists($own)) $bad('There is no page at the new address.');
        ResourceController::keepOldAddress($from, $own ?? $to);
        DB::run('DELETE FROM not_found WHERE path=?', [$from]);
        Audit::log('redirects.create', 'redirects', null, "Redirected $from to " . ($own ?? $to));
    }

    public static function clearNotFound(Request $r): array
    {
        if ($r->query('path')) DB::run('DELETE FROM not_found WHERE path=?', [$r->query('path')]); else DB::run('DELETE FROM not_found' . (SeoStore::ready() ? ' WHERE ignored=0' : ''));
        return ['ok' => true];
    }

    /* ---------- Links and pictures ---------- */

    /** Pages with the links to them, and the texts that already mention their name without linking it. */
    public static function links(): array
    {
        self::need(); $last = SeoAudit::latest(); $rows = SeoPages::all();
        $seen = $last ? array_column(DB::all('SELECT path,links_in,depth FROM seo_audit_pages WHERE audit_id=?', [$last['id']]), null, 'path') : [];
        $texts = [];
        foreach ($rows as $x) if ($x['html'] !== '') $texts[] = $x + ['plain' => Html::text($x['html'], 200000)];
        $items = [];
        foreach ($rows as $x) {
            if (!empty($x['seo']['noindex']) || $x['url'] === '/') continue;
            $good = [];
            if ($x['type'] !== 'pages') {
                $names = array_filter(array_unique([trim($x['title']), trim((string) preg_split('/\s*[:|(–—]\s*/u', $x['title'])[0])]), static fn($n) => mb_strlen($n) >= 8 || (mb_strlen($n) >= 5 && $x['type'] === 'books'));
                foreach ($texts as $t) {
                    if ($t['url'] === $x['url'] || str_contains($t['html'], $x['url'] . '"')) continue;
                    foreach ($names as $name) {
                        if (!preg_match('/(?<![\p{L}\p{M}\p{N}])' . preg_quote($name, '/') . '(?![\p{L}\p{M}\p{N}])/iu', $t['plain'], $m, PREG_OFFSET_CAPTURE)) continue;
                        $at = mb_strlen(substr($t['plain'], 0, $m[0][1])); $from = max(0, $at - 60);
                        $good[] = ['title' => $t['title'], 'url' => $t['url'], 'edit' => SeoPages::edit($t['url']), 'words' => $m[0][0], 'text' => ($from ? '…' : '') . mb_substr($t['plain'], $from, mb_strlen($name) + 120) . '…'];
                        break;
                    }
                    if (count($good) >= 8) break;
                }
            }
            $s = $seen[$x['url']] ?? null;
            $items[] = ['path' => $x['url'], 'title' => $x['title'], 'type' => $x['type'], 'edit' => SeoPages::edit($x['url']), 'links' => $s ? (int) $s['links_in'] : null, 'clicks' => $s && $s['depth'] !== null ? (int) $s['depth'] : null, 'places' => $good];
        }
        usort($items, static fn($a, $b) => [$a['links'] ?? 9999, -count($a['places'])] <=> [$b['links'] ?? 9999, -count($b['places'])]);
        return ['audit' => $last['finished_at'] ?? null, 'items' => $items];
    }

    /* ---------- IndexNow ---------- */

    public static function indexNow(Request $r): array { self::need(); return IndexNow::table((string) $r->query('state', ''), $r->int('page', 1, 1, 1000)); }

    /** Sends the addresses given, everything, what changed this week, or what is waiting. */
    public static function submitIndexNow(Request $r): array
    {
        if (!IndexNow::enabled()) throw new HttpError(422, 'Switch IndexNow on first. It works once the website runs on its own domain.');
        $what = $r->str('what');
        if ($what === 'waiting') { self::need(); $n = IndexNow::retry(); }
        else {
            $open = SeoPages::open(); $list = $r->input('paths');
            $paths = is_array($list) ? array_values(array_filter(array_map(static fn($p) => is_string($p) ? Fetch::own($p) : null, $list))) : ($what === 'changed' ? IndexNow::changed() : $open);
            if (is_array($list) && ($no = array_diff($paths, $open))) throw new HttpError(422, 'Not a public page: ' . implode(', ', array_slice($no, 0, 3)) . '.', ['paths' => 'Not a public page: ' . implode(', ', array_slice($no, 0, 3)) . '.']);
            if (!$paths) throw new HttpError(422, 'There is nothing to send.');
            $n = IndexNow::submit($paths);
        }
        Audit::log('seo.indexnow', 'seo', null, "Sent $n addresses to IndexNow");
        return ['sent' => $n];
    }

    public static function indexNowKey(Request $r): array { $key = IndexNow::setKey($r->str('key', 128)); Audit::log('seo.indexnow', 'seo', null, 'Changed the IndexNow key'); return ['key' => $key]; }

    /* ---------- Files and structured data ---------- */

    /** "code" is pasted text, also with its script tags; "blocks" are the separate blocks of a page. */
    public static function checkLd(Request $r): array
    {
        $code = $r->input('code');
        if (is_string($code) && strlen($code) > 500_000) throw new HttpError(413, 'This is too long to check. Paste only the structured data.');
        $blocks = is_string($code) ? LdCheck::split($code) : array_map(static fn($x) => is_string($x) ? $x : (string) json_encode($x), array_values((array) $r->input('blocks', [])));
        return array_map(static fn(string $x) => LdCheck::check($x) + ['code' => $x], array_slice($blocks, 0, 30));
    }

    /* ---------- Author profile ---------- */

    /** The details about the person in the SEO settings; what else stands there belongs to other screens. */
    private static function person(): array
    {
        return array_filter(Settings::group('seo')['fields'], static fn(string $k) => str_starts_with($k, 'person_'), ARRAY_FILTER_USE_KEY);
    }

    public static function author(): array
    {
        $fields = self::person(); $social = Settings::group('social'); $contact = Settings::group('contact');
        return [
            'fields' => $fields, 'values' => array_intersect_key(Settings::get('seo'), $fields), 'can_edit' => Auth::has('seo.edit'),
            'social' => ['fields' => $social['fields'], 'values' => Settings::get('social'), 'can_edit' => Auth::has($social['permission'] . '.edit')],
            'contact' => ['values' => array_intersect_key(Settings::get('contact'), ['email' => 1, 'phone' => 1, 'address' => 1]), 'can_edit' => Auth::has($contact['permission'] . '.edit')],
            'pages' => array_values(array_map(static fn($x) => ['path' => $x['url'], 'title' => $x['title'], 'hidden' => !empty($x['seo']['noindex'])], array_filter(SeoPages::all(), static fn($x) => $x['type'] === 'pages'))),
            // Only what the website itself says about him, to choose from and to copy.
            'topics' => array_column(DB::all("SELECT name FROM categories WHERE type IN ('article','book') ORDER BY type, sort, id"), 'name'),
            'life' => DB::all("SELECT period,title,body FROM timeline WHERE status='published' AND deleted_at IS NULL ORDER BY sort, id"),
        ];
    }

    public static function authorSave(Request $r): array
    {
        $in = array_intersect_key((array) $r->input('values', []), self::person()); $group = Settings::group('social'); $social = array_intersect_key((array) $r->input('social', []), $group['fields']); $wrong = [];
        if ($social) Auth::can($group['permission'] . '.edit');
        $web = static fn(string $v) => (bool) preg_match('#^https?://[^\s/]+\.[^\s/.]{2,}([/?]\S*)?$#iu', $v);
        foreach (['person_links', 'person_ids'] as $k) foreach (preg_split('/\R/', is_string($in[$k] ?? null) ? $in[$k] : '') as $line) if (($line = trim($line)) !== '' && !$web($line)) $wrong[$k] = "“{$line}” is not a whole web address. Write one on each line, with https://.";
        foreach ($social as $k => $v) if (is_string($v) && trim($v) !== '' && !$web(trim($v))) $wrong[$k] = 'Paste the whole address of the profile, with https://.';
        $since = trim((string) (is_scalar($in['person_since'] ?? '') ? $in['person_since'] ?? '' : 'x'));
        if ($since !== '' && (!preg_match('/^\d{4}$/', $since) || $since < 1900 || $since > date('Y'))) $wrong['person_since'] = 'Write the year with four digits, such as 1987.';
        $page = $in['person_page'] ?? '';
        if (is_string($page) && trim($page) !== '') { $own = Fetch::own($page); if ($own === null || !isset(SeoPages::byPath()[$own])) $wrong['person_page'] = 'There is no public page at this address.'; else $in['person_page'] = $own; }
        if ($wrong) throw new HttpError(422, 'Please check the highlighted fields.', $wrong);
        DB::tx(static function () use ($in, $social) { if ($in) Settings::save('seo', $in); if ($social) Settings::save('social', $social); });
        return self::author();
    }

    /* ---------- Connections ---------- */

    private const RULES = [
        'ga4_id' => ['/^G-[A-Z0-9]{4,20}$/', 'The ID starts with G- and is found under Admin, Data streams.'], 'gtm_id' => ['/^GTM-[A-Z0-9]{4,12}$/', 'The ID starts with GTM- and stands at the top of your container.'],
        'clarity_id' => ['/^[a-z0-9]{6,20}$/', 'The project ID has about 10 small letters and digits. It stands in the address of your Clarity project.'], 'google_verification' => ['/^[A-Za-z0-9_-]{20,120}$/', 'Paste the content of the meta tag, or the whole tag.'], 'bing_verification' => ['/^[A-Za-z0-9]{16,64}$/', 'Paste the content of the meta tag, or the whole tag.'],
        'property' => ['#^(sc-domain:[a-z0-9.-]+\.[a-z]{2,}|https?://[^\s]+/)$#i', 'Write sc-domain:example.com, or the full address with / at the end.'],
    ];

    public static function connections(): array
    {
        $groups = [];
        foreach (['integrations', 'search_console', 'seo_tools', 'seo'] as $g) { $def = Settings::group($g); if (Auth::has($def['permission'] . '.view')) $groups[$g] = ['values' => Settings::forAdmin($g), 'can_edit' => Auth::has($def['permission'] . '.edit')]; }
        if (isset($groups['seo'])) $groups['seo']['values'] = array_intersect_key($groups['seo']['values'], ['indexnow' => 1, 'indexing' => 1]);
        $pay = Settings::get('payments'); $ship = Settings::get('shipping'); $mail = Settings::get('email'); $spam = Settings::get('spam');
        $state = static fn(bool $has, bool $on) => $has ? ($on ? 'on' : 'off') : 'none';
        return ['groups' => $groups, 'online' => Fetch::online(), 'web' => Fetch::web(), 'account' => SearchConsole::email(), 'indexnow' => ['enabled' => IndexNow::enabled(), 'key' => IndexNow::key()], 'services' => [
            'razorpay' => $state($pay['razorpay_key_id'] !== '' && $pay['razorpay_key_secret'] !== '', (bool) $pay['razorpay_enabled']), 'cashfree' => $state($pay['cashfree_app_id'] !== '' && $pay['cashfree_secret'] !== '', (bool) $pay['cashfree_enabled']),
            'shiprocket' => $state($ship['shiprocket_email'] !== '' && $ship['shiprocket_password'] !== '', (bool) $ship['shiprocket_enabled']), 'smtp' => $state($mail['smtp_host'] !== '', true), 'turnstile' => $state(($spam['turnstile_site_key'] ?? '') !== '' && ($spam['turnstile_secret'] ?? '') !== '', true),
        ]];
    }

    public static function connectionsSave(Request $r): array
    {
        $group = $r->str('group'); $in = (array) $r->input('values', []);
        if (!in_array($group, ['integrations', 'search_console', 'seo_tools', 'seo'], true)) throw new HttpError(404, 'Unknown settings group.');
        Auth::can(Settings::group($group)['permission'] . '.edit');
        if ($group === 'seo') $in = array_intersect_key($in, ['indexnow' => 1]);
        $wrong = [];
        foreach ($in as $key => $v) {
            if (!is_string($v)) continue;
            $v = trim($v);
            if (str_ends_with((string) $key, '_verification') && preg_match('/content\s*=\s*["\']([^"\']+)["\']/i', $v, $m)) $v = $m[1];
            if (in_array($key, ['ga4_id', 'gtm_id'], true)) $v = strtoupper($v);
            if ($v !== '' && isset(self::RULES[$key]) && !preg_match(self::RULES[$key][0], $v)) $wrong[$key] = self::RULES[$key][1];
            if ($key === 'service_account' && $v !== '' && $v !== '__set__') { $a = strlen($v) > 10240 ? null : json_decode($v, true); if (!is_array($a) || empty($a['private_key']) || empty($a['client_email'])) $wrong[$key] = 'This is not the key file of a service account. It is a JSON text with “private_key” and “client_email”.'; }
            $in[$key] = $v;
        }
        if ($wrong) throw new HttpError(422, reset($wrong), $wrong);
        Settings::save($group, $in);
        if ($group === 'search_console') SeoStore::forget('gsc:');
        return self::connections();
    }

    /** Asks the service whether it knows what was saved. */
    public static function connectionsTest(Request $r): array
    {
        $group = match ($r->params['name']) { 'ga4', 'gtm', 'clarity' => 'integrations', 'search-console' => 'search_console', default => 'seo_tools' };
        Auth::can(Settings::group($group)['permission'] . '.edit');
        $x = Settings::get('integrations'); $tags = Env::get('GTM_BASE', 'https://www.googletagmanager.com'); $clarity = Env::get('CLARITY_BASE', 'https://www.clarity.ms');
        $open = static function (string $url, string $who, string $bad): array { $a = HttpClient::json('GET', $url, null, [], null, 15); if ($a['status'] === 0) throw new HttpError(502, "$who did not answer. Try again in a minute."); if ($a['status'] >= 400) throw new HttpError(422, $bad); return $a; };
        $need = static fn(string $v, string $what) => $v !== '' ? $v : throw new HttpError(422, "Enter $what and save it first.");
        $say = match ($r->params['name']) {
            // Google answers with a script for any ID; only a real one is named as a destination inside it.
            'ga4' => str_contains($open("$tags/gtag/js?id=" . rawurlencode($need($x['ga4_id'], 'the ID')), 'Google', 'Google does not know this ID. Check it under Admin, Data streams.')['raw'], '"vtp_instanceDestinationId":"' . $x['ga4_id'] . '"') ? 'Google knows this ID. Your own visit appears under Realtime after you press Allow on the website.' : throw new HttpError(422, 'Google does not know this ID. Check it under Admin, Data streams. If you made it only now, try again in an hour.'),
            'gtm' => $open("$tags/gtm.js?id=" . rawurlencode($need($x['gtm_id'], 'the ID')), 'Google', 'Google does not know this container, or it was never published. Press Submit in Tag Manager once.') ? 'Google knows this container and it is published.' : '',
            'clarity' => str_contains($open("$clarity/tag/" . rawurlencode($need($x['clarity_id'], 'the project ID')), 'Clarity', 'Clarity does not know this project ID.')['raw'], 'clarity') ? 'Clarity knows this project. The first recordings appear after up to two hours.' : throw new HttpError(422, 'Clarity does not know this project ID.'),
            'clarity-token' => self::clarityToken($clarity, $need(Settings::get('seo_tools')['clarity_token'], 'the token')),
            'pagespeed' => Speed::testKey(), 'search-console' => SearchConsole::test(), 'bing' => Backlinks::testBing(),
            default => throw new HttpError(404, 'Not found.'),
        };
        return ['say' => $say];
    }

    private static function clarityToken(string $base, string $token): string
    {
        $a = HttpClient::json('GET', "$base/export-data/api/v1/project-live-insights?numOfDays=1", null, ["Authorization: Bearer $token"], null, 20);
        if ($a['status'] === 429) throw new HttpError(429, 'The token works, but Clarity allows only 10 questions a day and they are used up.');
        if ($a['status'] !== 200) throw new HttpError($a['status'] === 0 ? 502 : 422, $a['status'] === 0 ? 'Clarity did not answer. Try again in a minute.' : 'Clarity does not accept this token.');
        foreach ($a['body'] as $m) if (($m['metricName'] ?? '') === 'Traffic') return 'Clarity accepts the token: ' . (int) ($m['information'][0]['totalSessionCount'] ?? 0) . ' visits in the last 24 hours.';
        return 'Clarity accepts the token.';
    }
}
