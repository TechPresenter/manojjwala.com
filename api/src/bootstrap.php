<?php
declare(strict_types=1);

const API_ROOT = __DIR__ . '/..';
// The folder the web server shows. Hosting panels such as Hostinger call it public_html.
define('PUBLIC_ROOT', API_ROOT . (is_dir(API_ROOT . '/public') ? '/public' : '/public_html'));

spl_autoload_register(static function (string $class): void {
    if (!str_starts_with($class, 'App\\')) return;
    $file = __DIR__ . '/' . str_replace('\\', '/', substr($class, 4)) . '.php';
    if (is_file($file)) require $file;
});

App\Core\Env::load(API_ROOT . '/' . (getenv('APP_ENV_FILE') ?: '.env'));
date_default_timezone_set(App\Core\Env::get('APP_TIMEZONE', 'Asia/Kolkata'));
mb_internal_encoding('UTF-8');
error_reporting(E_ALL);
ini_set('display_errors', PHP_SAPI === 'cli' ? '1' : '0');
ini_set('log_errors', '1');
ini_set('error_log', API_ROOT . '/storage/logs/php.log');
