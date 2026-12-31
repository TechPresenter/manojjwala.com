<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Core\Audit;
use App\Core\Auth;
use App\Core\DB;
use App\Core\Env;
use App\Core\HttpError;
use App\Core\Mailer;
use App\Core\RateLimiter;
use App\Core\Request;
use App\Core\Settings;
use App\Services\Backup;
use App\Services\Csv;
use App\Services\Firewall;
use App\Services\Resources;

/** One screen that answers "is the website safe, and who has been trying to get in?" */
final class SecurityController
{
    private static function checks(): array
    {
        $cfg = Settings::get('security'); $spam = Settings::get('spam'); $pay = Settings::get('payments');
        $users = DB::one("SELECT COUNT(*) n, SUM(totp_enabled=0) without, SUM(must_change_password=1) fresh FROM users WHERE status='active'");
        $backups = Backup::all(); $last = $backups ? max(array_map(static fn($b) => strtotime($b['created_at']), $backups)) : 0;
        $local = in_array(parse_url(Env::get('WEB_URL', ''), PHP_URL_HOST), ['localhost', '127.0.0.1'], true);
        $check = static fn(string $label, bool $ok, string $good, string $bad, string $href, int $weight = 10) => ['label' => $label, 'ok' => $ok, 'text' => $ok ? $good : $bad, 'href' => $href, 'weight' => $weight];
        $list = [
            $check('Two-step login', !(int) $users['without'], 'On for every active user.', "Off for {$users['without']} of {$users['n']} active users.", '/admin/security/two-step', 20),
            $check('Two-step login required', $cfg['require_2fa'] || $cfg['twofa_roles'], 'Users must set it up.', 'Users may skip it.', '/admin/security/two-step'),
            $check('Own passwords', !(int) $users['fresh'], 'Nobody still uses a password chosen by someone else.', "{$users['fresh']} user(s) still have their first password.", '/admin/users', 15),
            $check('First sign-in file removed', !is_file(dirname(__DIR__, 2) . '/storage/initial-admin.txt'), 'The file with the first password is gone.', 'Delete api/storage/initial-admin.txt from the server.', '/admin/account', 15),
            $check('Encrypted connection', $local || (str_starts_with((string) Env::get('WEB_URL', ''), 'https://') && Env::bool('COOKIE_SECURE', true)), $local ? 'Not needed on this computer. The live website must use https.' : 'The website runs on https.', 'Use an https address and COOKIE_SECURE=1 in api/.env.', '/admin/settings/site', 15),
            $check('Error details hidden', !Env::bool('APP_DEBUG') || $local, 'Visitors never see technical errors.', 'Set APP_DEBUG=0 in api/.env.', '/admin/settings/site'),
            $check('Recent backup', $last > time() - 7 * 86400, 'Last copy: ' . ($last ? date('j M, g:i a', $last) : ''), $last ? 'The last copy is older than a week.' : 'No backup has been made yet.', '/admin/security/backup', 15),
            $check('Failed sign-ins are blocked', (bool) $cfg['auto_block'], "After {$cfg['auto_block_after']} tries within an hour.", 'Automatic blocking is off.', '/admin/security/ips'),
            $check('Form spam protection', (bool) $spam['honeypot'], $spam['turnstile_secret'] ? 'Hidden field and Cloudflare Turnstile.' : 'Hidden field, time check and hourly limit.', 'The hidden trap field is off.', '/admin/settings/spam'),
            $check('Email alerts', Mailer::configured() && $cfg['alert_new_device'], 'Users hear about sign-ins from new devices.', Mailer::configured() ? 'Alerts for new devices are off.' : 'Add the SMTP details to receive alerts.', '/admin/settings/email', 5),
        ];
        if ($pay['razorpay_enabled'] || $pay['cashfree_enabled']) $list[] = $check('Payment confirmations', !$pay['razorpay_enabled'] || $pay['razorpay_webhook_secret'], 'Webhook secret is set.', 'Add the Razorpay webhook secret, so late payments are not missed.', '/admin/settings/payments');
        return $list;
    }

