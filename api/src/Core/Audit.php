<?php
declare(strict_types=1);

namespace App\Core;

final class Audit
{
    public static function log(string $action, ?string $entity = null, int|string|null $id = null, ?string $summary = null, ?array $changes = null, ?array $actor = null): void
    {
        $user = $actor ?? Auth::user();
        DB::insert('audit_logs', [
            'user_id' => $user['id'] ?? null,
            'user_name' => $user['name'] ?? null,
            'action' => $action,
            'entity' => $entity,
            'entity_id' => $id === null ? null : (string) $id,
            'summary' => $summary === null ? null : mb_substr($summary, 0, 255),
            'changes' => $changes ? json_encode($changes, JSON_UNESCAPED_UNICODE) : null,
            'ip' => PHP_SAPI === 'cli' ? null : Request::ip(),
            'user_agent' => PHP_SAPI === 'cli' ? 'cli' : Request::userAgent(),
        ]);
    }

    /** Field-level before/after, long values shortened, for the audit trail. */
    public static function diff(array $before, array $after): array
    {
        $short = static function (mixed $v): mixed {
            if (is_array($v)) $v = json_encode($v, JSON_UNESCAPED_UNICODE);
            return is_string($v) && mb_strlen($v) > 160 ? mb_substr($v, 0, 160) . '…' : $v;
        };
        $out = [];
        foreach ($after as $key => $value) {
            $old = $before[$key] ?? null;
            if ((string) (is_array($old) ? json_encode($old) : $old) !== (string) (is_array($value) ? json_encode($value) : $value)) {
                $out[$key] = [$short($old), $short($value)];
            }
        }
        return $out;
    }
}
