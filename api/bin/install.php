<?php
/**
 * Creates .env (first run), the database, the tables, the roles, the first administrator and the starting content.
 *   php bin/install.php --db-host=127.0.0.1 --db-port=3306 --db-user=root --db-pass=… [--db-name=manojjwala] [--web-url=…] [--admin-email=…]
 * Refuses to touch a database that already has tables, unless --fresh is given.
 */
declare(strict_types=1);

if (PHP_SAPI !== 'cli') exit(1);
$opt = getopt('', ['db-host:', 'db-port:', 'db-user:', 'db-pass:', 'db-name:', 'web-url:', 'web-internal-url:', 'admin-email:', 'fresh', 'dev']);
$root = dirname(__DIR__);
$envFile = $root . '/' . (getenv('APP_ENV_FILE') ?: '.env');
if (!is_file($envFile)) {
    $dev = isset($opt['dev']);
    $set = [
        'APP_ENV' => $dev ? 'development' : 'production', 'APP_DEBUG' => $dev ? '1' : '0', 'WEB_URL' => $opt['web-url'] ?? ($dev ? 'http://localhost:3000' : 'https://manojjwala.com'), 'WEB_INTERNAL_URL' => $opt['web-internal-url'] ?? 'http://127.0.0.1:3000',
        'DB_HOST' => $opt['db-host'] ?? '127.0.0.1', 'DB_PORT' => $opt['db-port'] ?? '3306', 'DB_NAME' => $opt['db-name'] ?? 'manojjwala', 'DB_USER' => $opt['db-user'] ?? 'root', 'DB_PASS' => $opt['db-pass'] ?? '',
        'APP_KEY' => bin2hex(random_bytes(32)), 'JWT_SECRET' => bin2hex(random_bytes(32)), 'REVALIDATE_SECRET' => bin2hex(random_bytes(24)), 'COOKIE_SECURE' => $dev ? '0' : '1',
    ];
    $env = preg_replace_callback('/^([A-Z_]+)=(.*)$/m', static fn($m) => $m[1] . '=' . ($set[$m[1]] ?? $m[2]), file_get_contents("$root/.env.example"));
    file_put_contents($envFile, $env);
    echo "Created $envFile\n";
}
require $root . '/src/bootstrap.php';

use App\Core\Auth;
use App\Core\DB;
use App\Core\Env;
use App\Services\MediaStore;
use App\Services\Migrator;
use App\Services\Texts;