    public static function overview(): array
    {
        $checks = self::checks();
        $all = array_sum(array_column($checks, 'weight'));
        $good = array_sum(array_map(static fn($c) => $c['ok'] ? $c['weight'] : 0, $checks));
        $count = static fn(string $actions, string $since) => (int) DB::val("SELECT COUNT(*) FROM audit_logs WHERE action IN ($actions) AND created_at>=DATE_SUB(NOW(), INTERVAL $since)");
        $days = array_column(DB::all("SELECT DATE(created_at) day, SUM(action='auth.login') ok, SUM(action<>'auth.login') bad FROM audit_logs WHERE action IN ('auth.login','auth.failed','auth.locked','auth.blocked') AND created_at>=DATE_SUB(CURDATE(), INTERVAL 13 DAY) GROUP BY 1"), null, 'day');
        $series = [];
        for ($i = 13; $i >= 0; $i--) { $d = date('Y-m-d', strtotime("-$i days")); $series[] = ['day' => $d, 'ok' => (int) ($days[$d]['ok'] ?? 0), 'bad' => (int) ($days[$d]['bad'] ?? 0)]; }
        return [
            'last_backup' => ($b = Backup::all()) ? max(array_column($b, 'created_at')) : null, 'score' => (int) round(100 * $good / max(1, $all)), 'checks' => $checks, 'series' => $series, 'your_ip' => Request::ip(),
            'stats' => ['signins' => $count("'auth.login'", '7 DAY'), 'failed' => $count("'auth.failed','auth.blocked'", '7 DAY'), 'locked' => (int) DB::val('SELECT COUNT(*) FROM users WHERE locked_until>NOW()'), 'blocked' => (int) DB::val('SELECT COUNT(*) FROM blocked_ips WHERE expires_at IS NULL OR expires_at>NOW()'), 'spam' => (int) DB::val("SELECT COUNT(*) FROM form_submissions WHERE status='spam' AND created_at>=DATE_SUB(NOW(), INTERVAL 7 DAY)")],
            'events' => DB::all("SELECT id,user_name,action,summary,ip,user_agent,created_at FROM audit_logs WHERE action LIKE 'auth.%' OR action LIKE 'security.%' OR action LIKE 'users.%' ORDER BY id DESC LIMIT 40"),
            'attackers' => DB::all("SELECT ip, COUNT(*) tries, MAX(created_at) last_at FROM audit_logs WHERE action IN ('auth.failed','auth.locked','auth.blocked') AND ip IS NOT NULL AND created_at>=DATE_SUB(NOW(), INTERVAL 30 DAY) GROUP BY ip ORDER BY 2 DESC LIMIT 10"),
            'blocks' => DB::all('SELECT id,ip,reason,hits,expires_at,created_by,created_at FROM blocked_ips WHERE expires_at IS NULL OR expires_at>NOW() ORDER BY id DESC LIMIT 200'),
            'sessions' => DB::all('SELECT t.family, u.name, u.email, t.user_agent, t.ip, t.last_used_at FROM refresh_tokens t JOIN users u ON u.id=t.user_id WHERE t.revoked_at IS NULL AND t.expires_at>NOW() ORDER BY t.last_used_at DESC LIMIT 50'),
        ];
    }

    public static function block(Request $r): array
    {
        $ip = $r->str('ip', 45);
        if (!filter_var($ip, FILTER_VALIDATE_IP)) throw new HttpError(422, 'Please check the highlighted fields.', ['ip' => 'Enter an IP address, for example 203.0.113.7.']);
        if ($ip === Request::ip()) throw new HttpError(422, 'Please check the highlighted fields.', ['ip' => 'This is your own address. Blocking it would lock you out.']);
        if (!Firewall::mayBlock($ip)) throw new HttpError(422, 'Please check the highlighted fields.', ['ip' => 'This is the address of the server itself, or one that Cloudflare shares among many visitors.']);
        $hours = (int) $r->input('hours', 0);
        Firewall::block($ip, $r->str('reason', 190) ?: 'Blocked by hand', $hours > 0 ? $hours : null, Auth::user()['name']);
        Audit::log('security.block', 'security', null, "Blocked $ip");
        return self::overview();
    }

