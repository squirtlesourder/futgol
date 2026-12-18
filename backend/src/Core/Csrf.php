<?php
declare(strict_types=1);

namespace App\Core;

final class Csrf
{
    public static function token(): string
    {
        if (empty($_SESSION['csrf_token'])) {
            $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
        }
        return $_SESSION['csrf_token'];
    }

    public static function rotate(): string
    {
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
        return $_SESSION['csrf_token'];
    }

    public static function verify(): void
    {
        if (in_array(Request::method(), ['GET', 'HEAD', 'OPTIONS'], true)) {
            return;
        }
        $sent = Request::header('X-CSRF-Token');
        $expected = $_SESSION['csrf_token'] ?? '';
        if (!$sent || $expected === '' || !hash_equals($expected, $sent)) {
            throw new ApiException(419, 'CSRF_INVALID', 'Tu sesión expiró o el token de seguridad no es válido. Recarga la página e inténtalo de nuevo.');
        }
    }
}
