<?php
declare(strict_types=1);

namespace App\Core;

final class Auth
{
    public const ACCESS_TTL = 900;
    private const COOKIE = 'mj_refresh';
    private static ?array $user = null;

    public static function user(): ?array
    {
        return self::$user;
    }

    public static function require(Request $request): array
    {
        $claims = Jwt::verify($request->bearer() ?? '', 'access');
        if (!$claims) throw new HttpError(401, 'Please sign in to continue.');
        $user = self::load((int) $claims['sub']);
        $alive = DB::val('SELECT 1 FROM refresh_tokens WHERE family=? AND user_id=? AND revoked_at IS NULL AND expires_at>NOW() LIMIT 1', [$claims['fam'] ?? '', (int) $claims['sub']]);
        if (!$user || $user['status'] !== 'active' || (int) $user['token_version'] !== (int) ($claims['tv'] ?? 0) || !$alive) {
            throw new HttpError(401, 'Your session has ended. Please sign in again.');
        }
        self::checkIpAllowList();
        $user['family'] = $claims['fam'];
        return self::$user = $user;
    }

    public static function load(int $id): ?array
    {
        $user = DB::one('SELECT u.*, r.slug role_slug, r.name role_name, r.permissions FROM users u JOIN roles r ON r.id=u.role_id WHERE u.id=?', [$id]);
        if ($user) $user['permissions'] = json_decode($user['permissions'], true) ?: [];
        return $user;
    }

    public static function allows(array $permissions, string $permission): bool
    {
        [$module] = explode('.', $permission);
        return (bool) array_intersect(['*', "$module.*", $permission], $permissions);
    }

    public static function can(string $permission): void
    {
        if (!self::has($permission)) throw new HttpError(403, 'Your role does not allow this action.');
    }

    public static function has(string $permission): bool
    {
        return self::$user !== null && self::allows(self::$user['permissions'], $permission);
    }

    /** Two-step login is asked of everyone, or of the roles chosen under Security. */
    public static function needs2fa(array $user): bool
    {
        $cfg = Settings::get('security');
        return $cfg['require_2fa'] || in_array((int) $user['role_id'], array_map('intval', (array) $cfg['twofa_roles']), true);
    }

    /** True while somebody still has to switch two-step login on. Until then only the account page works. */
    public static function owes2fa(array $user): bool
    {
        return !$user['totp_enabled'] && self::needs2fa($user);
    }

    public static function checkIpAllowList(): void
    {
        $list = trim((string) (Settings::get('security')['admin_ip_allowlist'] ?? ''));
        if ($list !== '' && !\App\Services\Firewall::listed(Request::ip(), $list)) throw new HttpError(403, 'Admin access is not allowed from this network.');
    }

    /** Starts (or continues) a session: sets the refresh cookie and returns the short-lived access token. */
    public static function open(array $user, ?string $family = null): array
    {
        $days = max(1, min(90, (int) (Settings::get('security')['session_days'] ?? 14)));
        $token = Crypto::token(32);
        $family ??= bin2hex(random_bytes(16));
        DB::insert('refresh_tokens', [
            'user_id' => $user['id'], 'token_hash' => hash('sha256', $token), 'family' => $family,
            'user_agent' => Request::userAgent(), 'ip' => Request::ip(), 'expires_at' => date('Y-m-d H:i:s', time() + $days * 86400), 'last_used_at' => date('Y-m-d H:i:s'),
        ]);
        self::cookie($token, time() + $days * 86400);
        return [
            'access_token' => Jwt::issue('access', ['sub' => (int) $user['id'], 'tv' => (int) $user['token_version'], 'fam' => $family], self::ACCESS_TTL),
            'expires_in' => self::ACCESS_TTL,
            'user' => self::present($user),
            'must_setup_2fa' => self::owes2fa($user),
        ];
    }

