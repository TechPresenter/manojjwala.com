<?php
declare(strict_types=1);

namespace App\Services;

use App\Core\DB;
use App\Core\HttpError;

/** Shared query and formatting logic for the content types declared in config/resources.php. */
final class Resources
{
    private static ?array $all = null;
    private const JSON_TYPES = ['tags', 'gallery', 'seo', 'json', 'repeater', 'states', 'buttons'];
    private const HEAVY = ['content', 'transcript', 'extract', 'seo'];

    public static function all(): array
    {
        return self::$all ??= array_map(self::withSchedule(...), require API_ROOT . '/config/resources.php');
    }

    /** True in SQL for rows a visitor may see now, in tables that can be scheduled. */
    public const LIVE = "status='published' AND (publish_at IS NULL OR publish_at<=NOW())";

    /** Everything shown on the website can go live by itself at a set time. In the table that is "published" with a later publish_at. */
    private static function withSchedule(array $def): array
    {
        if (empty($def['public']) || !isset($def['fields']['status'])) return $def;
        $fields = [];
        foreach ($def['fields'] as $key => $field) {
            if ($key === 'status') $field['options'] = ['draft' => 'Draft', 'published' => 'Published', 'scheduled' => 'Scheduled', 'archived' => 'Archived'];
            $fields[$key] = $field;
            if ($key === 'status') $fields['publish_at'] = ['type' => 'datetime', 'label' => 'Goes live', 'side' => true];
        }
        return ['fields' => $fields] + $def;
    }

    public static function get(string $name): array
    {
        $def = self::all()[$name] ?? throw new HttpError(404, 'Unknown content type.');
        return $def + ['name' => $name, 'title' => 'title', 'fixed' => [], 'search' => [], 'sort' => [], 'softDelete' => false, 'revisions' => false, 'public' => false, 'hidden' => [], 'filters' => [], 'readonly' => []];
    }

    public static function format(array $def, array $row): array
    {
        foreach ($def['fields'] as $key => $field) {
            if (!array_key_exists($key, $row) || $row[$key] === null) continue;
            $row[$key] = match (true) {
                in_array($field['type'], self::JSON_TYPES, true) => json_decode((string) $row[$key], true),
                $field['type'] === 'bool' => (bool) $row[$key],
                $field['type'] === 'int', in_array($field['type'], ['category', 'relation', 'media'], true) => (int) $row[$key],
                $field['type'] === 'money' => (float) $row[$key],
                default => $row[$key],
            };
        }
        $row['id'] = (int) $row['id'];
        if (isset($def['fields']['publish_at']) && ($row['status'] ?? '') === 'published') {
            $row['publish_at'] ??= $row['created_at'] ?? null; // imported with the website, before this moment was recorded
            if ($row['publish_at'] > date('Y-m-d H:i:s')) $row['status'] = 'scheduled';
        }
        if (isset($row['views'])) $row['views'] = (int) $row['views'];
        return $row;
    }

