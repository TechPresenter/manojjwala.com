<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Core\Audit;
use App\Core\Auth;
use App\Core\DB;
use App\Core\Fields;
use App\Core\HttpError;
use App\Core\Jwt;
use App\Core\Request;
use App\Core\Slug;
use App\Services\Csv;
use App\Services\IndexNow;
use App\Services\Resources;
use App\Services\ShareImage;

final class ResourceController
{
    /** Definitions the admin UI needs to draw tables and forms, limited to what this role can open. */
    public static function schema(): array
    {
        $out = [];
        foreach (array_keys(Resources::all()) as $name) {
            if (!Auth::has("$name.view")) continue;
            $def = Resources::get($name);
            $out[$name] = array_intersect_key($def, array_flip(['name', 'label', 'singular', 'icon', 'group', 'title', 'list', 'fields', 'sort', 'defaultSort', 'filters', 'path', 'softDelete', 'revisions', 'readonly']))
                + ['can' => ['edit' => Auth::has("$name.edit"), 'delete' => Auth::has("$name.delete"), 'publish' => Auth::has("$name.publish")]];
        }
        return $out;
    }

    private static function def(Request $r, string $action): array
    {
        $def = Resources::get($r->params['resource']);
        Auth::can("{$def['name']}.$action");
        return $def;
    }

    private static function live(array $def, array $row): bool
    {
        return isset($def['fields']['status']) && !in_array('status', $def['readonly'], true) && in_array($row['status'] ?? '', ['published', 'scheduled'], true);
    }

    /** What visitors can see is changed only by roles that may publish. */
    private static function guardLive(array $def, array $row): void
    {
        if (self::live($def, $row) && !Auth::has("{$def['name']}.publish")) throw new HttpError(403, 'This is on the website, and your role can only change drafts. Ask somebody who can publish.');
    }

    /** The same rule for screens that change one detail of an entry or a page, such as its search texts. */
    public static function mayChange(string $type, array $row): bool
    {
        $live = $type === 'pages' ? in_array($row['status'] ?? '', ['published', 'scheduled'], true) : self::live(Resources::get($type), $row);
        return Auth::has("$type.edit") && (!$live || Auth::has("$type.publish"));
    }

    /** A place for cutting belongs to one picture. When the entry shows another one, the place goes, and the old picture no longer counts as used here. */
    private static function dropOldCut(array $data, array $existing): array
    {
        $row = $data + $existing; $of = $row['seo']['share_focus']['of'] ?? null;
        if ($of !== null && $of !== (ShareImage::source($row)['url'] ?? null)) { $data['seo'] = $row['seo']; unset($data['seo']['share_focus']); }
        return $data;
    }

    public static function index(Request $r): array
    {
        $def = self::def($r, 'view');
        $filters = [];
        foreach ([...$def['filters'], 'status', 'category_id'] as $key) if ($r->query($key) !== null) $filters[$key] = $r->query($key);
        $date = static fn(string $k) => ($t = strtotime((string) $r->query($k, ''))) ? date('Y-m-d', $t) : null;
        if ($r->query('export') === 'csv') {
            $all = Resources::paginate($def, ['from' => $date('from'), 'to' => $date('to'), 'q' => $r->query('q'), 'sort' => $r->query('sort'), 'filters' => $filters, 'per_page' => 5000]);
            Audit::log("{$def['name']}.export", $def['name'], null, "Exported {$def['label']}");
            Csv::send($def['name'], array_map(static fn($x) => ['id' => $x['id']] + array_map(static fn($v) => is_array($v) ? json_encode($v, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) : $v, array_intersect_key($x, array_flip([...$def['list'], $def['title'], 'slug', 'status', 'category_name', 'published_at']))), $all['items']));
        }
        $result = Resources::paginate($def, ['counts' => true, 'from' => $date('from'), 'to' => $date('to'), 'q' => $r->query('q'), 'sort' => $r->query('sort'), 'page' => $r->int('page', 1, 1, 100000), 'per_page' => $r->int('per_page', 20, 1, 100), 'filters' => $filters, 'trash' => $r->query('trash') === '1']);
        if ($def['softDelete']) {
            $fixed = $def['fixed'] ? ' AND ' . implode(' AND ', array_map(static fn($c) => DB::ident($c) . '=?', array_keys($def['fixed']))) : '';
            $result['trash_count'] = (int) DB::val('SELECT COUNT(*) FROM ' . DB::ident($def['table']) . " WHERE deleted_at IS NOT NULL$fixed", array_values($def['fixed']));
        }
        return $result;
    }

