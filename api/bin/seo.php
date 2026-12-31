<?php
/** Reads the website for the SEO check while the screen is open. Started by the website itself; nothing to set up. */
declare(strict_types=1);

use App\Services\SeoAudit;

require __DIR__ . '/../src/bootstrap.php';
if (PHP_SAPI !== 'cli') exit(1);
$run = SeoAudit::running();
if ($run) SeoAudit::work((int) $run['id'], 240, 2);
