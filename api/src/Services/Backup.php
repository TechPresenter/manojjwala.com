<?php
declare(strict_types=1);

namespace App\Services;

use App\Core\Audit;
use App\Core\DB;
use App\Core\Env;
use App\Core\HttpError;
use App\Core\Settings;

/**
 * Database backups as gzip'd SQL with one statement per line; optional .tar of uploaded files.
 * Written in PHP so it works on hosts without shell access.
 */
final class Backup
{
    private const SKIP_DATA = ['rate_limits', 'refresh_tokens', 'replays', 'replay_parts'];

    private static function dir(): string
    {
        $dir = Env::get('BACKUP_DIR') ?: API_ROOT . '/storage/backups';
        if (!is_dir($dir)) mkdir($dir, 0700, true);
        return $dir;
    }

    public static function all(): array
    {
        $out = [];
        foreach (glob(self::dir() . '/mj-*') ?: [] as $file) if (!str_ends_with($file, '.part')) $out[] = ['name' => basename($file), 'size' => filesize($file), 'type' => str_ends_with($file, '.tar') ? 'media' : 'database', 'created_at' => date('Y-m-d H:i:s', filemtime($file))];
        usort($out, static fn($a, $b) => strcmp($b['created_at'], $a['created_at']));
        return $out;
    }

    public static function path(string $name): string
    {
        if (!preg_match('/^mj-[a-z]+(?:-[a-z]+)*-[\d-]+-[a-f0-9]{6}\.(sql\.gz|tar)$/', $name) || !is_file(self::dir() . "/$name")) throw new HttpError(404, 'Backup not found.');
        return self::dir() . "/$name";
    }

    private static function name(string $kind, string $ext): string
    {
        return "mj-$kind-" . date('Ymd-His') . '-' . bin2hex(random_bytes(3)) . ".$ext";
    }

    public static function database(string $kind = 'database'): string
    {
        set_time_limit(300);
        $name = self::name($kind, 'sql.gz');
        $partial = self::dir() . "/$name.part";
        $gz = gzopen($partial, 'wb6');
        $pdo = DB::pdo();
        $line = static fn(string $sql) => gzwrite($gz, str_replace(["\r", "\n"], ' ', $sql) . ";\n"); // the semicolon is for phpMyAdmin
        gzwrite($gz, "-- Manoj Jwala CMS backup v1\n");
        $line('SET FOREIGN_KEY_CHECKS=0');
        $pdo->exec('START TRANSACTION WITH CONSISTENT SNAPSHOT');
        try {
            foreach ($pdo->query('SHOW TABLES')->fetchAll(\PDO::FETCH_COLUMN) as $table) {
                $line("DROP TABLE IF EXISTS `$table`");
                $line($pdo->query("SHOW CREATE TABLE `$table`")->fetch(\PDO::FETCH_NUM)[1]);
                if (in_array($table, self::SKIP_DATA, true)) continue;
                $last = 0;
                $keyed = (bool) $pdo->query("SHOW COLUMNS FROM `$table` LIKE 'id'")->fetch();
                do {
                    $rows = $keyed ? DB::all("SELECT * FROM `$table` WHERE id>? ORDER BY id LIMIT 300", [$last]) : DB::all("SELECT * FROM `$table`");
                    if ($rows) {
                        $columns = implode(',', array_map(static fn($c) => "`$c`", array_keys($rows[0])));
                        // PDO::quote escapes newlines, so every INSERT stays on one line.
                        foreach (array_chunk($rows, 50) as $chunk) $line("INSERT INTO `$table` ($columns) VALUES " . implode(',', array_map(static fn($row) => '(' . implode(',', array_map(static fn($v) => $v === null ? 'NULL' : $pdo->quote((string) $v), $row)) . ')', $chunk)));
                        $last = $keyed ? (int) end($rows)['id'] : 0;
                    }
                } while ($keyed && count($rows) === 300);
            }
        } finally {
            $pdo->exec('COMMIT');
        }
        $line('SET FOREIGN_KEY_CHECKS=1');
        gzwrite($gz, "-- end\n");
        gzclose($gz);
        rename($partial, self::dir() . "/$name");
        return $name;
    }

