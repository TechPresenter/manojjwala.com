<?php
declare(strict_types=1);

namespace App\Services;

use App\Core\DB;
use App\Core\Settings;

/** Where people click and how far they scroll. Clicks are kept without the visit they belong to. */
final class Heat
{
    /** @param array $view the page view the clicks belong to */
    public static function add(array $view, array $clicks): void
    {
        if (!Settings::get('traffic')['heat'] || $view['device'] === 'bot' || preg_match(Traffic::PRIVATE, $view['path'])) return;
        $rows = []; $int = static fn(mixed $v, int $max) => max(0, min($max, (int) $v));
        foreach ($clicks as $c) {
            if (!is_array($c) || !is_string($c['s'] ?? null) || $c['s'] === '' || strlen($c['s']) > 400 || preg_match('/[<>{}]/', $c['s'])) continue;
            array_push($rows, $view['path'], $view['title'], date('Y-m-d'), $view['device'], in_array($c['k'] ?? '', ['rage', 'dead'], true) ? $c['k'] : 'click', $c['s'], mb_substr(trim((string) preg_replace('/\s+/u', ' ', is_string($c['l'] ?? null) ? $c['l'] : '')), 0, 120) ?: null, $int($c['ox'] ?? 500, 1000), $int($c['oy'] ?? 500, 1000), $int($c['x'] ?? 0, 1000), $int($c['y'] ?? 0, 500000));
        }
        if ($rows) DB::run('INSERT INTO heat_clicks (path,title,day,device,kind,selector,label,ox,oy,x,y) VALUES ' . implode(',', array_fill(0, intdiv(count($rows), 11), '(?,?,?,?,?,?,?,?,?,?,?)')), $rows);
    }

    private static function where(string $from, string $to, array $f): array
    {
        $sql = 'day BETWEEN ? AND ?'; $p = [$from, $to];
        foreach (['path', 'device'] as $k) if (!empty($f[$k])) { $sql .= " AND $k=?"; $p[] = $f[$k]; }
        return [$sql, $p];
    }

    public static function counts(string $from, string $to, array $f): array
    {
        [$w, $p] = self::where($from, $to, $f);
        return array_map('intval', DB::one("SELECT COALESCE(SUM(kind='click'),0) clicks, COALESCE(SUM(kind='rage'),0) rage, COALESCE(SUM(kind='dead'),0) dead FROM heat_clicks WHERE $w", $p));
    }

    public static function stuck(string $from, string $to, array $f, int $limit = 50): array
    {
        [$w, $p] = self::where($from, $to, $f);
        return array_map(static fn($x) => ['rage' => (int) $x['rage'], 'dead' => (int) $x['dead']] + $x, DB::all("SELECT MAX(label) label, path, MAX(title) title, MAX(device) device, SUM(kind='rage') rage, SUM(kind='dead') dead FROM heat_clicks WHERE $w AND kind<>'click' GROUP BY path, selector ORDER BY 5*SUM(kind='rage')+SUM(kind='dead') DESC LIMIT $limit", $p));
    }

    public static function clicked(string $from, string $to, array $f, int $limit = 40): array
    {
        [$w, $p] = self::where($from, $to, $f);
        return array_map(static fn($x) => ['n' => (int) $x['n']] + $x, DB::all("SELECT label, path, MAX(title) title, COUNT(*) n FROM heat_clicks WHERE $w AND kind='click' AND label IS NOT NULL GROUP BY path, label ORDER BY 4 DESC LIMIT $limit", $p));
    }

    /** @return array{views:int,reach:array<int,array{to:int,share:float}>} how many views reach each tenth of the page */
    public static function reach(string $from, string $to, array $f): array
    {
        $sql = "type='pageview' AND device<>'bot' AND scroll IS NOT NULL AND created_at>=? AND created_at<DATE_ADD(?, INTERVAL 1 DAY)"; $p = [$from, $to];
        foreach (['path', 'device'] as $k) if (!empty($f[$k])) { $sql .= " AND $k=?"; $p[] = $f[$k]; }
        $n = array_column(DB::all("SELECT LEAST(100,FLOOR(scroll/5)*5) s, COUNT(*) n FROM analytics_events WHERE $sql GROUP BY 1", $p), 'n', 's'); $all = array_sum($n); $out = [];
        for ($t = 5; $t <= 100; $t += 5) $out[] = ['to' => $t, 'share' => $all ? round(100 * array_sum(array_filter($n, static fn($s) => $s >= $t, ARRAY_FILTER_USE_KEY)) / $all, 1) : 0.0];
        return ['views' => (int) $all, 'reach' => $out];
    }

