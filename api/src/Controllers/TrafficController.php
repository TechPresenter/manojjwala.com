<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Core\Audit;
use App\Core\DB;
use App\Core\HttpError;
use App\Core\RateLimiter;
use App\Core\Request;
use App\Core\Settings;
use App\Services\Csv;
use App\Services\GeoFile;
use App\Services\Heat;
use App\Services\Replays;
use App\Services\Traffic;
use App\Services\TrafficReports as Reports;
use App\Services\Visits;

/** The Analytics screens: visits, sources, pages, behaviour, heatmaps, recordings and reports. */
final class TrafficController
{
    /* ---------- from the website ---------- */

    /** Time on the page, scroll depth and clicks. Sent while the page closes, so it never answers with an error. */
    public static function leave(Request $r): array
    {
        if (strlen($r->raw()) > 60000) throw new HttpError(413, 'Too much at once.');
        RateLimiter::hit('clicks:' . Request::ip(), 600, 600);
        if ($r->input('staff') && Settings::get('traffic')['skip_team']) return ['ok' => false];
        try { return ['ok' => Traffic::leave($r)]; } catch (\PDOException $e) { if (!in_array($e->getCode(), ['42S02', '42S22'], true)) throw $e; return ['ok' => false]; }
    }

    public static function replay(Request $r): array
    {
        if ((int) ($_SERVER['CONTENT_LENGTH'] ?? 0) > 2_000_000 || strlen($r->raw()) > 2_000_000) throw new HttpError(413, 'This part is too large.');
        RateLimiter::hit('replay:' . Request::ip(), 900, 600);
        try { return Replays::add($r->raw()); } catch (\PDOException $e) { if (!in_array($e->getCode(), ['42S02', '42S22'], true)) throw $e; return ['stop' => true]; }
    }

    /* ---------- the screens ---------- */

    /** @return array{0:string,1:string,2:array<string,string>} period and filters; the visits of both periods are ready afterwards */
    private static function begin(Request $r): array
    {
        [$from, $to] = InsightController::span($r); $filters = [];
        foreach (Visits::FILTERS as $k) if (($v = $r->query($k)) !== null) $filters[$k] = $v;
        Visits::open($from, $to, $filters);
        $by = $r->query('export');
        if ($by !== null && isset(Visits::BY[$by])) Csv::send("$by-$from-to-$to", Reports::table(Visits::by($by, 5000), $by, array_keys($by === 'page' ? Reports::PAGE_FIGURES : Reports::FIGURES)));
        if ($by === 'csv') Csv::send("visits-$from-to-$to", array_map(static fn($x) => array_filter($x, static fn($k) => !str_ends_with($k, '_before'), ARRAY_FILTER_USE_KEY), Visits::series($from, $to, !$filters)));
        return [$from, $to, $filters];
    }

    private static function head(string $from, string $to, array $filters): array
    {
        $t = Visits::totals($from, $to, !$filters); [$bf, $bt, $days] = Visits::before($from, $to);
        return ['from' => $from, 'to' => $to, 'days' => $days, 'before' => ['from' => $bf, 'to' => $bt], 'totals' => $t['now'], 'previous' => $t['before']];
    }

    public static function overview(Request $r): array
    {
        [$from, $to, $f] = self::begin($r); $head = self::head($from, $to, $f);
        return $head + [
            'series' => Visits::series($from, $to, !$f), 'notes' => Visits::notes($head['totals'], $head['previous']), 'now' => self::now(),
            'bots' => (int) DB::val("SELECT COUNT(*) FROM analytics_events WHERE device='bot' AND type='pageview' AND created_at>=? AND created_at<DATE_ADD(?, INTERVAL 1 DAY)", [$from, $to]),
            'channels' => Visits::by('channel', 8), 'referrers' => Visits::by('source', 9), 'pages' => Visits::pages(9), 'countries' => Visits::by('country', 9), 'regions' => Visits::by('region', 9),
            'devices' => Visits::by('device'), 'browsers' => Visits::by('browser', 6), 'hours' => Visits::hours(), 'goals' => Visits::goals(), 'geo' => is_file(GeoFile::path()),
        ];
    }