    /** Rotates the refresh token. A replayed old token revokes the whole session family. */
    public static function refresh(): array
    {
        $token = $_COOKIE[self::COOKIE] ?? '';
        if (!is_string($token) || $token === '') throw new HttpError(401, 'Not signed in.');
        $idle = (int) Settings::get('security')['idle_hours'];
        return DB::tx(static function () use ($token, $idle): array {
            $row = DB::one('SELECT * FROM refresh_tokens WHERE token_hash=? FOR UPDATE', [hash('sha256', $token)]);
            if (!$row || strtotime($row['expires_at']) < time() || ($idle > 0 && strtotime((string) ($row['last_used_at'] ?? $row['created_at'])) < time() - $idle * 3600)) throw new HttpError(401, 'Your session has ended. Please sign in again.');
            if ($row['revoked_at'] !== null) {
                $alive = DB::val('SELECT 1 FROM refresh_tokens WHERE family=? AND revoked_at IS NULL LIMIT 1', [$row['family']]);
                // Two tabs refreshing at once is normal; a token replayed later is not.
                if (!$alive || strtotime($row['revoked_at']) < time() - 30) {
                    DB::run('UPDATE refresh_tokens SET revoked_at=NOW() WHERE family=? AND revoked_at IS NULL', [$row['family']]);
                    DB::pdo()->commit();
                    self::clearCookie();
                    throw new HttpError(401, 'Your session has ended. Please sign in again.');
                }
            }
            $user = self::load((int) $row['user_id']);
            if (!$user || $user['status'] !== 'active') throw new HttpError(401, 'This account is disabled.');
            DB::run('UPDATE refresh_tokens SET revoked_at=COALESCE(revoked_at,NOW()) WHERE id=?', [$row['id']]);
            return self::open($user, $row['family']);
        });
    }

    public static function close(): void
    {
        $token = $_COOKIE[self::COOKIE] ?? '';
        if (is_string($token) && $token !== '') {
            $family = DB::val('SELECT family FROM refresh_tokens WHERE token_hash=?', [hash('sha256', $token)]);
            if ($family) DB::run('UPDATE refresh_tokens SET revoked_at=NOW() WHERE family=? AND revoked_at IS NULL', [$family]);
        }
        self::clearCookie();
    }

    private static function cookie(string $value, int $expires): void
    {
        setcookie(self::COOKIE, $value, ['expires' => $expires, 'path' => '/api/v1/auth', 'secure' => Env::bool('COOKIE_SECURE', true), 'httponly' => true, 'samesite' => 'Strict']);
    }

    private static function clearCookie(): void
    {
        self::cookie('', time() - 3600);
    }

    public static function present(array $user): array
    {
        return [
            'id' => (int) $user['id'], 'name' => $user['name'], 'email' => $user['email'], 'avatar' => $user['avatar'],
            'role' => $user['role_name'], 'role_slug' => $user['role_slug'], 'permissions' => $user['permissions'],
            'totp_enabled' => (bool) $user['totp_enabled'], 'must_change_password' => (bool) $user['must_change_password'],
            'last_login_at' => $user['last_login_at'], 'created_at' => $user['created_at'],
            'recovery_left' => count(json_decode((string) $user['recovery_codes'], true) ?: []), 'needs_2fa' => self::needs2fa($user),
            'prefs' => (object) (json_decode((string) $user['prefs'], true) ?: []),
        ];
    }

    public static function assertStrongPassword(string $password, string $email = ''): void
    {
        $min = max(10, (int) (Settings::get('security')['password_min'] ?? 12));
        $problems = [];
        if (mb_strlen($password) < $min) $problems[] = "at least $min characters";
        if (!preg_match('/\p{L}/u', $password) || !preg_match('/\d/', $password)) $problems[] = 'letters and numbers';
        if ($email !== '' && stripos($password, strstr($email, '@', true) ?: $email) !== false) $problems[] = 'no part of the email address';
        if ($problems) throw new HttpError(422, 'Choose a stronger password.', ['password' => 'Use ' . implode(', ', $problems) . '.']);
    }

    public static function hash(string $password): string
    {
        return password_hash($password, defined('PASSWORD_ARGON2ID') ? PASSWORD_ARGON2ID : PASSWORD_BCRYPT);
    }
}