    public static function unblock(Request $r): array
    {
        $ip = DB::val('SELECT ip FROM blocked_ips WHERE id=?', [(int) $r->params['id']]);
        if ($ip) { DB::run('DELETE FROM blocked_ips WHERE id=?', [(int) $r->params['id']]); Audit::log('security.unblock', 'security', null, "Unblocked $ip"); }
        return self::overview();
    }

    public static function endSession(Request $r): array
    {
        $who = DB::val('SELECT u.name FROM refresh_tokens t JOIN users u ON u.id=t.user_id WHERE t.family=? LIMIT 1', [$r->params['family']]);
        DB::run('UPDATE refresh_tokens SET revoked_at=NOW() WHERE family=? AND revoked_at IS NULL', [$r->params['family']]);
        if ($who) Audit::log('security.session', 'security', null, "Signed out a device of $who");
        return self::sessions();
    }

    // ---- Two-step login ----

    public static function twoStep(): array
    {
        $cfg = Settings::get('security'); $chosen = array_map('intval', (array) $cfg['twofa_roles']);
        return ['code' => (bool) $cfg['code_login'], 'mail' => Mailer::configured(), 'all' => (bool) $cfg['require_2fa'], 'roles' => array_map(static fn($r) => ['id' => (int) $r['id'], 'name' => $r['name'], 'users' => (int) $r['n'], 'on' => in_array((int) $r['id'], $chosen, true)], DB::all("SELECT r.id,r.name,COUNT(u.id) n FROM roles r LEFT JOIN users u ON u.role_id=r.id AND u.status='active' GROUP BY r.id ORDER BY r.id")),
            'users' => array_map(static fn($u) => ['id' => (int) $u['id'], 'enabled' => (bool) $u['totp_enabled'], 'codes' => count(json_decode((string) $u['recovery_codes'], true) ?: []), 'needed' => $cfg['require_2fa'] || in_array((int) $u['role_id'], $chosen, true)] + array_diff_key($u, ['recovery_codes' => 1, 'totp_enabled' => 1]), DB::all("SELECT u.id,u.name,u.email,u.avatar,u.role_id,r.name role,u.totp_enabled,u.recovery_codes,u.last_login_at FROM users u JOIN roles r ON r.id=u.role_id WHERE u.status='active' ORDER BY u.totp_enabled,u.name"))];
    }

    // ---- Login history ----

    private const LOGIN = ['ok' => ['auth.login'], 'bad' => ['auth.failed', 'auth.locked', 'auth.blocked'], 'account' => ['auth.logout', 'auth.forgot', 'auth.reset', 'auth.password', 'auth.code', 'auth.session_end', 'auth.2fa_on', 'auth.2fa_off', 'auth.2fa_codes', 'auth.export']];

    public static function logins(Request $r): array
    {
        $actions = self::LOGIN[$r->query('kind')] ?? array_merge(...array_values(self::LOGIN));
        $where = ['action IN (' . implode(',', array_fill(0, count($actions), '?')) . ')']; $p = $actions;
        if ($r->query('q')) { $where[] = '(user_name LIKE ? OR ip LIKE ? OR user_agent LIKE ? OR summary LIKE ?)'; array_push($p, ...array_fill(0, 4, DB::like($r->query('q')))); }
        foreach (['from' => '>=', 'to' => '<='] as $key => $op) if ($t = strtotime((string) $r->query($key, ''))) { $where[] = "DATE(created_at)$op?"; $p[] = date('Y-m-d', $t); }
        $sql = implode(' AND ', $where);
        if ($r->query('export') === 'csv') { Auth::can('audit.export'); Audit::log('security.export', 'security', null, 'Exported the login history'); Csv::send('login-history', DB::all("SELECT created_at,user_name,action,summary,ip,user_agent FROM audit_logs WHERE $sql ORDER BY id DESC LIMIT 20000", $p)); }
        $per = 30; $page = $r->int('page', 1, 1, 100000); $total = (int) DB::val("SELECT COUNT(*) FROM audit_logs WHERE $sql", $p);
        return ['items' => DB::all("SELECT id,user_name,action,summary,ip,user_agent,created_at FROM audit_logs WHERE $sql ORDER BY id DESC LIMIT $per OFFSET " . ($page - 1) * $per, $p), 'total' => $total, 'page' => $page, 'pages' => (int) max(1, ceil($total / $per))];
    }