    /** People in the last five minutes and page views in each of the last thirty. */
    private static function now(): array
    {
        $n = array_column(DB::all("SELECT TIMESTAMPDIFF(MINUTE,created_at,NOW()) m, COUNT(*) n FROM analytics_events WHERE type='pageview' AND device<>'bot' AND created_at>DATE_SUB(NOW(), INTERVAL 30 MINUTE) GROUP BY 1"), 'n', 'm');
        return ['people' => (int) DB::val("SELECT COUNT(DISTINCT visitor) FROM analytics_events WHERE device<>'bot' AND created_at>=DATE_SUB(NOW(), INTERVAL 5 MINUTE)"), 'minutes' => array_map(static fn($m) => (int) ($n[$m] ?? 0), range(29, 0))];
    }

    public static function live(): array
    {
        $all = DB::all("SELECT visit,type,path,title,label,device,browser,os,country,region,city,COALESCE(utm_source,referrer_host) source,seconds,created_at FROM analytics_events WHERE device<>'bot' AND visit IS NOT NULL AND created_at>=DATE_SUB(NOW(), INTERVAL 30 MINUTE) AND type<>'js_error' ORDER BY id DESC LIMIT 1500");
        $recent = time() - 300; $visits = []; $count = ['pages' => [], 'sources' => [], 'countries' => []];
        foreach ($all as $e) {
            $v = &$visits[$e['visit']];
            $v ??= ['id' => substr(hash('sha256', $e['visit']), 0, 10), 'path' => null, 'title' => null, 'device' => $e['device'], 'browser' => $e['browser'], 'os' => $e['os'], 'country' => null, 'place' => null, 'source' => null, 'last' => $e['created_at'], 'first' => $e['created_at'], 'steps' => [], 'here' => strtotime($e['created_at']) >= $recent];
            if ($e['type'] === 'pageview' && $v['path'] === null) { $v['path'] = $e['path']; $v['title'] = $e['title']; }
            $v['country'] ??= $e['country']; $v['place'] ??= $e['city'] ?? $e['region']; $v['source'] = $e['source'] ?? $v['source']; $v['first'] = $e['created_at'];
            if (count($v['steps']) < 12) $v['steps'][] = ['type' => $e['type'], 'path' => $e['path'], 'title' => $e['title'], 'label' => $e['type'] === 'order' ? null : $e['label'], 'at' => $e['created_at']];
            unset($v);
        }
        foreach ($visits as $v) if ($v['here']) foreach (['pages' => $v['path'], 'sources' => $v['source'] ?? 'Direct', 'countries' => $v['country']] as $k => $x) if ($x !== null) $count[$k][$x] = ($count[$k][$x] ?? 0) + 1;
        $list = static function (array $n) { arsort($n); return array_map(static fn($k, $v) => ['label' => (string) $k, 'n' => $v], array_keys($n), $n); };
        return ['now' => self::now(), 'visits' => array_slice(array_values($visits), 0, 40), 'at' => date('Y-m-d H:i:s')] + array_map($list, $count);
    }

    public static function sources(Request $r): array
    {
        [$from, $to, $f] = self::begin($r);
        return self::head($from, $to, $f) + ['channels' => Visits::by('channel'), 'sources' => Visits::by('source', 100), 'campaigns' => Visits::by('campaign', 100), 'outbound' => Visits::labels('outbound')];
    }

    public static function pages(Request $r): array
    {
        [$from, $to, $f] = self::begin($r);
        return self::head($from, $to, $f) + ['pages' => Visits::pages(300), 'entries' => Visits::by('entry', 60), 'exits' => Visits::by('exit', 60)];
    }

    public static function audience(Request $r): array
    {
        [$from, $to, $f] = self::begin($r); $out = self::head($from, $to, $f);
        foreach (['countries' => 'country', 'regions' => 'region', 'cities' => 'city', 'devices' => 'device', 'browsers' => 'browser', 'systems' => 'os', 'languages' => 'lang', 'back' => 'back'] as $name => $by) $out[$name] = Visits::by($by, 200);
        return $out + ['geo' => is_file(GeoFile::path()), 'returning' => (bool) Settings::get('traffic')['returning'], 'hours' => Visits::hours()];
    }

