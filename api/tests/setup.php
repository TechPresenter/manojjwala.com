<?php
/** Builds a throw-away copy of the database ("…_test") and an env file for the API tests. Never touches the real one. */
declare(strict_types=1);
if (PHP_SAPI !== 'cli') exit(1);
require __DIR__ . '/../src/bootstrap.php';

use App\Core\Auth;
use App\Core\DB;
use App\Core\Env;

[, $mock, $password] = $argv + [1 => '', 2 => ''];
$from = Env::require('DB_NAME');
if (str_ends_with($from, '_test')) exit("Run this against the normal .env\n");
$to = $from . '_test';
$pdo = DB::pdo();
$pdo->exec("DROP DATABASE IF EXISTS `$to`");
$pdo->exec("CREATE DATABASE `$to` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
$pdo->exec("USE `$to`");
$pdo->exec('SET FOREIGN_KEY_CHECKS=0');
foreach (array_filter(array_map('trim', explode(";\n", preg_replace('/^--.*$/m', '', file_get_contents(API_ROOT . '/database/schema.sql'))))) as $sql) $pdo->exec(rtrim($sql, ';'));
\App\Services\Migrator::run();
foreach (['roles', 'settings', 'media', 'pages', 'menus', 'categories', 'articles', 'news', 'happenings', 'photos', 'timeline', 'books', 'testimonials', 'faqs', 'forms', 'banners', 'shipping_zones'] as $t) $pdo->exec("INSERT INTO `$to`.`$t` SELECT * FROM `$from`.`$t`");
$pdo->exec('SET FOREIGN_KEY_CHECKS=1');
$pdo->exec("DELETE FROM `$to`.settings WHERE k IN ('payments','shipping','email','spam','security','donate')");
DB::insert('users', ['name' => 'Test Admin', 'email' => 'admin@example.test', 'password_hash' => Auth::hash($password), 'role_id' => 1]);
$env = file_get_contents(API_ROOT . '/.env');
foreach (['DB_NAME' => $to, 'WEB_INTERNAL_URL' => '', 'RAZORPAY_BASE' => "$mock/razorpay", 'CASHFREE_BASE' => "$mock/cashfree", 'SHIPROCKET_BASE' => "$mock/shiprocket", 'APP_DEBUG' => '1'] as $k => $v) $env = preg_replace("/^$k=.*$/m", "$k=$v", $env);
// Backups of the test database never mix with the real ones.
$env = preg_replace('/^BACKUP_DIR=.*$/m', '', $env) . "\nBACKUP_DIR=" . str_replace('\\', '/', API_ROOT) . "/storage/test-backups\n";
file_put_contents(API_ROOT . '/.env.test', $env);
echo "ready\n";
