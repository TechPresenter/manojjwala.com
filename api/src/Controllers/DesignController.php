<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Core\Audit;
use App\Core\Auth;
use App\Core\DB;
use App\Core\Fields;
use App\Core\HttpError;
use App\Core\Jwt;
use App\Core\Mailer;
use App\Core\RateLimiter;
use App\Core\Request;
use App\Core\Settings;
use App\Core\Slug;
use App\Services\Emails;
use App\Services\Firewall;
use App\Services\IndexNow;

/** Pages with the visual builder, menus, and all settings groups. */
final class DesignController
{
    /** Pages whose time has come: the saved working copy becomes the live version. */
    public static function publishDue(): int
    {
        $due = DB::all('SELECT id FROM pages WHERE publish_at<=NOW() AND deleted_at IS NULL');
        foreach ($due as $row) DB::tx(static function () use ($row) {
            $page = DB::one('SELECT * FROM pages WHERE id=? AND publish_at<=NOW() FOR UPDATE', [$row['id']]);
            if (!$page) return;
            $page = self::format($page);
            DB::insert('revisions', ['entity' => 'pages', 'entity_id' => $page['id'], 'data' => self::encode(['id' => $page['id'], 'title' => $page['title'], 'blocks' => $page['blocks'], 'seo' => $page['seo']]), 'label' => 'Published version', 'user_name' => 'Schedule']);
            DB::update('pages', ['status' => 'published', 'published_at' => $page['publish_at'], 'publish_at' => null, 'draft_blocks' => null] + ($page['draft_blocks'] !== null ? ['blocks' => self::encode($page['draft_blocks'])] : []), $page['id']);
            Audit::log('pages.publish', 'pages', $page['id'], 'Published on schedule: ' . $page['title'], null, ['id' => null, 'name' => 'Schedule']);
            if ($page['kind'] === 'page') { DB::run('DELETE FROM redirects WHERE from_path=?', ["/{$page['slug']}"]); IndexNow::later($page['slug'] === 'home' ? '/' : "/{$page['slug']}"); }
        });
        return count($due);
    }

    private const KINDS = ['page', 'section', 'template'];

    /** Pages, or with ?kind= the shared sections and the page templates. They all use the same builder. */
    public static function pages(Request $r): array
    {
        self::publishDue();
        $kind = in_array($r->query('kind'), self::KINDS, true) ? $r->query('kind') : 'page';
        $rows = array_map(self::format(...), DB::all('SELECT id,title,slug,kind,status,is_system,updated_at,published_at,publish_at,draft_blocks IS NOT NULL has_draft' . ($kind === 'page' ? '' : ',blocks,draft_blocks') . ' FROM pages WHERE kind=? AND deleted_at IS NULL ORDER BY is_system DESC,title', [$kind]));
        if ($kind === 'section') foreach ($rows as &$row) $row['used'] = self::usedIn($row['id']);
        return $rows;
    }

    /** The pages a shared section stands on. */
    public static function usedIn(int $section): array
    {
        $like = '%"section_id":' . $section . '%';
        return array_map(static fn($p) => ['id' => (int) $p['id'], 'title' => $p['title']], array_filter(DB::all('SELECT id,title,blocks,draft_blocks FROM pages WHERE deleted_at IS NULL AND (blocks LIKE ? OR draft_blocks LIKE ?)', [$like, $like]), static fn($p) => (bool) preg_match('/"section_id":' . $section . '\b/', $p['blocks'] . $p['draft_blocks'])));
    }