    public static function behaviour(Request $r): array
    {
        [$from, $to, $f] = self::begin($r); $h = array_intersect_key($f, ['path' => 1, 'device' => 1]); [$bf, $bt] = Visits::before($from, $to);
        if ($r->query('export') === 'stuck') Csv::send("stuck-$from-to-$to", array_map(static fn($x) => ['Pressed' => $x['label'], 'Page' => rawurldecode($x['path']), 'Rage clicks' => $x['rage'], 'Dead clicks' => $x['dead']], Heat::stuck($from, $to, $h, 1000)));
        if ($r->query('export') === 'clicked') Csv::send("clicked-$from-to-$to", array_map(static fn($x) => ['Pressed' => $x['label'], 'Page' => rawurldecode($x['path']), 'Clicks' => $x['n']], Heat::clicked($from, $to, $h, 1000)));
        $reach = Heat::reach($from, $to, $h); $before = Heat::reach($bf, $bt, $h);
        $mean = static fn(array $x) => $x['views'] ? round(array_sum(array_column($x['reach'], 'share')) / 20) : 0;
        return self::head($from, $to, $f) + ['clicks' => Heat::counts($from, $to, $h), 'clicks_before' => Heat::counts($bf, $bt, $h), 'stuck' => Heat::stuck($from, $to, $h), 'clicked' => Heat::clicked($from, $to, $h), 'reach' => $reach, 'scroll' => $mean($reach), 'scroll_before' => $mean($before),
            'searches' => Visits::labels('search', 30), 'errors' => array_map(static fn($x) => ['n' => (int) $x['n']] + $x, DB::all("SELECT e.label, MAX(e.path) path, COUNT(*) n, MAX(e.browser) browser, MAX(e.created_at) last FROM analytics_events e JOIN tv ON tv.visit=e.visit WHERE tv.p=1 AND e.type='js_error' GROUP BY 1 ORDER BY 3 DESC LIMIT 30")), 'heat' => (bool) Settings::get('traffic')['heat'], 'partial' => (bool) array_diff_key($f, $h)];
    }

    public static function conversions(Request $r): array
    {
        [$from, $to, $f] = self::begin($r); [$bf, $bt] = Visits::before($from, $to);
        $cart = array_column(DB::all('SELECT p, COALESCE(SUM(cart),0) cart, COALESCE(SUM(cart AND NOT ordered),0) lost FROM tv GROUP BY p'), null, 'p');
        $paid = array_column(DB::all("SELECT tv.p, COUNT(*) n FROM analytics_events e JOIN tv ON tv.visit=e.visit JOIN orders o ON o.number=e.label WHERE e.type='order' AND o.payment_status='paid' GROUP BY 1"), 'n', 'p');
        $side = static fn(int $p) => ['paid' => (int) ($paid[$p] ?? 0), 'carts' => (int) ($cart[$p]['cart'] ?? 0), 'lost' => (int) ($cart[$p]['lost'] ?? 0)];
        $sold = array_column(DB::all("SELECT i.book_id, SUM(i.qty) n FROM order_items i JOIN orders o ON o.id=i.order_id WHERE o.status NOT IN ('cancelled','refunded') AND o.created_at>=? AND o.created_at<DATE_ADD(?, INTERVAL 1 DAY) AND i.book_id IS NOT NULL GROUP BY 1", [$from, $to]), 'n', 'book_id');
        $seen = [];
        foreach (DB::all("SELECT SUBSTRING(e.path,8) slug, COUNT(DISTINCT e.visit) visits FROM analytics_events e JOIN tv ON tv.visit=e.visit WHERE tv.p=1 AND e.type='pageview' AND e.path LIKE '/books/%' GROUP BY 1") as $x) $seen[rawurldecode($x['slug'])] = (int) $x['visits'];
        $books = [];
        foreach (DB::all('SELECT id,title,slug,cover FROM books WHERE deleted_at IS NULL') as $b) if (!empty($seen[$b['slug']])) $books[] = ['id' => (int) $b['id'], 'title' => $b['title'], 'path' => '/books/' . $b['slug'], 'visits' => $seen[$b['slug']], 'sold' => (int) ($sold[$b['id']] ?? 0)];
        usort($books, static fn($a, $b) => $b['visits'] / ($b['sold'] + 1) <=> $a['visits'] / ($a['sold'] + 1));
        return self::head($from, $to, $f) + ['more' => $side(1), 'more_before' => $side(0), 'series' => Visits::series($from, $to, !$f), 'funnel' => Visits::funnel(), 'goals' => Visits::goals(), 'buyers' => ['channel' => Visits::by('channel', 12, 'orders'), 'device' => Visits::by('device', 5, 'orders'), 'entry' => Visits::by('entry', 12, 'orders')], 'books' => array_slice($books, 0, 20)];
    }

