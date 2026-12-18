<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Core\ApiException;
use App\Core\Auth;
use App\Core\Database;
use App\Core\Request;

final class PlayerController
{
    public static function index(): array
    {
        Auth::require();
        $pdo = Database::pdo();
        $search = trim((string) Request::query('search', ''));
        $position = (string) Request::query('position', '');
        $page = Request::intQuery('page', 1, 1, 10000);
        $perPage = Request::intQuery('per_page', 24, 1, 60);
        $offset = ($page - 1) * $perPage;

        $where = ["u.role = 'player'", 'u.is_active = 1'];
        $params = [];
        if ($search !== '') {
            $where[] = '(u.name LIKE ? OR pp.city LIKE ?)';
            $like = '%' . $search . '%';
            $params[] = $like;
            $params[] = $like;
        }
        if ($position !== '' && in_array($position, ['portero', 'defensa', 'mediocampista', 'delantero', 'polivalente'], true)) {
            $where[] = 'pp.position = ?';
            $params[] = $position;
        }
        $whereSql = implode(' AND ', $where);

        $count = $pdo->prepare("SELECT COUNT(*) FROM users u LEFT JOIN player_profiles pp ON pp.user_id = u.id WHERE $whereSql");
        $count->execute($params);
        $total = (int) $count->fetchColumn();

        $stmt = $pdo->prepare(
            "SELECT u.id, u.name, pp.position, pp.city, pp.avatar_color, pp.bio,
                    COALESCE(s.matches_played,0) AS matches_played, COALESCE(s.goals,0) AS goals,
                    COALESCE(s.assists,0) AS assists, COALESCE(s.avg_rating,0) AS avg_rating,
                    COALESCE(s.ratings_count,0) AS ratings_count, COALESCE(s.wins,0) AS wins,
                    COALESCE(s.draws,0) AS draws, COALESCE(s.losses,0) AS losses
             FROM users u
             LEFT JOIN player_profiles pp ON pp.user_id = u.id
             LEFT JOIN v_player_stats s ON s.user_id = u.id
             WHERE $whereSql
             ORDER BY avg_rating DESC, matches_played DESC, u.name ASC
             LIMIT $perPage OFFSET $offset"
        );
        $stmt->execute($params);
        $items = array_map([self::class, 'formatPlayer'], $stmt->fetchAll());

        return [
            'items' => $items,
            'pagination' => ['page' => $page, 'per_page' => $perPage, 'total' => $total, 'pages' => (int) ceil($total / $perPage)],
        ];
    }

    public static function show(array $params): array
    {
        $me = Auth::require();
        $id = (int) $params['id'];
        $pdo = Database::pdo();
        $stmt = $pdo->prepare(
            "SELECT u.id, u.name, u.email, u.role, u.created_at,
                    pp.position, pp.dominant_foot, pp.birthdate, pp.height_cm, pp.weight_kg,
                    pp.city, pp.bio, pp.avatar_color
             FROM users u LEFT JOIN player_profiles pp ON pp.user_id = u.id
             WHERE u.id = ? AND u.is_active = 1 LIMIT 1"
        );
        $stmt->execute([$id]);
        $player = $stmt->fetch();
        if (!$player) {
            throw new ApiException(404, 'PLAYER_NOT_FOUND', 'El jugador no existe.');
        }
        if ((int) $me['id'] !== $id) {
            unset($player['email']);
        }
        $player = self::formatPlayer($player);
        $stats = AuthController::stats($id);
        $stats['win_rate'] = $stats['matches_played'] > 0
            ? round(($stats['wins'] / $stats['matches_played']) * 100, 1)
            : 0;

        $stmt = $pdo->prepare(
            "SELECT m.id, m.title, m.match_date, m.home_score, m.away_score, m.status, m.tournament_id,
                    mt.name AS my_team_name, mt.slot AS my_slot,
                    (SELECT GROUP_CONCAT(x.name ORDER BY x.slot SEPARATOR ' vs ') FROM match_teams x WHERE x.match_id = m.id) AS teams_label
             FROM match_registrations mr
             JOIN matches m ON m.id = mr.match_id
             LEFT JOIN match_team_members mtm ON mtm.match_id = m.id AND mtm.user_id = mr.user_id
             LEFT JOIN match_teams mt ON mt.id = mtm.team_id
             WHERE mr.user_id = ? AND mr.status = 'confirmed' AND m.status = 'finished'
             ORDER BY m.match_date DESC LIMIT 10"
        );
        $stmt->execute([$id]);
        $recentMatches = $stmt->fetchAll();

        $stmt = $pdo->prepare(
            "SELECT r.score, r.comment, r.created_at, m.id AS match_id, m.title AS match_title,
                    m.match_date, u.id AS rater_id, u.name AS rater_name
             FROM ratings r
             JOIN matches m ON m.id = r.match_id
             JOIN users u ON u.id = r.rater_id
             WHERE r.rated_id = ? ORDER BY r.created_at DESC LIMIT 15"
        );
        $stmt->execute([$id]);
        $ratings = $stmt->fetchAll();

        $stmt = $pdo->prepare(
            'SELECT match_id, match_title, match_date, avg_score, ratings_count
             FROM v_player_rating_history WHERE user_id = ? ORDER BY match_date ASC'
        );
        $stmt->execute([$id]);
        $ratingHistory = $stmt->fetchAll();

        $stmt = $pdo->prepare(
            "SELECT c.id, c.name, c.tag, c.color, cm.role, cm.status
             FROM clan_members cm JOIN clans c ON c.id = cm.clan_id
             WHERE cm.user_id = ? AND cm.status = 'active' ORDER BY c.name"
        );
        $stmt->execute([$id]);
        $clans = $stmt->fetchAll();

        return [
            'player' => $player,
            'stats' => $stats,
            'recent_matches' => $recentMatches,
            'ratings' => $ratings,
            'rating_history' => $ratingHistory,
            'clans' => $clans,
            'is_me' => (int) $me['id'] === $id,
        ];
    }

