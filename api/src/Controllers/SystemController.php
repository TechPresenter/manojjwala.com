<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Core\Audit;
use App\Core\Auth;
use App\Core\DB;
use App\Core\Fields;
use App\Core\HttpError;
use App\Core\Request;
use App\Core\Slug;
use App\Services\Account;
use App\Services\Backup;
use App\Services\Csv;

/** Users, roles, activity log and backups. */
final class SystemController
{
    public static function users(): array
    {
        return array_map(static fn($u) => ['id' => (int) $u['id'], 'role_id' => (int) $u['role_id'], 'totp_enabled' => (bool) $u['totp_enabled'], 'locked' => $u['locked_until'] && strtotime($u['locked_until']) > time()] + $u, DB::all('SELECT u.id,u.name,u.email,u.avatar,u.status,u.role_id,u.totp_enabled,u.locked_until,u.last_login_at,u.last_login_ip,u.created_at,r.name role_name FROM users u JOIN roles r ON r.id=u.role_id ORDER BY u.id'));
    }

    /** Nobody may hand out, or take over, more power than they have themselves. */
    private static function assertMayManage(array $permissions): void
    {
        $mine = Auth::user()['permissions'];
        if (in_array('*', $mine, true)) return;
        foreach ($permissions as $p) if ($p === '*' || !Auth::allows($mine, str_ends_with($p, '.*') ? $p : $p)) throw new HttpError(403, 'You cannot manage a role that has more permissions than yours.');
    }

    private static function roleRow(int $id): array
    {
        $role = DB::one('SELECT * FROM roles WHERE id=?', [$id]) ?? throw new HttpError(422, 'Choose a role.', ['role_id' => 'Choose a role.']);
        $role['permissions'] = json_decode($role['permissions'], true) ?: [];
        return $role;
    }

    private static function assertAdminRemains(int $exceptUser): void
    {
        $left = (int) DB::val("SELECT COUNT(*) FROM users u JOIN roles r ON r.id=u.role_id WHERE u.status='active' AND u.id<>? AND JSON_CONTAINS(r.permissions, '\"*\"')", [$exceptUser]);
        if ($left === 0) throw new HttpError(409, 'At least one active full administrator is needed.');
    }

    public static function saveUser(Request $r): array
    {
        $id = (int) ($r->params['id'] ?? 0);
        $existing = $id ? Auth::load($id) ?? throw new HttpError(404, 'User not found.') : null;
        $data = [
            'name' => Fields::clean(['type' => 'text', 'label' => 'Name', 'required' => true, 'max' => 120], $r->input('name', $existing['name'] ?? null), 'name'),
            'email' => Fields::clean(['type' => 'email', 'label' => 'Email', 'required' => true], $r->input('email', $existing['email'] ?? null), 'email'),
            'role_id' => (int) $r->input('role_id', $existing['role_id'] ?? 0),
            'status' => $r->input('status', $existing['status'] ?? 'active') === 'disabled' ? 'disabled' : 'active',
        ];
        $role = self::roleRow($data['role_id']);
        self::assertMayManage($role['permissions']);
        if ($existing) self::assertMayManage($existing['permissions']);
        if ($existing && (int) $existing['id'] === (int) Auth::user()['id'] && ($data['status'] !== 'active' || $data['role_id'] !== (int) $existing['role_id'])) throw new HttpError(409, 'You cannot change your own role or disable yourself.');
        if ($existing && in_array('*', $existing['permissions'], true) && ($data['status'] !== 'active' || !in_array('*', $role['permissions'], true))) self::assertAdminRemains($id);
        $password = (string) $r->input('password', '');
        if (!$existing || $password !== '') {
            Auth::assertStrongPassword($password, $data['email']);
            $data += ['password_hash' => Auth::hash($password), 'must_change_password' => 1];
        }
        $picture = array_key_exists('avatar', $r->body()) ? Account::picture($r->body()['avatar']) : ($existing['avatar'] ?? null); // refused before anything is written
        try {
            if ($existing) {
                DB::update('users', $data, $id);
                if ($password !== '' || $data['status'] !== 'active' || $data['role_id'] !== (int) $existing['role_id']) {
                    DB::run('UPDATE users SET token_version=token_version+1 WHERE id=?', [$id]);
                    DB::run('UPDATE refresh_tokens SET revoked_at=NOW() WHERE user_id=? AND revoked_at IS NULL', [$id]);
                }
            } else $id = DB::insert('users', $data);
        } catch (\PDOException $e) {
            if (($e->errorInfo[1] ?? 0) === 1062) throw new HttpError(422, 'Please check the highlighted fields.', ['email' => 'Another user has this email.']);
            throw $e;
        }
        if ($picture !== ($existing['avatar'] ?? null)) { Account::use($existing ?? ['id' => $id, 'avatar' => null], $picture); $data['avatar'] = $picture; }
        unset($data['password_hash']);
        Audit::log($existing ? 'users.update' : 'users.create', 'users', $id, ($existing ? 'Edited user ' : 'Added user ') . $data['email'], $existing ? Audit::diff(array_intersect_key($existing, $data), $data) : null);
        return self::users();
    }

