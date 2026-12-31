<?php
declare(strict_types=1);

use App\Controllers\SeoController as Seo;
use App\Controllers\SeoPicturesController as Pics;
use App\Core\Router;

/** The SEO section and the screen with the connections to other services. */
return static function (Router $on): void {
    $on->add('GET', '/admin/seo', Seo::overview(...), 'seo.view');
    $on->add('PUT', '/admin/seo', Seo::save(...), 'seo.edit');
    $on->add('GET', '/admin/seo/visits', Seo::visits(...), 'seo.view');
    $on->add('GET', '/admin/seo/meta', Seo::meta(...), 'seo.view');

    $on->add('GET', '/admin/seo/audit', Seo::audit(...), 'seo.view');
    $on->add('POST', '/admin/seo/audit', Seo::auditStart(...), 'seo.edit');
    $on->add('POST', '/admin/seo/audit/step', Seo::auditStep(...), 'seo.view');
    $on->add('POST', '/admin/seo/audit/stop', Seo::auditStop(...), 'seo.edit');
    $on->add('GET', '/admin/seo/audit/places', Seo::auditPlaces(...), 'seo.view');
    $on->add('GET', '/admin/seo/audit/pages', Seo::auditPages(...), 'seo.view');
    $on->add('GET', '/admin/seo/audit/csv', Seo::auditCsv(...), 'seo.view');

    $on->add('GET', '/admin/seo/rankings', Seo::rankings(...), 'seo.view');
    $on->add('POST', '/admin/seo/rankings', Seo::rankingsAdd(...), 'seo.edit');
    $on->add('GET', '/admin/seo/rankings/suggestions', Seo::suggestions(...), 'seo.view');
    $on->add('POST', '/admin/seo/rankings/refresh', Seo::rankingsRefresh(...), 'seo.edit');
    $on->add('PUT', '/admin/seo/rankings/{id}', Seo::rankingsPage(...), 'seo.edit');
    $on->add('DELETE', '/admin/seo/rankings/{id}', Seo::rankingsDelete(...), 'seo.edit');

    $on->add('GET', '/admin/seo/indexing', Seo::indexing(...), 'seo.view');
    $on->add('POST', '/admin/seo/indexing', Seo::inspect(...), 'seo.edit');

    $on->add('GET', '/admin/seo/backlinks', Seo::backlinks(...), 'seo.view');
    $on->add('POST', '/admin/seo/backlinks', Seo::backlinksAdd(...), 'seo.edit');
    $on->add('GET', '/admin/seo/backlinks/list', Seo::backlinksList(...), 'seo.view');
    $on->add('POST', '/admin/seo/backlinks/import', Seo::backlinksImport(...), 'seo.edit');
    $on->add('POST', '/admin/seo/backlinks/check', Seo::backlinksCheck(...), 'seo.edit');
    $on->add('POST', '/admin/seo/backlinks/bing', Seo::backlinksBing(...), 'seo.edit');
    $on->add('DELETE', '/admin/seo/backlinks/{id}', Seo::backlinksDelete(...), 'seo.edit');

    $on->add('GET', '/admin/seo/search-console', Seo::searchConsole(...), 'seo.view');
    $on->add('GET', '/admin/seo/speed', Seo::speed(...), 'seo.view');
    $on->add('POST', '/admin/seo/speed', Seo::speedTest(...), 'seo.edit');

    $on->add('GET', '/admin/seo/not-found', Seo::notFound(...), 'seo.view');
    $on->add('POST', '/admin/seo/not-found', Seo::notFoundDo(...), 'seo.edit');
    $on->add('DELETE', '/admin/seo/not-found', Seo::clearNotFound(...), 'seo.edit');

    $on->add('GET', '/admin/seo/links', Seo::links(...), 'seo.view');
    $on->add('POST', '/admin/seo/check-ld', Seo::checkLd(...), 'seo.view');

    $on->add('GET', '/admin/seo/report', Seo::report(...), 'seo.view');
    $on->add('GET', '/admin/seo/author', Seo::author(...), 'seo.view');
    $on->add('PUT', '/admin/seo/author', Seo::authorSave(...), 'seo.edit');

    $on->add('GET', '/admin/seo/alt', Pics::alt(...), 'seo.view');
    $on->add('PUT', '/admin/seo/alt', Pics::altSave(...), 'seo.edit');
    $on->add('GET', '/admin/seo/discover', Pics::discover(...), 'seo.view');
    $on->add('PUT', '/admin/seo/discover', Pics::discoverSave(...), 'seo.edit');

    $on->add('GET', '/admin/seo/indexnow', Seo::indexNow(...), 'seo.view');
    $on->add('POST', '/admin/seo/indexnow', Seo::submitIndexNow(...), 'seo.edit');
    $on->add('PUT', '/admin/seo/indexnow/key', Seo::indexNowKey(...), 'seo.edit');

    $on->add('GET', '/admin/integrations', Seo::connections(...), 'settings.view');
    $on->add('PUT', '/admin/integrations', Seo::connectionsSave(...), 'auth');
    $on->add('POST', '/admin/integrations/test/{name}', Seo::connectionsTest(...), 'auth');
};