    public static function compare(array $params): array
    {
        Auth::require();
        $a = (int) $params['id'];
        $b = (int) $params['otherId'];
        if ($a === $b) {
            throw new ApiException(422, 'SAME_PLAYER', 'Selecciona dos jugadores distintos.');
        }
        $pdo = Database::pdo();
        $getPlayer = $pdo->prepare(
            "SELECT u.id, u.name, pp.position, pp.city, pp.avatar_color,
                    COALESCE(s.matches_played,0) AS matches_played, COALESCE(s.goals,0) AS goals,
                    COALESCE(s.assists,0) AS assists, COALESCE(s.avg_rating,0) AS avg_rating,
                    COALESCE(s.ratings_count,0) AS ratings_count, COALESCE(s.wins,0) AS wins,
                    COALESCE(s.draws,0) AS draws, COALESCE(s.losses,0) AS losses
             FROM users u
             LEFT JOIN player_profiles pp ON pp.user_id = u.id
             LEFT JOIN v_player_stats s ON s.user_id = u.id
             WHERE u.id = ? AND u.is_active = 1"
        );
        $getPlayer->execute([$a]);
        $playerA = $getPlayer->fetch();
        $getPlayer->execute([$b]);
        $playerB = $getPlayer->fetch();
        if (!$playerA || !$playerB) {
            throw new ApiException(404, 'PLAYER_NOT_FOUND', 'Uno de los jugadores no existe.');
        }

        $stmt = $pdo->prepare(
            'SELECT match_id, match_date, match_title, slot_a, slot_b, home_score, away_score, result_for_a
             FROM v_player_h2h WHERE player_a_id = ? AND player_b_id = ?
             ORDER BY match_date DESC'
        );
        $stmt->execute([$a, $b]);
        $h2h = $stmt->fetchAll();
        $summary = ['matches' => count($h2h), 'wins_a' => 0, 'draws' => 0, 'wins_b' => 0];
        foreach ($h2h as $match) {
            if ($match['result_for_a'] === 'win') {
                $summary['wins_a']++;
            } elseif ($match['result_for_a'] === 'loss') {
                $summary['wins_b']++;
            } else {
                $summary['draws']++;
            }
        }

        return [
            'player_a' => self::formatPlayer($playerA),
            'player_b' => self::formatPlayer($playerB),
            'stats_a' => AuthController::stats($a),
            'stats_b' => AuthController::stats($b),
            'h2h' => $h2h,
            'h2h_summary' => $summary,
            'enough_data' => count($h2h) >= 2,
            'h2h_message' => count($h2h) === 0
                ? 'Aún no hay enfrentamientos directos registrados entre estos jugadores.'
                : (count($h2h) === 1 ? 'Solo hay 1 enfrentamiento directo; el historial aún es limitado.' : null),
        ];
    }

    private static function formatPlayer(array $player): array
    {
        $intFields = ['id', 'matches_played', 'goals', 'assists', 'ratings_count', 'wins', 'draws', 'losses', 'height_cm'];
        foreach ($intFields as $field) {
            if (array_key_exists($field, $player)) {
                $player[$field] = $player[$field] !== null ? (int) $player[$field] : null;
            }
        }
        foreach (['avg_rating', 'weight_kg'] as $field) {
            if (array_key_exists($field, $player)) {
                $player[$field] = $player[$field] !== null ? (float) $player[$field] : null;
            }
        }
        $player['avatar_color'] = $player['avatar_color'] ?? '#1FD18A';
        $player['position'] = $player['position'] ?? 'polivalente';
        return $player;
    }
}