    /** Puts the blocks of shared sections where they are used. A section inside a section is followed three levels deep. */
    public static function expand(array $blocks, bool $draft = false, int $depth = 0): array
    {
        $out = [];
        foreach ($blocks as $b) {
            if (!is_array($b)) continue;
            // A section may have hours of its own. The builder and the preview show it at any time.
            $when = $b['style']['x'] ?? [];
            if (!$draft && ((!empty($when['from']) && strtotime((string) $when['from']) > time()) || (!empty($when['until']) && strtotime((string) $when['until']) <= time()))) continue;
            if (!empty($b['children'])) $b['children'] = array_map(static fn($c) => is_array($c) ? ['children' => self::expand((array) ($c['children'] ?? []), $draft, $depth)] + $c : $c, $b['children']);
            if (($b['type'] ?? '') !== 'shared') { $out[] = $b; continue; }
            if ($depth > 2) continue;
            $s = DB::one("SELECT blocks,draft_blocks,status FROM pages WHERE id=? AND kind='section' AND deleted_at IS NULL", [(int) ($b['props']['section_id'] ?? 0)]);
            if (!$s || ($s['status'] !== 'published' && !$draft)) continue;
            foreach (self::expand(json_decode((string) ($draft && $s['draft_blocks'] ? $s['draft_blocks'] : $s['blocks']), true) ?: [], $draft, $depth + 1) as $i => $inner) $out[] = ['id' => ($b['id'] ?? 's') . '-' . ($inner['id'] ?? $i)] + $inner;
        }
        return $out;
    }

    private static function format(array $p): array
    {
        $p['id'] = (int) $p['id'];
        $p['is_system'] = (bool) $p['is_system'];
        if (isset($p['has_draft'])) $p['has_draft'] = (bool) $p['has_draft'];
        foreach (['blocks', 'draft_blocks', 'seo'] as $key) if (array_key_exists($key, $p)) $p[$key] = $p[$key] === null ? null : json_decode($p[$key], true);
        return $p;
    }

    private static function find(int $id): array
    {
        return self::format(DB::one('SELECT * FROM pages WHERE id=? AND deleted_at IS NULL', [$id]) ?? throw new HttpError(404, 'Page not found.'));
    }

    public static function page(Request $r): array
    {
        $page = self::find((int) $r->params['id']);
        if ($page['kind'] === 'section') $page['used'] = self::usedIn($page['id']);
        if ($page['kind'] !== 'page') $page['_preview'] = null; else $page['_preview'] = '/' . ($page['slug'] === 'home' ? '' : $page['slug']) . '?preview=' . Jwt::issue('preview', ['for' => 'pages', 'id' => $page['id']], 14400);
        $page['revisions'] = DB::all("SELECT id,label,user_name,created_at FROM revisions WHERE entity='pages' AND entity_id=? ORDER BY id DESC", [$page['id']]);
        return $page;
    }

