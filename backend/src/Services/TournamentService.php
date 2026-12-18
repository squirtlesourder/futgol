<?php
declare(strict_types=1);

namespace App\Services;

use App\Core\ApiException;
use App\Core\Database;
use DateTime;

final class TournamentService
{
    public static function generate(int $tournamentId): array
    {
        $pdo = Database::pdo();
        $pdo->beginTransaction();
        try {
            $stmt = $pdo->prepare('SELECT * FROM tournaments WHERE id = ? FOR UPDATE');
            $stmt->execute([$tournamentId]);
            $tournament = $stmt->fetch();
            if (!$tournament) {
                throw new ApiException(404, 'TOURNAMENT_NOT_FOUND', 'El torneo no existe.');
            }
            if (!in_array($tournament['status'], ['draft', 'open'], true)) {
                throw new ApiException(409, 'FIXTURE_LOCKED', 'El fixture solo puede generarse cuando el torneo está en borrador o abierto.');
            }
            $stmt = $pdo->prepare('SELECT COUNT(*) FROM tournament_matches WHERE tournament_id = ?');
            $stmt->execute([$tournamentId]);
            if ((int) $stmt->fetchColumn() > 0) {
                throw new ApiException(409, 'FIXTURE_EXISTS', 'El fixture de este torneo ya fue generado.');
            }
            $stmt = $pdo->prepare('SELECT * FROM tournament_teams WHERE tournament_id = ? ORDER BY id');
            $stmt->execute([$tournamentId]);
            $teams = $stmt->fetchAll();
            if (count($teams) < 2) {
                throw new ApiException(422, 'NOT_ENOUGH_TEAMS', 'Necesitas al menos 2 equipos para generar el fixture.');
            }

            if ($tournament['format'] === 'league') {
                self::generateLeague($tournament, $teams);
            } else {
                self::generateKnockout($tournament, $teams);
            }

            $pdo->prepare("UPDATE tournaments SET status = 'in_progress' WHERE id = ?")->execute([$tournamentId]);
            $pdo->commit();
        } catch (\Throwable $e) {
            $pdo->rollBack();
            throw $e;
        }

        return self::fixtures($tournamentId);
    }

    private static function generateLeague(array $tournament, array $teams): void
    {
        $rotation = array_column($teams, 'id');
        if (count($rotation) % 2 !== 0) {
            $rotation[] = null;
        }
        $count = count($rotation);
        $rounds = $count - 1;
        $half = intdiv($count, 2);
        $start = new DateTime($tournament['start_date'] ?: date('Y-m-d'));

        for ($round = 1; $round <= $rounds; $round++) {
            $date = (clone $start)->modify('+' . (($round - 1) * 7) . ' days');
            for ($i = 0; $i < $half; $i++) {
                $home = $rotation[$i];
                $away = $rotation[$count - 1 - $i];
                if ($home === null || $away === null) {
                    continue;
                }
                $scheduled = (clone $date)->setTime(18, 0)->modify('+' . ($i * 120) . ' minutes');
                $tmId = self::createFixture($tournament['id'], $round, $i + 1, (int) $home, (int) $away, $scheduled->format('Y-m-d H:i:s'));
                self::materialize($tmId);
            }
            $last = array_pop($rotation);
            array_splice($rotation, 1, 0, [$last]);
        }
    }

    private static function generateKnockout(array $tournament, array $teams): void
    {
        $teamIds = array_map('intval', array_column($teams, 'id'));
        $n = count($teamIds);
        $size = 1;
        while ($size < $n) {
            $size *= 2;
        }
        $rounds = (int) log($size, 2);
        $start = new DateTime($tournament['start_date'] ?: date('Y-m-d'));

        // Crear toda la estructura del cuadro, incluso rondas futuras.
        for ($round = 1; $round <= $rounds; $round++) {
            $slots = (int) ($size / (2 ** $round));
            for ($slot = 1; $slot <= $slots; $slot++) {
                self::insertFixtureShell($tournament['id'], $round, $slot, null, null, null);
            }
        }

        $byes = $size - $n;
        $teamIndex = 0;
        $firstRoundSlots = (int) ($size / 2);
        for ($slot = 1; $slot <= $firstRoundSlots; $slot++) {
            $home = $teamIds[$teamIndex++] ?? null;
            $away = $slot <= $byes ? null : ($teamIds[$teamIndex++] ?? null);
            $date = (clone $start)->setTime(18, 0)->modify('+' . (($slot - 1) * 120) . ' minutes');
            self::updateFixture($tournament['id'], 1, $slot, $home, $away, $date->format('Y-m-d H:i:s'));
        }

        $stmt = Database::pdo()->prepare(
            'SELECT * FROM tournament_matches WHERE tournament_id = ? AND round_no = 1 ORDER BY slot_no'
        );
        $stmt->execute([$tournament['id']]);
        $firstRound = $stmt->fetchAll();

        foreach ($firstRound as $fixture) {
            if ($fixture['home_team_id'] !== null && $fixture['away_team_id'] !== null) {
                self::materialize((int) $fixture['id']);
            } elseif ($fixture['home_team_id'] !== null || $fixture['away_team_id'] !== null) {
                $winner = (int) ($fixture['home_team_id'] ?? $fixture['away_team_id']);
                self::finishWalkover((int) $fixture['id'], $winner);
                self::advanceWinner($fixture, $winner);
            }
        }
    }