    /** Tar written by hand: no zip or phar extension needed, and files are streamed. */
    public static function media(): string
    {
        set_time_limit(600);
        $name = self::name('media', 'tar');
        $out = fopen(self::dir() . "/$name.part", 'wb');
        foreach (['public/media', 'storage/private'] as $root) {
            foreach (new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator($from = $root === 'public/media' ? PUBLIC_ROOT . '/media' : API_ROOT . "/$root", \FilesystemIterator::SKIP_DOTS)) as $file) {
                if (!$file->isFile()) continue;
                $path = str_replace('\\', '/', $root . substr($file->getPathname(), strlen($from)));
                if (strlen($path) > 99) { error_log("Backup skipped long path $path"); continue; }
                $head = pack('a100a8a8a8a12a12', $path, '0000644', '0000000', '0000000', sprintf('%011o', $file->getSize()), sprintf('%011o', $file->getMTime()));
                $tail = pack('a1a100a6a2a32a32a8a8a155a12', '0', '', 'ustar', '00', '', '', '', '', '', '');
                $sum = array_sum(array_map('ord', str_split($head . '        ' . $tail)));
                fwrite($out, $head . sprintf("%06o\0 ", $sum) . $tail);
                $in = fopen($file->getPathname(), 'rb');
                $bytes = stream_copy_to_stream($in, $out);
                fclose($in);
                if ($bytes % 512) fwrite($out, str_repeat("\0", 512 - $bytes % 512));
            }
        }
        fwrite($out, str_repeat("\0", 1024));
        fclose($out);
        rename(self::dir() . "/$name.part", self::dir() . "/$name");
        return $name;
    }

    /** Replaces the database with a backup. A safety copy is made first and its name returned. */
    public static function restore(string $name): string
    {
        $path = self::path($name);
        if (!str_ends_with($path, '.sql.gz')) throw new HttpError(422, 'Only database backups can be restored here. Unpack media backups into the api folder.');
        $gz = gzopen($path, 'rb');
        $first = (string) gzgets($gz);
        $complete = false;
        while (($row = gzgets($gz)) !== false) if (str_starts_with($row, '-- end')) $complete = true;
        gzclose($gz);
        if (!str_starts_with($first, '-- Manoj Jwala CMS backup v1') || !$complete) throw new HttpError(422, 'This backup file is damaged or incomplete. Nothing was changed.');
        $safety = self::database('safety');
        set_time_limit(600);
        $pdo = DB::pdo();
        // Start empty, so tables added after the backup do not stay behind half-matched.
        $pdo->exec('SET FOREIGN_KEY_CHECKS=0');
        foreach ($pdo->query('SHOW TABLES')->fetchAll(\PDO::FETCH_COLUMN) as $table) $pdo->exec('DROP TABLE ' . DB::ident($table));
        $gz = gzopen($path, 'rb');
        try {
            while (($sql = gzgets($gz)) !== false) {
                $sql = trim($sql);
                if ($sql !== '' && !str_starts_with($sql, '--')) $pdo->exec($sql);
            }
        } catch (\Throwable $e) {
            error_log('Restore failed: ' . $e->getMessage());
            throw new HttpError(500, "The restore stopped part-way. Your data before the restore is saved in $safety.");
        } finally {
            gzclose($gz);
            $pdo->exec('SET FOREIGN_KEY_CHECKS=1');
        }
        Migrator::run();
        return $safety;
    }

    public static function prune(): int
    {
        $keep = (int) Settings::get('backup')['keep'];
        $removed = 0;
        // Left behind by a backup that was cut short, for example by a restart.
        foreach (glob(self::dir() . '/mj-*.part') ?: [] as $file) if (filemtime($file) < time() - 86400) { @unlink($file); $removed++; }
        foreach (['database', 'media'] as $type) {
            foreach (array_slice(array_values(array_filter(self::all(), static fn($b) => $b['type'] === $type)), $keep) as $old) { unlink(self::path($old['name'])); $removed++; }
        }
        return $removed;
    }

    public static function runScheduled(): ?string
    {
        $cfg = Settings::get('backup');
        if (!$cfg['auto']) return null;
        $latest = array_values(array_filter(self::all(), static fn($b) => $b['type'] === 'database'))[0]['created_at'] ?? null;
        if ($latest && strtotime($latest) > time() - (int) $cfg['every_hours'] * 3600 + 300) return null;
        // What a failed try left behind: an hour's rest, then it is removed and the next try starts.
        foreach (glob(self::dir() . '/mj-*.part') ?: [] as $file) if (filemtime($file) > time() - 3600) return null; else @unlink($file);
        $name = self::database();
        if ($cfg['include_media']) self::media();
        self::prune();
        Audit::log('backups.auto', 'backups', $name, 'Automatic backup', null, ['id' => null, 'name' => 'Scheduler']);
        return $name;
    }
}
