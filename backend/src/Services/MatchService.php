<?php
declare(strict_types=1);

namespace App\Services;

use App\Core\ApiException;
use App\Core\Database;

final class MatchService
{
    public static function find(int $matchId): array
    {
        $stmt = Database::pdo()->prepare(
            "SELECT m.*, u.name AS organizer_name, r.name AS referee_name,
                    t.name AS tournament_name, t.format AS tournament_format
             FROM matches m
             JOIN users u ON u.id = m.organizer_id
             LEFT JOIN users r ON r.id = m.referee_id
             LEFT JOIN tournaments t ON t.id = m.tournament_id
             WHERE m.id = ? LIMIT 1"
        );
        $stmt->execute([$matchId]);
        $match = $stmt->fetch();
        if (!$match) {
            throw new ApiException(404, 'MATCH_NOT_FOUND', 'El partido no existe.');
        }
        $match['id'] = (int) $match['id'];
        $match['organizer_id'] = (int) $match['organizer_id'];
        $match['referee_id'] = $match['referee_id'] !== null ? (int) $match['referee_id'] : null;
        $match['tournament_id'] = $match['tournament_id'] !== null ? (int) $match['tournament_id'] : null;
        $match['max_players'] = (int) $match['max_players'];
        $match['team_size'] = (int) $match['team_size'];
        $match['home_score'] = $match['home_score'] !== null ? (int) $match['home_score'] : null;
        $match['away_score'] = $match['away_score'] !== null ? (int) $match['away_score'] : null;
        return $match;
    }

    public static function canManage(array $match, array $user): bool
    {
        return $user['role'] === 'admin'
            || (int) $match['organizer_id'] === (int) $user['id']
            || ($match['referee_id'] !== null && (int) $match['referee_id'] === (int) $user['id']);
    }

    public static function canValidate(array $match, array $user): bool
    {
        if ($user['role'] === 'admin') {
            return true;
        }
        if ($match['referee_id'] !== null) {
            return (int) $match['referee_id'] === (int) $user['id'];
        }
        return (int) $match['organizer_id'] === (int) $user['id'];
    }

    public static function canValidateQr(array $match, array $user): bool
    {
        return self::canManage($match, $user) || $user['role'] === 'referee';
    }

    public static function isParticipant(int $matchId, int $userId): bool
    {
        $stmt = Database::pdo()->prepare(
            "SELECT 1 FROM match_registrations WHERE match_id = ? AND user_id = ? AND status = 'confirmed'
             UNION
             SELECT 1 FROM match_team_members WHERE match_id = ? AND user_id = ? LIMIT 1"
        );
        $stmt->execute([$matchId, $userId, $matchId, $userId]);
        return (bool) $stmt->fetchColumn();
    }

    public static function participantIds(int $matchId): array
    {
        $stmt = Database::pdo()->prepare(
            "SELECT DISTINCT user_id FROM match_registrations WHERE match_id = ? AND status = 'confirmed'"
        );
        $stmt->execute([$matchId]);
        return array_map('intval', $stmt->fetchAll(\PDO::FETCH_COLUMN));
    }

    public static function permissions(array $match, array $user): array
    {
        $manage = self::canManage($match, $user);
        return [
            'can_manage' => $manage,
            'can_validate' => self::canValidate($match, $user),
            'can_validate_qr' => self::canValidateQr($match, $user),
            'can_balance' => $manage && $match['status'] === 'scheduled',
            'can_start' => $manage && $match['status'] === 'scheduled',
            'can_finalize' => $manage && $match['status'] === 'in_progress',
            'can_cancel' => $manage && in_array($match['status'], ['scheduled', 'in_progress'], true),
            'can_rate' => $match['status'] === 'finished' && self::isParticipant((int) $match['id'], (int) $user['id']),
        ];
    }

