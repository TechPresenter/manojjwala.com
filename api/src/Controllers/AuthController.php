<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Core\After;
use App\Core\Audit;
use App\Core\Auth;
use App\Core\Crypto;
use App\Core\DB;
use App\Core\Env;
use App\Core\HttpError;
use App\Core\Jwt;
use App\Core\Mailer;
use App\Core\RateLimiter;
use App\Core\Request;
use App\Core\Settings;
use App\Core\Totp;
use App\Services\Account;
use App\Services\Emails;
use App\Services\Firewall;

final class AuthController
{
    // A real hash, so a login for an unknown email takes as long as one for a known email.
    private const DUMMY = '$2y$12$C6UzMDM.H6dfI/f/IKcEeO7ZbM1p4c7vF0pZ1yq5C9r0V7mQm1c5G';

    public static function login(Request $r): array
    {
        Auth::checkIpAllowList();
        $email = strtolower($r->str('email', 190));
        $password = (string) $r->input('password', '');
        RateLimiter::hit('login-ip:' . Request::ip(), 30, 900);
        RateLimiter::hit('login-mail:' . $email, 15, 900);
        $user = DB::one('SELECT * FROM users WHERE email=?', [$email]);
        if ($user && $user['locked_until'] && strtotime($user['locked_until']) > time()) {
            Audit::log('auth.blocked', 'users', $user['id'], 'Sign-in tried while locked', null, $user);
            Firewall::failedLogin();
            throw new HttpError(423, 'This account is locked after too many wrong passwords. Try again in ' . ceil((strtotime($user['locked_until']) - time()) / 60) . ' minutes.');
        }
        $ok = password_verify($password, $user['password_hash'] ?? self::DUMMY);
        if (!$user || !$ok || $user['status'] !== 'active') {
            if ($user && !$ok) self::recordFailure($user);
            elseif (!$user) Audit::log('auth.failed', 'users', null, 'Sign-in tried with an unknown email');
            Firewall::failedLogin();
            throw new HttpError(401, 'The email or password is not right.');
        }
        if (password_needs_rehash($user['password_hash'], defined('PASSWORD_ARGON2ID') ? PASSWORD_ARGON2ID : PASSWORD_BCRYPT)) DB::update('users', ['password_hash' => Auth::hash($password)], $user['id']);
        return self::pass($user, 'password');
    }

    /** The first step is done: either the account opens, or the code from the phone is asked for. */
    private static function pass(array $user, string $how): array
    {
        if ($user['totp_enabled']) return ['mfa_required' => true, 'mfa_token' => Jwt::issue('mfa', ['sub' => (int) $user['id'], 'tv' => (int) $user['token_version'], 'how' => $how], 300)];
        return self::complete((int) $user['id'], $how);
    }

    /* ---------- Signing in with a code by email ---------- */

    private const CODE_MINUTES = 10, CODE_TRIES = 5;

    /** Which ways of signing in the login page can offer. */
    public static function ways(): array
    {
        return ['code' => (bool) Settings::get('security')['code_login'], 'mail' => Mailer::configured()];
    }

