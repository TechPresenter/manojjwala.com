<?php
declare(strict_types=1);

namespace App\Services;

use App\Core\Audit;
use App\Core\Auth;
use App\Core\DB;
use App\Core\HttpError;
use App\Core\Request;

/** Everything that belongs to one person's own account: picture, choices, activity, devices and stored data. */
final class Account
{
    public const FOLDER = 'profile-pictures';
    private const SIGN = ['auth.login', 'auth.logout', 'auth.session_end', 'auth.failed', 'auth.locked', 'auth.blocked', 'auth.code'];

    /* ---------- Choices ---------- */

    /** Keeps only what the admin knows. A key set to null goes back to its default. */
    public static function prefs(array $now, array $in): array
    {
        $names = static fn(mixed $v): array => array_values(array_unique(array_filter((array) $v, static fn($x) => is_string($x) && preg_match('/^[a-z_]{1,24}$/', $x))));
        foreach ($in as $key => $v) {
            if ($v === null) { unset($now[$key]); continue; }
            $value = match ($key) {
                'accent' => in_array($v, ['navy', 'violet'], true) ? $v : null,
                'start' => is_string($v) && strlen($v) < 120 && preg_match('#^/admin(/[a-z0-9_/-]*)?$#', $v) ? $v : null,
                'compact', 'beside', 'menu', 'calm' => (bool) $v,
                'dash_hide', 'dash_order' => array_slice($names($v), 0, 30),
                default => null,
            };
            if ($value !== null) $now[$key] = $value;
        }
        return $now;
    }

    /* ---------- Picture ---------- */

    /** The address of a public picture from the media library, or nothing. */
    public static function picture(mixed $url): ?string
    {
        if ($url === null || $url === '') return null;
        return is_string($url) ? (DB::val("SELECT url FROM media WHERE url=? AND kind='image' AND is_private=0", [$url]) ?: throw new HttpError(422, 'Choose a picture from the media library.', ['avatar' => 'Choose a picture from the media library.'])) : null;
    }

    public static function upload(array $user): void
    {
        $f = $_FILES['file'] ?? null;
        if (!is_array($f) || !is_string($f['tmp_name'] ?? null) || $f['error'] !== UPLOAD_ERR_OK || !is_uploaded_file($f['tmp_name'])) throw new HttpError(422, 'The picture did not arrive. Try a smaller one.');
        if (filesize($f['tmp_name']) > 5 * 1048576) throw new HttpError(422, 'Choose a picture below 5 MB.');
        if (!in_array((new \finfo(FILEINFO_MIME_TYPE))->file($f['tmp_name']), ['image/jpeg', 'image/png', 'image/webp'], true)) throw new HttpError(422, 'Choose a JPG, PNG or WebP picture.');
        $new = MediaStore::store($f['tmp_name'], 'profile-' . $user['id'] . '.webp', ['folder' => self::FOLDER, 'name' => 'profile', 'alt' => $user['name'], 'trusted' => true]);
        self::use($user, $new['url']);
    }

    /** Puts the picture in place and throws the one before away, when it was made for this purpose and nobody else shows it. */
    public static function use(array $user, ?string $url): void
    {
        DB::update('users', ['avatar' => $url], $user['id']);
        $old = $user['avatar'];
        if (!$old || $old === $url) return;
        $file = DB::one('SELECT * FROM media WHERE url=? AND folder=?', [$old, self::FOLDER]);
        if ($file && !MediaStore::usage($old, (int) $file['id'])) MediaStore::delete($file);
    }

    /* ---------- Activity ---------- */

    public static function activity(int $id, Request $r): array
    {
        $signs = implode(',', array_map(static fn($a) => "'$a'", self::SIGN));
        $where = ['user_id=?']; $p = [$id];
        $where[] = match ($r->query('kind')) { 'sign' => "action IN ($signs)", 'account' => "action LIKE 'auth.%' AND action NOT IN ($signs)", 'changes' => "action NOT LIKE 'auth.%'", default => '1=1' };
        if ($r->query('q')) { $where[] = '(summary LIKE ? OR ip LIKE ? OR entity LIKE ?)'; array_push($p, ...array_fill(0, 3, DB::like($r->query('q')))); }
        foreach (['from' => '>=', 'to' => '<='] as $key => $op) if ($t = strtotime((string) $r->query($key, ''))) { $where[] = "DATE(created_at)$op?"; $p[] = date('Y-m-d', $t); }
        $sql = implode(' AND ', $where);
        if ($r->query('export') === 'csv') Csv::send('my-activity', DB::all("SELECT created_at,action,summary,ip,user_agent FROM audit_logs WHERE $sql ORDER BY id DESC LIMIT 20000", $p));
        $per = 25; $page = $r->int('page', 1, 1, 100000); $total = (int) DB::val("SELECT COUNT(*) FROM audit_logs WHERE $sql", $p);
        return ['items' => self::rows("$sql ORDER BY id DESC LIMIT $per OFFSET " . ($page - 1) * $per, $p), 'total' => $total, 'page' => $page, 'pages' => (int) max(1, ceil($total / $per))];
    }

    private static function rows(string $sql, array $p): array
    {
        return array_map(static fn($x) => ['id' => (int) $x['id'], 'changes' => $x['changes'] ? json_decode($x['changes'], true) : null] + $x, DB::all("SELECT id,action,entity,entity_id,summary,changes,ip,user_agent,created_at FROM audit_logs WHERE $sql", $p));
    }