    public static function options(Request $r): array
    {
        $def = Resources::get($r->params['resource']);
        // These three fill the choices on screens of roles that cannot open the list itself.
        if (!in_array($def['name'], ['books', 'categories', 'forms'], true)) Auth::can("{$def['name']}.view");
        $type = $r->query('type');
        $where = []; $params = [];
        if ($def['softDelete']) $where[] = 'deleted_at IS NULL';
        if ($type && isset($def['fields']['type'])) { $where[] = 'type=?'; $params[] = $type; }
        foreach ($def['fixed'] as $c => $v) { $where[] = DB::ident($c) . '=?'; $params[] = $v; }
        return DB::all('SELECT id, ' . DB::ident($def['title']) . ' label FROM ' . DB::ident($def['table']) . ($where ? ' WHERE ' . implode(' AND ', $where) : '') . ' ORDER BY 2 LIMIT 500', $params);
    }

    public static function show(Request $r): array
    {
        $def = self::def($r, 'view');
        $row = Resources::find($def, (int) $r->params['id']);
        if (isset($def['path'], $row['slug'])) $row['_preview'] = str_replace('{slug}', $row['slug'], $def['path']) . '?preview=' . Jwt::issue('preview', ['for' => $def['name'], 'id' => (int) $row['id']], 7200);
        return $row;
    }

    private static function clean(array $def, array $input, ?array $existing): array
    {
        $data = []; $errors = [];
        foreach ($def['fields'] as $key => $field) {
            if (in_array($key, $def['readonly'], true)) continue;
            if (!array_key_exists($key, $input)) {
                if ($existing !== null) continue;
                $input[$key] = $field['default'] ?? null;
            }
            try {
                $value = Fields::clean($field, $input[$key], $key);
                if (!empty($field['upper']) && is_string($value)) $value = strtoupper($value);
                $data[$key] = $value;
            } catch (HttpError $e) {
                $errors += $e->errors;
            }
        }
        if ($errors) throw new HttpError(422, 'Please check the highlighted fields.', $errors);

        if (isset($def['fields']['slug'])) {
            $slug = $data['slug'] ?? ($existing === null || array_key_exists('slug', $input) ? null : $existing['slug']);
            if (!$slug) $slug = Slug::make((string) (($data[$def['slugFrom'] ?? ''] ?? null) ?: ($data[$def['title']] ?? $existing[$def['title']] ?? '')));
            $scope = $def['fixed'] + ($def['name'] === 'categories' ? ['type' => $data['type'] ?? $existing['type']] : []);
            $data['slug'] = Slug::unique($def['table'], $slug, $existing['id'] ?? null, $scope);
        }
        if ($def['name'] === 'short_links' && empty($data['code']) && ($existing === null || array_key_exists('code', $data))) $data['code'] = $existing['code'] ?? self::shortCode();
        if (isset($def['fields']['status']) && !in_array('status', $def['readonly'], true)) {
            $pick = static fn(string $k) => array_key_exists($k, $data) ? $data[$k] : ($existing[$k] ?? null);
            $data = self::state($def, $pick('status') ?? 'draft', $pick('publish_at'), $pick('published_at'), $existing) + $data;
        }
        if ($def['name'] === 'redirects') self::checkRedirect($data + ($existing ?? []));
        // An offer price of 0 means "no offer", not "free".
        if ($def['name'] === 'books') foreach (['sale_price', 'ebook_sale_price'] as $k) if (isset($data[$k]) && (float) $data[$k] <= 0) $data[$k] = null;
        if ($def['name'] === 'books' && isset($data['sale_price'], $data['price']) && (float) $data['sale_price'] >= (float) $data['price']) throw new HttpError(422, 'Please check the highlighted fields.', ['sale_price' => 'The offer price must be lower than the price.']);
        if ($def['name'] === 'books') {
            $has = static fn(string $k) => array_key_exists($k, $data) ? $data[$k] : ($existing[$k] ?? null);
            if ($has('has_ebook')) {
                $missing = array_filter(['ebook_price' => $has('ebook_price') === null ? 'Set the eBook price.' : null, 'ebook_media_id' => !$has('ebook_media_id') ? 'Choose the eBook file (PDF or EPUB).' : null]);
                if ($missing) throw new HttpError(422, 'Please check the highlighted fields.', $missing);
                if ($has('ebook_sale_price') !== null && (float) $has('ebook_sale_price') >= (float) $has('ebook_price')) throw new HttpError(422, 'Please check the highlighted fields.', ['ebook_sale_price' => 'The offer price must be lower than the price.']);
            }
        }
        if ($def['name'] === 'books' && ($data['has_print'] ?? $existing['has_print'] ?? true) && ($data['availability'] ?? $existing['availability'] ?? '') === 'available' && ($data['price'] ?? (array_key_exists('price', $data) ? null : $existing['price'] ?? null)) === null) throw new HttpError(422, 'Please check the highlighted fields.', ['price' => 'Set a price to sell this book, or choose "On enquiry".']);
        return $data;
    }

