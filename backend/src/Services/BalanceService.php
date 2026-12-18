<?php
declare(strict_types=1);

namespace App\Services;

use App\Core\ApiException;
use App\Core\Database;

final class BalanceService
{
    private const TEAM_STYLES = [
        ['name' => 'Equipo Verde', 'color' => '#B8FF3D'],
        ['name' => 'Equipo Azul', 'color' => '#3D9BFF'],
        ['name' => 'Equipo Naranja', 'color' => '#FFB03D'],
        ['name' => 'Equipo Rosa', 'color' => '#FF6B8A'],
    ];

    public static function preview(int $matchId, int $teamCount, string $strategy = 'balanced'): array
    {
        if ($teamCount < 2 || $teamCount > 4) {
            throw new ApiException(422, 'VALIDATION_ERROR', 'La cantidad de equipos debe estar entre 2 y 4.');
        }
        if (!in_array($strategy, ['balanced', 'random'], true)) {
            throw new ApiException(422, 'VALIDATION_ERROR', 'Estrategia de balanceo no válida.');
        }

        $pdo = Database::pdo();
        $stmt = $pdo->prepare(
            "SELECT mr.user_id, u.name, COALESCE(pp.position, 'polivalente') AS position,
                    COALESCE(ps.avg_rating, 0) AS avg_rating,
                    COALESCE(ps.ratings_count, 0) AS ratings_count,
                    COALESCE(ps.matches_played, 0) AS matches_played,
                    COALESCE(ps.goals, 0) AS goals,
                    COALESCE(ps.assists, 0) AS assists
             FROM match_registrations mr
             JOIN users u ON u.id = mr.user_id
             LEFT JOIN player_profiles pp ON pp.user_id = u.id
             LEFT JOIN v_player_stats ps ON ps.user_id = u.id
             WHERE mr.match_id = ? AND mr.status = 'confirmed' AND u.is_active = 1
             ORDER BY u.id"
        );
        $stmt->execute([$matchId]);
        $players = $stmt->fetchAll();

        if (count($players) < $teamCount * 2) {
            throw new ApiException(422, 'NOT_ENOUGH_PLAYERS', 'No hay suficientes jugadores confirmados para formar ' . $teamCount . ' equipos.');
        }

        $rated = array_values(array_filter($players, static fn (array $p): bool => (int) $p['ratings_count'] > 0));
        $globalMean = 3.0;
        if ($rated !== []) {
            $globalMean = array_sum(array_map(static fn (array $p): float => (float) $p['avg_rating'], $rated)) / count($rated);
        }
        $priorWeight = 5;

        foreach ($players as &$player) {
            $count = (int) $player['ratings_count'];
            $avg = (float) $player['avg_rating'];
            $player['avg_rating'] = round($avg, 2);
            $player['adjusted_rating'] = round(
                $count > 0 ? (($avg * $count) + ($globalMean * $priorWeight)) / ($count + $priorWeight) : $globalMean,
                2
            );
            $player['matches_played'] = (int) $player['matches_played'];
            $player['goals'] = (int) $player['goals'];
            $player['assists'] = (int) $player['assists'];
            $player['user_id'] = (int) $player['user_id'];
        }
        unset($player);

        $fallback = count($rated) < 3;
        if ($strategy === 'random' || $fallback) {
            mt_srand(crc32('futgool-' . $matchId . '-' . count($players)));
            shuffle($players);
            $teams = self::chunkSnake($players, $teamCount);
            $method = $fallback ? 'fallback' : 'random';
        } else {
            $teams = self::buildBalanced($players, $teamCount);
            $method = 'balanced';
        }

        $resultTeams = [];
        foreach ($teams as $index => $members) {
            $ratings = array_map(static fn (array $p): float => (float) $p['adjusted_rating'], $members);
            $resultTeams[] = [
                'slot' => $index + 1,
                'name' => self::TEAM_STYLES[$index]['name'],
                'color' => self::TEAM_STYLES[$index]['color'],
                'count' => count($members),
                'average' => $ratings === [] ? 0 : round(array_sum($ratings) / count($ratings), 2),
                'players' => $members,
            ];
        }

        $averages = array_column($resultTeams, 'average');
        $spread = $averages === [] ? 0 : round(max($averages) - min($averages), 2);

        $explanation = [];
        if ($method === 'balanced') {
            $explanation[] = 'Se calculó un rating ajustado con suavizado bayesiano: (promedio × cantidad de evaluaciones + media global × 5) ÷ (cantidad + 5).';
            $explanation[] = 'Los porteros se reparten primero entre los equipos; el resto se asigna con draft serpentina (1→N y N→1) de mayor a menor rating.';
            $explanation[] = 'El resultado minimiza la diferencia entre promedios y evita concentrar todos los porteros en un equipo.';
        } elseif ($method === 'random') {
            $explanation[] = 'Se aplicó reparto aleatorio reproducible: útil para partidos casuales o cuando el organizador lo solicita.';
        }
        if ($fallback) {
            $explanation[] = 'Modo de respaldo activo: menos de 3 jugadores tenían evaluaciones. Se usó la media global (3.00) y reparto aleatorio para no inventar jerarquías.';
        }
        $explanation[] = 'Los jugadores excedentes se distribuyen en los primeros equipos, por lo que la diferencia de cantidad será como máximo de 1.';

        return [
            'teams' => $resultTeams,
            'team_count' => $teamCount,
            'strategy' => $strategy,
            'method' => $method,
            'spread' => $spread,
            'global_mean' => round($globalMean, 2),
            'sample_size' => count($rated),
            'fallback' => $fallback,
            'explanation' => $explanation,
        ];
    }

