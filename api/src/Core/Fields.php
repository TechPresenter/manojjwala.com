<?php
declare(strict_types=1);

namespace App\Core;

/** Validates and normalises a value according to its field definition. Shared by resources, settings and forms. */
final class Fields
{
    public static function clean(array $def, mixed $value, string $key): mixed
    {
        $label = $def['label'] ?? $key;
        $fail = static fn(string $message) => throw new HttpError(422, 'Please check the highlighted fields.', [$key => $message]);
        $type = $def['type'];
        if (is_string($value)) $value = trim($value);
        $empty = $value === null || $value === '' || $value === [];
        if ($empty && !empty($def['required'])) $fail("$label is required.");
        if ($empty) return match ($type) {
            'bool' => 0, 'gallery', 'tags', 'json', 'repeater', 'seo', 'states' => null,
            'int', 'money' => $def['empty'] ?? null,
            default => ($def['nullable'] ?? true) ? null : '',
        };
        switch ($type) {
            case 'text': case 'textarea': case 'slug': case 'icon': case 'media_url':
                if (!is_scalar($value)) $fail("$label must be text.");
                $value = (string) preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F]/', '', (string) $value);
                $max = $def['max'] ?? ($type === 'textarea' ? 20000 : 255);
                if (mb_strlen($value) > $max) $fail("$label can have at most $max characters.");
                if (isset($def['match']) && !preg_match($def['match'], $value)) $fail("$label can only have letters A to Z, digits and hyphens.");
                return $type === 'slug' ? Slug::make($value) : $value;
            case 'code':
                return is_scalar($value) ? mb_substr((string) $value, 0, 50000) : $fail("$label must be text.");
            case 'richtext': return Html::clean((string) $value);
            case 'phone': return Phone::normal(is_scalar($value) ? (string) $value : '') ?? $fail(Phone::problem(is_scalar($value) ? (string) $value : ''));
            case 'email':
                return filter_var($value, FILTER_VALIDATE_EMAIL) ? strtolower($value) : $fail('Enter a valid email address.');
            case 'url': case 'image': case 'audio': case 'file':
                if (!is_string($value) || !Html::safeUrl($value) || strlen($value) > ($def['max'] ?? 500)) $fail("$label is not a valid link.");
                return $value;
            case 'color':
                return preg_match('/^#[0-9a-f]{6}$/i', (string) $value) ? strtoupper($value) : $fail("$label must be a colour such as #00204C.");
            case 'select':
                return array_key_exists((string) $value, $def['options']) ? (is_int(array_key_first($def['options'])) ? (int) $value : (string) $value) : $fail("Choose a valid $label.");
            case 'bool': return filter_var($value, FILTER_VALIDATE_BOOLEAN) ? 1 : 0;
            case 'int':
                if (filter_var($value, FILTER_VALIDATE_INT) === false) $fail("$label must be a whole number.");
                $value = (int) $value;
                if ($value < ($def['min'] ?? PHP_INT_MIN) || $value > ($def['maximum'] ?? 2147483647)) $fail("$label is out of range.");
                return $value;
            case 'money':
                if (!is_numeric($value) || $value < ($def['min'] ?? 0) || $value > 99999999) $fail("$label must be an amount of 0 or more.");
                return number_format((float) $value, 2, '.', '');
            case 'date': case 'datetime':
                $time = strtotime(str_replace('T', ' ', (string) $value));
                return $time ? date($type === 'date' ? 'Y-m-d' : 'Y-m-d H:i:s', $time) : $fail("$label is not a valid date.");
            case 'relation': case 'category': case 'media':
                return (int) $value > 0 ? (int) $value : null;
            case 'tags':
                $tags = is_array($value) ? $value : explode(',', (string) $value);
                $tags = array_values(array_unique(array_filter(array_map(static fn($t) => is_scalar($t) ? mb_substr(trim((string) $t), 0, 60) : '', $tags))));
                return $tags ? array_slice($tags, 0, 30) : null;
            case 'gallery':
                if (!is_array($value)) $fail("$label must be a list of images.");
                return array_values(array_filter($value, static fn($u) => is_string($u) && Html::safeUrl($u)));
            case 'buttons': return is_array($value) ? self::scrub(array_map(static fn($b) => ['label' => mb_substr((string) ($b['label'] ?? ''), 0, 80), 'url' => mb_substr((string) ($b['url'] ?? ''), 0, 500), 'style' => in_array($b['style'] ?? '', ['flame', 'navy', 'outline', 'link'], true) ? $b['style'] : 'flame', 'icon' => mb_substr((string) ($b['icon'] ?? ''), 0, 40)], array_slice(array_values(array_filter($value, 'is_array')), 0, 6))) : null;
            case 'states': return is_array($value) ? array_values(array_filter($value, 'is_string')) : null;
            case 'seo': case 'json': case 'repeater':
                return is_array($value) ? self::scrub($value) : $fail("$label has an unexpected format.");
        }
        throw new \LogicException("Unknown field type $type");
    }

    /** Recursively cleans designer / builder JSON: strips control characters, sanitises *html keys and link keys. */
    public static function scrub(array $data, int $depth = 0): array
    {
        if ($depth > 14) throw new HttpError(422, 'The layout is nested too deeply.');
        $out = [];
        foreach ($data as $key => $value) {
            if (is_array($value)) { $out[$key] = self::scrub($value, $depth + 1); continue; }
            if (is_string($value)) {
                $value = (string) preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F]/', '', $value);
                $name = is_string($key) ? strtolower($key) : '';
                if ($name === 'html' || str_ends_with($name, '_html')) $value = (string) Html::clean($value);
                elseif (preg_match('/(^|_)(url|href|link|src|image)$/', $name) && !Html::safeUrl($value)) $value = '';
            }
            $out[$key] = $value;
        }
        return $out;
    }
}
