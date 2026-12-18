<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Core\ApiException;
use App\Core\Audit;
use App\Core\Auth;
use App\Core\Database;
use App\Core\Request;
use App\Core\Validator;
use App\Services\MatchService;

final class RatingController
{
    public static function index(array $params): array
    {
        $user = Auth::require();
        $match = MatchService::find((int) $params['id']);
        $pdo = Database::pdo();

        $stmt = $pdo->prepare(
            "SELECT r.id, r.score, r.comment, r.created_at, r.updated_at,
                    rated.id AS rated_id, rated.name AS rated_name, rpp.avatar_color AS rated_color,
                    rater.id AS rater_id, rater.name AS rater_name
             FROM ratings r
             JOIN users rated ON rated.id = r.rated_id
             JOIN users rater ON rater.id = r.rater_id
             LEFT JOIN player_profiles rpp ON rpp.user_id = rated.id
             WHERE r.match_id = ?
             ORDER BY r.created_at DESC"
        );
        $stmt->execute([$match['id']]);
        $comments = $stmt->fetchAll();

        $stmt = $pdo->prepare(
            "SELECT r.rated_id, rated.name, rpp.avatar_color, ROUND(AVG(r.score),2) AS avg_score, COUNT(*) AS vote_count
             FROM ratings r JOIN users rated ON rated.id = r.rated_id
             LEFT JOIN player_profiles rpp ON rpp.user_id = rated.id
             WHERE r.match_id = ? GROUP BY r.rated_id, rated.name, rpp.avatar_color
             ORDER BY avg_score DESC"
        );
        $stmt->execute([$match['id']]);
        $summary = $stmt->fetchAll();

        $stmt = $pdo->prepare('SELECT rated_id, score, comment FROM ratings WHERE match_id = ? AND rater_id = ?');
        $stmt->execute([$match['id'], $user['id']]);
        $mine = $stmt->fetchAll();
        foreach ($mine as &$row) {
            $row['rated_id'] = (int) $row['rated_id'];
            $row['score'] = (int) $row['score'];
        }
        unset($row);

        $stmt = $pdo->prepare('SELECT ROUND(AVG(score),2), COUNT(*) FROM ratings WHERE match_id = ?');
        $stmt->execute([$match['id']]);
        $avg = $stmt->fetch(\PDO::FETCH_NUM);

        return [
            'match' => ['id' => (int) $match['id'], 'title' => $match['title'], 'status' => $match['status'], 'match_date' => $match['match_date']],
            'summary' => $summary,
            'comments' => $comments,
            'my_ratings' => $mine,
            'average' => $avg[0] !== null ? (float) $avg[0] : null,
            'total' => (int) ($avg[1] ?? 0),
            'can_rate' => $match['status'] === 'finished' && MatchService::isParticipant((int) $match['id'], (int) $user['id']),
            'participants' => self::participants((int) $match['id']),
        ];
    }

    public static function upsert(array $params): array
    {
        $user = Auth::require();
        $match = MatchService::find((int) $params['id']);
        if ($match['status'] !== 'finished') {
            throw new ApiException(409, 'MATCH_NOT_FINISHED', 'Solo puedes evaluar partidos finalizados.');
        }
        if (!MatchService::isParticipant((int) $match['id'], (int) $user['id'])) {
            throw new ApiException(403, 'NOT_PARTICIPANT', 'Solo los jugadores que participaron pueden evaluar este partido.');
        }
        $data = Request::json();
        $input = Validator::validate($data, [
            'rated_id' => 'required|int|min:1',
            'score' => 'required|int|min:1|max:5',
            'comment' => 'nullable|string|max:500',
        ]);
        if ((int) $input['rated_id'] === (int) $user['id']) {
            throw new ApiException(422, 'SELF_RATING', 'No puedes evaluarte a ti mismo.');
        }
        if (!MatchService::isParticipant((int) $match['id'], (int) $input['rated_id'])) {
            throw new ApiException(422, 'INVALID_RATED_PLAYER', 'El jugador evaluado no participó en este partido.');
        }

        $stmt = Database::pdo()->prepare(
            'INSERT INTO ratings (match_id, rater_id, rated_id, score, comment, created_at)
             VALUES (?, ?, ?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE score = VALUES(score), comment = VALUES(comment), updated_at = ?'
        );
        $stmt->execute([
            $match['id'],
            $user['id'],
            $input['rated_id'],
            $input['score'],
            $input['comment'] ?: null,
            now_sql(),
            now_sql(),
        ]);
        Audit::log('rating.saved', 'rating', null, [
            'match_id' => (int) $match['id'],
            'rated_id' => (int) $input['rated_id'],
            'score' => (int) $input['score'],
        ]);
        return ['message' => 'Evaluación guardada. Gracias por aportar al historial deportivo.'];
    }

    private static function participants(int $matchId): array
    {
        $stmt = Database::pdo()->prepare(
            "SELECT u.id, u.name, pp.position, pp.avatar_color,
                    (SELECT score FROM ratings r WHERE r.match_id = mr.match_id AND r.rater_id = mr.user_id AND r.rated_id = u.id LIMIT 1) AS my_score
             FROM match_registrations mr
             JOIN users u ON u.id = mr.user_id
             LEFT JOIN player_profiles pp ON pp.user_id = u.id
             WHERE mr.match_id = ? AND mr.status = 'confirmed'
             ORDER BY u.name"
        );
        $stmt->execute([$matchId]);
        return $stmt->fetchAll();
    }
}