    // ---- Sessions ----

    public static function sessions(): array
    {
        $mine = Auth::user()['family'] ?? '';
        $rows = DB::all('SELECT t.family,u.id user_id,u.name,u.email,t.user_agent,t.ip,t.last_used_at,t.expires_at,(SELECT MIN(f.created_at) FROM refresh_tokens f WHERE f.family=t.family) started_at FROM refresh_tokens t JOIN users u ON u.id=t.user_id WHERE t.revoked_at IS NULL AND t.expires_at>NOW() ORDER BY t.last_used_at DESC LIMIT 200');
        return ['items' => array_map(static fn($s) => ['current' => $s['family'] === $mine] + $s, $rows)];
    }

    public static function endOthers(): array
    {
        $n = DB::run('UPDATE refresh_tokens SET revoked_at=NOW() WHERE revoked_at IS NULL AND family<>?', [Auth::user()['family']])->rowCount();
        Audit::log('security.session', 'security', null, "Signed out all other devices ($n)");
        return self::sessions();
    }

    // ---- Addresses ----

    public static function addresses(): array
    {
        return array_intersect_key(self::overview(), ['blocks' => 1, 'attackers' => 1, 'your_ip' => 1]);
    }

    // ---- Rate limits ----

    public static function limits(): array
    {
        $hits = array_column(DB::all('SELECT name, SUM(hits) n FROM rate_refusals WHERE day>=DATE_SUB(CURDATE(), INTERVAL 13 DAY) GROUP BY name'), 'n', 'name');
        return ['items' => array_map(static fn($k, $l) => ['name' => $k, 'refused' => (int) ($hits[$k] ?? 0)] + $l, array_keys(RateLimiter::limits()), RateLimiter::limits()), 'waiting' => (int) DB::val('SELECT COUNT(*) FROM rate_limits WHERE reset_at>UNIX_TIMESTAMP()')];
    }

    public static function clearLimits(): array
    {
        DB::run('DELETE FROM rate_limits');
        Audit::log('security.limits', 'security', null, 'Let everybody try again');
        return self::limits();
    }

    // ---- Uploads ----

    public static function uploads(): array
    {
        $kinds = array_map(static fn($x) => ['kind' => $x['kind'], 'files' => (int) $x['files'], 'bytes' => (int) $x['bytes']], DB::all("SELECT kind, COUNT(*) files, COALESCE(SUM(size),0) bytes FROM media GROUP BY 1 ORDER BY 3 DESC"));
        $bytes = static function (string $v): int { $n = (float) $v; return (int) ($n * match (strtoupper(substr(trim($v), -1))) { 'G' => 1 << 30, 'M' => 1 << 20, 'K' => 1 << 10, default => 1 }); };
        return ['kinds' => $kinds, 'free' => (int) @disk_free_space(API_ROOT), 'server_limit' => min($bytes((string) ini_get('upload_max_filesize')), $bytes((string) ini_get('post_max_size')) ?: PHP_INT_MAX), 'backups' => array_sum(array_column(Backup::all(), 'size')), 'largest' => DB::all('SELECT id,filename,url,kind,mime,size,created_at FROM media ORDER BY size DESC LIMIT 8'), 'settings' => Settings::get('uploads')];
    }

    // ---- Delete and reset ----

