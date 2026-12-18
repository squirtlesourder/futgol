<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Core\ApiException;
use App\Core\Audit;
use App\Core\Auth;
use App\Core\Csrf;
use App\Core\Database;
use App\Core\Request;
use App\Core\Validator;

final class AuthController
{
    public static function csrf(): array
    {
        return ['csrf_token' => Csrf::token()];
    }

    public static function me(): array
    {
        $user = Auth::user();
        return [
            'user' => $user,
            'stats' => $user ? self::stats((int) $user['id']) : null,
            'csrf_token' => Csrf::token(),
        ];
    }

    public static function register(): array
    {
        $data = Request::json();
        $input = Validator::validate($data, [
            'name' => 'required|string|min:2|max:80',
            'email' => 'required|email|max:190',
            'password' => 'required|password|max:72',
            'position' => 'nullable|in:portero,defensa,mediocampista,delantero,polivalente',
            'birthdate' => 'nullable|date',
        ]);

        $email = mb_strtolower($input['email']);
        $pdo = Database::pdo();
        $stmt = $pdo->prepare('SELECT id FROM users WHERE email = ?');
        $stmt->execute([$email]);
        if ($stmt->fetchColumn()) {
            throw new ApiException(422, 'EMAIL_TAKEN', 'Ese correo ya está registrado.', ['email' => 'Ese correo ya está registrado.']);
        }

        $hash = password_hash($input['password'], PASSWORD_BCRYPT, ['cost' => (int) config('app.password_cost', 12)]);
        $pdo->beginTransaction();
        try {
            $stmt = $pdo->prepare(
                "INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, 'player')"
            );
            $stmt->execute([$input['name'], $email, $hash]);
            $userId = (int) $pdo->lastInsertId();
            $stmt = $pdo->prepare(
                'INSERT INTO player_profiles (user_id, position, birthdate, avatar_color) VALUES (?, ?, ?, ?)'
            );
            $colors = ['#B8FF3D', '#1FD18A', '#3D9BFF', '#FFB03D', '#FF6B8A', '#A77BFF', '#00D4C8'];
            $stmt->execute([
                $userId,
                $input['position'] ?: 'polivalente',
                $input['birthdate'] ?: null,
                $colors[array_rand($colors)],
            ]);
            $pdo->commit();
        } catch (\Throwable $e) {
            $pdo->rollBack();
            throw $e;
        }

        Auth::login($userId);
        Csrf::rotate();
        Audit::log('auth.register', 'user', $userId);
        return ['user' => Auth::user(), 'csrf_token' => Csrf::token()];
    }

    public static function login(): array
    {
        $data = Request::json();
        $input = Validator::validate($data, [
            'email' => 'required|email|max:190',
            'password' => 'required|string|max:72',
        ]);
        $email = mb_strtolower($input['email']);
        $ip = client_ip();
        $pdo = Database::pdo();

        $stmt = $pdo->prepare(
            'SELECT COUNT(*) FROM login_attempts
             WHERE email = ? AND ip_address = ? AND success = 0 AND created_at > ?'
        );
        $stmt->execute([$email, $ip, date('Y-m-d H:i:s', time() - 900)]);
        if ((int) $stmt->fetchColumn() >= 5) {
            throw new ApiException(429, 'TOO_MANY_ATTEMPTS', 'Demasiados intentos fallidos. Espera 15 minutos antes de volver a intentarlo.');
        }

        $stmt = $pdo->prepare('SELECT * FROM users WHERE email = ? LIMIT 1');
        $stmt->execute([$email]);
        $user = $stmt->fetch();
        $ok = $user && (int) $user['is_active'] === 1 && password_verify($input['password'], $user['password_hash']);

        $pdo->prepare('INSERT INTO login_attempts (email, ip_address, success, created_at) VALUES (?, ?, ?, ?)')
            ->execute([$email, $ip, $ok ? 1 : 0, now_sql()]);

        if (!$ok) {
            throw new ApiException(401, 'INVALID_CREDENTIALS', 'Correo o contraseña incorrectos.');
        }

        Auth::login((int) $user['id']);
        Csrf::rotate();
        $pdo->prepare('UPDATE users SET last_login_at = ? WHERE id = ?')->execute([now_sql(), $user['id']]);
        Audit::log('auth.login', 'user', (int) $user['id']);

        return ['user' => Auth::user(), 'csrf_token' => Csrf::token()];
    }

    public static function logout(): array
    {
        $user = Auth::user();
        if ($user) {
            Audit::log('auth.logout', 'user', (int) $user['id']);
        }
        Auth::logout();
        return ['message' => 'Sesión cerrada correctamente.'];
    }