    /**
     * The columns to store for the status an editor picked. A scheduled item is "published" with a later publish_at,
     * so it appears by itself at that time, without any job having to run.
     */
    private static function state(array $def, string $status, ?string $at, ?string $date, ?array $existing): array
    {
        $now = date('Y-m-d H:i:s'); $was = $existing['status'] ?? 'draft'; $dated = isset($def['fields']['published_at']);
        $timed = isset($def['fields']['publish_at']);
        // A publish date moved into the future has always meant "not before then".
        if ($timed && $status === 'published' && $date > $now && $date !== ($existing['published_at'] ?? null)) { $status = 'scheduled'; $at = $date; }
        // It went live while the editor was still open.
        if ($status === 'scheduled' && $was === 'published' && $at && $at <= $now && $at === ($existing['publish_at'] ?? null)) $status = 'published';
        $moved = $status === 'scheduled' && $at !== ($existing['publish_at'] ?? null);
        if (in_array($status, ['published', 'scheduled'], true) && ($status !== $was || $moved) && !Auth::has("{$def['name']}.publish")) throw new HttpError(403, 'Your role can save drafts but not publish. Save this as a draft.');
        if ($status === 'scheduled') {
            if (!$at || $at <= $now) throw new HttpError(422, 'Please check the highlighted fields.', ['publish_at' => 'Choose a date and time in the future.']);
            // An older date on the item, such as the day a clipping was printed, stays as it is.
            return ['status' => 'scheduled', 'publish_at' => $at] + ($dated && (!$date || $date > $now) ? ['published_at' => $at] : []);
        }
        // publish_at of a live item is the moment it went live. "Undo" in the table hands the earlier moment back.
        $live = $status !== 'published' ? null : ($was === 'published' ? $existing['publish_at'] ?? null : ($at && $at <= $now ? $at : $now));
        return ['status' => $status] + ($timed ? ['publish_at' => $live] : []) + ($status === 'published' && $dated && (!$date || $date > $now) ? ['published_at' => $now] : []);
    }

    /** Five letters and figures that nobody mixes up when reading them from a poster. */
    private static function shortCode(): string
    {
        do {
            $code = '';
            for ($i = 0; $i < 5; $i++) $code .= 'abcdefghjkmnpqrstuvwxyz23456789'[random_int(0, 30)];
        } while (DB::val('SELECT 1 FROM short_links WHERE code=?', [$code]));
        return $code;
    }

    private static function checkRedirect(array $data): void
    {
        $from = $data['from_path'] ?? '';
        if (!str_starts_with($from, '/')) throw new HttpError(422, 'Please check the highlighted fields.', ['from_path' => 'Start the old address with /.']);
        if (rtrim($from, '/') === rtrim($data['to_url'] ?? '', '/')) throw new HttpError(422, 'Please check the highlighted fields.', ['to_url' => 'This would redirect the page to itself.']);
        if (preg_match('#^/(admin|api)(/|$)#', $from)) throw new HttpError(422, 'Please check the highlighted fields.', ['from_path' => 'Admin and API addresses cannot be redirected.']);
    }

    /** A renamed page keeps working at its old address, for readers and for search engines. */
    public static function keepOldAddress(string $from, string $to): void
    {
        DB::run('DELETE FROM redirects WHERE from_path=?', [$to]);
        DB::run('UPDATE redirects SET to_url=? WHERE to_url=?', [$to, $from]);
        DB::run('INSERT INTO redirects (from_path,to_url,code,active) VALUES (?,?,301,1) ON DUPLICATE KEY UPDATE to_url=VALUES(to_url), active=1', [$from, $to]);
    }