    /** What may be cleared: key => [title, text, tables with a condition]. Counted before, listed after. */
    private static function groups(): array
    {
        $old = 'created_at<DATE_SUB(NOW(), INTERVAL 90 DAY)';
        $trash = []; foreach (Resources::all() as $name => $_) { $def = Resources::get($name); if ($def['softDelete']) $trash[$def['table']] = 'deleted_at IS NOT NULL'; }
        return [
            'traffic' => ['Visitor statistics', 'Every visit that was ever counted, with heatmaps and recordings.', array_fill_keys(['analytics_events', ...self::TRAFFIC], '1=1')],
            'email_log' => ['Email log', 'The list of emails that were sent. The emails themselves are not stored.', ['email_log' => '1=1']],
            'runs' => ['Finished email flows', 'The history of people who went through a flow. Whoever is still waiting stays.', ['email_runs' => "status<>'waiting'"]],
            'spam' => ['Spam messages', 'Messages from forms that were marked as spam.', ['form_submissions' => "status='spam'"]],
            'messages' => ['All form messages', 'Every message people sent through the forms.', ['form_submissions' => '1=1'], true],
            'left' => ['Readers who left', 'Subscribers who asked for no more newsletters. Their wish to get no emails is kept.', ['subscribers' => "status='unsubscribed'"]],
            'unpaid' => ['Cancelled orders without payment', 'Orders that were cancelled and never paid, with their lines.', ['orders' => "status='cancelled' AND payment_status IN ('unpaid','failed')"], true],
            'trash' => ['Trash', 'Entries that were deleted and can still be brought back.', $trash],
            'revisions' => ['Old versions', 'Versions of pages and entries that are older than 90 days.', ['revisions' => $old]],
            'audit' => ['Old activity', 'Entries of the audit log that are older than 90 days.', ['audit_logs' => $old]],
            'not_found' => ['Addresses not found', 'The list of addresses that do not exist.', ['not_found' => '1=1']],
            'limits' => ['Counters of the rate limits', 'Everybody may try again, and the refusals start at zero.', ['rate_limits' => '1=1', 'rate_refusals' => '1=1']],
        ];
    }

    /** Tables that the visitor statistics add. */
    private const TRAFFIC = ['traffic_days', 'heat_clicks', 'replays'];

    private static function present(string $table): bool
    {
        static $known = null; $known ??= array_flip(array_map(static fn($r) => (string) reset($r), DB::all('SHOW TABLES')));
        return isset($known[$table]);
    }

    public static function resetList(): array
    {
        $out = [];
        foreach (self::groups() as $key => $g) {
            $n = 0; foreach ($g[2] as $table => $where) if (self::present($table)) $n += (int) DB::val('SELECT COUNT(*) FROM ' . DB::ident($table) . " WHERE $where");
            $out[] = ['key' => $key, 'title' => $g[0], 'text' => $g[1], 'count' => $n, 'careful' => $g[3] ?? false];
        }
        return $out;
    }

    public static function reset(Request $r): array
    {
        $chosen = array_intersect_key(self::groups(), array_flip(array_filter((array) $r->input('groups', []), 'is_string')));
        if (!$chosen) throw new HttpError(422, 'Choose what to delete.');
        RateLimiter::hit('confirm:' . Auth::user()['id'], 10, 900);
        if (!password_verify((string) $r->input('password', ''), Auth::user()['password_hash'])) throw new HttpError(422, 'Please check the highlighted fields.', ['password' => 'This is not your password.']);
        $backup = Backup::database('before-delete'); $done = [];
        DB::tx(static function () use ($chosen, &$done) {
            foreach ($chosen as $g) {
                $n = 0;
                foreach ($g[2] as $table => $where) if (self::present($table)) $n += DB::run('DELETE FROM ' . DB::ident($table) . " WHERE $where")->rowCount();
                $done[] = "{$g[0]} ($n)";
            }
            // Written last, so this entry stays even when the log itself was cleared.
            Audit::log('security.reset', 'security', null, 'Deleted for good: ' . implode(', ', $done));
        });
        return ['deleted' => $done, 'backup' => basename($backup), 'items' => self::resetList()];
    }
}
