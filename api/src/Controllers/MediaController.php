<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Core\Audit;
use App\Core\DB;
use App\Core\HttpError;
use App\Core\Request;
use App\Services\MediaStore;

final class MediaController
{
    public static function index(Request $r): array
    {
        $where = ['1=1']; $params = [];
        if ($r->query('kind')) { $where[] = 'kind=?'; $params[] = $r->query('kind'); }
        if ($r->query('folder')) { $where[] = 'folder=?'; $params[] = $r->query('folder'); }
        if ($r->query('q')) { $where[] = '(filename LIKE ? OR alt LIKE ? OR caption LIKE ?)'; array_push($params, ...array_fill(0, 3, DB::like($r->query('q')))); }
        $sql = implode(' AND ', $where);
        $per = $r->int('per_page', 36, 1, 100); $page = $r->int('page', 1, 1, 10000);
        $total = (int) DB::val("SELECT COUNT(*) FROM media WHERE $sql", $params);
        return ['items' => DB::all("SELECT * FROM media WHERE $sql ORDER BY id DESC LIMIT $per OFFSET " . ($page - 1) * $per, $params), 'total' => $total, 'page' => $page, 'pages' => (int) max(1, ceil($total / $per)), 'folders' => DB::all('SELECT folder, COUNT(*) n FROM media GROUP BY folder ORDER BY folder'), 'bytes' => (int) DB::val('SELECT COALESCE(SUM(size),0) FROM media')];
    }

    public static function upload(Request $r): array
    {
        $files = $_FILES['files'] ?? $_FILES['file'] ?? null;
        if (!$files) throw new HttpError(422, 'Choose a file to upload. Very large files may exceed the server limit of ' . ini_get('upload_max_filesize') . '.');
        $list = is_array($files['name']) ? array_map(static fn($i) => ['name' => $files['name'][$i], 'tmp' => $files['tmp_name'][$i], 'error' => $files['error'][$i]], array_keys($files['name'])) : [['name' => $files['name'], 'tmp' => $files['tmp_name'], 'error' => $files['error']]];
        $saved = []; $errors = [];
        foreach (array_slice($list, 0, 30) as $file) {
            try {
                if ($file['error'] !== UPLOAD_ERR_OK || !is_uploaded_file($file['tmp'])) throw new HttpError(422, $file['name'] . ': ' . (in_array($file['error'], [1, 2], true) ? 'larger than ' . ini_get('upload_max_filesize') . '.' : 'the upload did not finish.'));
                $saved[] = MediaStore::store($file['tmp'], $file['name'], ['folder' => $r->str('folder', 120) ?: 'general', 'alt' => $r->str('alt') ?: null, 'private' => $r->str('private') === '1']);
            } catch (HttpError $e) {
                $errors[] = $e->getMessage();
            }
        }
        if ($saved) Audit::log('media.upload', 'media', $saved[0]['id'], 'Uploaded ' . count($saved) . ' file(s)');
        if (!$saved) throw new HttpError(422, implode(' ', $errors));
        return ['items' => $saved, 'errors' => $errors];
    }

    private static function find(Request $r): array
    {
        return DB::one('SELECT * FROM media WHERE id=?', [(int) $r->params['id']]) ?? throw new HttpError(404, 'File not found.');
    }

    public static function show(Request $r): array
    {
        $media = self::find($r);
        return $media + ['usage' => MediaStore::usage($media['url'], (int) $media['id'])];
    }

    public static function update(Request $r): array
    {
        $media = self::find($r);
        $data = [];
        foreach (['alt' => 255, 'caption' => 500, 'folder' => 120] as $key => $max) if (array_key_exists($key, $r->body())) $data[$key] = $r->str($key, $max) ?: ($key === 'folder' ? 'general' : null);
        DB::update('media', $data, $media['id']);
        Audit::log('media.update', 'media', $media['id'], 'Edited ' . $media['filename'], Audit::diff($media, $data));
        return self::find($r);
    }

    public static function destroy(Request $r): array
    {
        $media = self::find($r);
        $usage = MediaStore::usage($media['url'], (int) $media['id']);
        if ($usage && $r->query('force') !== '1') throw new HttpError(409, 'This file is used in ' . count($usage) . ' place(s): ' . implode(', ', array_slice(array_column($usage, 'title'), 0, 4)) . '.', ['usage' => 'in use']);
        MediaStore::delete($media);
        Audit::log('media.delete', 'media', $media['id'], 'Deleted ' . $media['filename']);
        return ['ok' => true];
    }
}
