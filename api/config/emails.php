<?php
declare(strict_types=1);

/*
 * Every email the website sends. The admin edits a copy; "Reset" goes back to what is written here.
 *
 * to      customer | staff      off     may be switched off by the admin
 * vars    {placeholders} for subject and texts, with an example for the preview
 * data    which ready-made parts have content: items (books and totals), details (label and value), links
 */
$b = static fn(string $type, array $props = []) => ['type' => $type] + $props;
$text = static fn(string $html) => $b('text', ['html' => $html]);
$button = static fn(string $label, string $url = '{link}') => $b('button', ['label' => $label, 'url' => $url, 'style' => 'main', 'align' => 'left']);
$person = ['name' => 'Asha Verma'];
$order = $person + ['number' => 'MJ-1001', 'total' => '₹550.00', 'status' => 'confirmed', 'payment' => 'Paid', 'carrier' => 'India Post', 'tracking' => 'EX123456789IN', 'link' => '/track-order'];
$orderMail = static fn(string $name, string $subject, string $heading, string $lead, array $more = []) => ['name' => $name, 'category' => 'Bookshop', 'to' => 'customer', 'off' => true, 'subject' => $subject, 'preheader' => $lead, 'vars' => $order, 'data' => ['items'],
    'blocks' => [$b('heading', ['text' => $heading]), $text("<p>Namaste {name},</p><p>$lead</p>"), ...$more, $b('items'), $button('View order {number}')]];
$donor = $person + ['number' => 'MJD-1001', 'amount' => '₹1,100.00', 'purpose' => 'Writing and research', 'method' => 'UPI', 'link' => '/donate', 'receipt' => '/donate'];
$staff = static fn(string $name, string $subject, array $vars, array $blocks, array $data = []) => ['name' => $name, 'category' => 'For you and your team', 'to' => 'staff', 'off' => false, 'subject' => $subject, 'preheader' => '', 'vars' => $vars, 'data' => $data, 'blocks' => $blocks];