    /** Sends a six-digit code. The answer is the same whether an account exists or not. */
    public static function sendCode(Request $r): array
    {
        Auth::checkIpAllowList();
        if (!Settings::get('security')['code_login']) throw new HttpError(403, 'Signing in with a code is switched off. Use your password.');
        if (!Mailer::configured()) throw new HttpError(409, 'The website cannot send emails yet, so no code can be sent. Sign in with your password. The mail server is entered under Settings, Domain & email.');
        $email = strtolower($r->str('email', 190));
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) throw new HttpError(422, 'Enter a valid email address.', ['email' => 'Enter a valid email address.']);
        RateLimiter::hit('code-ip:' . Request::ip(), 12, 900);
        RateLimiter::hit('code-mail:' . $email, 4, 900);
        $key = bin2hex(random_bytes(24));
        $user = DB::one("SELECT * FROM users WHERE email=? AND status='active'", [$email]);
        if ($user) {
            $code = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);
            DB::run('DELETE FROM login_codes WHERE user_id=? OR expires_at<NOW()', [$user['id']]);
            DB::insert('login_codes', ['id' => hash('sha256', $key), 'user_id' => $user['id'], 'code_hash' => hash('sha256', "$key:$code"), 'expires_at' => date('Y-m-d H:i:s', time() + 60 * self::CODE_MINUTES)]);
            Audit::log('auth.code', 'users', $user['id'], 'Asked for a sign-in code by email', null, $user);
            // Sent after the answer, so that the waiting time does not tell whether the account exists.
            After::answer(static function () use ($user, $code) {
                Emails::send('login_code', $user['email'], ['vars' => ['name' => $user['name'], 'code' => $code, 'minutes' => (string) self::CODE_MINUTES], 'details' => [['Time', date('j M Y, g:i a')], ['Address', Request::ip()]]]);
            });
        }
        return ['key' => $key, 'minutes' => self::CODE_MINUTES];
    }

    public static function useCode(Request $r): array
    {
        Auth::checkIpAllowList();
        if (!Settings::get('security')['code_login']) throw new HttpError(403, 'Signing in with a code is switched off. Use your password.');
        RateLimiter::hit('code-try:' . Request::ip(), 30, 900);
        $key = $r->str('key', 100); $code = (string) preg_replace('/\D/', '', $r->str('code', 20)); $id = hash('sha256', $key);
        $wrong = 'This code is not right, or it is no longer valid. Look at the newest email, or ask for a new code.';
        // Counted before it is compared, so many guesses at the same moment do not get more tries.
        $counted = DB::run('UPDATE login_codes SET tries=tries+1 WHERE id=? AND expires_at>NOW() AND tries<?', [$id, self::CODE_TRIES])->rowCount();
        $row = $counted ? DB::one('SELECT c.code_hash,u.* FROM login_codes c JOIN users u ON u.id=c.user_id WHERE c.id=?', [$id]) : null;
        if (!$row || $row['status'] !== 'active' || !hash_equals($row['code_hash'], hash('sha256', "$key:$code"))) {
            Audit::log('auth.failed', 'users', $row['id'] ?? null, 'Wrong or old sign-in code', null, $row ?: null);
            Firewall::failedLogin();
            throw new HttpError(401, $wrong);
        }
        if (!DB::run('DELETE FROM login_codes WHERE id=?', [$id])->rowCount()) throw new HttpError(401, $wrong);
        return self::pass($row, 'a code by email');
    }

    private static function recordFailure(array $user): void
    {
        $cfg = Settings::get('security');
        $attempts = (int) $user['failed_attempts'] + 1;
        $lock = $attempts >= (int) $cfg['max_attempts'];
        DB::update('users', ['failed_attempts' => $lock ? 0 : $attempts, 'locked_until' => $lock ? date('Y-m-d H:i:s', time() + 60 * (int) $cfg['lock_minutes']) : null], $user['id']);
        Audit::log($lock ? 'auth.locked' : 'auth.failed', 'users', $user['id'], $lock ? 'Account locked after wrong passwords' : 'Wrong password', null, $user);
        if ($lock) Emails::note('security', 'An account was locked', "Somebody entered too many wrong passwords for {$user['email']}.", [['Address', Request::ip()], ['Browser', Request::userAgent()], ['Locked for', "{$cfg['lock_minutes']} minutes"]], '/admin/security/logins');
    }

    private static function complete(int $id, string $how): array
    {
        DB::run('UPDATE users SET failed_attempts=0, locked_until=NULL, last_login_at=NOW(), last_login_ip=? WHERE id=?', [Request::ip(), $id]);
        $user = Auth::load($id);
        self::alertNewDevice($user);
        Audit::log('auth.login', 'users', $id, "Signed in with $how", null, $user);
        return Auth::open($user);
    }

    /** Tells the owner when neither this browser nor this network was used for the account before. */
    private static function alertNewDevice(array $user): void
    {
        if (!Settings::get('security')['alert_new_device'] || !Mailer::configured()) return;
        $before = (int) DB::val("SELECT COUNT(*) FROM audit_logs WHERE user_id=? AND action='auth.login'", [$user['id']]);
        if (!$before || DB::val("SELECT id FROM audit_logs WHERE user_id=? AND action='auth.login' AND (ip=? OR user_agent=?) LIMIT 1", [$user['id'], Request::ip(), Request::userAgent()])) return;
        Emails::send('new_device', $user['email'], ['vars' => ['name' => $user['name']], 'details' => [['Time', date('j M Y, g:i a')], ['Address', Request::ip()], ['Browser', Request::userAgent()]]]);
    }

    public static function secondFactor(Request $r): array
    {
        $claims = Jwt::verify($r->str('mfa_token', 2000), 'mfa') ?? throw new HttpError(401, 'The sign-in took too long. Please start again.');
        RateLimiter::hit('mfa:' . $claims['sub'], 8, 600);
        $code = $r->str('code', 20);
        return DB::tx(static function () use ($claims, $code) {
            $user = DB::one('SELECT * FROM users WHERE id=? FOR UPDATE', [$claims['sub']]);
            if (!$user || $user['status'] !== 'active' || (int) $user['token_version'] !== $claims['tv']) throw new HttpError(401, 'Please sign in again.');
            $step = Totp::match(Crypto::decrypt($user['totp_secret']), $code, $user['totp_last_step'] === null ? null : (int) $user['totp_last_step']);
            if ($step !== null) {
                DB::update('users', ['totp_last_step' => $step], $user['id']);
                return self::complete((int) $user['id'], ($claims['how'] ?? 'password') . ' and phone');
            }
            $codes = json_decode((string) $user['recovery_codes'], true) ?: [];
            $hash = hash('sha256', strtoupper(preg_replace('/[^A-Za-z0-9]/', '', $code)));
            if (in_array($hash, $codes, true)) {
                DB::update('users', ['recovery_codes' => json_encode(array_values(array_diff($codes, [$hash])))], $user['id']);
                return self::complete((int) $user['id'], 'recovery code');
            }
            throw new HttpError(401, 'That code is not right. Check the time on your phone and try the newest code.');
        });
    }

    /** The custom header cannot be sent cross-site without CORS approval, which this API never gives. */
    private static function sameSite(Request $r): void
    {
        if ($r->header('X-Requested-With') !== 'mj-admin') throw new HttpError(400, 'Bad request.');
    }

    public static function refresh(Request $r): array
    {
        self::sameSite($r);
        return Auth::refresh();
    }

    public static function logout(Request $r): array
    {
        self::sameSite($r);
        Auth::close();
        return ['ok' => true];
    }

    public static function me(): array
    {
        return ['user' => Auth::present(Auth::user()), 'must_setup_2fa' => Auth::owes2fa(Auth::user())];
    }

    public static function updateProfile(Request $r): array
    {
        $user = Auth::user(); $in = $r->body(); $data = [];
        if (array_key_exists('name', $in)) $data['name'] = $r->str('name', 120) ?: throw new HttpError(422, 'Enter your name.', ['name' => 'Enter your name.']);
        if (is_array($in['prefs'] ?? null)) $data['prefs'] = json_encode((object) Account::prefs(json_decode((string) $user['prefs'], true) ?: [], $in['prefs']), JSON_UNESCAPED_SLASHES);
        $picture = array_key_exists('avatar', $in) ? Account::picture($in['avatar']) : null; // refused before anything is written
        if ($data) DB::update('users', $data, $user['id']);
        if (array_key_exists('avatar', $in)) Account::use($user, $picture);
        if (isset($data['name']) && $data['name'] !== $user['name'] || array_key_exists('avatar', $in)) Audit::log('auth.profile', 'users', $user['id'], array_key_exists('avatar', $in) ? 'Changed own profile picture' : 'Changed own name', Audit::diff(array_intersect_key($user, ['name' => 1]), array_intersect_key($data, ['name' => 1])));
        return ['user' => Auth::present(Auth::load((int) $user['id']))];
    }

    public static function uploadPicture(): array
    {
        $user = Auth::user();
        Account::upload($user);
        Audit::log('auth.profile', 'users', $user['id'], 'Changed own profile picture');
        return ['user' => Auth::present(Auth::load((int) $user['id']))];
    }

    private static function confirmPassword(Request $r, string $key = 'current_password'): void
    {
        RateLimiter::hit('confirm:' . Auth::user()['id'], 10, 900);
        if (!password_verify((string) $r->input($key, ''), Auth::user()['password_hash'])) throw new HttpError(422, 'Your current password is not right.', [$key => 'Your current password is not right.']);
    }

    public static function changePassword(Request $r): array
    {
        self::confirmPassword($r);
        $user = Auth::user();
        $new = (string) $r->input('password', '');
        Auth::assertStrongPassword($new, $user['email']);
        if (password_verify($new, $user['password_hash'])) throw new HttpError(422, 'Choose a new password.', ['password' => 'This is your current password.']);
        DB::tx(static function () use ($user, $new) {
            DB::run('UPDATE users SET password_hash=?, must_change_password=0, token_version=token_version+1 WHERE id=?', [Auth::hash($new), $user['id']]);
            DB::run('UPDATE refresh_tokens SET revoked_at=NOW() WHERE user_id=? AND revoked_at IS NULL', [$user['id']]);
        });
        Audit::log('auth.password', 'users', $user['id'], 'Changed own password; other sessions signed out');
        // The file with this person's first password has done its job.
        $first = dirname(__DIR__, 2) . '/storage/initial-admin.txt';
        if (is_file($first) && str_contains((string) file_get_contents($first), $user['email'])) @unlink($first);
        return Auth::open(Auth::load((int) $user['id']));
    }

    public static function forgot(Request $r): array
    {
        RateLimiter::hit('forgot:' . Request::ip(), 5, 3600);
        $user = DB::one("SELECT * FROM users WHERE email=? AND status='active'", [strtolower($r->str('email', 190))]);
        if ($user) {
            $link = rtrim(Env::get('WEB_URL', ''), '/') . '/admin/reset?token=' . Jwt::issue('reset', ['sub' => (int) $user['id'], 'tv' => (int) $user['token_version']], 3600);
            After::answer(static fn() => Emails::send('reset_password', $user['email'], ['vars' => ['name' => $user['name'], 'link' => $link]]));
            Audit::log('auth.forgot', 'users', $user['id'], 'Password reset requested', null, $user);
        }
        return ['ok' => true];
    }

    public static function reset(Request $r): array
    {
        RateLimiter::hit('reset:' . Request::ip(), 10, 3600);
        $claims = Jwt::verify($r->str('token', 2000), 'reset');
        $user = $claims ? DB::one('SELECT * FROM users WHERE id=? AND token_version=?', [$claims['sub'], $claims['tv']]) : null;
        if (!$user) throw new HttpError(400, 'This link has expired or was already used. Ask for a new one.');
        $new = (string) $r->input('password', '');
        Auth::assertStrongPassword($new, $user['email']);
        DB::run('UPDATE users SET password_hash=?, token_version=token_version+1, failed_attempts=0, locked_until=NULL, must_change_password=0 WHERE id=?', [Auth::hash($new), $user['id']]);
        DB::run('UPDATE refresh_tokens SET revoked_at=NOW() WHERE user_id=? AND revoked_at IS NULL', [$user['id']]);
        Audit::log('auth.reset', 'users', $user['id'], 'Password reset by email link', null, $user);
        return ['ok' => true];
    }

    public static function setup2fa(): array
    {
        $user = Auth::user();
        if ($user['totp_enabled']) throw new HttpError(409, 'Two-step login is already on.');
        $secret = Totp::secret();
        DB::update('users', ['totp_secret' => Crypto::encrypt($secret), 'totp_last_step' => null], $user['id']);
        return ['secret' => $secret, 'uri' => Totp::uri($secret, $user['email'])];
    }

    public static function enable2fa(Request $r): array
    {
        $user = Auth::user();
        $step = $user['totp_secret'] ? Totp::match(Crypto::decrypt($user['totp_secret']), $r->str('code', 10)) : null;
        if ($step === null) throw new HttpError(422, 'That code is not right.', ['code' => 'That code is not right. Try the newest one.']);
        [$codes, $kept] = self::codes();
        DB::update('users', ['totp_enabled' => 1, 'totp_last_step' => $step, 'recovery_codes' => $kept], $user['id']);
        Audit::log('auth.2fa_on', 'users', $user['id'], 'Turned on two-step login');
        return ['recovery_codes' => $codes];
    }

    /** @return array{0:string[],1:string} what the person writes down, and what is stored */
    private static function codes(): array
    {
        $codes = array_map(static fn() => strtoupper(bin2hex(random_bytes(2)) . '-' . bin2hex(random_bytes(2)) . '-' . bin2hex(random_bytes(2))), range(1, 8));
        return [$codes, json_encode(array_map(static fn($c) => hash('sha256', str_replace('-', '', $c)), $codes))];
    }

    public static function newCodes(Request $r): array
    {
        if (!Auth::user()['totp_enabled']) throw new HttpError(409, 'Two-step login is off.');
        self::confirmPassword($r);
        [$codes, $kept] = self::codes();
        DB::update('users', ['recovery_codes' => $kept], Auth::user()['id']);
        Audit::log('auth.2fa_codes', 'users', Auth::user()['id'], 'Made new recovery codes; the old ones no longer work');
        return ['recovery_codes' => $codes];
    }

    public static function disable2fa(Request $r): array
    {
        self::confirmPassword($r);
        if (Auth::needs2fa(Auth::user())) throw new HttpError(409, 'Two-step login is required for your role.');
        DB::update('users', ['totp_enabled' => 0, 'totp_secret' => null, 'recovery_codes' => null, 'totp_last_step' => null], Auth::user()['id']);
        Audit::log('auth.2fa_off', 'users', Auth::user()['id'], 'Turned off two-step login');
        return ['ok' => true];
    }

    public static function sessions(): array
    {
        return Account::devices((int) Auth::user()['id'], (string) Auth::user()['family']);
    }

    public static function revokeSession(Request $r): array
    {
        DB::run('UPDATE refresh_tokens SET revoked_at=NOW() WHERE user_id=? AND family=? AND revoked_at IS NULL', [Auth::user()['id'], $r->params['family']]);
        Audit::log('auth.session_end', 'users', Auth::user()['id'], 'Signed out a device');
        return self::sessions();
    }

    public static function endOthers(): array
    {
        Account::endOthers((int) Auth::user()['id'], (string) Auth::user()['family']);
        return self::sessions();
    }

    /* ---------- Own activity and own data ---------- */

    public static function activity(Request $r): array { return Account::activity((int) Auth::user()['id'], $r); }

    public static function month(): array { return Account::month((int) Auth::user()['id']); }

    public static function kept(): array { return Account::kept((int) Auth::user()['id']); }

    public static function copy(): array
    {
        RateLimiter::hit('own-copy:' . Auth::user()['id'], 10, 3600);
        Audit::log('auth.export', 'users', Auth::user()['id'], 'Downloaded own data');
        return Account::copy(Auth::user());
    }

    public static function forgetEnded(): array
    {
        Account::forgetEnded((int) Auth::user()['id']);
        return self::kept();
    }
}