    /** Every value the filters can take, most used first. */
    public static function choices(): array
    {
        $of = static fn(string $sql, string $more = '') => array_map(strval(...), array_column(DB::all("SELECT $sql v, COUNT(*) n FROM analytics_events WHERE type='pageview' AND device<>'bot' AND $sql IS NOT NULL $more GROUP BY 1 ORDER BY 2 DESC LIMIT 200"), 'v'));
        return ['source' => $of('COALESCE(utm_source,referrer_host)'), 'campaign' => $of('utm_campaign'), 'country' => $of('country'), 'region' => $of('region'), 'city' => $of('city'), 'browser' => $of('browser'), 'os' => $of('os'), 'lang' => $of('lang'), 'path' => $of('path'), 'channel' => ['Direct', 'Search engines', 'Social media', 'Other websites', 'Email', 'Paid ads', 'Campaign links']];
    }

    /* ---------- heatmaps and recordings ---------- */

    public static function heatmaps(Request $r): array
    {
        [$from, $to] = InsightController::span($r);
        return ['pages' => Heat::pages($from, $to), 'on' => (bool) Settings::get('traffic')['heat']];
    }

    public static function map(Request $r): array
    {
        [$from, $to] = InsightController::span($r); $device = $r->query('device', 'desktop');
        if (!in_array($device, ['desktop', 'mobile', 'tablet'], true)) $device = 'desktop';
        return Heat::map($from, $to, $r->query('path') ?? throw new HttpError(422, 'Choose a page.'), $device);
    }

    public static function recordings(Request $r): array
    {
        [$from, $to] = InsightController::span($r);
        return Replays::index($r, $from, $to);
    }

    public static function recording(Request $r): array { return Replays::show($r->params['id']); }
    public static function part(Request $r): never { Replays::part($r->params['id'], (int) $r->params['part']); }

    public static function star(Request $r): array
    {
        DB::run('UPDATE replays SET starred=?, updated_at=updated_at WHERE id=?', [(int) (bool) $r->input('starred'), $r->params['id']]);
        return ['starred' => (bool) $r->input('starred')];
    }

    public static function removeRecordings(Request $r): array
    {
        $ids = array_slice(array_values(array_filter((array) $r->input('ids', []), static fn($x) => is_string($x) && preg_match('/^[a-f0-9]{16}$/', $x))), 0, 200);
        if (!$ids) throw new HttpError(422, 'Choose at least one recording.');
        $n = DB::run('DELETE FROM replays WHERE id IN (' . implode(',', array_fill(0, count($ids), '?')) . ')', $ids)->rowCount();
        Audit::log('analytics.recordings', 'recordings', null, "Deleted $n recordings");
        return ['deleted' => $n];
    }

    /* ---------- reports ---------- */

    public static function reports(): array
    {
        $names = static fn(array $x) => array_map(static fn($k, $v) => ['value' => $k, 'label' => $v], array_keys($x), $x);
        return ['ready' => Reports::READY, 'saved' => array_map(static fn($x) => Reports::find((int) $x['id']), DB::all('SELECT id FROM traffic_reports ORDER BY name LIMIT 200')), 'by' => $names(array_map(static fn($x) => $x[1], Visits::BY)), 'figures' => $names(Reports::FIGURES), 'page_figures' => $names(Reports::PAGE_FIGURES)];
    }

    public static function runReport(Request $r): array
    {
        [$from, $to] = InsightController::span($r); $filters = [];
        foreach (Visits::FILTERS as $k) $filters[$k] = $r->query($k, '');
        $c = Reports::clean(['by' => $r->query('by', ''), 'figures' => explode(',', $r->query('figures', '')), 'sort' => $r->query('sort', ''), 'filters' => $filters]);
        $out = Reports::run($c, $from, $to);
        if ($r->query('export') === 'csv') Csv::send("report-{$c['by']}-$from-to-$to", Reports::table($out['rows'], $c['by'], $c['figures']));
        return $out;
    }

    public static function createReport(Request $r): array { return Reports::save($r, null); }
    public static function saveReport(Request $r): array { return Reports::save($r, (int) $r->params['id']); }
    public static function deleteReport(Request $r): array { DB::run('DELETE FROM traffic_reports WHERE id=?', [(int) $r->params['id']]); return ['ok' => true]; }

    /* ---------- counting ---------- */

