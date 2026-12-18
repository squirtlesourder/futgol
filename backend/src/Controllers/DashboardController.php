<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Core\Auth;
use App\Core\Database;

final class DashboardController
{
    public static function index(): array
    {
        $user = Auth::require();
        $pdo = Database::pdo();
        $now = now_sql();

        $upcoming = $pdo->prepare(
            "SELECT m.id, m.title, m.match_date, m.location, m.status, m.max_players, m.team_size,
                    m.home_score, m.away_score, u.name AS organizer_name, t.name AS tournament_name,
                    (SELECT COUNT(*) FROM match_registrations r WHERE r.match_id = m.id AND r.status = 'confirmed') AS confirmed_count,
                    (SELECT COUNT(*) FROM match_registrations r WHERE r.match_id = m.id AND r.status IN ('confirmed','waitlist')) AS registered_count,
                    (SELECT COUNT(*) FROM match_teams mt WHERE mt.match_id = m.id) AS teams_count,
                    mr.status AS my_status
             FROM matches m
             JOIN users u ON u.id = m.organizer_id
             LEFT JOIN tournaments t ON t.id = m.tournament_id
             LEFT JOIN match_registrations mr ON mr.match_id = m.id AND mr.user_id = ?
             WHERE m.status = 'scheduled' AND m.match_date >= ?
             ORDER BY m.match_date ASC LIMIT 6"
        );
        $upcoming->execute([$user['id'], date('Y-m-d H:i:s', time() - 7200)]);
        $upcomingMatches = $upcoming->fetchAll();

        $recent = $pdo->prepare(
            "SELECT m.id, m.title, m.match_date, m.home_score, m.away_score, m.location,
                    (SELECT GROUP_CONCAT(mt.name ORDER BY mt.slot SEPARATOR ' vs ') FROM match_teams mt WHERE mt.match_id = m.id) AS teams_label
             FROM matches m WHERE m.status = 'finished'
             ORDER BY m.match_date DESC LIMIT 5"
        );
        $recent->execute();
        $recentResults = $recent->fetchAll();

        $pending = $pdo->prepare(
            "SELECT m.id, m.title, m.match_date,
                    (SELECT COUNT(*) FROM match_registrations p
                     WHERE p.match_id = m.id AND p.status = 'confirmed' AND p.user_id <> ?
                       AND NOT EXISTS (SELECT 1 FROM ratings r WHERE r.match_id = m.id AND r.rater_id = ? AND r.rated_id = p.user_id)) AS pending_count
             FROM matches m
             JOIN match_registrations mr ON mr.match_id = m.id AND mr.user_id = ? AND mr.status = 'confirmed'
             WHERE m.status = 'finished'
               AND EXISTS (SELECT 1 FROM match_registrations p
                           WHERE p.match_id = m.id AND p.status = 'confirmed' AND p.user_id <> ?
                             AND NOT EXISTS (SELECT 1 FROM ratings r WHERE r.match_id = m.id AND r.rater_id = ? AND r.rated_id = p.user_id))
             ORDER BY m.match_date DESC LIMIT 5"
        );
        $pending->execute([$user['id'], $user['id'], $user['id'], $user['id'], $user['id']]);
        $pendingRatings = $pending->fetchAll();

        $recommended = $pdo->prepare(
            "SELECT m.id, m.title, m.match_date, m.location, m.max_players, m.team_size,
                    (SELECT COUNT(*) FROM match_registrations r WHERE r.match_id = m.id AND r.status = 'confirmed') AS confirmed_count,
                    u.name AS organizer_name
             FROM matches m
             JOIN users u ON u.id = m.organizer_id
             WHERE m.status = 'scheduled' AND m.match_date >= ?
               AND NOT EXISTS (SELECT 1 FROM match_registrations r WHERE r.match_id = m.id AND r.user_id = ? AND r.status IN ('confirmed','waitlist'))
               AND (SELECT COUNT(*) FROM match_registrations r WHERE r.match_id = m.id AND r.status = 'confirmed') < m.max_players
             ORDER BY m.match_date ASC LIMIT 4"
        );
        $recommended->execute([$now, $user['id']]);

        $clans = $pdo->prepare(
            "SELECT c.id, c.name, c.tag, c.color, cm.role, cm.status,
                    (SELECT COUNT(*) FROM clan_members x WHERE x.clan_id = c.id AND x.status = 'active') AS member_count
             FROM clan_members cm JOIN clans c ON c.id = cm.clan_id
             WHERE cm.user_id = ? AND cm.status = 'active' ORDER BY c.name"
        );
        $clans->execute([$user['id']]);

        $tournaments = $pdo->prepare(
            "SELECT t.id, t.name, t.format, t.status, t.start_date, t.end_date,
                    (SELECT COUNT(*) FROM tournament_teams tt WHERE tt.tournament_id = t.id) AS team_count,
                    ct.name AS champion_name
             FROM tournaments t LEFT JOIN tournament_teams ct ON ct.id = t.champion_team_id
             WHERE t.status IN ('open','in_progress') ORDER BY t.start_date ASC LIMIT 4"
        );
        $tournaments->execute();

        return [
            'upcoming_matches' => $upcomingMatches,
            'recent_results' => $recentResults,
            'pending_ratings' => $pendingRatings,
            'recommended_matches' => $recommended->fetchAll(),
            'my_clans' => $clans->fetchAll(),
            'tournaments' => $tournaments->fetchAll(),
            'stats' => AuthController::stats((int) $user['id']),
            'summary' => self::publicStats(),
        ];
    }

    public static function publicStats(): array
    {
        $pdo = Database::pdo();
        return [
            'players' => (int) $pdo->query("SELECT COUNT(*) FROM users WHERE role = 'player' AND is_active = 1")->fetchColumn(),
            'matches' => (int) $pdo->query('SELECT COUNT(*) FROM matches')->fetchColumn(),
            'goals' => (int) $pdo->query("SELECT COUNT(*) FROM match_events WHERE type = 'goal' AND status = 'validated'")->fetchColumn(),
            'clans' => (int) $pdo->query('SELECT COUNT(*) FROM clans')->fetchColumn(),
            'tournaments' => (int) $pdo->query('SELECT COUNT(*) FROM tournaments')->fetchColumn(),
        ];
    }
}