    private static function encode(mixed $value): string
    {
        return json_encode($value, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    }

    private static function blocks(mixed $blocks): array
    {
        if (!is_array($blocks) || !array_is_list($blocks) || count($blocks) > 80) throw new HttpError(422, 'The page layout could not be read.');
        return Fields::scrub($blocks);
    }

    public static function createPage(Request $r): array
    {
        $title = $r->str('title', 200) ?: throw new HttpError(422, 'Give the page a title.', ['title' => 'Give the page a title.']);
        $source = $r->input('copy_of') ? self::find((int) $r->input('copy_of')) : null;
        $kind = in_array($r->input('kind'), self::KINDS, true) ? $r->input('kind') : 'page';
        $slug = $kind === 'page' ? self::freeSlug($r->str('slug', 180) ?: $title, null) : Slug::unique('pages', "$kind/" . (Slug::make($title) ?: 'x'), null);
        $given = $r->input('blocks') !== null ? self::blocks($r->input('blocks')) : null;
        // What a template or a ready-made layout brings is a first draft; a section saved from a page can be used at once.
        $id = DB::insert('pages', ['title' => $title, 'slug' => $slug, 'kind' => $kind, 'status' => $kind === 'page' ? 'draft' : 'published', 'blocks' => self::encode($given ?? $source['draft_blocks'] ?? $source['blocks'] ?? []), 'seo' => self::encode($source && $source['kind'] === 'page' ? ($source['seo'] ?? new \stdClass()) : new \stdClass())]);
        Audit::log('pages.create', 'pages', $id, "Created page: $title");
        return self::find($id);
    }

    private static function freeSlug(string $wanted, ?int $id): string
    {
        // Pages may be nested (press/kit), and must not shadow the site's own sections.
        $slug = implode('/', array_map(Slug::make(...), array_filter(explode('/', $wanted), 'strlen')));
        $reserved = ['admin', 'api', 'media', 'internal', 'articles', 'news', 'videos', 'podcasts', 'interviews', 'events', 'activities', 'section', 'template', 'books', 'cart', 'checkout', 'order', 'track-order', 'search', 'maintenance', 'donate'];
        if (in_array(explode('/', $slug)[0], $reserved, true) && !DB::val('SELECT id FROM pages WHERE id=? AND slug=?', [$id ?? 0, $slug])) throw new HttpError(422, 'Please check the highlighted fields.', ['slug' => 'This address is used by the website itself. Choose another.']);
        return Slug::unique('pages', $slug, $id);
    }

    /** Saves title, address, SEO and the working copy of the layout. "publish" makes the layout live. */
    public static function updatePage(Request $r): array
    {
        $page = self::find((int) $r->params['id']);
        self::unchanged($r, $page);
        $data = [];
        if ($r->str('title', 200) !== '') $data['title'] = $r->str('title', 200);
        if ($page['kind'] === 'page' && $r->str('slug', 180) !== '' && !$page['is_system'] && $r->str('slug', 180) !== $page['slug']) $data['slug'] = self::freeSlug($r->str('slug', 180), $page['id']);
        if (is_array($r->input('seo'))) $data['seo'] = self::encode(Fields::scrub($r->input('seo')));
        // The layout waits as a working copy, but these three would be public at once.
        if ($page['kind'] === 'page' && $page['status'] === 'published' && ((isset($data['title']) && $data['title'] !== $page['title']) || isset($data['slug']) || (isset($data['seo']) && json_decode($data['seo'], true) != ($page['seo'] ?? [])))) Auth::can('pages.publish');
        if ($r->input('blocks') !== null) $data['draft_blocks'] = self::encode(self::blocks($r->input('blocks')));
        $status = $r->str('status', 20);
        if (in_array($status, ['draft', 'archived'], true)) {
            if ($page['slug'] === 'home') throw new HttpError(409, 'The home page must stay published.');
            Auth::can('pages.publish');
            $data['status'] = $status;
            $data['publish_at'] = null;
        }
        $publish = (bool) $r->input('publish');
        if (!$publish && $r->input('publish_at')) {
            Auth::can('pages.publish');
            $at = Fields::clean(['type' => 'datetime', 'label' => 'Goes live'], $r->input('publish_at'), 'publish_at');
            if ($at <= date('Y-m-d H:i:s')) throw new HttpError(422, 'Please check the highlighted fields.', ['publish_at' => 'Choose a date and time in the future.']);
            $data['publish_at'] = $at;
        } elseif ($r->input('unschedule')) { Auth::can('pages.publish'); $data['publish_at'] = null; }
        DB::tx(static function () use (&$data, $page, $publish) {
            if ($publish) {
                Auth::can('pages.publish');
                ResourceController::snapshot('pages', ['id' => $page['id'], 'title' => $page['title'], 'blocks' => $page['blocks'], 'seo' => $page['seo']], 'Published version');
                $live = $data['draft_blocks'] ?? ($page['draft_blocks'] !== null ? self::encode($page['draft_blocks']) : null);
                if ($live !== null) $data['blocks'] = $live;
                $data['draft_blocks'] = null;
                $data['status'] = 'published';
                $data['published_at'] = date('Y-m-d H:i:s');
                $data['publish_at'] = null;
            }
            if ($data) DB::update('pages', $data, $page['id']);
            // A page that goes live takes its address back from an older redirect.
            if ($publish && $page['kind'] === 'page') DB::run('DELETE FROM redirects WHERE from_path=?', ['/' . ($data['slug'] ?? $page['slug'])]);
            if ($page['kind'] === 'page' && isset($data['slug']) && $page['status'] === 'published') ResourceController::keepOldAddress("/{$page['slug']}", "/{$data['slug']}");
            if ($publish && $page['kind'] === 'page') IndexNow::later($page['slug'] === 'home' ? '/' : '/' . ($data['slug'] ?? $page['slug']));
        });
        Audit::log($publish ? 'pages.publish' : (isset($at) ? 'pages.schedule' : 'pages.update'), 'pages', $page['id'], ($publish ? 'Published page: ' : (isset($at) ? 'Scheduled for ' . date('j M Y, g:i a', strtotime($at)) . ': ' : 'Saved page: ')) . ($data['title'] ?? $page['title']));
        return self::page($r);
    }

    /** The editor says which version it started from, so nobody's work is overwritten unseen. */
    private static function unchanged(Request $r, array $page): void
    {
        if ($r->str('seen', 30) !== '' && $r->str('seen', 30) !== (string) $page['updated_at']) throw new HttpError(409, 'This page was changed after you opened it.', ['seen' => 'This page was changed after you opened it.']);
    }

    public static function discardDraft(Request $r): array
    {
        $page = self::find((int) $r->params['id']);
        self::unchanged($r, $page);
        DB::update('pages', ['draft_blocks' => null, 'publish_at' => null], $page['id']);
        Audit::log('pages.discard', 'pages', $page['id'], 'Discarded unpublished changes: ' . $page['title']);
        return self::page($r);
    }

    /** Old versions are loaded as unpublished changes, so nothing goes live by accident. */
    public static function restorePage(Request $r): array
    {
        $page = self::find((int) $r->params['id']);
        self::unchanged($r, $page);
        $rev = DB::one("SELECT * FROM revisions WHERE id=? AND entity='pages' AND entity_id=?", [(int) $r->params['revision'], $page['id']]) ?? throw new HttpError(404, 'Version not found.');
        DB::update('pages', ['draft_blocks' => self::encode(json_decode($rev['data'], true)['blocks']), 'publish_at' => null], $page['id']);
        Audit::log('pages.revision', 'pages', $page['id'], "Loaded version from {$rev['created_at']}: {$page['title']}");
        return self::page($r);
    }

    public static function deletePage(Request $r): array
    {
        $page = self::find((int) $r->params['id']);
        if ($page['kind'] === 'section' && $used = self::usedIn($page['id'])) throw new HttpError(409, 'This section is used on: ' . implode(', ', array_column($used, 'title')) . '. Take it off there first.');
        if ($page['is_system']) throw new HttpError(409, 'This page is part of the website and cannot be deleted. Unpublish it instead.');
        DB::update('pages', ['deleted_at' => date('Y-m-d H:i:s'), 'slug' => $page['slug'] . '-deleted-' . $page['id']], $page['id']);
        Audit::log('pages.delete', 'pages', $page['id'], 'Deleted page: ' . $page['title']);
        return ['ok' => true];
    }

    public static function menus(): array
    {
        return array_map(static fn($m) => ['id' => (int) $m['id'], 'items' => json_decode($m['items'], true) ?: []] + $m, DB::all('SELECT * FROM menus ORDER BY id'));
    }

    public static function saveMenu(Request $r): array
    {
        $menu = DB::one('SELECT * FROM menus WHERE id=?', [(int) $r->params['id']]) ?? throw new HttpError(404, 'Menu not found.');
        $items = $r->input('items');
        if (!is_array($items)) throw new HttpError(422, 'The menu could not be read.');
        DB::update('menus', ['items' => self::encode(Fields::scrub($items))], $menu['id']);
        Audit::log('design.menu', 'menus', $menu['id'], 'Edited menu: ' . $menu['name']);
        return self::menus();
    }

    public static function settingsIndex(): array
    {
        $out = [];
        foreach (Settings::schema() as $name => $def) {
            if (!isset($def['fields']) || !Auth::has($def['permission'] . '.view')) continue;
            $out[] = ['name' => $name, 'label' => $def['label'], 'screen' => !empty($def['screen']), 'fields' => $def['fields'], 'values' => Settings::forAdmin($name), 'can_edit' => Auth::has($def['permission'] . '.edit')];
        }
        return $out;
    }

    public static function settings(Request $r): array
    {
        Auth::can(Settings::group($r->params['group'])['permission'] . '.view');
        return Settings::forAdmin($r->params['group']);
    }

    public static function saveSettings(Request $r): array
    {
        $group = $r->params['group']; $input = $r->body();
        Auth::can(Settings::group($group)['permission'] . '.edit');
        if ($group === 'security' && isset($input['admin_ip_allowlist']) && trim((string) $input['admin_ip_allowlist']) !== '' && !Firewall::listed(Request::ip(), (string) $input['admin_ip_allowlist'])) throw new HttpError(422, 'Please check the highlighted fields.', ['admin_ip_allowlist' => 'Your own address ' . Request::ip() . ' is not in the list. You would lock yourself out.']);
        if ($group === 'security' && isset($input['twofa_roles'])) $input['twofa_roles'] = array_values(array_unique(array_map('intval', (array) $input['twofa_roles'])));
        // Links for a new password go through the mail server, so whoever chooses it could take over any account.
        if ($group === 'email' && !Auth::has('security.edit')) {
            $now = Settings::get('email');
            foreach (['smtp_host', 'smtp_port', 'smtp_security', 'smtp_user', 'smtp_pass'] as $k) if (array_key_exists($k, $input) && $input[$k] !== '__set__' && (string) $input[$k] !== (string) ($now[$k] ?? '')) throw new HttpError(403, 'Only a role that may change Security can change the mail server.');
        }
        if ($group === 'payments') {
            $old = Settings::get('payments'); $new = $input + $old; $secret = (string) ($new['cashfree_secret'] === '__set__' ? $old['cashfree_secret'] : $new['cashfree_secret']);
            $kind = str_starts_with((string) $new['cashfree_app_id'], 'TEST') || str_contains($secret, '_test_') ? 'sandbox' : (str_contains($secret, '_prod_') ? 'production' : null);
            if ($kind && $kind !== $new['cashfree_mode']) throw new HttpError(422, 'Please check the highlighted fields.', ['cashfree_mode' => $kind === 'sandbox' ? 'These are test keys. Choose Sandbox, or enter the live keys.' : 'These are live keys. Choose Live, or enter the test keys.']);
        }
        if ($group === 'limits') $input = ['values' => self::limitValues((array) ($input['values'] ?? []))];
        return Settings::save($group, $input);
    }

    private static function limitValues(array $values): array
    {
        $out = [];
        foreach (RateLimiter::limits() as $name => $l) {
            $max = max(1, min(100000, (int) ($values[$name]['max'] ?? $l['default']['max']))); $minutes = max(1, min(1440, (int) ($values[$name]['minutes'] ?? $l['default']['minutes'])));
            if ($max !== $l['default']['max'] || $minutes !== $l['default']['minutes']) $out[$name] = ['max' => $max, 'minutes' => $minutes];
        }
        return $out;
    }

    public static function testCashfree(Request $r): array
    {
        return ['ok' => true, 'mode' => \App\Services\Payments::checkCashfree()];
    }

    public static function testEmail(Request $r): array
    {
        $to = Auth::user()['email'];
        if (!Mailer::configured()) throw new HttpError(422, 'Add the SMTP server first.');
        if (!Emails::send('test', $to, ['vars' => ['name' => Auth::user()['name']]])) throw new HttpError(502, 'The email could not be sent. Check the server, port, username and password. ' . mb_substr(Mailer::$error, 0, 200));
        return ['ok' => true, 'to' => $to];
    }
}