    public static function counting(): array
    {
        $n = static fn(string $sql) => (int) DB::val($sql); $geo = null;
        if (is_file(GeoFile::path())) try { $geo = (new GeoFile(GeoFile::path()))->about(); } catch (\Throwable) { $geo = ['type' => '', 'made' => '', 'bytes' => (int) filesize(GeoFile::path())]; }
        return ['settings' => Settings::forAdmin('traffic'), 'ip' => Request::ip(), 'geo' => $geo, 'stored' => [
            'events' => $n('SELECT COUNT(*) FROM analytics_events'), 'first' => DB::val('SELECT MIN(created_at) FROM analytics_events'), 'days' => $n('SELECT COUNT(*) FROM traffic_days'), 'clicks' => $n('SELECT COUNT(*) FROM heat_clicks'), 'reports' => $n('SELECT COUNT(*) FROM traffic_reports'), 'replays' => Replays::stored(),
            'bytes' => $n("SELECT COALESCE(SUM(data_length+index_length),0) FROM information_schema.tables WHERE table_schema=DATABASE() AND table_name IN ('analytics_events','traffic_days','heat_clicks')"),
        ]];
    }

    /** The city file is larger than most servers accept at once, so it arrives in pieces. */
    public static function geoUpload(Request $r): array
    {
        $dir = dirname(GeoFile::path()); $part = $r->int('part', 0, 0, 999); $of = $r->int('of', 1, 1, 1000); $raw = is_uploaded_file($_FILES['piece']['tmp_name'] ?? '') ? (string) file_get_contents($_FILES['piece']['tmp_name']) : $r->raw(); $temp = "$dir/upload.part";
        if ($raw === '' || strlen($raw) > 8_000_000) throw new HttpError(422, 'This piece of the file did not arrive. Please try again.');
        if (!is_dir($dir)) mkdir($dir, 0750, true);
        if ($part > 0 && (!is_file($temp) || (int) @file_get_contents("$dir/upload.next") !== $part)) throw new HttpError(409, 'The upload was interrupted. Please start it again.');
        if (file_put_contents($temp, $raw, $part ? FILE_APPEND : 0) === false) throw new HttpError(500, 'The file cannot be stored on the server.');
        if ($part + 1 < $of) { file_put_contents("$dir/upload.next", (string) ($part + 1)); return ['done' => false]; }
        set_time_limit(300); $new = "$dir/city.new"; @unlink("$dir/upload.next");
        try {
            $in = gzopen($temp, 'rb'); $out = fopen($new, 'wb'); $size = 0; // gzopen also reads files that are not packed
            while (!gzeof($in) && ($s = gzread($in, 1048576)) !== false && $s !== '') { $size += strlen($s); if ($size > 600_000_000) throw new \RuntimeException('This file is too large.'); fwrite($out, $s); }
            gzclose($in); fclose($out);
            $about = (new GeoFile($new))->about();
            if (is_file(GeoFile::path())) unlink(GeoFile::path());
            rename($new, GeoFile::path());
        } catch (\RuntimeException $e) { if (isset($out) && is_resource($out)) fclose($out); @unlink($new); throw new HttpError(422, $e->getMessage() . ' Choose the .mmdb or .mmdb.gz file of "IP to City Lite".'); }
        finally { if (isset($in) && is_resource($in)) gzclose($in); @unlink($temp); }
        Audit::log('analytics.places', 'settings', 'traffic', 'Added a file for states and cities');
        return ['done' => true, 'geo' => $about];
    }

    public static function geoRemove(): array
    {
        if (is_file(GeoFile::path())) unlink(GeoFile::path());
        Audit::log('analytics.places', 'settings', 'traffic', 'Removed the file for states and cities');
        return ['ok' => true];
    }

    public static function reset(Request $r): array
    {
        if ($r->str('confirm') !== 'DELETE') throw new HttpError(422, 'Type DELETE to confirm.', ['confirm' => 'Type DELETE to confirm.']);
        $sets = ['all' => ['analytics_events', 'traffic_days', 'heat_clicks', 'replays'], 'clicks' => ['heat_clicks'], 'recordings' => ['replays']];
        $tables = $sets[$r->str('what')] ?? throw new HttpError(422, 'Choose what to delete.');
        foreach ($tables as $t) DB::run('DELETE FROM ' . DB::ident($t));
        Audit::log('analytics.reset', 'settings', 'traffic', 'Deleted ' . ['all' => 'all statistics', 'clicks' => 'all clicks', 'recordings' => 'all recordings'][$r->str('what')]);
        return self::counting();
    }
}