    public static function onMatchFinalized(int $matchId, int $homeScore, int $awayScore, ?int $penaltyHome = null, ?int $penaltyAway = null): void
    {
        $pdo = Database::pdo();
        $stmt = $pdo->prepare(
            'SELECT tm.*, t.format, t.name AS tournament_name, t.status AS tournament_status
             FROM tournament_matches tm
             JOIN tournaments t ON t.id = tm.tournament_id
             WHERE tm.match_id = ? FOR UPDATE'
        );
        $stmt->execute([$matchId]);
        $fixture = $stmt->fetch();
        if (!$fixture) {
            return;
        }
        if ($fixture['status'] === 'finished') {
            return;
        }

        $winnerId = null;
        if ($homeScore !== $awayScore) {
            $winnerId = $homeScore > $awayScore
                ? (int) $fixture['home_team_id']
                : (int) $fixture['away_team_id'];
        } elseif ($fixture['format'] === 'knockout') {
            if ($penaltyHome === null || $penaltyAway === null || $penaltyHome === $penaltyAway) {
                throw new ApiException(422, 'PENALTIES_REQUIRED', 'En un torneo de eliminación directa, un empate debe resolverse con penales.');
            }
            $winnerId = $penaltyHome > $penaltyAway
                ? (int) $fixture['home_team_id']
                : (int) $fixture['away_team_id'];
        }

        $stmt = $pdo->prepare(
            "UPDATE tournament_matches
             SET home_score = ?, away_score = ?, penalty_home = ?, penalty_away = ?,
                 status = 'finished', winner_team_id = ?
             WHERE id = ?"
        );
        $stmt->execute([$homeScore, $awayScore, $penaltyHome, $penaltyAway, $winnerId, $fixture['id']]);

        if ($fixture['format'] === 'knockout') {
            $stmt = $pdo->prepare('SELECT MAX(round_no) FROM tournament_matches WHERE tournament_id = ?');
            $stmt->execute([$fixture['tournament_id']]);
            $maxRound = (int) $stmt->fetchColumn();
            if ((int) $fixture['round_no'] >= $maxRound) {
                $pdo->prepare("UPDATE tournaments SET status = 'finished', champion_team_id = ? WHERE id = ?")
                    ->execute([$winnerId, $fixture['tournament_id']]);
            } else {
                self::advanceWinner($fixture, (int) $winnerId);
            }
        } else {
            self::finishLeagueIfComplete((int) $fixture['tournament_id']);
        }
    }

    public static function onMatchCancelled(int $matchId): void
    {
        Database::pdo()->prepare(
            "UPDATE tournament_matches SET status = 'cancelled' WHERE match_id = ? AND status = 'scheduled'"
        )->execute([$matchId]);
    }

    public static function fixtures(int $tournamentId): array
    {
        $stmt = Database::pdo()->prepare(
            "SELECT tm.*, ht.name AS home_name, ht.color AS home_color,
                    at.name AS away_name, at.color AS away_color,
                    wt.name AS winner_name, m.status AS match_status, m.match_date
             FROM tournament_matches tm
             LEFT JOIN tournament_teams ht ON ht.id = tm.home_team_id
             LEFT JOIN tournament_teams at ON at.id = tm.away_team_id
             LEFT JOIN tournament_teams wt ON wt.id = tm.winner_team_id
             LEFT JOIN matches m ON m.id = tm.match_id
             WHERE tm.tournament_id = ?
             ORDER BY tm.round_no, tm.slot_no"
        );
        $stmt->execute([$tournamentId]);
        $fixtures = $stmt->fetchAll();
        foreach ($fixtures as &$fixture) {
            foreach (['id', 'round_no', 'slot_no', 'home_team_id', 'away_team_id', 'home_score', 'away_score', 'penalty_home', 'penalty_away', 'winner_team_id', 'match_id'] as $key) {
                $fixture[$key] = $fixture[$key] !== null ? (int) $fixture[$key] : null;
            }
        }
        unset($fixture);
        return $fixtures;
    }

