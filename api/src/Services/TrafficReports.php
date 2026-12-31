<?php
declare(strict_types=1);

namespace App\Services;

use App\Core\DB;
use App\Core\HttpError;
use App\Core\Request;

/** Ready-made and saved reports: one way to group the visits, some figures, some filters. */
final class TrafficReports
{
    public const FIGURES = ['visits' => 'Visits', 'visitors' => 'Visitors', 'views' => 'Page views', 'per_visit' => 'Pages per visit', 'seconds' => 'Average visit (seconds)', 'bounce' => 'Bounce rate (%)', 'orders' => 'Orders', 'revenue' => 'Sales', 'rate' => 'Visits with an order (%)', 'acted' => 'Visits with a goal (%)'];
    public const PAGE_FIGURES = ['views' => 'Page views', 'visits' => 'Visits', 'visitors' => 'Visitors', 'seconds' => 'Time on the page (seconds)', 'scroll' => 'Read to (%)', 'entries' => 'Visits that begin here', 'bounce' => 'Bounce rate (%)', 'exits' => 'Visits that end here'];
    public const READY = [
        ['key' => 'sources', 'name' => 'Best sources', 'text' => 'Which websites and links bring readers who also buy.', 'config' => ['by' => 'source', 'figures' => ['visits', 'per_visit', 'bounce', 'orders', 'revenue', 'rate'], 'sort' => 'visits']],
        ['key' => 'campaigns', 'name' => 'Campaign results', 'text' => 'Every link with a campaign name: newsletters, posts and ads.', 'config' => ['by' => 'campaign', 'figures' => ['visits', 'visitors', 'bounce', 'acted', 'orders', 'revenue'], 'sort' => 'visits']],
        ['key' => 'losing', 'name' => 'Pages that lose visitors', 'text' => 'First pages after which people leave at once.', 'config' => ['by' => 'entry', 'figures' => ['visits', 'bounce', 'seconds', 'acted'], 'sort' => 'bounce']],
        ['key' => 'pages', 'name' => 'Pages read to the end', 'text' => 'How far each page is read and how long people stay.', 'config' => ['by' => 'page', 'figures' => ['views', 'visitors', 'seconds', 'scroll'], 'sort' => 'scroll']],
        ['key' => 'devices', 'name' => 'Phones against computers', 'text' => 'Whether the website works as well on a phone.', 'config' => ['by' => 'device', 'figures' => ['visits', 'per_visit', 'seconds', 'bounce', 'orders', 'rate'], 'sort' => 'visits']],
        ['key' => 'places', 'name' => 'Places that buy', 'text' => 'Where the orders come from.', 'config' => ['by' => 'region', 'figures' => ['visits', 'visitors', 'orders', 'revenue', 'rate'], 'sort' => 'orders']],
        ['key' => 'weekdays', 'name' => 'Weekdays', 'text' => 'The best day to publish or to send a newsletter.', 'config' => ['by' => 'weekday', 'figures' => ['visits', 'visitors', 'views', 'orders'], 'sort' => 'label']],
    ];

    public static function clean(mixed $x): array
    {
        $x = is_array($x) ? $x : []; $by = $x['by'] ?? '';
        if (!is_string($by) || !isset(Visits::BY[$by])) throw new HttpError(422, 'Choose what to group by.', ['by' => 'Choose what to group by.']);
        $all = $by === 'page' ? self::PAGE_FIGURES : self::FIGURES;
        $figures = array_values(array_intersect(array_keys($all), is_array($x['figures'] ?? null) ? $x['figures'] : []));
        if (!$figures) throw new HttpError(422, 'Choose at least one figure.', ['figures' => 'Choose at least one figure.']);
        $filters = [];
        foreach (Visits::FILTERS as $k) if (is_string($x['filters'][$k] ?? null) && $x['filters'][$k] !== '') $filters[$k] = mb_substr($x['filters'][$k], 0, 255);
        $sort = is_string($x['sort'] ?? null) && ($x['sort'] === 'label' || in_array($x['sort'], $figures, true)) ? $x['sort'] : $figures[0];
        return ['by' => $by, 'figures' => $figures, 'filters' => $filters, 'sort' => $sort];
    }

    public static function run(array $c, string $from, string $to): array
    {
        Visits::open($from, $to, $c['filters']);
        $rows = Visits::by($c['by'], 1000);
        if ($c['sort'] !== 'label') usort($rows, static fn($a, $b) => ($b[$c['sort']] ?? -1) <=> ($a[$c['sort']] ?? -1) ?: ($b['visits'] <=> $a['visits']));
        $t = Visits::totals($from, $to, !$c['filters']);
        return ['config' => $c, 'from' => $from, 'to' => $to, 'rows' => $rows, 'totals' => $t['now'], 'previous' => $t['before']];
    }

    public static function label(string $by, ?string $v): string
    {
        return match (true) {
            $by === 'back' => $v === null ? 'Not known' : ($v === '1' ? 'Returning' : 'New'), $v === null || $v === '' => 'Not known',
            $by === 'weekday' => ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'][(int) $v] ?? $v, $by === 'hour' => sprintf('%02d:00', (int) $v), $by === 'device' => ['desktop' => 'Computer', 'mobile' => 'Phone', 'tablet' => 'Tablet'][$v] ?? $v,
            in_array($by, ['page', 'entry', 'exit'], true) => rawurldecode($v), default => $v,
        };
    }

    /** @return array<int,array<string,mixed>> rows for a CSV file */
    public static function table(array $rows, string $by, array $figures): array
    {
        $names = $by === 'page' ? self::PAGE_FIGURES : self::FIGURES;
        return array_map(static function ($x) use ($by, $figures, $names) {
            $out = [Visits::BY[$by][1] => self::label($by, $x['label'])];
            foreach ($figures as $f) $out[$names[$f]] = $x[$f] ?? '';
            return $out;
        }, $rows);
    }

    public static function save(Request $r, ?int $id): array
    {
        $name = $r->str('name', 160);
        if ($name === '') throw new HttpError(422, 'Give the report a name.', ['name' => 'Give the report a name.']);
        $row = ['name' => $name, 'config' => json_encode(self::clean($r->input('config')), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)];
        if ($id === null) $id = DB::insert('traffic_reports', $row + ['created_by' => mb_substr((string) (\App\Core\Auth::user()['name'] ?? ''), 0, 120) ?: null]);
        else { self::find($id); DB::update('traffic_reports', $row, $id); }
        return self::find($id);
    }

    public static function find(int $id): array
    {
        $x = DB::one('SELECT * FROM traffic_reports WHERE id=?', [$id]) ?? throw new HttpError(404, 'This report was deleted.');
        return ['id' => (int) $x['id'], 'name' => $x['name'], 'config' => json_decode($x['config'], true), 'created_by' => $x['created_by'], 'updated_at' => $x['updated_at']];
    }
}
