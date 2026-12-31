<?php
declare(strict_types=1);

namespace App\Services;

use App\Core\DB;

/** Puts single steps together into visits, and answers every question of the Analytics screens from them. */
final class Visits
{
    /** What visits can be grouped by: column of the temporary table => label. "page" is counted from the page views themselves. */
    public const BY = [
        'channel' => ['channel', 'Channel'], 'source' => ["COALESCE(source,'Direct')", 'Source'], 'campaign' => ['campaign', 'Campaign'], 'entry' => ['entry', 'First page'], 'exit' => ['leaves', 'Last page'], 'page' => ['', 'Page'],
        'country' => ['country', 'Country'], 'region' => ['region', 'State'], 'city' => ['city', 'City'], 'device' => ['device', 'Device'], 'browser' => ['browser', 'Browser'], 'os' => ['os', 'System'], 'lang' => ['lang', 'Language'], 'back' => ['back', 'New or returning'],
        'day' => ['DATE(at)', 'Day'], 'weekday' => ['WEEKDAY(at)', 'Weekday'], 'hour' => ['HOUR(at)', 'Hour'], 'month' => ["DATE_FORMAT(at,'%Y-%m')", 'Month'],
    ];
    public const FILTERS = ['path', 'channel', 'source', 'campaign', 'entry', 'country', 'region', 'city', 'device', 'browser', 'os', 'lang', 'back'];
    private const FIGURES = 'COUNT(*) visits, COUNT(DISTINCT visitor) visitors, COALESCE(SUM(views),0) views, COALESCE(SUM(bounce),0) bounces, COALESCE(SUM(secs),0) secs, COALESCE(SUM(orders),0) orders, COALESCE(SUM(revenue),0) revenue, COALESCE(SUM(acts>0),0) acted';

    public static function before(string $from, string $to): array
    {
        $days = (int) round((strtotime($to) - strtotime($from)) / 86400) + 1;
        return [date('Y-m-d', strtotime("$from -$days days")), date('Y-m-d', strtotime("$from -1 day")), $days];
    }

