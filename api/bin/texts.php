<?php
/** Puts in the improved texts of an update: php api/bin/texts.php --try shows what would change. Texts you changed yourself stay as they are. */
declare(strict_types=1);

use App\Services\Backup;
use App\Services\Revalidator;
use App\Services\Texts;

require __DIR__ . '/../src/bootstrap.php';
if (PHP_SAPI !== 'cli') exit(1);
$try = in_array('--try', $argv, true);
if (!$try && Texts::apply(true)['changed']) echo 'Backup made: ', basename(Backup::database()), PHP_EOL;
$done = Texts::apply($try);
foreach ($done['changed'] as $x) echo $try ? 'would change ' : 'changed ', $x, PHP_EOL;
foreach ($done['kept'] as $x) echo 'left alone ', $x, PHP_EOL;
echo count($done['changed']), $try ? ' would change, ' : ' changed, ', count($done['kept']), " left alone.\n";
if (!$try && $done['changed']) echo Revalidator::now() ? "The website shows them now.\n" : "The website shows them within a minute.\n";
