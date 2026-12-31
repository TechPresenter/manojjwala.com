<?php
declare(strict_types=1);

namespace App\Core;

/** Grouped settings. The groups, defaults and secret fields are declared in config/settings.php. */
final class Settings
{
    private static array $cache = [];
    private static ?array $schema = null;

    public static function schema(): array
    {
        return self::$schema ??= require API_ROOT . '/config/settings.php';
    }

    public static function group(string $group): array
    {
        return self::schema()[$group] ?? throw new HttpError(404, 'Unknown settings group.');
    }

    /** Stored values merged over the defaults; secrets decrypted. For server-side use. */
    public static function get(string $group): array
    {
        if (isset(self::$cache[$group])) return self::$cache[$group];
        $def = self::group($group);
        $defaults = $def['defaults'] ?? [];
        foreach ($def['fields'] ?? [] as $key => $field) $defaults[$key] ??= $field['default'] ?? (($field['type'] ?? '') === 'bool' ? false : '');
        $stored = json_decode((string) DB::val('SELECT v FROM settings WHERE k=?', [$group]), true) ?: [];
        foreach ($def['fields'] ?? [] as $key => $field) {
            if (($field['type'] ?? '') === 'secret' && isset($stored[$key])) $stored[$key] = Crypto::decrypt($stored[$key]);
        }
        return self::$cache[$group] = array_replace($defaults, $stored);
    }

    /** For the admin UI: secrets are replaced by a flag saying whether they are set. */
    public static function forAdmin(string $group): array
    {
        $values = self::get($group);
        foreach (self::group($group)['fields'] ?? [] as $key => $field) {
            if (($field['type'] ?? '') === 'secret') $values[$key] = ($values[$key] ?? '') !== '' ? '__set__' : '';
        }
        return $values;
    }

    public static function save(string $group, array $input): array
    {
        $def = self::group($group);
        $before = self::get($group);
        $stored = json_decode((string) DB::val('SELECT v FROM settings WHERE k=?', [$group]), true) ?: [];
        if (isset($def['fields'])) {
            foreach ($def['fields'] as $key => $field) {
                if (!array_key_exists($key, $input)) continue;
                if ($field['type'] === 'secret') {
                    if ($input[$key] === '__set__') continue;
                    $stored[$key] = $input[$key] === '' ? '' : Crypto::encrypt(trim((string) $input[$key]));
                } else {
                    $stored[$key] = Fields::clean($field, $input[$key], $key) ?? '';
                }
            }
        } else {
            // Designer groups (header, footer, theme) are free-form JSON checked by their own rules.
            $stored = Fields::scrub(array_intersect_key($input, $def['defaults']) + $stored);
        }
        DB::run('INSERT INTO settings (k,v,updated_by) VALUES (?,?,?) ON DUPLICATE KEY UPDATE v=VALUES(v), updated_by=VALUES(updated_by)', [$group, json_encode($stored, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), Auth::user()['id'] ?? null]);
        unset(self::$cache[$group]);
        $changes = Audit::diff($before, self::get($group));
        foreach ($def['fields'] ?? [] as $key => $field) if ($field['type'] === 'secret' && isset($changes[$key])) $changes[$key] = ['(hidden)', '(changed)'];
        Audit::log('settings.update', 'settings', $group, "Updated {$def['label']} settings", $changes);
        return self::forAdmin($group);
    }
}
