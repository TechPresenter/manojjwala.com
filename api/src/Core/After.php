<?php
declare(strict_types=1);

namespace App\Core;

/** Work that nobody should wait for. It starts when the answer has gone out, so its length tells the visitor nothing. */
final class After
{
    public static function answer(callable $work): void
    {
        register_shutdown_function(static function () use ($work) {
            if (function_exists('fastcgi_finish_request')) fastcgi_finish_request();
            else { while (ob_get_level() > 0 && ob_end_flush()); flush(); } // the answer names its length, so it is complete for the browser now
            ignore_user_abort(true);
            $work();
        });
    }
}