    public static function standings(int $tournamentId): array
    {
        $stmt = Database::pdo()->prepare(
            "SELECT tt.id AS team_id, tt.name, tt.color, tt.captain_id,
                    COALESCE(s.played,0) AS played, COALESCE(s.wins,0) AS wins,
                    COALESCE(s.draws,0) AS draws, COALESCE(s.losses,0) AS losses,
                    COALESCE(s.goals_for,0) AS goals_for, COALESCE(s.goals_against,0) AS goals_against,
                    COALESCE(s.goal_difference,0) AS goal_difference, COALESCE(s.points,0) AS points
             FROM tournament_teams tt
             LEFT JOIN v_tournament_standings s ON s.team_id = tt.id
             WHERE tt.tournament_id = ?
             ORDER BY points DESC, goal_difference DESC, goals_for DESC, tt.name"
        );
        $stmt->execute([$tournamentId]);
        $rows = $stmt->fetchAll();
        foreach ($rows as &$row) {
            foreach (['team_id', 'played', 'wins', 'draws', 'losses', 'goals_for', 'goals_against', 'goal_difference', 'points'] as $key) {
                $row[$key] = (int) $row[$key];
            }
        }
        unset($row);
        return $rows;
    }

    private static function finishLeagueIfComplete(int $tournamentId): void
    {
        $stmt = Database::pdo()->prepare(
            "SELECT COUNT(*) FROM tournament_matches WHERE tournament_id = ? AND status = 'scheduled'"
        );
        $stmt->execute([$tournamentId]);
        if ((int) $stmt->fetchColumn() > 0) {
            return;
        }
        $standings = self::standings($tournamentId);
        $champion = $standings[0]['team_id'] ?? null;
        Database::pdo()->prepare("UPDATE tournaments SET status = 'finished', champion_team_id = ? WHERE id = ?")
            ->execute([$champion, $tournamentId]);
    }

    private static function createFixture(int $tournamentId, int $round, int $slot, int $homeId, int $awayId, string $scheduledAt): int
    {
        $pdo = Database::pdo();
        $stmt = $pdo->prepare(
            'INSERT INTO tournament_matches (tournament_id, round_no, slot_no, home_team_id, away_team_id, scheduled_at)
             VALUES (?, ?, ?, ?, ?, ?)'
        );
        $stmt->execute([$tournamentId, $round, $slot, $homeId, $awayId, $scheduledAt]);
        return (int) $pdo->lastInsertId();
    }

    private static function insertFixtureShell(int $tournamentId, int $round, int $slot, ?int $homeId, ?int $awayId, ?string $scheduledAt): int
    {
        $pdo = Database::pdo();
        $stmt = $pdo->prepare(
            'INSERT INTO tournament_matches (tournament_id, round_no, slot_no, home_team_id, away_team_id, scheduled_at)
             VALUES (?, ?, ?, ?, ?, ?)'
        );
        $stmt->execute([$tournamentId, $round, $slot, $homeId, $awayId, $scheduledAt]);
        return (int) $pdo->lastInsertId();
    }

    private static function updateFixture(int $tournamentId, int $round, int $slot, ?int $homeId, ?int $awayId, ?string $scheduledAt): void
    {
        Database::pdo()->prepare(
            'UPDATE tournament_matches
             SET home_team_id = ?, away_team_id = ?, scheduled_at = ?
             WHERE tournament_id = ? AND round_no = ? AND slot_no = ?'
        )->execute([$homeId, $awayId, $scheduledAt, $tournamentId, $round, $slot]);
    }

    private static function finishWalkover(int $fixtureId, int $winnerId): void
    {
        Database::pdo()->prepare(
            "UPDATE tournament_matches SET status = 'finished', home_score = 0, away_score = 0, winner_team_id = ?
             WHERE id = ?"
        )->execute([$winnerId, $fixtureId]);
    }

    private static function advanceWinner(array $fixture, int $winnerId): void
    {
        $pdo = Database::pdo();
        $stmt = $pdo->prepare('SELECT MAX(round_no) FROM tournament_matches WHERE tournament_id = ?');
        $stmt->execute([$fixture['tournament_id']]);
        $maxRound = (int) $stmt->fetchColumn();
        if ((int) $fixture['round_no'] >= $maxRound) {
            return;
        }

        $nextRound = (int) $fixture['round_no'] + 1;
        $nextSlot = (int) ceil(((int) $fixture['slot_no']) / 2);
        $side = ((int) $fixture['slot_no']) % 2 === 1 ? 'home_team_id' : 'away_team_id';

        $stmt = $pdo->prepare(
            "SELECT * FROM tournament_matches WHERE tournament_id = ? AND round_no = ? AND slot_no = ?"
        );
        $stmt->execute([$fixture['tournament_id'], $nextRound, $nextSlot]);
        $next = $stmt->fetch();
        if (!$next) {
            return;
        }

        $pdo->prepare("UPDATE tournament_matches SET {$side} = ? WHERE id = ?")
            ->execute([$winnerId, $next['id']]);

        $stmt = $pdo->prepare('SELECT * FROM tournament_matches WHERE id = ?');
        $stmt->execute([$next['id']]);
        $updated = $stmt->fetch();
        if ($updated['home_team_id'] !== null && $updated['away_team_id'] !== null) {
            self::materialize((int) $updated['id']);
        }
    }