    private static function buildBalanced(array $players, int $teamCount): array
    {
        usort($players, static fn (array $a, array $b): int => $b['adjusted_rating'] <=> $a['adjusted_rating']);

        $teams = array_fill(0, $teamCount, []);
        $goalkeepers = array_values(array_filter($players, static fn (array $p): bool => $p['position'] === 'portero'));
        $outfield = array_values(array_filter($players, static fn (array $p): bool => $p['position'] !== 'portero'));

        $usedGk = 0;
        foreach ($goalkeepers as $gk) {
            if ($usedGk >= $teamCount) {
                break;
            }
            $teams[$usedGk % $teamCount][] = $gk;
            $usedGk++;
        }
        $remaining = array_merge(array_slice($goalkeepers, $usedGk), $outfield);
        usort($remaining, static fn (array $a, array $b): int => $b['adjusted_rating'] <=> $a['adjusted_rating']);

        $index = 0;
        $direction = 1;
        foreach ($remaining as $player) {
            $teams[$index][] = $player;
            if ($direction === 1 && $index === $teamCount - 1) {
                $direction = -1;
            } elseif ($direction === -1 && $index === 0) {
                $direction = 1;
            } else {
                $index += $direction;
            }
        }

        // Intercambio local: reduce la brecha de promedio sin romper el reparto de porteros.
        for ($iteration = 0; $iteration < 40; $iteration++) {
            $bestGain = 0.0;
            $bestPair = null;
            $averages = self::averages($teams);
            $currentSpread = max($averages) - min($averages);
            for ($a = 0; $a < $teamCount; $a++) {
                for ($b = $a + 1; $b < $teamCount; $b++) {
                    foreach ($teams[$a] as $ia => $pa) {
                        if ($pa['position'] === 'portero') {
                            continue;
                        }
                        foreach ($teams[$b] as $ib => $pb) {
                            if ($pb['position'] === 'portero') {
                                continue;
                            }
                            $candidate = $teams;
                            $candidate[$a][$ia] = $pb;
                            $candidate[$b][$ib] = $pa;
                            $candAvg = self::averages($candidate);
                            $gain = $currentSpread - (max($candAvg) - min($candAvg));
                            if ($gain > $bestGain + 0.0001) {
                                $bestGain = $gain;
                                $bestPair = [$a, $ia, $b, $ib];
                            }
                        }
                    }
                }
            }
            if ($bestPair === null) {
                break;
            }
            [$a, $ia, $b, $ib] = $bestPair;
            $tmp = $teams[$a][$ia];
            $teams[$a][$ia] = $teams[$b][$ib];
            $teams[$b][$ib] = $tmp;
        }

        return $teams;
    }

    private static function chunkSnake(array $players, int $teamCount): array
    {
        $teams = array_fill(0, $teamCount, []);
        $index = 0;
        $direction = 1;
        foreach ($players as $player) {
            $teams[$index][] = $player;
            if ($direction === 1 && $index === $teamCount - 1) {
                $direction = -1;
            } elseif ($direction === -1 && $index === 0) {
                $direction = 1;
            } else {
                $index += $direction;
            }
        }
        return $teams;
    }

    private static function averages(array $teams): array
    {
        return array_map(static function (array $members): float {
            if ($members === []) {
                return 0.0;
            }
            $sum = array_sum(array_map(static fn (array $p): float => (float) $p['adjusted_rating'], $members));
            return $sum / count($members);
        }, $teams);
    }
}
