<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Core\ApiException;
use App\Core\Audit;
use App\Core\Auth;
use App\Core\Database;
use App\Core\Request;

final class AdminController
{
    public static function users(): array
    {
        Auth::requireRole(['admin']);
        $pdo = Database::pdo();
        $search = trim((string) Request::query('search', ''));
        $role = (string) Request::query('role', '');
        $where = ['1=1'];
        $params = [];
        if ($search !== '') {
            $where[] = '(u.name LIKE ? OR u.email LIKE ?)';
            $like = '%' . $search . '%';
            $params[] = $like;
            $params[] = $like;
        }
        if ($role !== '' && in_array($role, ['player', 'referee', 'admin'], true)) {
            $where[] = 'u.role = ?';
            $params[] = $role;
        }
        $whereSql = implode(' AND ', $where);
        $stmt = $pdo->prepare(
            "SELECT u.id, u.name, u.email, u.role, u.is_active, u.created_at, u.last_login_at,
                    pp.position, pp.avatar_color,
                    COALESCE(s.matches_played,0) AS matches_played, COALESCE(s.avg_rating,0) AS avg_rating,
                    COALESCE(s.goals,0) AS goals, COALESCE(s.assists,0) AS assists
             FROM users u
             LEFT JOIN player_profiles pp ON pp.user_id = u.id
             LEFT JOIN v_player_stats s ON s.user_id = u.id
             WHERE $whereSql ORDER BY FIELD(u.role,'admin','referee','player'), u.name"
        );
        $stmt->execute($params);
        return ['items' => $stmt->fetchAll()];
    }

    public static function updateRole(array $params): array
    {
        $admin = Auth::requireRole(['admin']);
        $id = (int) $params['id'];
        if ($id === (int) $admin['id']) {
            throw new ApiException(409, 'SELF_ROLE', 'No puedes cambiar tu propio rol.');
        }
        $data = Request::json();
        $role = (string) ($data['role'] ?? '');
        if (!in_array($role, ['player', 'referee', 'admin'], true)) {
            throw new ApiException(422, 'VALIDATION_ERROR', 'Rol no válido.');
        }
        $pdo = Database::pdo();
        $stmt = $pdo->prepare('SELECT id, role FROM users WHERE id = ?');
        $stmt->execute([$id]);
        $user = $stmt->fetch();
        if (!$user) {
            throw new ApiException(404, 'USER_NOT_FOUND', 'El usuario no existe.');
        }
        $pdo->prepare('UPDATE users SET role = ? WHERE id = ?')->execute([$role, $id]);
        if ($role === 'player') {
            $pdo->prepare("INSERT IGNORE INTO player_profiles (user_id, position) VALUES (?, 'polivalente')")->execute([$id]);
        }
        Audit::log('admin.role_changed', 'user', $id, ['from' => $user['role'], 'to' => $role]);
        return ['message' => 'Rol actualizado correctamente.'];
    }

    public static function toggleActive(array $params): array
    {
        $admin = Auth::requireRole(['admin']);
        $id = (int) $params['id'];
        if ($id === (int) $admin['id']) {
            throw new ApiException(409, 'SELF_DEACTIVATE', 'No puedes desactivar tu propia cuenta.');
        }
        $pdo = Database::pdo();
        $stmt = $pdo->prepare('SELECT id, is_active FROM users WHERE id = ?');
        $stmt->execute([$id]);
        $user = $stmt->fetch();
        if (!$user) {
            throw new ApiException(404, 'USER_NOT_FOUND', 'El usuario no existe.');
        }
        $active = !(bool) $user['is_active'];
        $pdo->prepare('UPDATE users SET is_active = ? WHERE id = ?')->execute([$active ? 1 : 0, $id]);
        Audit::log('admin.user_' . ($active ? 'activated' : 'deactivated'), 'user', $id);
        return ['message' => $active ? 'Cuenta activada.' : 'Cuenta desactivada.'];
    }

    public static function stats(): array
    {
        Auth::requireRole(['admin']);
        $pdo = Database::pdo();
        return [
            'users' => (int) $pdo->query('SELECT COUNT(*) FROM users')->fetchColumn(),
            'players' => (int) $pdo->query("SELECT COUNT(*) FROM users WHERE role = 'player'")->fetchColumn(),
            'referees' => (int) $pdo->query("SELECT COUNT(*) FROM users WHERE role = 'referee'")->fetchColumn(),
            'matches' => (int) $pdo->query('SELECT COUNT(*) FROM matches')->fetchColumn(),
            'finished_matches' => (int) $pdo->query("SELECT COUNT(*) FROM matches WHERE status = 'finished'")->fetchColumn(),
            'tournaments' => (int) $pdo->query('SELECT COUNT(*) FROM tournaments')->fetchColumn(),
            'clans' => (int) $pdo->query('SELECT COUNT(*) FROM clans')->fetchColumn(),
            'ratings' => (int) $pdo->query('SELECT COUNT(*) FROM ratings')->fetchColumn(),
            'pending_events' => (int) $pdo->query("SELECT COUNT(*) FROM match_events WHERE status = 'pending'")->fetchColumn(),
            'active_qr' => (int) $pdo->query("SELECT COUNT(*) FROM qr_codes WHERE used_at IS NULL AND revoked_at IS NULL AND expires_at > NOW()")->fetchColumn(),
            'audit' => $pdo->query(
                'SELECT a.id, a.action, a.entity_type, a.entity_id, a.created_at, u.name AS user_name
                 FROM audit_logs a LEFT JOIN users u ON u.id = a.user_id
                 ORDER BY a.created_at DESC LIMIT 12'
            )->fetchAll(),
            'qr_validations' => $pdo->query(
                'SELECT v.id, v.result, v.created_at, u.name AS validated_by_name, m.title, t.name AS team_name
                 FROM qr_validations v
                 JOIN users u ON u.id = v.validated_by
                 LEFT JOIN matches m ON m.id = v.match_id
                 LEFT JOIN match_teams t ON t.id = v.team_id
                 ORDER BY v.created_at DESC LIMIT 12'
            )->fetchAll(),
        ];
    }

    public static function audit(): array
    {
        Auth::requireRole(['admin']);
        $page = Request::intQuery('page', 1, 1, 10000);
        $perPage = 50;
        $offset = ($page - 1) * $perPage;
        $pdo = Database::pdo();
        $total = (int) $pdo->query('SELECT COUNT(*) FROM audit_logs')->fetchColumn();
        $stmt = $pdo->prepare(
            'SELECT a.*, u.name AS user_name FROM audit_logs a
             LEFT JOIN users u ON u.id = a.user_id
             ORDER BY a.created_at DESC LIMIT 50 OFFSET ' . $offset
        );
        $stmt->execute();
        return [
            'items' => $stmt->fetchAll(),
            'pagination' => ['page' => $page, 'per_page' => $perPage, 'total' => $total, 'pages' => (int) ceil($total / $perPage)],
        ];
    }
}