$name = Env::require('DB_NAME');
$server = new PDO(sprintf('mysql:host=%s;port=%s;charset=utf8mb4', Env::get('DB_HOST'), Env::get('DB_PORT')), Env::get('DB_USER'), Env::get('DB_PASS', ''), [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
$server->exec('CREATE DATABASE IF NOT EXISTS ' . DB::ident($name) . ' CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci');
$pdo = DB::pdo();
$tables = $pdo->query('SHOW TABLES')->fetchAll(PDO::FETCH_COLUMN);
if ($tables && !isset($opt['fresh'])) exit("The database \"$name\" already has tables. Nothing was changed. Use --fresh to rebuild it (this deletes its data).\n");
$pdo->exec('SET FOREIGN_KEY_CHECKS=0');
foreach ($tables as $table) $pdo->exec("DROP TABLE `$table`");
$pdo->exec('SET FOREIGN_KEY_CHECKS=1');
foreach (Migrator::statements("$root/database/schema.sql") as $sql) $pdo->exec($sql);
Migrator::run();
echo "Tables created\n";

$json = static fn($v) => json_encode($v, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
$content = ['articles', 'news', 'videos', 'podcasts', 'interviews', 'events', 'activities', 'photos', 'testimonials', 'faqs', 'timeline'];
$all = static fn(array $names, array $actions) => array_merge(...array_map(static fn($n) => array_map(static fn($a) => "$n.$a", $actions), $names));
foreach ([
    ['Administrator', 'administrator', 'Full access to everything', ['*']],
    ['Editor', 'editor', 'Writes and publishes content, edits pages', [...$all([...$content, 'books', 'pages', 'banners', 'announcements'], ['view', 'edit', 'publish', 'delete']), ...$all(['categories', 'popups', 'media', 'forms', 'short_links', 'campaigns'], ['view', 'edit', 'delete']), 'popups.publish', 'forms.publish', 'emails.view', 'emails.edit', 'subscribers.view', 'submissions.view', 'submissions.edit', 'seo.view', 'seo.edit', 'analytics.view', 'redirects.view', 'redirects.edit', 'book_reviews.view', 'book_reviews.edit', 'book_reviews.publish']],
    ['Author', 'author', 'Writes drafts; cannot publish', [...$all($content, ['view', 'edit']), 'categories.view', 'media.view', 'media.edit']],
    ['Shop manager', 'shop-manager', 'Books, orders, donations and shipping', [...$all(['books', 'book_reviews'], ['view', 'edit', 'publish']), ...$all(['coupons', 'shipping_zones'], ['view', 'edit', 'delete']), 'orders.view', 'orders.edit', 'orders.refund', 'orders.export', 'donations.view', 'donations.edit', 'donations.export', 'categories.view', 'media.view', 'media.edit', 'submissions.view', 'submissions.edit', 'analytics.view']],
] as [$n, $slug, $description, $permissions]) DB::insert('roles', ['name' => $n, 'slug' => $slug, 'description' => $description, 'permissions' => $json($permissions), 'is_system' => 1]);

$email = $opt['admin-email'] ?? 'admin@manojjwala.com';
$password = getenv('ADMIN_PASSWORD') ?: rtrim(strtr(base64_encode(random_bytes(12)), '+/', 'xy'), '=') . random_int(10, 99);
DB::insert('users', ['name' => 'Administrator', 'email' => $email, 'password_hash' => Auth::hash($password), 'role_id' => 1, 'must_change_password' => 1]);
file_put_contents("$root/storage/initial-admin.txt", "Email: $email\nPassword: $password\n\nChange this password after the first sign-in, then delete this file.\n");
echo "Administrator created. Sign-in details are in api/storage/initial-admin.txt\n";

$seed = require "$root/database/seed/content.php";
$urls = [];
foreach ($seed['media'] as $key => $meta) {
    $file = glob("$root/database/seed/assets/$key.{jpg,png}", GLOB_BRACE)[0] ?? exit("Missing seed image: $key\n");
    $urls["@$key"] = MediaStore::store($file, basename($file), $meta + ['trusted' => true])['url'];
}
echo count($urls) . " images added to the media library\n";
$resolve = static function (mixed $v) use (&$resolve, $urls): mixed {
    if (is_array($v)) return array_map($resolve, $v);
    return is_string($v) && isset($urls[$v]) ? $urls[$v] : $v;
};
$seed = $resolve(array_diff_key($seed, ['media' => 1]));

DB::tx(static function () use ($seed, $json) {
    foreach ($seed['settings'] as $group => $values) DB::insert('settings', ['k' => $group, 'v' => $json($values)]);
    foreach ($seed['menus'] as $menu) DB::insert('menus', ['items' => $json($menu['items'])] + $menu);
    $cats = [];
    foreach ($seed['categories'] as $i => $c) $cats["{$c['type']}:{$c['slug']}"] = DB::insert('categories', $c + ['sort' => $i]);
    $types = ['articles' => ['articles', 'article', []], 'news' => ['news', 'news', []], 'events' => ['happenings', 'event', ['kind' => 'event']], 'activities' => ['happenings', 'activity', ['kind' => 'activity']], 'books' => ['books', 'book', []], 'photos' => ['photos', 'photo', []], 'timeline' => ['timeline', '', []], 'testimonials' => ['testimonials', '', []], 'faqs' => ['faqs', '', []], 'forms' => ['forms', '', []], 'banners' => ['banners', '', []], 'shipping_zones' => ['shipping_zones', '', []], 'popups' => ['popups', '', []]];
    foreach ($types as $name => [$table, $catType, $fixed]) {
        foreach ($seed[$name] as $i => $row) {
            if (isset($row['category'])) $row['category_id'] = $cats["$catType:{$row['category']}"];
            unset($row['category']);
            $defaults = $fixed;
            if (in_array($name, ['articles', 'news', 'events', 'activities', 'books'], true)) $defaults += ['status' => 'published', 'published_at' => date('Y-m-d H:i:s')];
            if ($name === 'articles') $defaults += ['author' => 'मनोज ज्वाला'];
            if ($name === 'books') $defaults += ['author' => 'मनोज ज्वाला (एम. के. पाण्डेय)', 'language' => 'Hindi'];
            if (in_array($name, ['books', 'photos', 'timeline', 'testimonials', 'faqs'], true)) $defaults += ['sort' => $i + 1];
            if ($name === 'testimonials') $defaults += ['source' => '‘महात्मा की बेटी और सियासत’, पिछला आवरण', 'book_id' => (int) DB::val("SELECT id FROM books WHERE slug='mahatma-ki-beti-aur-siyasat'")];
            $row += $defaults;
            DB::insert($table, array_map(static fn($v) => is_array($v) ? $json($v) : $v, $row));
        }
    }
    foreach ($seed['pages'] as $page) {
        $status = $page['status'] ?? 'published';
        DB::insert('pages', ['title' => $page['title'], 'slug' => $page['slug'], 'status' => $status, 'blocks' => $json($page['blocks']), 'seo' => $json((object) $page['seo']), 'is_system' => 1, 'published_at' => $status === 'published' ? date('Y-m-d H:i:s') : null]);
    }
});
Texts::apply();
echo "Content added: " . implode(', ', array_map(static fn($k) => count($seed[$k]) . " $k", ['pages', 'books', 'articles', 'news', 'events', 'photos', 'timeline'])) . "\nDone.\n";