    /** Builds the visits of a period, and of the one before it (p = 0), as a temporary table. */
    public static function open(string $from, string $to, array $filters = [], bool $compare = true): void
    {
        $start = $compare ? self::before($from, $to)[0] : $from; $pdo = DB::pdo();
        $pdo->exec('DROP TEMPORARY TABLE IF EXISTS tv0, tv');
        $goals = "'" . implode("','", array_keys(Traffic::GOALS)) . "'";
        DB::run("CREATE TEMPORARY TABLE tv0 (KEY (a), KEY (b)) AS SELECT visit, MIN(visitor) visitor, MIN(IF(type='pageview',id,NULL)) a, MAX(IF(type='pageview',id,NULL)) b, SUM(type='pageview') views, SUM(type IN ($goals)) acts, SUM(type NOT IN ('pageview','js_error')) steps,
            TIMESTAMPDIFF(SECOND,MIN(created_at),MAX(created_at)) span, COALESCE(SUM(seconds),0) active, MAX(returning_visitor) back, MAX(type='pageview' AND path LIKE '/books/%') book, MAX(type='add_to_cart') cart, MAX(type='pageview' AND path='/checkout') pay, MAX(type='order') ordered
            FROM analytics_events WHERE created_at>=? AND created_at<DATE_ADD(?, INTERVAL 1 DAY) AND device<>'bot' AND visit IS NOT NULL GROUP BY visit HAVING views>0", [$start, $to]);
        DB::run("CREATE TEMPORARY TABLE tv (orders INT NOT NULL DEFAULT 0, revenue DECIMAL(12,2) NOT NULL DEFAULT 0, KEY (visit), KEY (p)) AS SELECT x.visit, x.visitor, IF(e.created_at>=?,1,0) p, e.created_at at, e.device, e.browser, e.os, e.country, e.region, e.city, e.lang, x.back, COALESCE(e.utm_source,e.referrer_host) source, " . Traffic::channelSql('e') . " channel, e.utm_campaign campaign, e.path entry, l.path leaves, x.views, x.acts,
            GREATEST(x.span+COALESCE(l.seconds,0),x.active) secs, (x.views<=1 AND x.steps=0) bounce, x.book, x.cart, x.pay, x.ordered FROM tv0 x JOIN analytics_events e ON e.id=x.a JOIN analytics_events l ON l.id=x.b", [$from]);
        DB::run("UPDATE tv JOIN (SELECT e.visit v, COUNT(*) n, COALESCE(SUM(IF(o.payment_status='paid',o.total,0)),0) paid FROM analytics_events e LEFT JOIN orders o ON o.number=e.label WHERE e.type='order' AND e.visit IS NOT NULL AND e.created_at>=? GROUP BY e.visit) x ON x.v=tv.visit SET tv.orders=x.n, tv.revenue=x.paid", [$start]);
        foreach (self::FILTERS as $key) {
            $v = $filters[$key] ?? null;
            if ($v === null || $v === '') continue;
            if ($key === 'path') DB::run("DELETE FROM tv WHERE visit NOT IN (SELECT visit FROM analytics_events WHERE created_at>=? AND path=? AND type='pageview' AND visit IS NOT NULL)", [$start, $v]);
            elseif ($key === 'source' && $v === 'Direct') $pdo->exec('DELETE FROM tv WHERE source IS NOT NULL');
            else DB::run("DELETE FROM tv WHERE NOT ($key <=> ?)", [$v]);
        }
    }

    private static function figures(array $x): array
    {
        $n = (int) $x['visits'];
        return ['visits' => $n, 'visitors' => (int) $x['visitors'], 'views' => (int) $x['views'], 'bounce' => $n ? round(100 * $x['bounces'] / $n, 1) : 0.0, 'seconds' => $n ? (int) round($x['secs'] / $n) : 0, 'per_visit' => $n ? round($x['views'] / $n, 1) : 0.0, 'orders' => (int) $x['orders'], 'revenue' => (float) $x['revenue'], 'rate' => $n ? round(100 * $x['orders'] / $n, 2) : 0.0, 'acted' => $n ? round(100 * $x['acted'] / $n, 1) : 0.0];
    }

    /** Finished days whose single visits were deleted already. */
    private static function kept(string $from, string $to): array
    {
        $first = DB::val('SELECT MIN(DATE(created_at)) FROM analytics_events') ?? date('Y-m-d');
        return DB::all('SELECT day, visits, visitors, views, bounces, seconds secs, orders, revenue, acted FROM traffic_days WHERE day BETWEEN ? AND ? AND day<?', [$from, $to, $first]);
    }

    /** @return array{now:array,before:array} */
    public static function totals(string $from, string $to, bool $whole): array
    {
        [$bf, $bt] = self::before($from, $to); $out = [];
        foreach (['now' => [1, $from, $to], 'before' => [0, $bf, $bt]] as $name => [$p, $a, $b]) {
            $x = DB::one('SELECT ' . self::FIGURES . ' FROM tv WHERE p=?', [$p]);
            if ($whole) foreach (self::kept($a, $b) as $d) foreach (array_keys($x) as $k) $x[$k] += $d[$k];
            $out[$name] = self::figures($x);
        }
        return $out;
    }

    /** One row a day, or an hour when the period is one day; "…_before" is the same day of the period before. */
    public static function series(string $from, string $to, bool $whole): array
    {
        [$bf, , $days] = self::before($from, $to); $hours = $days === 1;
        $by = $hours ? "CONCAT(DATE(at),' ',LPAD(HOUR(at),2,'0'),':00')" : 'DATE(at)';
        $rows = array_column(DB::all("SELECT $by k, " . self::FIGURES . ' FROM tv GROUP BY 1'), null, 'k');
        if ($whole && !$hours) $rows += array_column(self::kept($bf, $to), null, 'day');
        $keys = ['visitors', 'visits', 'views', 'orders', 'revenue']; $out = [];
        for ($i = 0, $n = $hours ? 24 : $days; $i < $n; $i++) {
            $now = $hours ? sprintf('%s %02d:00', $from, $i) : date('Y-m-d', strtotime("$from +$i days")); $then = $hours ? sprintf('%s %02d:00', $bf, $i) : date('Y-m-d', strtotime("$bf +$i days"));
            $row = ['day' => $now];
            foreach ($keys as $k) { $row[$k] = 0 + ($rows[$now][$k] ?? 0); $row["{$k}_before"] = 0 + ($rows[$then][$k] ?? 0); }
            $out[] = $row;
        }
        return $out;
    }

    /** @return array<int,array> visits grouped by one of BY, most visits first; "before" is the number of visits in the period before */
    public static function by(string $key, int $limit = 200, string $order = 'visits'): array
    {
        if ($key === 'page') return self::pages($limit);
        $col = self::BY[$key][0]; $known = in_array($key, ['campaign', 'region', 'city', 'lang'], true) ? "AND $col IS NOT NULL" : '';
        $rows = DB::all("SELECT $col label, " . self::FIGURES . " FROM tv WHERE p=1 $known GROUP BY 1 ORDER BY " . (in_array($key, ['day', 'weekday', 'hour', 'month'], true) ? '1' : (in_array($order, ['orders', 'revenue'], true) ? "$order DESC, visits DESC" : 'visits DESC')) . " LIMIT $limit");
        $before = array_column(DB::all("SELECT COALESCE($col,'') label, COUNT(*) n FROM tv WHERE p=0 GROUP BY 1"), 'n', 'label');
        return array_map(static fn($x) => ['label' => $x['label'] === null ? null : (string) $x['label'], 'before' => (int) ($before[(string) $x['label']] ?? 0)] + self::figures($x), $rows);
    }

    public static function pages(int $limit = 200): array
    {
        $rows = DB::all("SELECT e.path label, MAX(e.title) title, COUNT(*) views, COUNT(DISTINCT e.visit) visits, COUNT(DISTINCT e.visitor) visitors, ROUND(AVG(NULLIF(e.seconds,0))) seconds, ROUND(AVG(e.scroll)) scroll FROM analytics_events e JOIN tv ON tv.visit=e.visit WHERE tv.p=1 AND e.type='pageview' GROUP BY e.path ORDER BY 3 DESC LIMIT $limit");
        $in = array_column(DB::all('SELECT entry, COUNT(*) n, ROUND(100*AVG(bounce),1) bounce FROM tv WHERE p=1 GROUP BY 1'), null, 'entry');
        $out = array_column(DB::all('SELECT leaves, COUNT(*) n FROM tv WHERE p=1 GROUP BY 1'), 'n', 'leaves');
        $before = array_column(DB::all("SELECT e.path, COUNT(*) n FROM analytics_events e JOIN tv ON tv.visit=e.visit WHERE tv.p=0 AND e.type='pageview' GROUP BY 1"), 'n', 'path');
        return array_map(static fn($x) => ['label' => $x['label'], 'title' => $x['title'], 'views' => (int) $x['views'], 'visits' => (int) $x['visits'], 'visitors' => (int) $x['visitors'], 'seconds' => (int) $x['seconds'], 'scroll' => $x['scroll'] === null ? null : (int) $x['scroll'], 'entries' => (int) ($in[$x['label']]['n'] ?? 0), 'bounce' => isset($in[$x['label']]) ? (float) $in[$x['label']]['bounce'] : null, 'exits' => (int) ($out[$x['label']] ?? 0), 'before' => (int) ($before[$x['label']] ?? 0)], $rows);
    }

    /** Labels of one kind of step, such as what was searched for. */
    public static function labels(string $type, int $limit = 15): array
    {
        return array_map(static fn($x) => ['label' => (string) $x['label'], 'views' => (int) $x['views'], 'visits' => (int) $x['visits']], DB::all("SELECT e.label, COUNT(*) views, COUNT(DISTINCT e.visit) visits FROM analytics_events e JOIN tv ON tv.visit=e.visit WHERE tv.p=1 AND e.type=? AND e.label IS NOT NULL GROUP BY 1 ORDER BY 2 DESC LIMIT $limit", [$type]));
    }

    /** @return int[][] visits by weekday (Monday first) and hour */
    public static function hours(): array
    {
        $out = array_fill(0, 7, array_fill(0, 24, 0));
        foreach (DB::all('SELECT WEEKDAY(at) d, HOUR(at) h, COUNT(*) n FROM tv WHERE p=1 GROUP BY 1,2') as $x) $out[(int) $x['d']][(int) $x['h']] = (int) $x['n'];
        return $out;
    }

    public static function goals(): array
    {
        $visits = (int) DB::val('SELECT COUNT(*) FROM tv WHERE p=1');
        $n = []; foreach ([1, 0] as $p) $n[$p] = array_column(DB::all("SELECT e.type, COUNT(*) n, COUNT(DISTINCT e.visit) v, COALESCE(SUM(e.value),0) value FROM analytics_events e JOIN tv ON tv.visit=e.visit WHERE tv.p=? AND e.type NOT IN ('pageview','js_error') GROUP BY e.type", [$p]), null, 'type');
        $out = [];
        foreach (Traffic::GOALS as $key => [$label]) $out[] = ['key' => $key, 'label' => $label, 'count' => (int) ($n[1][$key]['n'] ?? 0), 'people' => (int) ($n[1][$key]['v'] ?? 0), 'value' => (float) ($n[1][$key]['value'] ?? 0), 'rate' => $visits ? round(100 * ($n[1][$key]['v'] ?? 0) / $visits, 1) : 0.0, 'before' => (int) ($n[0][$key]['n'] ?? 0)];
        return $out;
    }

    public static function funnel(): array
    {
        $f = DB::one('SELECT COUNT(*) a, COALESCE(SUM(book),0) b, COALESCE(SUM(cart),0) c, COALESCE(SUM(pay),0) d, COALESCE(SUM(ordered),0) e FROM tv WHERE p=1');
        return [['label' => 'Visits', 'n' => (int) $f['a']], ['label' => 'Looked at a book', 'n' => (int) $f['b']], ['label' => 'Put a book in the cart', 'n' => (int) $f['c']], ['label' => 'Went to the checkout', 'n' => (int) $f['d']], ['label' => 'Placed an order', 'n' => (int) $f['e']]];
    }

    /** Clear changes in one sentence each. Small numbers are left alone, since they jump by themselves. */
    public static function notes(array $now, array $before): array
    {
        $out = []; $pct = static fn(float $a, float $b) => $b > 0 ? (int) round(100 * ($a - $b) / $b) : 0;
        $add = static function (string $tone, string $text, string $href) use (&$out): void { $out[] = compact('tone', 'text', 'href'); };
        $p = $pct($now['visits'], $before['visits']);
        if ($before['visits'] >= 20 && abs($p) >= 20) $add($p > 0 ? 'good' : 'bad', $p > 0 ? "Visits rose by $p%, from {$before['visits']} to {$now['visits']}." : 'Visits fell by ' . -$p . "%, from {$before['visits']} to {$now['visits']}.", '/admin/analytics/sources');
        if ($now['orders'] + $before['orders'] >= 5 && abs($p = $pct($now['orders'], $before['orders'])) >= 30) $add($p > 0 ? 'good' : 'bad', $p > 0 ? "Orders rose by $p%, from {$before['orders']} to {$now['orders']}." : 'Orders fell by ' . -$p . "%, from {$before['orders']} to {$now['orders']}.", '/admin/analytics/conversions');
        if ($before['visits'] >= 20) {
            foreach (self::by('source', 60) as $s) {
                if ($s['visits'] >= 15 && $s['visits'] >= 2 * max(1, $s['before']) && $s['label'] !== 'Direct') { $add('good', $s['before'] ? "{$s['label']} brings more visitors than before: {$s['visits']} visits instead of {$s['before']}." : "{$s['label']} is new and brought {$s['visits']} visits.", '/admin/analytics/sources?source=' . rawurlencode($s['label'])); break; }
            }
            foreach (DB::all("SELECT COALESCE(source,'Direct') label, SUM(p=0) b, SUM(p=1) n FROM tv GROUP BY 1 HAVING b>=20 AND n<b*0.5 ORDER BY SUM(p=0)-SUM(p=1) DESC LIMIT 1") as $s) $add('bad', "{$s['label']} brings fewer visitors: {$s['n']} visits instead of {$s['b']}.", '/admin/analytics/sources?source=' . rawurlencode($s['label']));
        }
        if ($now['visits'] >= 40) {
            foreach (DB::all('SELECT entry, COUNT(*) n, ROUND(100*AVG(bounce)) b FROM tv WHERE p=1 GROUP BY 1 HAVING n>=20 AND b>=75 ORDER BY n DESC LIMIT 1') as $x) $add('warn', "{$x['b']}% of the {$x['n']} visits that begin on " . rawurldecode($x['entry']) . ' end there at once.', '/admin/analytics/pages?entry=' . rawurlencode($x['entry']));
            $d = array_column(DB::all("SELECT device, COUNT(*) n, 100*AVG(bounce) b FROM tv WHERE p=1 AND device IN ('mobile','desktop') GROUP BY 1"), null, 'device');
            if (($d['mobile']['n'] ?? 0) >= 50 && ($d['desktop']['n'] ?? 0) >= 50 && $d['mobile']['b'] - $d['desktop']['b'] >= 15) $add('warn', 'On phones ' . round($d['mobile']['b']) . '% leave after one page, on computers only ' . round($d['desktop']['b']) . '%.', '/admin/analytics/audience');
        }
        return $out;
    }

    /** Stores the totals of whole days, before single visits are deleted. */
    public static function keepTotals(string $from, string $to): void
    {
        self::open($from, $to, [], false);
        DB::pdo()->exec('REPLACE INTO traffic_days (day,views,visits,visitors,bounces,acted,seconds,orders,revenue) SELECT DATE(at), SUM(views), COUNT(*), COUNT(DISTINCT visitor), SUM(bounce), SUM(acts>0), SUM(secs), SUM(orders), SUM(revenue) FROM tv GROUP BY DATE(at)');
    }
}
