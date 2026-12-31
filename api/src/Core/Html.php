<?php
declare(strict_types=1);

namespace App\Core;

/** Allow-list HTML sanitiser for rich text saved from the editor. */
final class Html
{
    private const TAGS = ['p'=>['class','style'],'br'=>[],'hr'=>[],'h2'=>['id','class','style'],'h3'=>['id','class','style'],'h4'=>['id','class','style'],'strong'=>[],'b'=>[],'em'=>[],'i'=>[],'u'=>[],'s'=>[],'sub'=>[],'sup'=>[],'code'=>[],'pre'=>[],'blockquote'=>['cite'],'ul'=>['class','data-type'],'ol'=>['start'],'li'=>['data-type','data-checked'],'a'=>['href','title','target','rel','class'],'img'=>['src','alt','title','width','height','loading'],
        'figure'=>['class','style','data-video'],'figcaption'=>[],'video'=>['src','controls','preload'],'audio'=>['src','controls','preload'],'table'=>['class','style'],'colgroup'=>[],'col'=>['style'],'thead'=>[],'tbody'=>[],'tr'=>[],'th'=>['colspan','rowspan','colwidth','style'],'td'=>['colspan','rowspan','colwidth','style'],'details'=>['class'],'summary'=>[],'div'=>['class'],'span'=>['class','style']];
    private const DROP = ['script','style','iframe','object','embed','form','input','button','textarea','select','svg','math','link','meta','base','template','noscript'];

    public static function clean(?string $html): ?string
    {
        $html = trim((string) $html);
        if ($html === '') return null;
        $doc = new \DOMDocument();
        $prev = libxml_use_internal_errors(true);
        $doc->loadHTML('<?xml encoding="utf-8"?><div id="__root">' . $html . '</div>', LIBXML_HTML_NODEFDTD | LIBXML_NONET);
        libxml_clear_errors();
        libxml_use_internal_errors($prev);
        $root = $doc->getElementById('__root');
        if (!$root) return null;
        self::walk($root);
        $out = '';
        foreach ($root->childNodes as $child) $out .= $doc->saveHTML($child);
        return trim($out);
    }

    private static function walk(\DOMNode $node): void
    {
        foreach (iterator_to_array($node->childNodes) as $child) {
            if ($child instanceof \DOMText) continue;
            if (!$child instanceof \DOMElement) { $node->removeChild($child); continue; }
            $tag = strtolower($child->tagName);
            if (in_array($tag, self::DROP, true)) { $node->removeChild($child); continue; }
            self::walk($child);
            if (!isset(self::TAGS[$tag])) {
                while ($child->firstChild) $node->insertBefore($child->firstChild, $child);
                $node->removeChild($child);
                continue;
            }
            foreach (iterator_to_array($child->attributes) as $attr) {
                $name = strtolower($attr->name);
                $isUrl = in_array($name, ['href', 'src', 'cite'], true);
                if (!in_array($name, self::TAGS[$tag], true) || (($isUrl || $name === 'data-video') && !self::safeUrl($attr->value))) $child->removeAttribute($attr->name);
                elseif ($name === 'class' || $name === 'style') {
                    $value = $name === 'class' ? self::classes($attr->value) : self::looks($attr->value, in_array($tag, ['figure', 'table', 'col'], true));
                    $value === '' ? $child->removeAttribute($attr->name) : $child->setAttribute($attr->name, $value);
                }
                // libxml writes "<!-- … -->" inside a value as it is, so no angle bracket may be left in one.
                elseif (strpbrk($attr->value, '<>') !== false) $child->setAttribute($attr->name, str_replace(['<', '>'], $isUrl || $name === 'data-video' ? ['%3C', '%3E'] : ['‹', '›'], $attr->value));
            }
            // Own films and sound only. Everything else is shown through the players the website knows.
            if (in_array($tag, ['video', 'audio'], true) && (str_contains($child->getAttribute('src'), '..') || !preg_match('#^/media/[\w./-]+$#', $child->getAttribute('src')))) { $node->removeChild($child); continue; }
            // A picture that was never uploaded (pasted from Word, for example) has no address left. No empty frame stays behind.
            if ($tag === 'img' && $child->getAttribute('src') === '') { $node->removeChild($child); continue; }
            if ($tag === 'figure' && trim($child->textContent) === '' && !array_filter(['img', 'video', 'audio', 'a', 'table'], static fn($t) => $child->getElementsByTagName($t)->length > 0)) { $node->removeChild($child); continue; }
            if ($tag === 'a' && $child->getAttribute('target') === '_blank') $child->setAttribute('rel', 'noopener noreferrer');
        }
    }

    /** Only the classes the text editor stores. Others, and those of its own handles, could lie over the page. */
    private static function classes(string $value): string
    {
        return implode(' ', array_filter(preg_split('/\s+/', $value) ?: [], static fn($c) => preg_match('/^rt-[a-z0-9-]{1,60}$/', $c) && !preg_match('/^rt-(grip|stage|found|found-now|chosen|more-title|scroll)$/', $c)));
    }

    /** Colours, alignment and widths. No other style, and no value that could load something. */
    private static function looks(string $value, bool $wide): string
    {
        $colour = '(#[0-9a-f]{3,8}|rgba?\([\d.,%\s\/]{5,40}\))'; $size = '\d{1,4}(\.\d{1,4})?(px|%)';
        $allowed = ['color' => $colour, 'background-color' => $colour, 'text-align' => '(left|center|right|justify)'] + ($wide ? ['width' => $size, 'min-width' => $size] : []); $out = [];
        foreach (explode(';', $value) as $part) {
            [$name, $v] = array_map('trim', explode(':', strtolower($part), 2) + [1 => '']);
            if (isset($allowed[$name]) && preg_match('/^' . $allowed[$name] . '$/', $v)) $out[] = "$name:$v";
        }
        return implode(';', $out);
    }

    public static function safeUrl(string $url): bool
    {
        $url = trim((string) preg_replace('/[\x00-\x20]+/', '', $url));
        if ($url === '' || $url[0] === '#' || ($url[0] === '/' && !str_starts_with($url, '//'))) return true;
        // "{link}" is filled in when an email is sent, and checked again then.
        return (bool) preg_match('#^(https?://|mailto:|tel:|upi://|\{[a-z_]+\})#i', $url);
    }

    public static function text(?string $html, int $max = 300): string
    {
        $text = trim((string) preg_replace('/\s+/u', ' ', html_entity_decode(strip_tags(str_replace('<', ' <', (string) $html)), ENT_QUOTES, 'UTF-8')));
        return mb_strlen($text) > $max ? mb_substr($text, 0, $max - 1) . '…' : $text;
    }
}
