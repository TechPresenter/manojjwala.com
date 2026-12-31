<?php
declare(strict_types=1);

use App\Controllers\TrafficController as Track;
use App\Core\Router;

/** Visits, heatmaps, recordings and reports. */
return static function (Router $on): void {
    $on->add('POST', '/public/leave', Track::leave(...));
    $on->add('POST', '/public/replay', Track::replay(...));
    foreach (['' => 'overview', '/live' => 'live', '/sources' => 'sources', '/pages' => 'pages', '/audience' => 'audience', '/behaviour' => 'behaviour', '/conversions' => 'conversions', '/choices' => 'choices', '/heatmaps' => 'heatmaps', '/heatmaps/map' => 'map', '/recordings' => 'recordings', '/reports' => 'reports', '/reports/run' => 'runReport', '/counting' => 'counting'] as $path => $method) $on->add('GET', "/admin/analytics$path", [Track::class, $method], 'analytics.view');
    $on->add('GET', '/admin/analytics/recordings/{id}', Track::recording(...), 'analytics.view');
    $on->add('GET', '/admin/analytics/recordings/{id}/{part}', Track::part(...), 'analytics.view');
    $on->add('PUT', '/admin/analytics/recordings/{id}', Track::star(...), 'analytics.edit');
    $on->add('POST', '/admin/analytics/recordings/delete', Track::removeRecordings(...), 'analytics.edit');
    $on->add('POST', '/admin/analytics/reports', Track::createReport(...), 'analytics.edit');
    $on->add('PUT', '/admin/analytics/reports/{id}', Track::saveReport(...), 'analytics.edit');
    $on->add('DELETE', '/admin/analytics/reports/{id}', Track::deleteReport(...), 'analytics.edit');
    $on->add('POST', '/admin/analytics/counting/places', Track::geoUpload(...), 'analytics.edit');
    $on->add('DELETE', '/admin/analytics/counting/places', Track::geoRemove(...), 'analytics.edit');
    $on->add('POST', '/admin/analytics/counting/reset', Track::reset(...), 'analytics.edit');
};