    /** One person: a month of activity, devices and what they made. The activity itself needs the right to read the log. */
    public static function userAbout(Request $r): array
    {
        $user = DB::one('SELECT id FROM users WHERE id=?', [(int) $r->params['id']]) ?? throw new HttpError(404, 'User not found.');
        $about = Account::about((int) $user['id']);
        return Auth::has('audit.view') ? $about : ['recent' => null, 'month' => null] + $about;
    }

    public static function userAction(Request $r): array
    {
        $user = Auth::load((int) $r->params['id']) ?? throw new HttpError(404, 'User not found.');
        self::assertMayManage($user['permissions']);
        switch ($r->str('action')) {
            case 'unlock': DB::update('users', ['locked_until' => null, 'failed_attempts' => 0], $user['id']); break;
            case 'reset_2fa': DB::run('UPDATE users SET totp_enabled=0,totp_secret=NULL,recovery_codes=NULL WHERE id=?', [$user['id']]); break;
            case 'sign_out': DB::run('UPDATE refresh_tokens SET revoked_at=NOW() WHERE user_id=? AND revoked_at IS NULL', [$user['id']]); break;
            default: throw new HttpError(422, 'Unknown action.');
        }
        Audit::log('users.' . $r->str('action'), 'users', $user['id'], ucfirst(str_replace('_', ' ', $r->str('action'))) . ": {$user['email']}");
        return self::users();
    }

    public static function deleteUser(Request $r): array
    {
        $user = Auth::load((int) $r->params['id']) ?? throw new HttpError(404, 'User not found.');
        if ((int) $user['id'] === (int) Auth::user()['id']) throw new HttpError(409, 'You cannot delete yourself.');
        self::assertMayManage($user['permissions']);
        if (in_array('*', $user['permissions'], true)) self::assertAdminRemains((int) $user['id']);
        DB::run('DELETE FROM users WHERE id=?', [$user['id']]);
        Audit::log('users.delete', 'users', $user['id'], "Deleted user {$user['email']}");
        return self::users();
    }

    public static function roles(): array
    {
        return ['roles' => array_map(static fn($x) => ['id' => (int) $x['id'], 'permissions' => json_decode($x['permissions'], true), 'is_system' => (bool) $x['is_system'], 'users' => (int) $x['users']] + $x, DB::all('SELECT r.*, (SELECT COUNT(*) FROM users u WHERE u.role_id=r.id) users FROM roles r ORDER BY r.id')), 'modules' => require API_ROOT . '/config/permissions.php'];
    }

    public static function saveRole(Request $r): array
    {
        $id = (int) ($r->params['id'] ?? 0);
        $existing = $id ? self::roleRow($id) : null;
        if ($existing && in_array('*', $existing['permissions'], true)) throw new HttpError(409, 'The administrator role always has every permission.');
        $modules = require API_ROOT . '/config/permissions.php';
        $permissions = array_values(array_unique(array_filter((array) $r->input('permissions', []), static function ($p) use ($modules) {
            [$module, $action] = explode('.', (string) $p, 2) + [1 => ''];
            return isset($modules[$module]) && in_array($action, $modules[$module]['actions'], true);
        })));
        self::assertMayManage($permissions);
        if ($existing) self::assertMayManage($existing['permissions']);
        $name = $r->str('name', 80) ?: ($existing['name'] ?? throw new HttpError(422, 'Give the role a name.', ['name' => 'Give the role a name.']));
        $data = ['name' => $name, 'description' => $r->str('description') ?: null, 'permissions' => json_encode($permissions)];
        if ($existing) DB::update('roles', $data, $id); else $id = DB::insert('roles', $data + ['slug' => Slug::unique('roles', Slug::make($name))]);
        Audit::log($existing ? 'roles.update' : 'roles.create', 'roles', $id, "Saved role: $name", $existing ? Audit::diff(['permissions' => $existing['permissions']], ['permissions' => $permissions]) : null);
        return self::roles();
    }

