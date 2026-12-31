<?php
declare(strict_types=1);

/** How often one person or address may do something: name => [group, label, at most, in minutes, counted for each]. Changed under Security, Rate limits. */
return [
    'login-mail' => ['Login', 'Sign-in tries for one account', 15, 15, 'Account'],
    'login-ip' => ['Login', 'Sign-in tries from one address', 30, 15, 'Address'],
    'code-mail' => ['Login', 'Sign-in codes sent to one account', 4, 15, 'Account'],
    'code-ip' => ['Login', 'Sign-in codes asked for from one address', 12, 15, 'Address'],
    'code-try' => ['Login', 'Sign-in codes entered from one address', 30, 15, 'Address'],
    'mfa' => ['Login', 'Two-step codes for one account', 8, 10, 'Account'],
    'confirm' => ['Login', 'Password checks before important changes', 10, 15, 'Account'],
    'forgot' => ['Login', 'Requests for a new password', 5, 60, 'Address'],
    'reset' => ['Login', 'Opening password reset links', 10, 60, 'Address'],
    'form' => ['Forms', 'Messages, sign-ups and reviews', 8, 60, 'Address'],
    'donate' => ['Money', 'Donations started', 15, 60, 'Address'],
    'receipt' => ['Money', 'Receipts downloaded', 20, 10, 'Address'],
    'checkout' => ['Money', 'Orders placed', 20, 60, 'Address'],
    'retry' => ['Money', 'New payment tries for one order', 10, 60, 'Order'],
    'verify' => ['Money', 'Payment checks', 60, 10, 'Address'],
    'quote' => ['Shop', 'Price and delivery calculations', 240, 10, 'Address'],
    'track' => ['Shop', 'Order look-ups', 12, 15, 'Address'],
    'collect' => ['Statistics', 'Page views counted', 300, 10, 'Address'],
    'clicks' => ['Statistics', 'Clicks and time on the page', 600, 10, 'Address'],
    'missing' => ['Statistics', 'Missing addresses noted', 60, 10, 'Address'],
    'replay' => ['Statistics', 'Parts of recorded visits', 900, 10, 'Address'],
];