    /** An entry that goes live takes its address back from an older redirect; otherwise the redirect would hide it. A scheduled one does so at its time: Resources::freeAddresses. */
    private static function openAddress(array $def, array $row): void
    {
        if (!empty($def['path']) && !empty($row['slug']) && ($row['status'] ?? '') === 'published') DB::run('DELETE FROM redirects WHERE from_path=?', [str_replace('{slug}', $row['slug'], $def['path'])]);
    }

    private static function save(callable $work): mixed
    {
        try {
            return DB::tx($work);
        } catch (\PDOException $e) {
            if (($e->errorInfo[1] ?? 0) === 1062) throw new HttpError(422, 'Another entry already uses this value (code, address or slug).');
            throw $e;
        }
    }

    public static function store(Request $r): array
    {
        $def = self::def($r, 'edit');
        $data = self::clean($def, $r->body(), null);
        $id = self::save(static function () use ($def, $data) {
            $id = DB::insert($def['table'], Resources::encode($def, $data) + $def['fixed']);
            if ($def['name'] === 'books' && !empty($data['stock'])) self::stock($id, (int) $data['stock'], (int) $data['stock'], 'Opening stock');
            return $id;
        });
        self::openAddress($def, $data);
        Audit::log("{$def['name']}.create", $def['name'], $id, "Created {$def['singular']}: " . ($data[$def['title']] ?? ''));
        return Resources::find($def, $id);
    }

    public static function update(Request $r): array
    {
        $def = self::def($r, 'edit');
        $existing = Resources::find($def, (int) $r->params['id']);
        self::guardLive($def, $existing);
        $data = self::dropOldCut(self::clean($def, $r->body(), $existing), $existing);
        self::save(static function () use ($def, $data, $existing) {
            if ($def['revisions']) self::snapshot($def['name'], $existing);
            DB::update($def['table'], Resources::encode($def, $data), $existing['id']);
            if ($def['name'] === 'books' && isset($data['stock']) && $data['stock'] !== $existing['stock']) self::stock($existing['id'], $data['stock'] - $existing['stock'], $data['stock'], 'Edited in admin');
        });
        // A redirect that was set by hand while the entry is live stays.
        if (($existing['status'] ?? '') !== 'published' || ($data['slug'] ?? $existing['slug'] ?? '') !== ($existing['slug'] ?? '')) self::openAddress($def, $data + $existing);
        if (isset($data['slug'], $def['path']) && $data['slug'] !== $existing['slug'] && ($existing['status'] ?? '') === 'published') self::keepOldAddress(str_replace('{slug}', $existing['slug'], $def['path']), str_replace('{slug}', $data['slug'], $def['path']));
        if (!empty($def['path']) && ($data['status'] ?? $existing['status'] ?? '') === 'published') IndexNow::later(str_replace('{slug}', $data['slug'] ?? $existing['slug'], $def['path']));
        $changes = Audit::diff(array_intersect_key($existing, $data), $data);
        if ($changes) Audit::log("{$def['name']}.update", $def['name'], $existing['id'], "Edited {$def['singular']}: " . ($data[$def['title']] ?? $existing[$def['title']] ?? ''), $changes);
        return Resources::find($def, $existing['id']);
    }

    public static function stock(int $bookId, int $delta, int $balance, string $reason): void
    {
        DB::insert('stock_movements', ['book_id' => $bookId, 'delta' => $delta, 'balance' => $balance, 'reason' => $reason, 'user_name' => Auth::user()['name'] ?? null]);
    }

    public static function snapshot(string $entity, array $row, ?string $label = null): void
    {
        DB::insert('revisions', ['entity' => $entity, 'entity_id' => $row['id'], 'data' => json_encode($row, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), 'label' => $label, 'user_id' => Auth::user()['id'] ?? null, 'user_name' => Auth::user()['name'] ?? null]);
        $old = DB::val('SELECT id FROM revisions WHERE entity=? AND entity_id=? ORDER BY id DESC LIMIT 1 OFFSET 30', [$entity, $row['id']]);
        if ($old) DB::run('DELETE FROM revisions WHERE entity=? AND entity_id=? AND id<=?', [$entity, $row['id'], $old]);
    }