    public static function deleteRole(Request $r): array
    {
        $role = self::roleRow((int) $r->params['id']);
        if ($role['is_system']) throw new HttpError(409, 'Built-in roles cannot be deleted.');
        if (DB::val('SELECT COUNT(*) FROM users WHERE role_id=?', [$role['id']])) throw new HttpError(409, 'Move the users of this role to another role first.');
        DB::run('DELETE FROM roles WHERE id=?', [$role['id']]);
        Audit::log('roles.delete', 'roles', $role['id'], "Deleted role: {$role['name']}");
        return self::roles();
    }

    public static function audit(Request $r): array
    {
        $where = ['1=1']; $params = [];
        if ($r->query('q')) { $where[] = '(summary LIKE ? OR user_name LIKE ? OR ip LIKE ?)'; array_push($params, ...array_fill(0, 3, DB::like($r->query('q')))); }
        if ($r->query('action')) { $where[] = 'action LIKE ?'; $params[] = addcslashes($r->query('action'), '%_') . '%'; }
        if ($r->query('user_id')) { $where[] = 'user_id=?'; $params[] = (int) $r->query('user_id'); }
        $sql = implode(' AND ', $where);
        if ($r->query('export') === 'csv') { Auth::can('audit.export'); Csv::send('activity', DB::all("SELECT created_at,user_name,action,entity,entity_id,summary,ip FROM audit_logs WHERE $sql ORDER BY id DESC LIMIT 20000", $params)); }
        $per = 40; $page = $r->int('page', 1, 1, 100000);
        $total = (int) DB::val("SELECT COUNT(*) FROM audit_logs WHERE $sql", $params);
        return ['items' => array_map(static fn($x) => ['changes' => $x['changes'] ? json_decode($x['changes'], true) : null] + $x, DB::all("SELECT * FROM audit_logs WHERE $sql ORDER BY id DESC LIMIT $per OFFSET " . ($page - 1) * $per, $params)), 'total' => $total, 'page' => $page, 'pages' => (int) max(1, ceil($total / $per))];
    }

    public static function backups(): array
    {
        return Backup::all();
    }

    public static function createBackup(Request $r): array
    {
        $name = $r->str('type') === 'media' ? Backup::media() : Backup::database();
        Audit::log('backups.create', 'backups', $name, 'Made a backup');
        return Backup::all();
    }

    public static function downloadBackup(Request $r): never
    {
        $path = Backup::path($r->params['name']);
        Audit::log('backups.download', 'backups', $r->params['name'], 'Downloaded a backup');
        header('Content-Type: application/octet-stream');
        header('Content-Length: ' . filesize($path));
        header('Content-Disposition: attachment; filename="' . basename($path) . '"');
        header('Cache-Control: no-store');
        readfile($path);
        exit;
    }

    public static function restoreBackup(Request $r): array
    {
        if ($r->str('confirm') !== 'RESTORE') throw new HttpError(422, 'Type RESTORE to confirm.', ['confirm' => 'Type RESTORE to confirm.']);
        $actor = Auth::user();
        $safety = Backup::restore($r->params['name']);
        Audit::log('backups.restore', 'backups', $r->params['name'], "Restored a backup; previous data kept in $safety", null, DB::val('SELECT id FROM users WHERE id=?', [$actor['id']]) ? $actor : ['id' => null, 'name' => $actor['name']]);
        return ['ok' => true, 'safety' => $safety];
    }

    public static function deleteBackup(Request $r): array
    {
        unlink(Backup::path($r->params['name']));
        Audit::log('backups.delete', 'backups', $r->params['name'], 'Deleted a backup');
        return Backup::all();
    }
}
