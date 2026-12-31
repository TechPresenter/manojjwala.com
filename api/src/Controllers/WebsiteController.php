<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Core\Auth;
use App\Core\DB;
use App\Core\Settings;

/** One screen that shows the website as it is right now. */
final class WebsiteController
{
    public static function overview(): array
    {
        $n = static fn(string $sql, array $p = []) => (int) DB::val($sql, $p);
        $live = "status='published' AND deleted_at IS NULL AND (starts_at IS NULL OR starts_at<=NOW()) AND (ends_at IS NULL OR ends_at>=NOW())";
        $pages = DB::all("SELECT id,title,slug,seo,draft_blocks IS NOT NULL draft,publish_at,status,updated_at FROM pages WHERE kind='page' AND deleted_at IS NULL");
        $menus = 0; foreach (DB::all('SELECT items FROM menus') as $m) $menus += preg_match_all('/"url"\s*:/', (string) $m['items']);
        $site = Settings::get('site'); $theme = Settings::get('theme'); $float = Settings::get('floating');
        return [
            'live' => !$site['maintenance'], 'indexing' => (bool) Settings::get('seo')['indexing'],
            'pages' => count(array_filter($pages, static fn($p) => $p['status'] === 'published')), 'unpublished' => count(array_filter($pages, static fn($p) => $p['status'] !== 'published')),
            'drafts' => array_values(array_map(static fn($p) => ['id' => (int) $p['id'], 'title' => $p['title'], 'publish_at' => $p['publish_at'], 'updated_at' => $p['updated_at']], array_filter($pages, static fn($p) => $p['draft']))),
            'views' => $n("SELECT COUNT(*) FROM analytics_events WHERE type='pageview' AND device<>'bot' AND created_at>=DATE_SUB(NOW(), INTERVAL 30 DAY)"),
            'seo' => ['done' => count(array_filter($pages, static fn($p) => $p['status'] === 'published' && trim((string) (json_decode((string) $p['seo'], true)['description'] ?? '')) !== '')), 'all' => count(array_filter($pages, static fn($p) => $p['status'] === 'published'))],
            'sections' => $n("SELECT COUNT(*) FROM pages WHERE kind='section' AND deleted_at IS NULL"), 'templates' => $n("SELECT COUNT(*) FROM pages WHERE kind='template' AND deleted_at IS NULL"), 'menu_links' => $menus,
            'banners' => $n("SELECT COUNT(*) FROM banners WHERE $live"), 'announcements' => $n("SELECT COUNT(*) FROM announcements WHERE $live"), 'popups' => $n("SELECT COUNT(*) FROM popups WHERE $live"),
            'logo' => $theme['logo_light'] !== '' || $theme['logo_mark'] !== '', 'floating' => $float['enabled'] || $float['top'] || $float['bar'],
            'recent' => Auth::has('audit.view') ? DB::all("SELECT id,user_name,action,summary,created_at FROM audit_logs WHERE entity IN ('pages','settings','menus','banners','announcements','popups') ORDER BY id DESC LIMIT 8") : [],
        ];
    }
}