    private static function removeOne(array $def, int $id, bool $forever): void
    {
        $row = Resources::find($def, $id);
        if ($def['softDelete'] && !$forever) DB::update($def['table'], ['deleted_at' => date('Y-m-d H:i:s')], $id);
        else {
            if ($def['softDelete'] && DB::val('SELECT deleted_at FROM ' . DB::ident($def['table']) . ' WHERE id=?', [$id]) === null) throw new HttpError(409, 'Move the item to the trash before deleting it for good.');
            DB::run('DELETE FROM ' . DB::ident($def['table']) . ' WHERE id=?', [$id]);
        }
        Audit::log("{$def['name']}." . ($forever ? 'purge' : 'delete'), $def['name'], $id, ($forever || !$def['softDelete'] ? 'Deleted ' : 'Moved to trash: ') . ($row[$def['title']] ?? ''));
    }

    public static function destroy(Request $r): array
    {
        $def = self::def($r, 'delete');
        self::removeOne($def, (int) $r->params['id'], $r->query('forever') === '1');
        return ['ok' => true];
    }

    public static function restore(Request $r): array
    {
        $def = self::def($r, 'edit');
        if (!$def['softDelete']) throw new HttpError(400, 'This type has no trash.');
        $row = Resources::find($def, (int) $r->params['id']);
        self::guardLive($def, $row);
        DB::update($def['table'], ['deleted_at' => null], $row['id']);
        self::openAddress($def, $row);
        Audit::log("{$def['name']}.restore", $def['name'], $row['id'], 'Restored: ' . ($row[$def['title']] ?? ''));
        return ['ok' => true];
    }

    public static function duplicate(Request $r): array
    {
        $def = self::def($r, 'edit');
        $row = Resources::find($def, (int) $r->params['id']);
        $data = array_intersect_key($row, $def['fields']);
        $data[$def['title']] = $row[$def['title']] . ' (copy)';
        if (isset($data['slug'])) $data['slug'] = Slug::unique($def['table'], $row['slug'] . '-copy', null, $def['fixed'] + ($def['name'] === 'categories' ? ['type' => $row['type']] : []));
        if (isset($data['status'])) $data['status'] = 'draft';
        unset($data['publish_at']);
        foreach ($def['readonly'] as $key) unset($data[$key]);
        if ($def['name'] === 'campaigns') $data += ['blocks' => $row['blocks'] ?? null, 'design' => $row['design'] ?? null]; // made in the email designer
        if ($def['name'] === 'coupons') { $data['code'] = $row['code'] . '-COPY'; $data['used'] = 0; }
        if ($def['name'] === 'short_links') $data['code'] = self::shortCode();
        $id = self::save(static fn() => DB::insert($def['table'], Resources::encode($def, array_map(static fn($v) => is_bool($v) ? (int) $v : $v, $data)) + $def['fixed']));
        Audit::log("{$def['name']}.create", $def['name'], $id, 'Duplicated: ' . $row[$def['title']]);
        return Resources::find($def, $id);
    }

    public static function bulk(Request $r): array
    {
        $def = self::def($r, 'view');
        $ids = array_slice(array_filter(array_map('intval', (array) $r->input('ids', []))), 0, 200);
        $action = $r->str('action');
        $done = 0;
        // Refused as a whole or done as a whole, never half of it.
        if (!in_array($action, ['delete', 'purge'], true)) foreach ($ids as $id) self::guardLive($def, Resources::find($def, $id));
        foreach ($ids as $id) {
            if (in_array($action, ['delete', 'purge'], true)) { Auth::can("{$def['name']}.delete"); self::removeOne($def, $id, $action === 'purge'); }
            elseif ($action === 'restore') { Auth::can("{$def['name']}.edit"); $row = Resources::find($def, $id); DB::update($def['table'], ['deleted_at' => null], $id); self::openAddress($def, $row); }
            elseif (isset($def['fields']['status']['options'][$action]) && !in_array('status', $def['readonly'], true)) {
                Auth::can(in_array($action, ['published', 'scheduled'], true) ? "{$def['name']}.publish" : "{$def['name']}.edit");
                $row = Resources::find($def, $id);
                $at = in_array($action, ['published', 'scheduled'], true) && isset($def['fields']['publish_at']) ? Fields::clean($def['fields']['publish_at'], $r->input('publish_at'), 'publish_at') : null;
                DB::update($def['table'], Resources::encode($def, self::state($def, $action, $at, $row['published_at'] ?? null, $row)), $id);
                self::openAddress($def, ['status' => $action] + $row);
                if ($action === 'published' && $row['status'] !== 'published' && !empty($def['path'])) IndexNow::later(str_replace('{slug}', $row['slug'], $def['path']));
            } else throw new HttpError(422, 'Unknown bulk action.');
            $done++;
        }
        if ($done) Audit::log("{$def['name']}.bulk", $def['name'], null, "Bulk $action on $done " . $def['label']);
        return ['done' => $done];
    }