    public static function updateProfile(): array
    {
        $user = Auth::require();
        $data = Request::json();
        $pdo = Database::pdo();

        if (array_key_exists('name', $data)) {
            $input = Validator::validate(['name' => $data['name']], ['name' => 'required|string|min:2|max:80']);
            $pdo->prepare('UPDATE users SET name = ? WHERE id = ?')->execute([$input['name'], $user['id']]);
        }

        $profileRules = [
            'position' => 'nullable|in:portero,defensa,mediocampista,delantero,polivalente',
            'dominant_foot' => 'nullable|in:derecha,izquierda,ambidiestro',
            'birthdate' => 'nullable|date',
            'height_cm' => 'nullable|int|min:100|max:250',
            'weight_kg' => 'nullable|numeric|min:30|max:250',
            'city' => 'nullable|string|max:80',
            'bio' => 'nullable|string|max:300',
            'avatar_color' => 'nullable|string|max:7',
        ];
        $profileData = array_intersect_key($data, $profileRules);
        if ($profileData !== []) {
            $clean = Validator::validate($profileData, array_intersect_key($profileRules, $profileData));
            if (isset($clean['avatar_color']) && !preg_match('/^#[0-9a-fA-F]{6}$/', $clean['avatar_color'])) {
                throw new ApiException(422, 'VALIDATION_ERROR', 'El color debe tener formato hexadecimal.', ['avatar_color' => 'Usa un color como #1FD18A.']);
            }
            $allowed = array_keys($profileData);
            $sets = implode(', ', array_map(static fn (string $field): string => "$field = ?", $allowed));
            $values = array_map(static fn (string $field) => $clean[$field] ?? null, $allowed);
            $values[] = $user['id'];
            $stmt = $pdo->prepare("UPDATE player_profiles SET $sets WHERE user_id = ?");
            $stmt->execute($values);
            if ($stmt->rowCount() === 0) {
                $pdo->prepare('INSERT IGNORE INTO player_profiles (user_id, position) VALUES (?, ?)')
                    ->execute([$user['id'], $clean['position'] ?? 'polivalente']);
            }
        }

        Auth::forget();
        Audit::log('profile.updated', 'user', (int) $user['id']);
        return ['user' => Auth::user(), 'stats' => self::stats((int) $user['id'])];
    }

    public static function changePassword(): array
    {
        $user = Auth::require();
        $data = Request::json();
        $input = Validator::validate($data, [
            'current_password' => 'required|string|max:72',
            'new_password' => 'required|password|max:72',
        ]);
        if (password_verify($input['new_password'], (string) self::hashFor((int) $user['id']))) {
            throw new ApiException(422, 'SAME_PASSWORD', 'La nueva contraseña debe ser distinta de la actual.');
        }
        $stmt = Database::pdo()->prepare('SELECT password_hash FROM users WHERE id = ?');
        $stmt->execute([$user['id']]);
        $hash = (string) $stmt->fetchColumn();
        if (!password_verify($input['current_password'], $hash)) {
            throw new ApiException(422, 'WRONG_PASSWORD', 'La contraseña actual no es correcta.', ['current_password' => 'Contraseña incorrecta.']);
        }
        $newHash = password_hash($input['new_password'], PASSWORD_BCRYPT, ['cost' => (int) config('app.password_cost', 12)]);
        Database::pdo()->prepare('UPDATE users SET password_hash = ? WHERE id = ?')->execute([$newHash, $user['id']]);
        Audit::log('profile.password_changed', 'user', (int) $user['id']);
        return ['message' => 'Contraseña actualizada correctamente.'];
    }

    private static function hashFor(int $userId): string
    {
        $stmt = Database::pdo()->prepare('SELECT password_hash FROM users WHERE id = ?');
        $stmt->execute([$userId]);
        return (string) $stmt->fetchColumn();
    }

    public static function stats(int $userId): array
    {
        $stmt = Database::pdo()->prepare('SELECT * FROM v_player_stats WHERE user_id = ?');
        $stmt->execute([$userId]);
        $stats = $stmt->fetch() ?: [];
        foreach (['matches_played', 'goals', 'assists', 'yellow_cards', 'red_cards', 'ratings_count', 'wins', 'draws', 'losses'] as $key) {
            $stats[$key] = (int) ($stats[$key] ?? 0);
        }
        foreach (['avg_rating', 'goals_per_match', 'contributions_per_match'] as $key) {
            $stats[$key] = (float) ($stats[$key] ?? 0);
        }
        return $stats;
    }
}