    /** Pages with something to show, most views first. */
    public static function pages(string $from, string $to): array
    {
        $views = DB::all("SELECT path, MAX(title) title, COUNT(*) views, SUM(device='mobile') mobile, SUM(device='tablet') tablet, SUM(device='desktop') desktop, ROUND(AVG(scroll)) scroll FROM analytics_events WHERE type='pageview' AND device<>'bot' AND created_at>=? AND created_at<DATE_ADD(?, INTERVAL 1 DAY) GROUP BY path ORDER BY 3 DESC LIMIT 300", [$from, $to]);
        $clicks = array_column(DB::all("SELECT path, SUM(kind='click') clicks, SUM(kind='rage') rage, SUM(kind='dead') dead FROM heat_clicks WHERE day BETWEEN ? AND ? GROUP BY path", [$from, $to]), null, 'path'); $out = [];
        foreach ($views as $v) if (!preg_match(Traffic::PRIVATE, $v['path'])) $out[] = ['path' => $v['path'], 'title' => $v['title'], 'views' => (int) $v['views'], 'mobile' => (int) $v['mobile'], 'tablet' => (int) $v['tablet'], 'desktop' => (int) $v['desktop'], 'scroll' => $v['scroll'] === null ? null : (int) $v['scroll'], 'clicks' => (int) ($clicks[$v['path']]['clicks'] ?? 0), 'rage' => (int) ($clicks[$v['path']]['rage'] ?? 0), 'dead' => (int) ($clicks[$v['path']]['dead'] ?? 0)];
        return $out;
    }

    public static function map(string $from, string $to, string $path, string $device): array
    {
        [$w, $p] = self::where($from, $to, ['path' => $path, 'device' => $device]);
        $spots = array_map(static fn($x) => ['s' => $x['selector'], 'l' => $x['label'], 'k' => $x['kind'], 'ox' => (int) $x['ox'], 'oy' => (int) $x['oy'], 'x' => (int) $x['x'], 'y' => (int) $x['y'], 'n' => (int) $x['n']], DB::all("SELECT selector, kind, ROUND(ox/50)*50 ox, ROUND(oy/50)*50 oy, ROUND(AVG(x)) x, ROUND(AVG(y)) y, MAX(label) label, COUNT(*) n FROM heat_clicks WHERE $w GROUP BY 1,2,3,4 ORDER BY 7 DESC LIMIT 4000", $p));
        $items = array_map(static fn($x) => ['s' => $x['selector'], 'label' => $x['label'], 'clicks' => (int) $x['clicks'], 'rage' => (int) $x['rage'], 'dead' => (int) $x['dead']], DB::all("SELECT selector, MAX(label) label, SUM(kind='click') clicks, SUM(kind='rage') rage, SUM(kind='dead') dead FROM heat_clicks WHERE $w GROUP BY selector ORDER BY COUNT(*) DESC LIMIT 60", $p));
        $row = DB::one("SELECT COUNT(*) views, ROUND(AVG(NULLIF(seconds,0))) seconds, ROUND(AVG(scroll)) scroll, ROUND(AVG(screen)) screen FROM analytics_events WHERE type='pageview' AND path=? AND device=? AND created_at>=? AND created_at<DATE_ADD(?, INTERVAL 1 DAY)", [$path, $device, $from, $to]);
        return ['spots' => $spots, 'items' => $items, 'counts' => self::counts($from, $to, ['path' => $path, 'device' => $device]), 'views' => (int) $row['views'], 'seconds' => (int) $row['seconds'], 'scroll' => (int) $row['scroll'], 'screen' => (int) $row['screen']] + ['reach' => self::reach($from, $to, ['path' => $path, 'device' => $device])['reach']];
    }
}
