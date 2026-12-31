<?php
declare(strict_types=1);

/** Modules and their actions, for the role editor. Content types get view / edit / publish / delete automatically. */
$resources = require __DIR__ . '/resources.php';
$modules = [];
foreach ($resources as $name => $def) {
    $actions = ['view', 'edit', 'delete'];
    if (isset($def['fields']['status'])) $actions[] = 'publish';
    $modules[$name] = ['label' => $def['label'], 'group' => $def['group'], 'actions' => $actions];
}
return $modules + [
    'pages' => ['label' => 'Pages, sections & builder', 'group' => 'Website', 'actions' => ['view', 'edit', 'publish', 'delete']],
    'design' => ['label' => 'Theme, header, footer, menus', 'group' => 'Website', 'actions' => ['view', 'edit']],
    'media' => ['label' => 'Media library', 'group' => 'Content', 'actions' => ['view', 'edit', 'delete']],
    'orders' => ['label' => 'Orders & payments', 'group' => 'Bookshop', 'actions' => ['view', 'edit', 'refund', 'export']],
    'donations' => ['label' => 'Donations', 'group' => 'Audience', 'actions' => ['view', 'edit', 'export']],
    'submissions' => ['label' => 'Form messages', 'group' => 'Audience', 'actions' => ['view', 'edit', 'delete', 'export']],
    'subscribers' => ['label' => 'Subscribers', 'group' => 'Marketing', 'actions' => ['view', 'edit', 'export']],
    'emails' => ['label' => 'Email templates and flows', 'group' => 'Marketing', 'actions' => ['view', 'edit']],
    'seo' => ['label' => 'SEO tools', 'group' => 'SEO', 'actions' => ['view', 'edit']],
    'analytics' => ['label' => 'Analytics', 'group' => 'SEO', 'actions' => ['view', 'edit']],
    'users' => ['label' => 'Users & roles', 'group' => 'System', 'actions' => ['view', 'edit']],
    'security' => ['label' => 'Security', 'group' => 'System', 'actions' => ['view', 'edit', 'reset']],
    'audit' => ['label' => 'Activity log', 'group' => 'System', 'actions' => ['view', 'export']],
    'backups' => ['label' => 'Backups', 'group' => 'System', 'actions' => ['view', 'edit', 'restore']],
    'settings' => ['label' => 'Settings', 'group' => 'System', 'actions' => ['view', 'edit']],
];
