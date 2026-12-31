<?php
declare(strict_types=1);

namespace App\Services;

use App\Core\DB;

/** Answers of Google and others, kept for a while. Without its table it simply remembers nothing. */
final class SeoStore
{
    private static ?bool $ready = null;

    /** False until the update of the database was run. */
    public static function ready(): bool
    {
        if (self::$ready !== null) return self::$ready;
        try { DB::val('SELECT 1 FROM seo_cache LIMIT 1'); return self::$ready = true; } catch (\PDOException) { return self::$ready = false; }
    }

    public static function get(string $name): mixed
    {
        if (!self::ready()) return null;
        $v = DB::val('SELECT value FROM seo_cache WHERE name=? AND until>NOW()', [$name]);
        return $v === null ? null : json_decode((string) $v, true);
    }

    public static function put(string $name, mixed $value, int $seconds): void
    {
        if (self::ready()) DB::run('REPLACE INTO seo_cache (name,value,until) VALUES (?,?,DATE_ADD(NOW(), INTERVAL ? SECOND))', [$name, json_encode($value, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE), $seconds]);
    }

    public static function forget(string $start): void
    {
        if (self::ready()) DB::run('DELETE FROM seo_cache WHERE name LIKE ?', [addcslashes($start, '%_\\') . '%']);
    }

    /** Runs the work, or gives back what it said not long ago. */
    public static function remember(string $name, int $seconds, callable $work): mixed
    {
        $v = self::get($name);
        if ($v === null) self::put($name, $v = $work(), $seconds);
        return $v;
    }

    /** True once per period, for jobs that cron calls every ten minutes. */
    public static function due(string $job, int $seconds): bool
    {
        if (!self::ready() || self::get("due:$job")) return false;
        self::put("due:$job", 1, $seconds);
        return true;
    }
}