    public static function materialize(int $fixtureId): ?int
    {
        $pdo = Database::pdo();
        $stmt = $pdo->prepare(
            'SELECT tm.*, t.name AS tournament_name, t.format, t.team_size, t.location,
                    t.created_by, t.start_date,
                    ht.name AS home_name, ht.color AS home_color, ht.captain_id AS home_captain,
                    at.name AS away_name, at.color AS away_color, at.captain_id AS away_captain
             FROM tournament_matches tm
             JOIN tournaments t ON t.id = tm.tournament_id
             LEFT JOIN tournament_teams ht ON ht.id = tm.home_team_id
             LEFT JOIN tournament_teams at ON at.id = tm.away_team_id
             WHERE tm.id = ?'
        );
        $stmt->execute([$fixtureId]);
        $fixture = $stmt->fetch();
        if (!$fixture || $fixture['match_id'] !== null
            || $fixture['home_team_id'] === null || $fixture['away_team_id'] === null) {
            return null;
        }

        $date = $fixture['scheduled_at'] ?: (($fixture['start_date'] ?: date('Y-m-d')) . ' 18:00:00');
        $label = $fixture['format'] === 'league'
            ? 'Fecha ' . $fixture['round_no']
            : 'Ronda ' . $fixture['round_no'];
        $title = mb_substr(
            $fixture['tournament_name'] . ' · ' . $label . ' · ' . $fixture['home_name'] . ' vs ' . $fixture['away_name'],
            0,
            120
        );
        $close = date('Y-m-d H:i:s', strtotime($date) - 7200);

        $stmt = $pdo->prepare(
            "INSERT INTO matches (title, description, match_date, location, max_players, team_size, status,
                                  organizer_id, tournament_id, registration_closes_at)
             VALUES (?, ?, ?, ?, ?, ?, 'scheduled', ?, ?, ?)"
        );
        $stmt->execute([
            $title,
            'Partido oficial del torneo ' . $fixture['tournament_name'] . '.',
            $date,
            $fixture['location'] ?: 'Por definir',
            (int) $fixture['team_size'] * 2,
            (int) $fixture['team_size'],
            (int) $fixture['created_by'],
            (int) $fixture['tournament_id'],
            $close,
        ]);
        $matchId = (int) $pdo->lastInsertId();

        foreach ([
            [1, $fixture['home_team_id'], $fixture['home_name'], $fixture['home_color'], $fixture['home_captain']],
            [2, $fixture['away_team_id'], $fixture['away_name'], $fixture['away_color'], $fixture['away_captain']],
        ] as [$slot, $teamId, $teamName, $teamColor, $captain]) {
            $stmt = $pdo->prepare(
                'INSERT INTO match_teams (match_id, name, color, slot, captain_id) VALUES (?, ?, ?, ?, ?)'
            );
            $stmt->execute([$matchId, $teamName, $teamColor, $slot, $captain]);
            $matchTeamId = (int) $pdo->lastInsertId();

            $stmt = $pdo->prepare(
                'INSERT INTO match_team_members (match_id, team_id, user_id)
                 SELECT ?, ?, user_id FROM tournament_team_members WHERE team_id = ?'
            );
            $stmt->execute([$matchId, $matchTeamId, $teamId]);

            $stmt = $pdo->prepare(
                "INSERT INTO match_registrations (match_id, user_id, status, preferred_position)
                 SELECT ?, ttm.user_id, 'confirmed', COALESCE(pp.position, 'polivalente')
                 FROM tournament_team_members ttm
                 LEFT JOIN player_profiles pp ON pp.user_id = ttm.user_id
                 WHERE ttm.team_id = ?
                 ON DUPLICATE KEY UPDATE status = 'confirmed', cancelled_at = NULL"
            );
            $stmt->execute([$matchId, $teamId]);
        }

        $pdo->prepare('UPDATE tournament_matches SET match_id = ? WHERE id = ?')
            ->execute([$matchId, $fixtureId]);
        return $matchId;
    }
}