    /** Saves a drag-and-drop order. */
    public static function reorder(Request $r): array
    {
        $def = self::def($r, 'edit');
        if (!isset($def['fields']['sort'])) throw new HttpError(400, 'This type cannot be reordered.');
        // The order is visible on the website at once.
        if (isset($def['fields']['status']) && !in_array('status', $def['readonly'], true)) Auth::can("{$def['name']}.publish");
        DB::tx(static function () use ($def, $r) {
            foreach (array_values(array_filter(array_map('intval', (array) $r->input('ids', [])))) as $i => $id) DB::update($def['table'], ['sort' => $i + 1], $id);
        });
        return ['ok' => true];
    }

    /** Keeps what is typed in an open editor for a day, so the page beside it can show it before anything is saved. */
    public static function preview(Request $r): array
    {
        $def = self::def($r, 'view');
        if (empty($def['path'])) throw new HttpError(400, 'This type has no page of its own.');
        $id = (int) $r->input('id', 0);
        $existing = $id ? Resources::find($def, $id) : null;
        $data = []; $input = (array) $r->input('data', []);
        foreach ($def['fields'] as $key => $field) {
            if (!array_key_exists($key, $input) || in_array($key, ['slug', 'status', 'publish_at'], true)) continue;
            // Half-typed values are normal here: show what can be shown.
            try { $data[$key] = Fields::clean(['required' => false] + $field, $input[$key], $key); } catch (HttpError) {}
        }
        $slug = $existing['slug'] ?? 'preview';
        $data += ['slug' => $slug]; $data['title'] ??= '';
        $key = (string) $r->input('key', '');
        if (!preg_match('/^[a-f0-9]{32}$/', $key) || !DB::val('SELECT 1 FROM previews WHERE id=? AND user_id=? AND resource=?', [$key, Auth::user()['id'], $def['name']])) $key = bin2hex(random_bytes(16));
        DB::run('REPLACE INTO previews (id,user_id,resource,entity_id,data) VALUES (?,?,?,?,?)', [$key, Auth::user()['id'], $def['name'], $id ?: null, json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)]);
        return ['key' => $key, 'url' => str_replace('{slug}', $slug, $def['path']) . '?preview=' . Jwt::issue('preview', ['for' => $def['name'], 'key' => $key], 86400)];
    }

    public static function revisions(Request $r): array
    {
        $def = self::def($r, 'view');
        return DB::all('SELECT id,label,user_name,created_at FROM revisions WHERE entity=? AND entity_id=? ORDER BY id DESC', [$def['name'], (int) $r->params['id']]);
    }

    public static function restoreRevision(Request $r): array
    {
        $def = self::def($r, 'edit');
        $current = Resources::find($def, (int) $r->params['id']);
        self::guardLive($def, $current);
        $revision = DB::one('SELECT * FROM revisions WHERE id=? AND entity=? AND entity_id=?', [(int) $r->params['revision'], $def['name'], $current['id']]) ?? throw new HttpError(404, 'Revision not found.');
        $data = array_intersect_key(json_decode($revision['data'], true), $def['fields']);
        unset($data['slug'], $data['stock'], $data['status'], $data['publish_at']); // the address stays, so links and redirects keep working
        if (empty($data['published_at'])) unset($data['published_at']); // an old draft had no date yet; what is live keeps its own
        DB::tx(static function () use ($def, $current, $data) {
            self::snapshot($def['name'], $current, 'Before restoring an older version');
            DB::update($def['table'], Resources::encode($def, array_map(static fn($v) => is_bool($v) ? (int) $v : $v, $data)), $current['id']);
        });
        Audit::log("{$def['name']}.revision", $def['name'], $current['id'], 'Restored version from ' . $revision['created_at']);
        return Resources::find($def, $current['id']);
    }
}
