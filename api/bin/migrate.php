<?php
/** Brings an existing database up to date after an update: php api/bin/migrate.php. Makes a database backup first. */
declare(strict_types=1);

use App\Core\DB;
use App\Services\Backup;
use App\Services\Migrator;

require __DIR__ . '/../src/bootstrap.php';
if (PHP_SAPI !== 'cli') exit(1);

$known = DB::one("SHOW TABLES LIKE 'schema_migrations'") ? array_column(DB::all('SELECT name FROM schema_migrations'), 'name') : [];
if (!array_diff(array_map('basename', glob(__DIR__ . '/../database/migrations/*.sql')), $known)) exit("The database is up to date.\n");
echo 'Backup made: ', basename(Backup::database()), PHP_EOL;
foreach (Migrator::run() as $name) echo "Applied $name\n";
