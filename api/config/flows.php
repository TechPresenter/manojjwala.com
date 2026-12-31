<?php
declare(strict_types=1);

/** Ready-made flows. The first three are installed switched off. */
$mail = static fn(string $id, string $template) => ['id' => $id, 'type' => 'email', 'template' => $template, 'subject' => ''];
$wait = static fn(string $id, int $amount, string $unit, string $at = '') => ['id' => $id, 'type' => 'wait', 'amount' => $amount, 'unit' => $unit, 'at' => $at];

return [
    'welcome' => ['name' => 'Welcome to the newsletter', 'text' => 'Greets everybody who joins.', 'trigger' => 'subscriber', 'steps' => [$mail('wel1', 'welcome')]],
    'reminder' => ['name' => 'Reminder for unpaid orders', 'text' => 'Forty-five minutes after an order that was not paid online.', 'trigger' => 'order_placed', 'steps' => [$wait('rem1', 45, 'minutes'), ['id' => 'rem2', 'type' => 'if', 'ask' => 'paid', 'value' => 0, 'yes' => [], 'no' => [$mail('rem3', 'payment_reminder')]]]],
    'review' => ['name' => 'Asking for a review', 'text' => 'A week after the book arrived, unless the person has written one.', 'trigger' => 'order_finished', 'steps' => [$wait('rev1', 7, 'days', '10:00'), ['id' => 'rev2', 'type' => 'if', 'ask' => 'reviewed', 'value' => 0, 'yes' => [], 'no' => [$mail('rev3', 'review_request')]]]],
    'series' => ['name' => 'Welcome in three steps', 'text' => 'A greeting, the books three days later, and a note to you when somebody buys.', 'trigger' => 'subscriber', 'steps' => [$mail('ser1', 'welcome'), $wait('ser2', 3, 'days', '09:00'), $mail('ser3', 'books_tour'), $wait('ser4', 7, 'days', '09:00'), ['id' => 'ser5', 'type' => 'if', 'ask' => 'bought', 'value' => 0, 'yes' => [['id' => 'ser6', 'type' => 'note', 'text' => '{name} joined the newsletter and has bought a book since.']], 'no' => []]]],
    'form' => ['name' => 'Answer to a form', 'text' => 'Confirms at once that a message has arrived.', 'trigger' => 'form_sent', 'steps' => [$mail('frm1', 'form_reply')]],
    'blank' => ['name' => 'New flow', 'text' => 'Begin with nothing.', 'trigger' => 'subscriber', 'steps' => []],
];