return [
    'order_placed' => $orderMail('Order received', 'Order {number}: we have received your order', 'We have your order', 'We have received your order.'),
    'order_paid' => $orderMail('Payment received', 'Order {number}: we have received your payment', 'Thank you', 'We have received your payment. Thank you.', [$b('downloads')]),
    'order_late' => $orderMail('Payment after an order was cancelled', 'Order {number}: your payment came after the order was cancelled', 'Your payment has arrived', 'Your payment came after this order had been cancelled. We will look at it and either send the books or return the money. Please do not pay again.'),
    'order_shipped' => $orderMail('Order on its way', 'Order {number}: your order is on its way', 'On its way', 'Your order is on its way.', [['type' => 'box', 'title' => '{carrier}', 'html' => '<p>Tracking number: <strong>{tracking}</strong></p>', 'tone' => 'soft', 'show_if' => 'tracking']]),
    'order_delivered' => $orderMail('Order delivered', 'Order {number}: your order has been delivered', 'Delivered', 'Your order has been delivered.'),
    'order_cancelled' => $orderMail('Order cancelled', 'Order {number}: your order has been cancelled', 'Order cancelled', 'Your order has been cancelled.'),
    'order_refunded' => $orderMail('Money returned', 'Order {number}: your order has been refunded', 'Refunded', 'Your order has been refunded.'),
    'order_status' => $orderMail('Other changes to an order', 'Order {number}: your order is now {status}', 'Your order', 'Your order is now {status}.'),
    'payment_reminder' => $orderMail('Reminder: order not paid', 'Your book order is waiting', 'Your order is waiting', 'Your order {number} for {total} is not paid yet. You can finish it with the button below.'),
    'review_request' => ['name' => 'Asking for a review', 'category' => 'Bookshop', 'to' => 'customer', 'off' => true, 'subject' => 'How did you like the book?', 'preheader' => 'A few words from you help other readers.', 'vars' => $order, 'data' => ['items', 'links'],
        'blocks' => [$b('heading', ['text' => 'How did you like the book?']), $text('<p>Namaste {name},</p><p>We hope you enjoyed reading. A few words from you help other readers.</p>'), $b('links', ['label' => 'Write about “{title}”'])]],
    'donation_thanks' => ['name' => 'Contribution recorded', 'category' => 'Donations', 'to' => 'customer', 'off' => true, 'subject' => 'Contribution {number}', 'preheader' => 'Thank you for supporting this work.', 'vars' => $donor, 'data' => ['details'],
        'blocks' => [$b('heading', ['text' => 'Thank you']), $text('<p>Namaste {name},</p><p>Thank you. Your contribution of {amount} is recorded and will be confirmed once it is received.</p>'), $b('details'), $button('View details')]],
    'donation_receipt' => ['name' => 'Contribution received', 'category' => 'Donations', 'to' => 'customer', 'off' => true, 'subject' => 'Receipt {number}', 'preheader' => 'Your contribution has been received.', 'vars' => $donor, 'data' => ['details'],
        'blocks' => [$b('heading', ['text' => 'Thank you']), $text('<p>Namaste {name},</p><p>Your contribution of {amount} has been received. Thank you for supporting this work.</p>'), $b('details'), $button('Download the receipt (PDF)', '{receipt}') + ['show_if' => 'receipt'], ['style' => 'line'] + $button('View details')]],
    'form_reply' => ['name' => 'Answer to a form message', 'category' => 'Forms', 'to' => 'customer', 'off' => true, 'default_off' => true, 'subject' => 'We have your message', 'preheader' => '', 'vars' => $person + ['form' => 'Contact'], 'data' => ['details'],
        'blocks' => [$b('heading', ['text' => 'We have your message']), $text('<p>Namaste {name},</p><p>Thank you for writing. This is a copy of what you sent.</p>'), $b('details')]],
    'welcome' => ['name' => 'Welcome to the newsletter', 'category' => 'Newsletter', 'to' => 'customer', 'off' => true, 'subject' => 'Welcome to Manoj Jwala’s newsletter', 'preheader' => 'New articles, books and events will reach you by email.', 'vars' => $person, 'data' => [],
        'blocks' => [$b('heading', ['text' => 'Welcome']), $text('<p>Namaste {name},</p><p>Thank you for subscribing. New articles, books and events will reach you by email.</p>'), $b('latest', ['resource' => 'articles', 'count' => 3, 'title' => 'To begin with'])]],
    'books_tour' => ['name' => 'Introducing the books', 'category' => 'Newsletter', 'to' => 'customer', 'off' => true, 'subject' => 'Books by Manoj Jwala', 'preheader' => 'The titles you can order.', 'vars' => $person, 'data' => [],
        'blocks' => [$b('heading', ['text' => 'The books']), $text('<p>Namaste {name},</p><p>These are the books you can read or order.</p>'), $b('latest', ['resource' => 'books', 'count' => 3, 'title' => '']), $button('All books', '/books')]],
    'reset_password' => ['name' => 'New password for the admin', 'category' => 'Accounts', 'to' => 'staff', 'off' => false, 'subject' => 'Reset your admin password', 'preheader' => 'The link works for one hour.', 'vars' => $person + ['link' => '/admin/reset'], 'data' => [], 'must' => '{link}',
        'blocks' => [$b('heading', ['text' => 'Choose a new password']), $text('<p>Use this link within one hour to choose a new password.</p>'), $button('Choose a new password'), $text('<p>If you did not ask for this, ignore this email.</p>')]],
    'login_code' => ['name' => 'Code for signing in to the admin', 'category' => 'Accounts', 'to' => 'staff', 'off' => false, 'subject' => 'Your code for signing in', 'preheader' => 'Valid for {minutes} minutes.', 'vars' => $person + ['code' => '482 915', 'minutes' => '10'], 'data' => ['details'], 'must' => '{code}',
        'blocks' => [$b('heading', ['text' => 'Your sign-in code']), $text('<p>Namaste {name},</p><p>Enter this code on the login page:</p>'), $b('heading', ['text' => '{code}']), $text('<p>It works once and for {minutes} minutes. Never give it to anybody. Nobody from the website will ask you for it.</p>'), $b('details'), $text('<p>If you did not try to sign in, ignore this email. Nobody can get in without this code.</p>')]],
    'new_device' => ['name' => 'Sign-in from a new device', 'category' => 'Accounts', 'to' => 'staff', 'off' => false, 'subject' => 'New sign-in to your website admin', 'preheader' => 'Was this you?', 'vars' => $person, 'data' => ['details'],
        'blocks' => [$b('heading', ['text' => 'New sign-in']), $text('<p>Namaste {name},</p><p>Your account was just opened from a new device.</p>'), $b('details'), $text('<p>If this was not you, change your password now and sign out the other devices.</p>')]],
    'staff_order' => $staff('Order', '{event} {number}: {total}', ['event' => 'New order', 'number' => 'MJ-1001', 'total' => '₹550.00', 'name' => 'Asha Verma', 'link' => '/admin/orders'], [$b('heading', ['text' => '{event} {number}']), $b('details'), $b('items'), $button('Open in the admin')], ['items', 'details']),
    'staff_donation' => $staff('Donation', 'Donation {number}: {amount} ({status})', $donor + ['status' => 'received'], [$b('heading', ['text' => 'Donation of {amount}']), $b('details'), $button('Open in the admin')], ['details']),
    'staff_form' => $staff('Form message', '{form}: new message #{number}', ['form' => 'Contact', 'number' => '12', 'name' => 'Asha Verma', 'link' => '/admin/messages'], [$b('heading', ['text' => '{form}']), $b('details'), $text('<p>Answer this email to write back.</p>'), $button('Open in the admin')], ['details']),
    'staff_note' => $staff('Other alerts', '{title}', ['title' => 'A book is running out', 'message' => 'Two copies are left.', 'link' => '/admin'], [$b('heading', ['text' => '{title}']), $text('<p>{message}</p>'), $b('details'), $button('Open in the admin')], ['details']),
    'staff_summary' => $staff('Daily or weekly summary', 'Your website: {period}', ['period' => 'yesterday', 'link' => '/admin'], [$b('heading', ['text' => 'Your website, {period}']), $b('details'), $button('Open the dashboard')], ['details']),
    'test' => $staff('Test email', 'Test email from your website', ['name' => 'Asha Verma'], [$b('heading', ['text' => 'It works']), $text('<p>Email sending works.</p>')]),
];
