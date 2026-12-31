<?php
declare(strict_types=1);

namespace App\Core;

use PDO;
use PDOException;
use PDOStatement;

/** Thin PDO wrapper. Values are always bound; identifiers only ever come from config, never from input. */
final class DB
{
    private const BUSY = [2002, 1040, 1203, 1226];
    private static ?PDO $pdo = null;

    public static function pdo(): PDO
    {
        if (self::$pdo) return self::$pdo;
        $dsn = sprintf('mysql:host=%s;port=%s;dbname=%s;charset=utf8mb4', Env::get('DB_HOST', '127.0.0.1'), Env::get('DB_PORT', '3306'), Env::require('DB_NAME'));
        $options = [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC, PDO::ATTR_EMULATE_PREPARES => false];
        for ($try = 1, $until = microtime(true) + 3; ; $try++) {
            try { self::$pdo = new PDO($dsn, Env::get('DB_USER', 'root'), Env::get('DB_PASS', ''), $options); break; } catch (PDOException $e) {
                // Shared hosting turns some connections away when many open in the same moment. They work after a short wait.
                if (!in_array((int) $e->getCode(), self::BUSY, true) || microtime(true) > $until) throw $e;
                usleep(random_int(20, 60) * 1000 * min($try, 5));
            }
        }
        self::$pdo->exec("SET SESSION sql_mode='STRICT_TRANS_TABLES,NO_ZERO_DATE,NO_ZERO_IN_DATE,NO_ENGINE_SUBSTITUTION', time_zone='" . date('P') . "'");
        return self::$pdo;
    }

    public static function run(string $sql, array $params = []): PDOStatement
    {
        $statement = self::pdo()->prepare($sql);
        foreach (array_values($params) as $i => $value) {
            $type = match (true) {
                is_int($value) => PDO::PARAM_INT,
                is_bool($value) => PDO::PARAM_INT,
                $value === null => PDO::PARAM_NULL,
                default => PDO::PARAM_STR,
            };
            $statement->bindValue($i + 1, is_bool($value) ? (int) $value : $value, $type);
        }
        $statement->execute();
        return $statement;
    }

    public static function all(string $sql, array $params = []): array
    {
        return self::run($sql, $params)->fetchAll();
    }

    public static function one(string $sql, array $params = []): ?array
    {
        return self::run($sql, $params)->fetch() ?: null;
    }

    public static function val(string $sql, array $params = []): mixed
    {
        $value = self::run($sql, $params)->fetchColumn();
        return $value === false ? null : $value;
    }

    public static function insert(string $table, array $data): int
    {
        $columns = implode(',', array_map(self::ident(...), array_keys($data)));
        $marks = implode(',', array_fill(0, count($data), '?'));
        self::run('INSERT INTO ' . self::ident($table) . " ($columns) VALUES ($marks)", array_values($data));
        return (int) self::pdo()->lastInsertId();
    }

    public static function update(string $table, array $data, int|string $id, string $key = 'id'): int
    {
        if (!$data) return 0;
        $set = implode(',', array_map(static fn($c) => self::ident($c) . '=?', array_keys($data)));
        return self::run('UPDATE ' . self::ident($table) . " SET $set WHERE " . self::ident($key) . '=?', [...array_values($data), $id])->rowCount();
    }

    public static function tx(callable $work): mixed
    {
        $pdo = self::pdo();
        if ($pdo->inTransaction()) return $work();
        $pdo->beginTransaction();
        try {
            $result = $work();
            $pdo->commit();
            return $result;
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            throw $e;
        }
    }

    public static function ident(string $name): string
    {
        if (!preg_match('/^[a-z0-9_]+$/i', $name)) throw new \InvalidArgumentException("Bad identifier: $name");
        return "`$name`";
    }

    /** Escape % and _ so user input is matched literally in LIKE. */
    public static function like(string $term): string
    {
        return '%' . addcslashes($term, '%_\\') . '%';
    }
}
