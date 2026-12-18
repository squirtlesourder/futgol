<?php
declare(strict_types=1);

namespace App\Core;

final class Auth
{
    private static ?array $cache = null;
    private static bool $loaded = false;

    public static function id(): ?int
    {
        $id = $_SESSION['user_id'] ?? null;
        return $id ? (int) $id : null;
    }

    public static function check(): bool
    {
        return self::user() !== null;
    }

    public static function user(): ?array
    {
        if (self::$loaded) {
            return self::$cache;
        }
        self::$loaded = true;

        $id = self::id();
        if (!$id) {
            return null;
        }

        $stmt = Database::pdo()->prepare(
            'SELECT u.id, u.name, u.email, u.role, u.is_active, u.last_login_at, u.created_at,
                    p.position, p.dominant_foot, p.birthdate, p.height_cm, p.weight_kg,
                    p.city, p.bio, p.avatar_color
             FROM users u
             LEFT JOIN player_profiles p ON p.user_id = u.id
             WHERE u.id = ? LIMIT 1'
        );
        $stmt->execute([$id]);
        $row = $stmt->fetch();

        if (!$row || !(int) $row['is_active']) {
            self::logout();
            return null;
        }

        self::$cache = [
            'id' => (int) $row['id'],
            'name' => $row['name'],
            'email' => $row['email'],
            'role' => $row['role'],
            'is_active' => (bool) $row['is_active'],
            'last_login_at' => $row['last_login_at'],
            'created_at' => $row['created_at'],
            'profile' => [
                'position' => $row['position'] ?? 'polivalente',
                'dominant_foot' => $row['dominant_foot'] ?? 'derecha',
                'birthdate' => $row['birthdate'],
                'height_cm' => $row['height_cm'] !== null ? (int) $row['height_cm'] : null,
                'weight_kg' => $row['weight_kg'] !== null ? (float) $row['weight_kg'] : null,
                'city' => $row['city'],
                'bio' => $row['bio'],
                'avatar_color' => $row['avatar_color'] ?? '#1FD18A',
            ],
        ];
        return self::$cache;
    }

    public static function forget(): void
    {
        self::$cache = null;
        self::$loaded = false;
    }

    public static function require(): array
    {
        $user = self::user();
        if (!$user) {
            throw new ApiException(401, 'AUTH_REQUIRED', 'Debes iniciar sesión para realizar esta acción.');
        }
        return $user;
    }

    public static function requireRole(array $roles): array
    {
        $user = self::require();
        if (!in_array($user['role'], $roles, true)) {
            throw new ApiException(403, 'FORBIDDEN', 'No tienes permisos para realizar esta acción.');
        }
        return $user;
    }

    public static function login(int $userId): void
    {
        session_regenerate_id(true);
        $_SESSION['user_id'] = $userId;
        $_SESSION['logged_at'] = time();
        self::$cache = null;
        self::$loaded = false;
    }

    public static function logout(): void
    {
        $_SESSION = [];
        if (ini_get('session.use_cookies')) {
            $params = session_get_cookie_params();
            setcookie(session_name(), '', [
                'expires' => time() - 42000,
                'path' => $params['path'],
                'domain' => $params['domain'],
                'secure' => $params['secure'],
                'httponly' => $params['httponly'],
                'samesite' => $params['samesite'] ?? 'Lax',
            ]);
        }
        session_destroy();
        self::$cache = null;
        self::$loaded = false;
    }

    public static function isAdmin(): bool
    {
        return (self::user()['role'] ?? '') === 'admin';
    }
}
