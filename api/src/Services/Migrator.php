<?php
declare(strict_types=1);

namespace App\Services;

use App\Core\DB;

/** Applies the files in database/migrations once each, in name order. */
final class Migrator
{
    public static function statements(string $file): array
    {
        return array_filter(array_map(static fn($s) => rtrim(trim($s), ';'), explode(";\n", preg_replace('/^--.*$/m', '', str_replace("\r\n", "\n", file_get_contents($file))))));
    }

    /** @return string[] names of the files that were applied */
    public static function run(): array
    {
        DB::pdo()->exec('CREATE TABLE IF NOT EXISTS schema_migrations (name VARCHAR(190) PRIMARY KEY, applied_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4');
        $done = array_column(DB::all('SELECT name FROM schema_migrations'), 'name');
        $applied = [];
        foreach (glob(dirname(__DIR__, 2) . '/database/migrations/*.sql') as $file) {
            $name = basename($file);
            if (in_array($name, $done, true)) continue;
            foreach (self::statements($file) as $sql) DB::pdo()->exec($sql);
            DB::run('INSERT INTO schema_migrations (name) VALUES (?)', [$name]);
            $applied[] = $name;
        }
        return $applied;
    }
}
