<?php
declare(strict_types=1);

use App\Controllers\EmailsController as Emails;
use App\Controllers\WebsiteController as Website;
use App\Core\Router;

/** Email designer, flows and the website overview. */
return static function (Router $on): void {
    $on->add('GET', '/admin/emails', Emails::index(...), 'emails.view');
    $on->add('POST', '/admin/emails', Emails::create(...), 'emails.edit');
    $on->add('POST', '/admin/emails/look', Emails::look(...), 'emails.view');
    $on->add('POST', '/admin/emails/test', Emails::test(...), 'emails.edit');
    $on->add('GET', '/admin/emails/{key}', Emails::show(...), 'emails.view');
    $on->add('PUT', '/admin/emails/{key}', Emails::save(...), 'emails.edit');
    $on->add('POST', '/admin/emails/{key}/enabled', Emails::toggle(...), 'emails.edit');
    $on->add('DELETE', '/admin/emails/{key}', Emails::destroy(...), 'emails.edit');
    $on->add('GET', '/admin/email-log', Emails::log(...), 'emails.view');
    $on->add('GET', '/admin/flows', Emails::flows(...), 'emails.view');
    $on->add('POST', '/admin/flows', Emails::createFlow(...), 'emails.edit');
    $on->add('GET', '/admin/flows/{id}', Emails::showFlow(...), 'emails.view');
    $on->add('PUT', '/admin/flows/{id}', Emails::saveFlow(...), 'emails.edit');
    $on->add('DELETE', '/admin/flows/{id}', Emails::deleteFlow(...), 'emails.edit');
    $on->add('POST', '/admin/flows/{id}/status', Emails::flowStatus(...), 'emails.edit');
    $on->add('POST', '/admin/flows/{id}/test', Emails::tryFlow(...), 'emails.edit');
    $on->add('POST', '/admin/flow-runs/{id}/stop', Emails::stopRun(...), 'emails.edit');
    $on->add('POST', '/admin/alert-look', Emails::alertLook(...), 'settings.view');
    $on->add('GET', '/admin/email-domain', Emails::domain(...), 'settings.view');
    $on->add('GET', '/admin/website', Website::overview(...), 'pages.view');
};