    /** A month at a glance. */
    public static function month(int $id): array
    {
        $signs = "'auth.login'"; $days = [];
        for ($i = 29; $i >= 0; $i--) $days[date('Y-m-d', strtotime("-$i days"))] = ['sign' => 0, 'changes' => 0];
        foreach (DB::all("SELECT DATE(created_at) day, SUM(action=$signs) sign, SUM(action NOT LIKE 'auth.%') changes FROM audit_logs WHERE user_id=? AND created_at>=? GROUP BY 1", [$id, array_key_first($days)]) as $x) if (isset($days[$x['day']])) $days[$x['day']] = ['sign' => (int) $x['sign'], 'changes' => (int) $x['changes']];
        return ['days' => array_map(static fn($day, $v) => ['day' => $day] + $v, array_keys($days), $days), 'signs' => array_sum(array_column($days, 'sign')), 'changes' => array_sum(array_column($days, 'changes')),
            'failed' => (int) DB::val("SELECT COUNT(*) FROM audit_logs WHERE user_id=? AND action IN ('auth.failed','auth.locked','auth.blocked') AND created_at>=?", [$id, array_key_first($days)])];
    }

    /* ---------- Devices ---------- */

    public static function devices(int $id, string $current = ''): array
    {
        // Two tabs that renew at the same moment have one key each, but they are one device.
        $rows = []; foreach (DB::all('SELECT t.family, t.user_agent, t.ip, t.last_used_at, (SELECT MIN(f.created_at) FROM refresh_tokens f WHERE f.family=t.family) started_at FROM refresh_tokens t WHERE t.user_id=? AND t.revoked_at IS NULL AND t.expires_at>NOW() ORDER BY t.last_used_at DESC', [$id]) as $s) $rows[$s['family']] ??= ['current' => $s['family'] === $current] + $s;
        return array_values($rows);
    }

    /* ---------- Stored data ---------- */

    /** How much the website keeps about, and from, this person. */
    public static function kept(int $id): array
    {
        $n = static fn(string $sql) => (int) DB::val($sql, [$id]);
        return [
            'activity' => $n('SELECT COUNT(*) FROM audit_logs WHERE user_id=?'), 'first' => DB::val('SELECT MIN(created_at) FROM audit_logs WHERE user_id=?', [$id]),
            'devices' => count(self::devices($id)), 'ended' => $n('SELECT COUNT(DISTINCT t.family) FROM refresh_tokens t WHERE t.user_id=? AND NOT EXISTS (SELECT 1 FROM refresh_tokens a WHERE a.family=t.family AND a.revoked_at IS NULL AND a.expires_at>NOW())'),
            'files' => $n('SELECT COUNT(*) FROM media WHERE created_by=?'), 'bytes' => $n('SELECT COALESCE(SUM(size),0) FROM media WHERE created_by=?'), 'versions' => $n('SELECT COUNT(*) FROM revisions WHERE user_id=?'),
        ];
    }

    /** Everything about this person in one file. Passwords, secret keys and codes are never part of it. */
    public static function copy(array $user): array
    {
        $id = (int) $user['id'];
        return [
            'made_at' => date(DATE_ATOM),
            'account' => ['name' => $user['name'], 'email' => $user['email'], 'role' => $user['role_name'], 'picture' => $user['avatar'], 'two_step_login' => (bool) $user['totp_enabled'], 'created_at' => $user['created_at'], 'last_login_at' => $user['last_login_at'], 'last_login_ip' => $user['last_login_ip']],
            'preferences' => (object) (json_decode((string) $user['prefs'], true) ?: []),
            'devices' => array_map(static fn($d) => array_diff_key($d, ['family' => 1, 'current' => 1]), self::devices($id)),
            'files' => DB::all('SELECT filename,url,kind,size,created_at FROM media WHERE created_by=? ORDER BY id', [$id]),
            'activity' => DB::all('SELECT created_at,action,summary,ip,user_agent FROM audit_logs WHERE user_id=? ORDER BY id DESC LIMIT 20000', [$id]),
        ];
    }

    /** One person as the user screen shows them. */
    public static function about(int $id): array
    {
        return ['month' => self::month($id), 'kept' => self::kept($id), 'devices' => array_map(static fn($d) => array_diff_key($d, ['family' => 1]), self::devices($id)), 'recent' => self::rows('user_id=? ORDER BY id DESC LIMIT 12', [$id])];
    }

    public static function endOthers(int $id, string $keep): int
    {
        $n = count(array_filter(self::devices($id), static fn($d) => $d['family'] !== $keep));
        DB::run('UPDATE refresh_tokens SET revoked_at=NOW() WHERE user_id=? AND family<>? AND revoked_at IS NULL', [$id, $keep]);
        Audit::log('auth.session_end', 'users', $id, "Signed out all other devices ($n)");
        return $n;
    }

    /** The traces of visits that are over. The one that is open, and those still signed in, stay. */
    public static function forgetEnded(int $id): void
    {
        DB::run('DELETE t FROM refresh_tokens t LEFT JOIN refresh_tokens a ON a.family=t.family AND a.revoked_at IS NULL AND a.expires_at>NOW() WHERE t.user_id=? AND a.id IS NULL', [$id]);
        Audit::log('auth.forget', 'users', $id, 'Removed the list of old visits');
    }
}