    public static function persistTeams(int $matchId, array $preview): array
    {
        $pdo = Database::pdo();
        $pdo->beginTransaction();
        try {
            $stmt = $pdo->prepare('DELETE FROM match_teams WHERE match_id = ?');
            $stmt->execute([$matchId]);

            foreach ($preview['teams'] as $team) {
                $stmt = $pdo->prepare(
                    'INSERT INTO match_teams (match_id, name, color, slot, captain_id) VALUES (?, ?, ?, ?, ?)'
                );
                $captain = $team['players'][0]['user_id'] ?? null;
                $stmt->execute([$matchId, $team['name'], $team['color'], $team['slot'], $captain]);
                $teamId = (int) $pdo->lastInsertId();
                foreach ($team['players'] as $player) {
                    $stmt = $pdo->prepare(
                        'INSERT INTO match_team_members (match_id, team_id, user_id) VALUES (?, ?, ?)'
                    );
                    $stmt->execute([$matchId, $teamId, $player['user_id']]);
                }
            }

            $stmt = $pdo->prepare('UPDATE matches SET balance_meta = ? WHERE id = ?');
            $stmt->execute([json_encode([
                'method' => $preview['method'],
                'strategy' => $preview['strategy'],
                'spread' => $preview['spread'],
                'sample_size' => $preview['sample_size'],
                'fallback' => $preview['fallback'],
                'explanation' => $preview['explanation'],
                'generated_at' => now_sql(),
            ], JSON_UNESCAPED_UNICODE), $matchId]);

            $pdo->commit();
        } catch (\Throwable $e) {
            $pdo->rollBack();
            throw $e;
        }

        return self::teams($matchId);
    }

    public static function persistManual(int $matchId, array $teams): array
    {
        $pdo = Database::pdo();
        $pdo->beginTransaction();
        try {
            $stmt = $pdo->prepare('DELETE FROM match_teams WHERE match_id = ?');
            $stmt->execute([$matchId]);

            foreach ($teams as $index => $team) {
                $slot = $index + 1;
                $stmt = $pdo->prepare(
                    'INSERT INTO match_teams (match_id, name, color, slot, captain_id) VALUES (?, ?, ?, ?, ?)'
                );
                $stmt->execute([$matchId, $team['name'], $team['color'], $slot, $team['user_ids'][0] ?? null]);
                $teamId = (int) $pdo->lastInsertId();
                foreach ($team['user_ids'] as $userId) {
                    $stmt = $pdo->prepare(
                        'INSERT INTO match_team_members (match_id, team_id, user_id) VALUES (?, ?, ?)'
                    );
                    $stmt->execute([$matchId, $teamId, $userId]);
                }
            }

            $stmt = $pdo->prepare('UPDATE matches SET balance_meta = ? WHERE id = ?');
            $stmt->execute([json_encode([
                'method' => 'manual',
                'strategy' => 'manual',
                'explanation' => ['Equipos definidos manualmente por el organizador.'],
                'generated_at' => now_sql(),
            ], JSON_UNESCAPED_UNICODE), $matchId]);
            $pdo->commit();
        } catch (\Throwable $e) {
            $pdo->rollBack();
            throw $e;
        }

        return self::teams($matchId);
    }

    public static function teams(int $matchId): array
    {
        $pdo = Database::pdo();
        $stmt = $pdo->prepare(
            "SELECT mt.*, u.name AS captain_name
             FROM match_teams mt
             LEFT JOIN users u ON u.id = mt.captain_id
             WHERE mt.match_id = ? ORDER BY mt.slot"
        );
        $stmt->execute([$matchId]);
        $teams = $stmt->fetchAll();

        foreach ($teams as &$team) {
            $team['id'] = (int) $team['id'];
            $team['slot'] = (int) $team['slot'];
            $team['captain_id'] = $team['captain_id'] !== null ? (int) $team['captain_id'] : null;
            $stmt = $pdo->prepare(
                "SELECT u.id, u.name, COALESCE(pp.position, 'polivalente') AS position,
                        pp.avatar_color, COALESCE(ps.avg_rating, 0) AS avg_rating,
                        COALESCE(ps.ratings_count, 0) AS ratings_count,
                        COALESCE(ps.goals, 0) AS goals, COALESCE(ps.assists, 0) AS assists
                 FROM match_team_members mtm
                 JOIN users u ON u.id = mtm.user_id
                 LEFT JOIN player_profiles pp ON pp.user_id = u.id
                 LEFT JOIN v_player_stats ps ON ps.user_id = u.id
                 WHERE mtm.team_id = ? ORDER BY u.name"
            );
            $stmt->execute([$team['id']]);
            $members = $stmt->fetchAll();
            foreach ($members as &$member) {
                $member['id'] = (int) $member['id'];
                $member['avg_rating'] = (float) $member['avg_rating'];
                $member['ratings_count'] = (int) $member['ratings_count'];
                $member['goals'] = (int) $member['goals'];
                $member['assists'] = (int) $member['assists'];
            }
            unset($member);
            $team['members'] = $members;
            $team['average'] = $members === []
                ? 0
                : round(array_sum(array_column($members, 'avg_rating')) / count($members), 2);
        }
        unset($team);
        return $teams;
    }
}