    public static function encode(array $def, array $data): array
    {
        if (isset($def['fields']['publish_at']) && ($data['status'] ?? '') === 'scheduled') $data['status'] = 'published';
        foreach ($data as $key => $value) {
            if (is_array($value)) $data[$key] = json_encode($value, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        }
        return $data;
    }

    private static function baseWhere(array $def): array
    {
        $where = []; $params = [];
        foreach ($def['fixed'] as $column => $value) { $where[] = 't.' . DB::ident($column) . '=?'; $params[] = $value; }
        return [$where, $params];
    }

    /** WHERE fragment for rows a visitor may see. */
    public static function liveWhere(array $def): array
    {
        [$where, $params] = self::baseWhere($def);
        if (isset($def['fields']['status'])) { $where[] = "t.status='published'"; }
        if (isset($def['fields']['publish_at'])) $where[] = '(t.publish_at IS NULL OR t.publish_at<=NOW())';
        if ($def['softDelete']) $where[] = 't.deleted_at IS NULL';
        return [$where, $params];
    }

    /**
     * @param array{q?:?string,sort?:?string,page?:int,per_page?:int,filters?:array,category?:?string,tag?:?string,year?:?int,when?:?string,trash?:bool,live?:bool,featured?:bool,exclude?:int} $o
     */
    public static function paginate(array $def, array $o): array
    {
        $live = $o['live'] ?? false;
        [$where, $params] = $live ? self::liveWhere($def) : self::baseWhere($def);
        if (!$live && $def['softDelete']) $where[] = 't.deleted_at IS ' . (!empty($o['trash']) ? 'NOT NULL' : 'NULL');
        if (($o['q'] ?? '') !== '' && $o['q'] !== null && $def['search']) {
            foreach (array_slice(preg_split('/\s+/u', trim($o['q'])) ?: [], 0, 6) as $word) {
                $where[] = '(' . implode(' OR ', array_map(static fn($c) => 't.' . DB::ident($c) . ' LIKE ?', $def['search'])) . ')';
                foreach ($def['search'] as $_) $params[] = DB::like($word);
            }
        }
        $status = null;
        foreach ($o['filters'] ?? [] as $column => $value) {
            if ($column === 'status' && is_scalar($value) && $value !== '' && isset($def['fields']['status'])) { $status = (string) $value; continue; }
            if (!isset($def['fields'][$column]) || !is_scalar($value) || $value === '') continue;
            $where[] = 't.' . DB::ident($column) . '=?'; $params[] = (string) $value;
        }
        $day = isset($def['fields']['starts_at']) ? 't.starts_at' : (isset($def['fields']['published_at']) ? 'COALESCE(t.published_at,t.created_at)' : (isset($def['fields']['created_at']) ? 't.created_at' : null));
        if ($day && !empty($o['from'])) { $where[] = "$day>=?"; $params[] = $o['from']; }
        if ($day && !empty($o['to'])) { $where[] = "$day<DATE_ADD(?, INTERVAL 1 DAY)"; $params[] = $o['to']; }
        $hasCategory = isset($def['fields']['category_id']);
        if ($hasCategory && ($o['category'] ?? '') !== '' && ($o['category'] ?? null) !== null) { $where[] = 'c.slug=?'; $params[] = $o['category']; }
        if (isset($def['fields']['tags']) && !empty($o['tag'])) { $where[] = 'JSON_CONTAINS(t.tags, ?)'; $params[] = json_encode($o['tag'], JSON_UNESCAPED_UNICODE); }
        $dateColumn = isset($def['fields']['starts_at']) ? 'starts_at' : (isset($def['fields']['published_at']) ? 'published_at' : (isset($def['fields']['taken_on']) ? 'taken_on' : null));
        if ($dateColumn && !empty($o['year'])) { $where[] = "YEAR(t.$dateColumn)=?"; $params[] = (int) $o['year']; }
        if (isset($def['fields']['starts_at']) && in_array($o['when'] ?? '', ['upcoming', 'past'], true)) $where[] = 'COALESCE(t.ends_at,t.starts_at)' . ($o['when'] === 'upcoming' ? '>=' : '<') . 'NOW()';
        if (!empty($o['featured']) && isset($def['fields']['featured'])) $where[] = 't.featured=1';
        if (!empty($o['exclude'])) { $where[] = 't.id<>?'; $params[] = (int) $o['exclude']; }

        $sort = $o['sort'] ?? null;
        $sort = $sort && isset($def['sort'][ltrim($sort, '-')]) ? $sort : $def['defaultSort'];
        $order = 't.' . DB::ident(ltrim($sort, '-')) . ($sort[0] === '-' ? ' DESC' : ' ASC') . ', t.id ' . ($sort[0] === '-' ? 'DESC' : 'ASC');

        $columns = ['t.id', 't.updated_at', 't.created_at', ...array_map(static fn($c) => 't.' . DB::ident($c), array_diff(array_keys($def['fields']), self::HEAVY))];
        if (isset($def['sort']['views'])) $columns[] = 't.views';
        $join = '';
        if ($hasCategory) { $join = ' LEFT JOIN categories c ON c.id=t.category_id'; $columns[] = 'c.name category_name'; $columns[] = 'c.slug category_slug'; }
        $table = DB::ident($def['table']);
        $state = isset($def['fields']['publish_at']) ? "CASE WHEN t.status='published' AND t.publish_at>NOW() THEN 'scheduled' ELSE t.status END" : 't.status';
        // How many there are of each status, before one of them is picked.
        $counts = !empty($o['counts']) && isset($def['fields']['status']) ? array_column(DB::all("SELECT $state status, COUNT(*) n FROM $table t$join" . ($where ? ' WHERE ' . implode(' AND ', $where) : '') . ' GROUP BY 1', $params), 'n', 'status') : null;
        if ($status !== null) { $where[] = "$state=?"; $params[] = $status; }
        $sqlWhere = $where ? ' WHERE ' . implode(' AND ', $where) : '';
        $perPage = max(1, min(5000, (int) ($o['per_page'] ?? 20)));
        $page = max(1, (int) ($o['page'] ?? 1));
        $total = (int) DB::val("SELECT COUNT(*) FROM $table t$join$sqlWhere", $params);
        $rows = DB::all('SELECT ' . implode(',', array_unique($columns)) . " FROM $table t$join$sqlWhere ORDER BY $order LIMIT $perPage OFFSET " . ($page - 1) * $perPage, $params);
        $rows = array_map(static fn($row) => self::format($def, $row), $rows);
        self::attachRelations($def, $rows);
        return ['items' => $rows, 'total' => $total, 'page' => $page, 'per_page' => $perPage, 'pages' => (int) max(1, ceil($total / $perPage))] + ($counts === null ? [] : ['counts' => array_map('intval', $counts)]);
    }

    private static function attachRelations(array $def, array &$rows): void
    {
        foreach ($def['fields'] as $key => $field) {
            if ($field['type'] !== 'relation') continue;
            $target = self::get($field['resource']);
            $ids = array_values(array_unique(array_filter(array_column($rows, $key))));
            if (!$ids) continue;
            $slug = isset($target['fields']['slug']) ? ',slug' : '';
            $map = array_column(DB::all('SELECT id,' . DB::ident($target['title']) . " label$slug FROM " . DB::ident($target['table']) . ' WHERE id IN (' . implode(',', array_fill(0, count($ids), '?')) . ')', $ids), null, 'id');
            foreach ($rows as &$row) $row["{$key}_label"] = $map[$row[$key] ?? 0]['label'] ?? null;
        }
    }

    public static function find(array $def, int $id): array
    {
        [$where, $params] = self::baseWhere($def);
        $row = DB::one('SELECT t.* FROM ' . DB::ident($def['table']) . ' t WHERE t.id=?' . ($where ? ' AND ' . implode(' AND ', $where) : ''), [$id, ...$params]);
        return $row ? self::format($def, $row) : throw new HttpError(404, "This {$def['singular']} no longer exists.");
    }

    public static function findLive(array $def, string $slug, bool $preview): ?array
    {
        [$where, $params] = $preview ? self::baseWhere($def) : self::liveWhere($def);
        $category = isset($def['fields']['category_id']);
        $row = DB::one('SELECT t.*' . ($category ? ',c.name category_name,c.slug category_slug' : '') . ' FROM ' . DB::ident($def['table']) . ' t' . ($category ? ' LEFT JOIN categories c ON c.id=t.category_id' : '') . ' WHERE t.slug=?' . ($where ? ' AND ' . implode(' AND ', $where) : ''), [$slug, ...$params]);
        return $row ? self::toPublic($def, self::format($def, $row)) : null;
    }

    /** An entry that went live after a redirect was made for its address takes the address back. Asked by the website and by cron. */
    public static function freeAddresses(): void
    {
        if (!DB::val('SELECT 1 FROM redirects LIMIT 1')) return;
        foreach (array_keys(self::all()) as $name) {
            $def = self::get($name);
            if (empty($def['path']) || !isset($def['fields']['publish_at'])) continue;
            [$before, $after] = explode('{slug}', $def['path'], 2);
            DB::run('DELETE r FROM redirects r JOIN ' . DB::ident($def['table']) . " t ON r.from_path=CONCAT(?,t.slug,?) WHERE t.status='published' AND t.deleted_at IS NULL AND t.publish_at<=NOW() AND t.publish_at>r.updated_at" . implode('', array_map(static fn($c, $v) => ' AND t.' . DB::ident($c) . '=' . DB::pdo()->quote((string) $v), array_keys($def['fixed']), $def['fixed'])), [$before, $after]);
        }
    }

    /** What is typed in the editor right now, saved or not, the way the website would show it. */
    public static function working(array $def, string $key): ?array
    {
        $draft = DB::one('SELECT * FROM previews WHERE id=? AND resource=?', [$key, $def['name']]);
        if (!$draft) return null;
        $row = $draft['entity_id'] ? DB::one('SELECT * FROM ' . DB::ident($def['table']) . ' WHERE id=?', [$draft['entity_id']]) : null;
        $row = self::encode($def, json_decode($draft['data'], true) ?: []) + ($row ?? array_fill_keys(array_keys($def['fields']), null) + ['id' => 0]);
        $category = isset($def['fields']['category_id']) && $row['category_id'] ? DB::one('SELECT name,slug FROM categories WHERE id=?', [$row['category_id']]) : null;
        return self::toPublic($def, ['updated_at' => date('Y-m-d H:i:s'), 'category_name' => $category['name'] ?? null, 'category_slug' => $category['slug'] ?? null] + self::format($def, $row));
    }

    public static function toPublic(array $def, array $row): array
    {
        if ($def['name'] === 'books') {
            $row['has_print'] = !empty($row['has_print']);
            $row['in_stock'] = $row['has_print'] && $row['availability'] === 'available' && (!$row['track_stock'] || $row['stock'] > 0);
            $row['ebook_ready'] = !empty($row['has_ebook']) && $row['ebook_price'] !== null && !empty($row['ebook_media_id']);
            unset($row['stock'], $row['track_stock']);
        }
        foreach ([...$def['hidden'], 'deleted_at', 'created_at', 'kind', 'publish_at'] as $key) unset($row[$key]);
        return $row;
    }
}
