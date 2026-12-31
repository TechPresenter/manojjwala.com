<?php
declare(strict_types=1);

namespace App\Services;

use App\Controllers\ResourceController;
use App\Core\DB;

/**
 * Improved texts that come with an update (database/texts). A text is replaced only while it still reads exactly as it was delivered:
 * whatever was changed in the admin stays. The version before is kept under "Earlier versions".
 */
final class Texts
{
    /** @return array{changed:list<string>,kept:list<string>} */
    public static function apply(bool $try = false): array
    {
        $out = ['changed' => [], 'kept' => []];
        foreach (glob(__DIR__ . '/../../database/texts/*.php') as $file) {
            $rows = [];
            foreach (require $file as $c) {
                $table = $c['table'] ?? 'pages'; $where = $c['where'] ?? ['slug' => $c['page']]; $key = $table . json_encode($where);
                $row = $rows[$key] ??= ['table' => $table, 'was' => $r = DB::one("SELECT * FROM `$table` WHERE `" . array_key_first($where) . '`=?', [reset($where)]), 'now' => $r];
                $name = "$table/" . mb_substr((string) reset($where), 0, 60) . ' ' . (isset($c['seo']) ? "seo.{$c['seo']}" : (($c['block'] ?? '') . ' ' . $c['field']));
                if (!$row['now']) { $out['kept'][] = "$name (not found)"; continue; }
                $now = $row['now']; $done = false;
                if (isset($c['seo'])) { $seo = json_decode((string) $now['seo'], true) ?: []; if (self::swap($seo, $c['seo'], $c)) { $now['seo'] = self::json($seo); $done = true; } }
                elseif (isset($c['block'])) foreach (['blocks', 'draft_blocks'] as $column) {
                    $blocks = json_decode((string) $now[$column], true) ?: [];
                    foreach ($blocks as &$b) if ($b['type'] === $c['block'] && self::swap($b['props'], $c['field'], $c)) { $now[$column] = self::json($blocks); $done = true; break; }
                    unset($b);
                }
                else $done = self::swap($now, $c['field'], $c);
                if (!$done) { $out['kept'][] = $name; continue; }
                $rows[$key]['now'] = $now; $out['changed'][] = $name;
            }
            if (!$try) DB::tx(static function () use ($rows) {
                foreach ($rows as $x) if ($x['now'] && ($new = array_diff_assoc($x['now'], $x['was']))) {
                    $old = $x['was']; foreach (['seo', 'blocks', 'gallery', 'buy_links'] as $k) if (isset($old[$k])) $old[$k] = json_decode((string) $old[$k], true);
                    ResourceController::snapshot(isset($old['kind']) && $x['table'] === 'happenings' ? ($old['kind'] === 'activity' ? 'activities' : 'events') : $x['table'], $x['table'] === 'pages' ? array_intersect_key($old, ['id' => 1, 'title' => 1, 'blocks' => 1, 'seo' => 1]) : $old, 'Before the update');
                    DB::update($x['table'], $new, $x['was']['id']);
                }
            });
        }
        return $out;
    }

    private static function json(array $x): string { return json_encode($x, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR); }

    private static function swap(array &$at, string $field, array $c): bool
    {
        $is = $at[$field] ?? null;
        if (isset($c['end'])) { if (!$is || str_contains((string) $is, $c['end'])) return false; $at[$field] = $is . $c['end']; return true; }
        if (is_array($c['from'])) { $new = str_replace($c['from'], $c['to'], (string) $is, $n); if ($n !== count($c['from'])) return false; $at[$field] = $new; return true; }
        if (($is ?: null) !== $c['from']) return false;
        $at[$field] = $c['to'];
        return true;
    }
}
