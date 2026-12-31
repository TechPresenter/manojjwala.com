<?php
declare(strict_types=1);

namespace App\Core;

final class Router
{
    /** @var array<int, array{0:string,1:string,2:callable,3:?string}> */
    private array $routes = [];

    /**
     * @param ?string $guard null = public, 'auth' = any signed-in user, otherwise the permission required.
     */
    public function add(string $method, string $pattern, callable $handler, ?string $guard = null): void
    {
        $regex = '#^' . preg_replace('#\{(\w+)\}#', '(?P<$1>[^/]+)', $pattern) . '$#u';
        $this->routes[] = [$method, $regex, $handler, $guard];
    }

    public function dispatch(Request $request): mixed
    {
        $allowed = false;
        foreach ($this->routes as [$method, $regex, $handler, $guard]) {
            if (!preg_match($regex, $request->path, $m)) continue;
            if ($method !== $request->method) { $allowed = true; continue; }
            $request->params = array_map('rawurldecode', array_filter($m, 'is_string', ARRAY_FILTER_USE_KEY));
            if ($guard !== null) {
                $user = Auth::require($request);
                if (str_starts_with($request->path, '/admin/') && Auth::owes2fa($user)) throw new HttpError(403, 'Switch on two-step login first.', ['two_step' => 'Switch on two-step login first.']);
                if ($guard !== 'auth') Auth::can($guard);
            }
            return $handler($request);
        }
        throw $allowed ? new HttpError(405, 'Method not allowed.') : new HttpError(404, 'Not found.');
    }
}
