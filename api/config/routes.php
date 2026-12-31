<?php
declare(strict_types=1);

use App\Controllers\AuthController as Login;
use App\Controllers\DesignController as Design;
use App\Controllers\DeskController as Desk;
use App\Controllers\FormsController as Forms;
use App\Controllers\InsightController as Insight;
use App\Controllers\MediaController as Media;
use App\Controllers\PublicController as Site;
use App\Controllers\ResourceController as Content;
use App\Controllers\SecurityController as Security;
use App\Controllers\ShopController as Shop;
use App\Controllers\SystemController as System;
use App\Core\Request;
use App\Core\Router;
use App\Services\Payments;

/** Last argument: null = public, 'auth' = any signed-in user, otherwise the permission needed. */
return static function (Router $on): void {
    $on->add('GET', '/health', static fn() => ['ok' => (bool) App\Core\DB::val('SELECT 1')]);

    // Website
    $on->add('GET', '/public/bootstrap', Site::bootstrap(...));
    $on->add('GET', '/public/page', Site::page(...));
    $on->add('GET', '/public/search', Site::search(...));
    $on->add('GET', '/public/sitemap', Site::sitemap(...));
    $on->add('GET', '/public/redirects', Site::redirects(...));
    $on->add('POST', '/public/redirect-hit', Site::redirectHit(...));
    $on->add('POST', '/public/not-found', Site::notFound(...));
    $on->add('GET', '/public/content/{resource}', Site::index(...));
    $on->add('GET', '/public/facets/{resource}', Site::facets(...));
    $on->add('GET', '/public/content/{resource}/{slug}', Site::show(...));
    $on->add('GET', '/public/go/{code}', Site::go(...));
    $on->add('GET', '/public/indexnow', Site::indexNowKey(...));
    $on->add('POST', '/public/books/{slug}/reviews', Shop::review(...));
    $on->add('POST', '/public/collect', Insight::collect(...));
    $on->add('GET', '/public/form-ticket', Forms::ticket(...));
    $on->add('GET', '/public/forms/{slug}', Forms::form(...));
    $on->add('POST', '/public/forms/{slug}', Forms::submit(...));
    $on->add('POST', '/public/subscribe', Forms::subscribe(...));
    $on->add('POST', '/public/unsubscribe', Forms::unsubscribe(...));
    $on->add('GET', '/public/shop', Shop::storefront(...));
    $on->add('POST', '/public/cart/quote', Shop::quote(...));
    $on->add('POST', '/public/checkout', Shop::checkout(...));
    $on->add('POST', '/public/orders/track', Shop::track(...));
    $on->add('GET', '/public/orders/{number}', Shop::order(...));
    $on->add('POST', '/public/orders/{number}/pay', Shop::retryPayment(...));
    $on->add('POST', '/public/payments/verify', Shop::verify(...));
    $on->add('GET', '/public/download/{token}', Shop::download(...));
    $on->add('GET', '/public/donate', Shop::donateOptions(...));
    $on->add('POST', '/public/donate', Shop::donate(...));
    $on->add('GET', '/public/donations/{number}', Shop::donation(...));
    $on->add('GET', '/public/donations/{number}/receipt', Shop::receipt(...));

    // Payment gateways
    $on->add('POST', '/webhooks/razorpay', static function (Request $r) { Payments::razorpayWebhook($r->raw(), $r->header('X-Razorpay-Signature') ?? ''); return ['ok' => true]; });
    $on->add('POST', '/webhooks/cashfree', static function (Request $r) { Payments::cashfreeWebhook($r->raw(), $r->header('X-Webhook-Signature') ?? '', $r->header('X-Webhook-Timestamp') ?? ''); return ['ok' => true]; });

    // Sign-in
    $on->add('POST', '/auth/login', Login::login(...));
    $on->add('GET', '/auth/ways', Login::ways(...));
    $on->add('POST', '/auth/code', Login::sendCode(...));
    $on->add('POST', '/auth/code/use', Login::useCode(...));
    $on->add('POST', '/auth/2fa', Login::secondFactor(...));
    $on->add('POST', '/auth/refresh', Login::refresh(...));
    $on->add('POST', '/auth/logout', Login::logout(...));
    $on->add('POST', '/auth/forgot', Login::forgot(...));
    $on->add('POST', '/auth/reset', Login::reset(...));
    $on->add('GET', '/auth/me', Login::me(...), 'auth');
    $on->add('PUT', '/auth/me', Login::updateProfile(...), 'auth');
    $on->add('POST', '/auth/password', Login::changePassword(...), 'auth');
    $on->add('POST', '/auth/2fa/setup', Login::setup2fa(...), 'auth');
    $on->add('POST', '/auth/2fa/enable', Login::enable2fa(...), 'auth');
    $on->add('POST', '/auth/2fa/disable', Login::disable2fa(...), 'auth');
    $on->add('POST', '/auth/2fa/codes', Login::newCodes(...), 'auth');
    $on->add('POST', '/auth/picture', Login::uploadPicture(...), 'auth');
    $on->add('GET', '/auth/activity', Login::activity(...), 'auth');
    $on->add('GET', '/auth/month', Login::month(...), 'auth');
    $on->add('GET', '/auth/kept', Login::kept(...), 'auth');
    $on->add('POST', '/auth/copy', Login::copy(...), 'auth');
    $on->add('POST', '/auth/forget-visits', Login::forgetEnded(...), 'auth');
    $on->add('GET', '/auth/sessions', Login::sessions(...), 'auth');
    $on->add('POST', '/auth/sessions/end-others', Login::endOthers(...), 'auth');
    $on->add('DELETE', '/auth/sessions/{family}', Login::revokeSession(...), 'auth');

    // Admin
    $on->add('GET', '/admin/dashboard', Insight::dashboard(...), 'auth');
    $on->add('GET', '/admin/alerts', Desk::alerts(...), 'auth');
    $on->add('GET', '/admin/search', Desk::search(...), 'auth');
    $on->add('GET', '/admin/schema', Content::schema(...), 'auth');
    $on->add('GET', '/admin/options/{resource}', Content::options(...), 'auth');
    $on->add('GET', '/admin/content/{resource}', Content::index(...), 'auth');
    $on->add('POST', '/admin/content/{resource}', Content::store(...), 'auth');
    $on->add('POST', '/admin/content/{resource}/bulk', Content::bulk(...), 'auth');
    $on->add('POST', '/admin/content/{resource}/preview', Content::preview(...), 'auth');
    $on->add('POST', '/admin/content/{resource}/reorder', Content::reorder(...), 'auth');
    $on->add('GET', '/admin/content/{resource}/{id}', Content::show(...), 'auth');
    $on->add('PUT', '/admin/content/{resource}/{id}', Content::update(...), 'auth');
    $on->add('DELETE', '/admin/content/{resource}/{id}', Content::destroy(...), 'auth');
    $on->add('POST', '/admin/content/{resource}/{id}/restore', Content::restore(...), 'auth');
    $on->add('POST', '/admin/content/{resource}/{id}/duplicate', Content::duplicate(...), 'auth');
    $on->add('GET', '/admin/content/{resource}/{id}/revisions', Content::revisions(...), 'auth');
    $on->add('POST', '/admin/content/{resource}/{id}/revisions/{revision}', Content::restoreRevision(...), 'auth');

    $on->add('GET', '/admin/pages', Design::pages(...), 'pages.view');
    $on->add('POST', '/admin/pages', Design::createPage(...), 'pages.edit');
    $on->add('GET', '/admin/pages/{id}', Design::page(...), 'pages.view');
    $on->add('PUT', '/admin/pages/{id}', Design::updatePage(...), 'pages.edit');
    $on->add('DELETE', '/admin/pages/{id}', Design::deletePage(...), 'pages.delete');
    $on->add('POST', '/admin/pages/{id}/discard', Design::discardDraft(...), 'pages.edit');
    $on->add('POST', '/admin/pages/{id}/revisions/{revision}', Design::restorePage(...), 'pages.edit');
    $on->add('GET', '/admin/menus', Design::menus(...), 'design.view');
    $on->add('PUT', '/admin/menus/{id}', Design::saveMenu(...), 'design.edit');
    $on->add('GET', '/admin/settings', Design::settingsIndex(...), 'auth');
    $on->add('GET', '/admin/settings/{group}', Design::settings(...), 'auth');
    $on->add('PUT', '/admin/settings/{group}', Design::saveSettings(...), 'auth');
    $on->add('POST', '/admin/test-cashfree', Design::testCashfree(...), 'settings.edit');
    $on->add('POST', '/admin/test-email', Design::testEmail(...), 'settings.edit');

    $on->add('GET', '/admin/media', Media::index(...), 'media.view');
    $on->add('POST', '/admin/media', Media::upload(...), 'media.edit');
    $on->add('GET', '/admin/media/{id}', Media::show(...), 'media.view');
    $on->add('PUT', '/admin/media/{id}', Media::update(...), 'media.edit');
    $on->add('DELETE', '/admin/media/{id}', Media::destroy(...), 'media.delete');

    $on->add('GET', '/admin/orders', Shop::orders(...), 'orders.view');
    $on->add('POST', '/admin/orders/bulk', Shop::bulkOrders(...), 'orders.edit');
    $on->add('GET', '/admin/customers', Shop::customers(...), 'orders.view');
    $on->add('GET', '/admin/sales', Insight::sales(...), 'orders.view');
    $on->add('GET', '/admin/orders/{id}', Shop::adminOrder(...), 'orders.view');
    $on->add('POST', '/admin/orders/{id}/remind', Shop::remindOrder(...), 'orders.edit');
    $on->add('PUT', '/admin/orders/{id}', Shop::updateOrder(...), 'orders.edit');
    $on->add('POST', '/admin/orders/{id}/refund', Shop::refundOrder(...), 'orders.refund');
    $on->add('POST', '/admin/orders/{id}/ship', Shop::shipOrder(...), 'orders.edit');
    $on->add('POST', '/admin/orders/{id}/downloads', Shop::resetDownloads(...), 'orders.edit');
    $on->add('GET', '/admin/inventory', Shop::inventory(...), 'books.view');
    $on->add('POST', '/admin/inventory/{id}', Shop::adjustStock(...), 'books.edit');
    $on->add('GET', '/admin/donations', Shop::donations(...), 'donations.view');
    $on->add('PUT', '/admin/donations/{id}', Shop::updateDonation(...), 'donations.edit');
    $on->add('GET', '/admin/donations/{id}/receipt', Shop::giveReceipt(...), 'donations.view');
    $on->add('POST', '/admin/donations/{id}/receipt', Shop::sendReceipt(...), 'donations.edit');
    $on->add('POST', '/admin/receipt-sample', Shop::sampleReceipt(...), 'settings.view');

    $on->add('GET', '/admin/submissions', Forms::submissions(...), 'submissions.view');
    $on->add('PUT', '/admin/submissions/{id}', Forms::updateSubmission(...), 'submissions.edit');
    $on->add('DELETE', '/admin/submissions/{id}', Forms::deleteSubmission(...), 'submissions.delete');
    $on->add('GET', '/admin/subscribers', Forms::subscribers(...), 'subscribers.view');
    $on->add('DELETE', '/admin/subscribers/{id}', Forms::deleteSubscriber(...), 'subscribers.edit');
    $on->add('POST', '/admin/campaigns/look', Forms::campaignLook(...), 'campaigns.view');
    $on->add('POST', '/admin/campaigns/{id}/schedule', Forms::scheduleCampaign(...), 'campaigns.edit');
    $on->add('POST', '/admin/campaigns/{id}/send', Forms::sendCampaign(...), 'campaigns.edit');


    $on->add('GET', '/admin/users', System::users(...), 'users.view');
    $on->add('POST', '/admin/users', System::saveUser(...), 'users.edit');
    $on->add('GET', '/admin/users/{id}', System::userAbout(...), 'users.view');
    $on->add('PUT', '/admin/users/{id}', System::saveUser(...), 'users.edit');
    $on->add('POST', '/admin/users/{id}/action', System::userAction(...), 'users.edit');
    $on->add('DELETE', '/admin/users/{id}', System::deleteUser(...), 'users.edit');
    $on->add('GET', '/admin/roles', System::roles(...), 'users.view');
    $on->add('POST', '/admin/roles', System::saveRole(...), 'users.edit');
    $on->add('PUT', '/admin/roles/{id}', System::saveRole(...), 'users.edit');
    $on->add('DELETE', '/admin/roles/{id}', System::deleteRole(...), 'users.edit');
    $on->add('GET', '/admin/security', Security::overview(...), 'security.view');
    $on->add('GET', '/admin/security/two-step', Security::twoStep(...), 'security.view');
    $on->add('GET', '/admin/security/logins', Security::logins(...), 'security.view');
    $on->add('GET', '/admin/security/sessions', Security::sessions(...), 'security.view');
    $on->add('POST', '/admin/security/sessions/end-others', Security::endOthers(...), 'security.edit');
    $on->add('GET', '/admin/security/ips', Security::addresses(...), 'security.view');
    $on->add('GET', '/admin/security/limits', Security::limits(...), 'security.view');
    $on->add('DELETE', '/admin/security/limits', Security::clearLimits(...), 'security.edit');
    $on->add('GET', '/admin/security/uploads', Security::uploads(...), 'security.view');
    $on->add('GET', '/admin/security/reset', Security::resetList(...), 'security.reset');
    $on->add('POST', '/admin/security/reset', Security::reset(...), 'security.reset');
    $on->add('POST', '/admin/security/blocks', Security::block(...), 'security.edit');
    $on->add('DELETE', '/admin/security/blocks/{id}', Security::unblock(...), 'security.edit');
    $on->add('DELETE', '/admin/security/sessions/{family}', Security::endSession(...), 'security.edit');
    $on->add('GET', '/admin/audit', System::audit(...), 'audit.view');
    $on->add('GET', '/admin/backups', System::backups(...), 'backups.view');
    $on->add('POST', '/admin/backups', System::createBackup(...), 'backups.edit');
    $on->add('GET', '/admin/backups/{name}', System::downloadBackup(...), 'backups.restore');
    $on->add('POST', '/admin/backups/{name}/restore', System::restoreBackup(...), 'backups.restore');
    $on->add('DELETE', '/admin/backups/{name}', System::deleteBackup(...), 'backups.edit');
    foreach (glob(__DIR__ . '/routes/*.php') as $file) (require $file)($on);
};
