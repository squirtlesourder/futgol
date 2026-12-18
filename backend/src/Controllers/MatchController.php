<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Core\ApiException;
use App\Core\Audit;
use App\Core\Auth;
use App\Core\Database;
use App\Core\Request;
use App\Core\Validator;
use App\Services\BalanceService;
use App\Services\MatchService;
use App\Services\QrService;
use App\Services\TournamentService;

final class MatchController
{
    public static function index(): array
    {
        $user = Auth::require();
        $pdo = Database::pdo();
        $page = Request::intQuery('page', 1, 1, 10000);
        $perPage = Request::intQuery('per_page', 12, 1, 50);
        $offset = ($page - 1) * $perPage;
        $status = (string) Request::query('status', '');
        $scope = (string) Request::query('scope', '');
        $search = trim((string) Request::query('search', ''));

        $where = ['1 = 1'];
        $params = [];
        if ($status !== '' && in_array($status, ['scheduled', 'in_progress', 'finished', 'cancelled'], true)) {
            $where[] = 'm.status = ?';
            $params[] = $status;
        }
        if ($scope === 'upcoming') {
            $where[] = "m.status = 'scheduled' AND m.match_date >= ?";
            $params[] = date('Y-m-d H:i:s', time() - 7200);
        } elseif ($scope === 'past') {
            $where[] = "m.status = 'finished'";
        } elseif ($scope === 'mine') {
            $where[] = "EXISTS (SELECT 1 FROM match_registrations x WHERE x.match_id = m.id AND x.user_id = ? AND x.status IN ('confirmed','waitlist'))";
            $params[] = $user['id'];
        } elseif ($scope === 'organized') {
            $where[] = 'm.organizer_id = ?';
            $params[] = $user['id'];
        }
        if ($search !== '') {
            $where[] = '(m.title LIKE ? OR m.location LIKE ?)';
            $like = '%' . $search . '%';
            $params[] = $like;
            $params[] = $like;
        }
        $whereSql = implode(' AND ', $where);

        $count = $pdo->prepare("SELECT COUNT(*) FROM matches m WHERE $whereSql");
        $count->execute($params);
        $total = (int) $count->fetchColumn();

        $order = ($scope === 'past' || $status === 'finished') ? 'm.match_date DESC' : 'm.match_date ASC';
        $stmt = $pdo->prepare(
            "SELECT m.*, u.name AS organizer_name, r.name AS referee_name, t.name AS tournament_name,
                    (SELECT COUNT(*) FROM match_registrations x WHERE x.match_id = m.id AND x.status = 'confirmed') AS confirmed_count,
                    (SELECT COUNT(*) FROM match_registrations x WHERE x.match_id = m.id AND x.status = 'waitlist') AS waitlist_count,
                    (SELECT COUNT(*) FROM match_registrations x WHERE x.match_id = m.id AND x.status = 'confirmed' AND x.checked_in = 1) AS checked_in_count,
                    (SELECT COUNT(*) FROM match_teams x WHERE x.match_id = m.id) AS teams_count,
                    mr.status AS my_status
             FROM matches m
             JOIN users u ON u.id = m.organizer_id
             LEFT JOIN users r ON r.id = m.referee_id
             LEFT JOIN tournaments t ON t.id = m.tournament_id
             LEFT JOIN match_registrations mr ON mr.match_id = m.id AND mr.user_id = ?
             WHERE $whereSql
             ORDER BY $order
             LIMIT $perPage OFFSET $offset"
        );
        $stmt->execute(array_merge([$user['id']], $params));
        $items = array_map([self::class, 'formatMatch'], $stmt->fetchAll());
        foreach ($items as &$item) {
            $item['is_registered'] = in_array($item['my_status'], ['confirmed', 'waitlist'], true);
            $item['can_manage'] = $user['role'] === 'admin'
                || (int) $item['organizer_id'] === (int) $user['id']
                || ($item['referee_id'] !== null && (int) $item['referee_id'] === (int) $user['id']);
        }
        unset($item);

        return [
            'items' => $items,
            'pagination' => ['page' => $page, 'per_page' => $perPage, 'total' => $total, 'pages' => (int) ceil($total / $perPage)],
        ];
    }

    public static function show(array $params): array
    {
        $user = Auth::require();
        $match = MatchService::find((int) $params['id']);
        $pdo = Database::pdo();

        $stmt = $pdo->prepare(
            "SELECT mr.id AS registration_id, mr.status, mr.checked_in, mr.checked_in_at,
                    mr.preferred_position, mr.registered_at,
                    u.id, u.name, pp.position, pp.avatar_color,
                    COALESCE(ps.avg_rating,0) AS avg_rating, COALESCE(ps.ratings_count,0) AS ratings_count,
                    COALESCE(ps.goals,0) AS goals, COALESCE(ps.assists,0) AS assists,
                    mtm.team_id
             FROM match_registrations mr
             JOIN users u ON u.id = mr.user_id
             LEFT JOIN player_profiles pp ON pp.user_id = u.id
             LEFT JOIN v_player_stats ps ON ps.user_id = u.id
             LEFT JOIN match_team_members mtm ON mtm.match_id = mr.match_id AND mtm.user_id = mr.user_id
             WHERE mr.match_id = ? AND mr.status IN ('confirmed','waitlist')
             ORDER BY FIELD(mr.status,'confirmed','waitlist'), mr.registered_at"
        );
        $stmt->execute([$match['id']]);
        $participants = $stmt->fetchAll();
        foreach ($participants as &$participant) {
            $participant['id'] = (int) $participant['id'];
            $participant['team_id'] = $participant['team_id'] !== null ? (int) $participant['team_id'] : null;
            $participant['checked_in'] = (bool) $participant['checked_in'];
            $participant['avg_rating'] = (float) $participant['avg_rating'];
            $participant['ratings_count'] = (int) $participant['ratings_count'];
            $participant['goals'] = (int) $participant['goals'];
            $participant['assists'] = (int) $participant['assists'];
        }
        unset($participant);

        $stmt = $pdo->prepare(
            "SELECT e.*,
                    p.name AS player_name, pp.avatar_color AS player_color,
                    a.name AS assist_name, mt.name AS team_name,
                    cb.name AS created_by_name, vb.name AS validated_by_name
             FROM match_events e
             JOIN users p ON p.id = e.player_id
             LEFT JOIN player_profiles pp ON pp.user_id = p.id
             LEFT JOIN users a ON a.id = e.assist_player_id
             LEFT JOIN match_teams mt ON mt.id = e.team_id
             LEFT JOIN users cb ON cb.id = e.created_by
             LEFT JOIN users vb ON vb.id = e.validated_by
             WHERE e.match_id = ? ORDER BY e.minute ASC, e.id ASC"
        );
        $stmt->execute([$match['id']]);
        $events = $stmt->fetchAll();
        foreach ($events as &$event) {
            $event['id'] = (int) $event['id'];
            $event['minute'] = (int) $event['minute'];
            $event['player_id'] = (int) $event['player_id'];
            $event['assist_player_id'] = $event['assist_player_id'] !== null ? (int) $event['assist_player_id'] : null;
            $event['team_id'] = $event['team_id'] !== null ? (int) $event['team_id'] : null;
        }
        unset($event);

        $stmt = $pdo->prepare(
            "SELECT r.rated_id, u.name, pp.avatar_color, ROUND(AVG(r.score),2) AS avg_score, COUNT(*) AS vote_count
             FROM ratings r JOIN users u ON u.id = r.rated_id
             LEFT JOIN player_profiles pp ON pp.user_id = u.id
             WHERE r.match_id = ? GROUP BY r.rated_id, u.name, pp.avatar_color
             ORDER BY avg_score DESC"
        );
        $stmt->execute([$match['id']]);
        $ratingsSummary = $stmt->fetchAll();

        $stmt = $pdo->prepare('SELECT rated_id, score, comment FROM ratings WHERE match_id = ? AND rater_id = ?');
        $stmt->execute([$match['id'], $user['id']]);
        $myRatings = $stmt->fetchAll();
        foreach ($myRatings as &$rating) {
            $rating['rated_id'] = (int) $rating['rated_id'];
            $rating['score'] = (int) $rating['score'];
        }
        unset($rating);

        $stmt = $pdo->prepare('SELECT COUNT(*) FROM match_events WHERE match_id = ? AND status = ?');
        $stmt->execute([$match['id'], 'pending']);
        $pendingEvents = (int) $stmt->fetchColumn();

        $stmt = $pdo->prepare('SELECT AVG(score) FROM ratings WHERE match_id = ?');
        $stmt->execute([$match['id']]);
        $matchRating = $stmt->fetchColumn();

        $tournament = null;
        if ($match['tournament_id']) {
            $stmt = $pdo->prepare('SELECT id, name, format, status FROM tournaments WHERE id = ?');
            $stmt->execute([$match['tournament_id']]);
            $tournament = $stmt->fetch() ?: null;
        }

        $myRegistration = null;
        foreach ($participants as $participant) {
            if ((int) $participant['id'] === (int) $user['id']) {
                $myRegistration = $participant;
                break;
            }
        }

        $balanceMeta = null;
        if (!empty($match['balance_meta'])) {
            $balanceMeta = json_decode((string) $match['balance_meta'], true);
        }

        return [
            'match' => self::formatMatch($match),
            'participants' => $participants,
            'teams' => MatchService::teams((int) $match['id']),
            'events' => $events,
            'ratings_summary' => $ratingsSummary,
            'my_ratings' => $myRatings,
            'match_rating' => $matchRating !== null ? round((float) $matchRating, 2) : null,
            'qr_codes' => QrService::metadata((int) $match['id']),
            'permissions' => MatchService::permissions($match, $user),
            'my_registration' => $myRegistration,
            'pending_events' => $pendingEvents,
            'tournament' => $tournament,
            'balance_meta' => $balanceMeta,
            'counts' => [
                'confirmed' => count(array_filter($participants, static fn (array $p): bool => $p['status'] === 'confirmed')),
                'waitlist' => count(array_filter($participants, static fn (array $p): bool => $p['status'] === 'waitlist')),
                'checked_in' => count(array_filter($participants, static fn (array $p): bool => $p['checked_in'])),
            ],
        ];
    }

    public static function referees(): array
    {
        Auth::require();
        $stmt = Database::pdo()->query(
            "SELECT id, name FROM users
             WHERE role IN ('referee','admin') AND is_active = 1
             ORDER BY role = 'referee' DESC, name"
        );
        $items = $stmt->fetchAll();
        foreach ($items as &$item) {
            $item['id'] = (int) $item['id'];
        }
        unset($item);
        return ['items' => $items];
    }

    public static function create(): array
    {
        $user = Auth::require();
        $data = Request::json();
        $input = Validator::validate($data, [
            'title' => 'required|string|min:4|max:120',
            'description' => 'nullable|string|max:2000',
            'match_date' => 'required|datetime',
            'location' => 'required|string|min:3|max:150',
            'max_players' => 'nullable|int|min:2|max:40',
            'team_size' => 'nullable|int|min:1|max:20',
            'referee_id' => 'nullable|int|min:1',
            'registration_closes_at' => 'nullable|datetime',
        ]);
        $maxPlayers = $input['max_players'] ?? 14;
        $teamSize = $input['team_size'] ?? 7;
        if ($teamSize * 2 > $maxPlayers) {
            throw new ApiException(422, 'VALIDATION_ERROR', 'La capacidad debe permitir al menos dos equipos completos.', ['team_size' => 'Ajusta el tamaño de equipo o la capacidad.']);
        }
        if (strtotime($input['match_date']) < time() - 300 && $user['role'] !== 'admin') {
            throw new ApiException(422, 'DATE_IN_PAST', 'La fecha del partido debe ser futura.', ['match_date' => 'Selecciona una fecha futura.']);
        }
        if (!empty($input['registration_closes_at']) && strtotime($input['registration_closes_at']) > strtotime($input['match_date'])) {
            throw new ApiException(422, 'VALIDATION_ERROR', 'El cierre de inscripción no puede ser posterior al partido.', ['registration_closes_at' => 'Debe ser antes del partido.']);
        }
        $refereeId = $input['referee_id'] ?? null;
        if ($refereeId) {
            $stmt = Database::pdo()->prepare("SELECT id FROM users WHERE id = ? AND role IN ('referee','admin') AND is_active = 1");
            $stmt->execute([$refereeId]);
            if (!$stmt->fetchColumn()) {
                throw new ApiException(422, 'INVALID_REFEREE', 'El árbitro seleccionado no existe o no tiene ese rol.');
            }
        }

        $stmt = Database::pdo()->prepare(
            "INSERT INTO matches (title, description, match_date, location, max_players, team_size, status,
                                  organizer_id, referee_id, registration_closes_at)
             VALUES (?, ?, ?, ?, ?, ?, 'scheduled', ?, ?, ?)"
        );
        $stmt->execute([
            $input['title'],
            $input['description'] ?: null,
            $input['match_date'],
            $input['location'],
            $maxPlayers,
            $teamSize,
            $user['id'],
            $refereeId,
            $input['registration_closes_at'] ?: null,
        ]);
        $matchId = (int) Database::pdo()->lastInsertId();
        Audit::log('match.created', 'match', $matchId);
        return self::show(['id' => (string) $matchId]);
    }

    public static function update(array $params): array
    {
        $user = Auth::require();
        $match = MatchService::find((int) $params['id']);
        if (!MatchService::canManage($match, $user)) {
            throw new ApiException(403, 'FORBIDDEN', 'No puedes editar este partido.');
        }
        if ($match['status'] === 'cancelled' || ($match['status'] === 'finished' && $user['role'] !== 'admin')) {
            throw new ApiException(409, 'MATCH_LOCKED', 'Este partido ya no se puede editar.');
        }
        $data = Request::json();
        $allowedRules = [
            'title' => 'required|string|min:4|max:120',
            'description' => 'nullable|string|max:2000',
            'match_date' => 'required|datetime',
            'location' => 'required|string|min:3|max:150',
            'max_players' => 'required|int|min:2|max:40',
            'team_size' => 'required|int|min:1|max:20',
            'referee_id' => 'nullable|int|min:1',
            'registration_closes_at' => 'nullable|datetime',
        ];
        $fields = array_intersect_key($data, $allowedRules);
        if ($fields === []) {
            throw new ApiException(422, 'VALIDATION_ERROR', 'No hay campos para actualizar.');
        }
        $clean = Validator::validate($fields, array_intersect_key($allowedRules, $fields));

        $newMax = $clean['max_players'] ?? $match['max_players'];
        $newTeamSize = $clean['team_size'] ?? $match['team_size'];
        if ($newTeamSize * 2 > $newMax) {
            throw new ApiException(422, 'VALIDATION_ERROR', 'La capacidad no permite dos equipos completos.');
        }
        $stmt = Database::pdo()->prepare("SELECT COUNT(*) FROM match_registrations WHERE match_id = ? AND status = 'confirmed'");
        $stmt->execute([$match['id']]);
        if ((int) $stmt->fetchColumn() > $newMax) {
            throw new ApiException(422, 'CAPACITY_TOO_LOW', 'Hay más jugadores confirmados que la nueva capacidad.');
        }
        if (!empty($clean['registration_closes_at']) && !empty($clean['match_date']) && strtotime($clean['registration_closes_at']) > strtotime($clean['match_date'])) {
            throw new ApiException(422, 'VALIDATION_ERROR', 'El cierre de inscripción debe ser anterior al partido.');
        }
        if (isset($clean['referee_id']) && $clean['referee_id']) {
            $stmt = Database::pdo()->prepare("SELECT id FROM users WHERE id = ? AND role IN ('referee','admin') AND is_active = 1");
            $stmt->execute([$clean['referee_id']]);
            if (!$stmt->fetchColumn()) {
                throw new ApiException(422, 'INVALID_REFEREE', 'El árbitro seleccionado no es válido.');
            }
        }

        $sets = [];
        $values = [];
        foreach (array_keys($fields) as $field) {
            $sets[] = "$field = ?";
            $values[] = $clean[$field] === '' ? null : $clean[$field];
        }
        $values[] = $match['id'];
        Database::pdo()->prepare('UPDATE matches SET ' . implode(', ', $sets) . ' WHERE id = ?')->execute($values);
        Audit::log('match.updated', 'match', (int) $match['id']);
        return self::show(['id' => (string) $match['id']]);
    }

    public static function register(array $params): array
    {
        $user = Auth::require();
        $matchId = (int) $params['id'];
        $match = MatchService::find($matchId);
        if ($match['status'] !== 'scheduled') {
            throw new ApiException(409, 'REGISTRATION_CLOSED', 'Este partido ya no acepta inscripciones.');
        }
        if (strtotime($match['match_date']) < time()) {
            throw new ApiException(409, 'REGISTRATION_CLOSED', 'El partido ya comenzó o su fecha pasó.');
        }
        if (!empty($match['registration_closes_at']) && strtotime($match['registration_closes_at']) < time()) {
            throw new ApiException(409, 'REGISTRATION_CLOSED', 'El plazo de inscripción ya cerró.');
        }
        $data = Request::json();
        $position = $data['position'] ?? ($user['profile']['position'] ?? 'polivalente');
        if (!in_array($position, ['portero', 'defensa', 'mediocampista', 'delantero', 'polivalente'], true)) {
            $position = 'polivalente';
        }

        $pdo = Database::pdo();
        $pdo->beginTransaction();
        try {
            $stmt = $pdo->prepare('SELECT * FROM matches WHERE id = ? FOR UPDATE');
            $stmt->execute([$matchId]);
            $locked = $stmt->fetch();
            $stmt = $pdo->prepare('SELECT * FROM match_registrations WHERE match_id = ? AND user_id = ? FOR UPDATE');
            $stmt->execute([$matchId, $user['id']]);
            $existing = $stmt->fetch();

            if ($existing && $existing['status'] === 'confirmed') {
                $pdo->commit();
                return ['status' => 'confirmed', 'message' => 'Ya estás confirmado en este partido.'];
            }
            if ($existing && $existing['status'] === 'waitlist') {
                $pdo->commit();
                return ['status' => 'waitlist', 'message' => 'Ya estás en la lista de espera.'];
            }

            $stmt = $pdo->prepare("SELECT COUNT(*) FROM match_registrations WHERE match_id = ? AND status = 'confirmed'");
            $stmt->execute([$matchId]);
            $confirmed = (int) $stmt->fetchColumn();
            $status = $confirmed < (int) $locked['max_players'] ? 'confirmed' : 'waitlist';

            if ($existing) {
                $stmt = $pdo->prepare(
                    "UPDATE match_registrations SET status = ?, preferred_position = ?, registered_at = ?, cancelled_at = NULL
                     WHERE id = ?"
                );
                $stmt->execute([$status, $position, now_sql(), $existing['id']]);
            } else {
                $stmt = $pdo->prepare(
                    "INSERT INTO match_registrations (match_id, user_id, status, preferred_position, registered_at)
                     VALUES (?, ?, ?, ?, ?)"
                );
                $stmt->execute([$matchId, $user['id'], $status, $position, now_sql()]);
            }
            $pdo->commit();
        } catch (\Throwable $e) {
            $pdo->rollBack();
            throw $e;
        }

        Audit::log('match.registered', 'match', $matchId, ['status' => $status]);
        return [
            'status' => $status,
            'message' => $status === 'confirmed'
                ? 'Inscripción confirmada. ¡Nos vemos en la cancha!'
                : 'El partido está completo. Quedaste en lista de espera.',
        ];
    }

    public static function unregister(array $params): array
    {
        $user = Auth::require();
        $matchId = (int) $params['id'];
        $match = MatchService::find($matchId);
        if (!in_array($match['status'], ['scheduled', 'in_progress'], true)) {
            throw new ApiException(409, 'MATCH_LOCKED', 'No puedes cancelar tu inscripción en este partido.');
        }
        $pdo = Database::pdo();
        $pdo->beginTransaction();
        try {
            $stmt = $pdo->prepare('SELECT * FROM match_registrations WHERE match_id = ? AND user_id = ? FOR UPDATE');
            $stmt->execute([$matchId, $user['id']]);
            $registration = $stmt->fetch();
            if (!$registration || $registration['status'] === 'cancelled') {
                throw new ApiException(404, 'NOT_REGISTERED', 'No estás inscrito en este partido.');
            }
            $pdo->prepare("UPDATE match_registrations SET status = 'cancelled', cancelled_at = ? WHERE id = ?")
                ->execute([now_sql(), $registration['id']]);
            $pdo->prepare('DELETE FROM match_team_members WHERE match_id = ? AND user_id = ?')
                ->execute([$matchId, $user['id']]);

            $promoted = null;
            if ($registration['status'] === 'confirmed') {
                $stmt = $pdo->prepare(
                    "SELECT user_id FROM match_registrations
                     WHERE match_id = ? AND status = 'waitlist'
                     ORDER BY registered_at ASC LIMIT 1 FOR UPDATE"
                );
                $stmt->execute([$matchId]);
                $promoted = $stmt->fetchColumn();
                if ($promoted) {
                    $pdo->prepare("UPDATE match_registrations SET status = 'confirmed' WHERE match_id = ? AND user_id = ?")
                        ->execute([$matchId, $promoted]);
                }
            }
            $pdo->commit();
        } catch (\Throwable $e) {
            $pdo->rollBack();
            throw $e;
        }
        Audit::log('match.unregistered', 'match', $matchId);
        return [
            'message' => 'Tu inscripción fue cancelada.',
            'promoted' => $promoted ? (int) $promoted : null,
        ];
    }

    public static function attendance(array $params): array
    {
        $user = Auth::require();
        $matchId = (int) $params['id'];
        $match = MatchService::find($matchId);
        if (!in_array($match['status'], ['scheduled', 'in_progress'], true)) {
            throw new ApiException(409, 'MATCH_LOCKED', 'La asistencia ya no se puede modificar.');
        }
        $data = Request::json();
        $targetId = isset($data['user_id']) ? (int) $data['user_id'] : (int) $user['id'];
        if ($targetId !== (int) $user['id'] && !MatchService::canManage($match, $user)) {
            throw new ApiException(403, 'FORBIDDEN', 'Solo el organizador o árbitro pueden marcar la asistencia de otro jugador.');
        }
        $checked = array_key_exists('checked_in', $data) ? (bool) $data['checked_in'] : true;
        $pdo = Database::pdo();
        $stmt = $pdo->prepare(
            "SELECT checked_in FROM match_registrations
             WHERE match_id = ? AND user_id = ? AND status = 'confirmed' LIMIT 1"
        );
        $stmt->execute([$matchId, $targetId]);
        $current = $stmt->fetchColumn();
        if ($current === false) {
            throw new ApiException(404, 'NOT_CONFIRMED', 'El jugador no está confirmado en este partido.');
        }
        if ((bool) $current !== $checked) {
            $stmt = $pdo->prepare(
                "UPDATE match_registrations SET checked_in = ?, checked_in_at = ?
                 WHERE match_id = ? AND user_id = ? AND status = 'confirmed'"
            );
            $stmt->execute([$checked ? 1 : 0, $checked ? now_sql() : null, $matchId, $targetId]);
        }
        Audit::log('match.attendance', 'match', $matchId, ['user_id' => $targetId, 'checked_in' => $checked]);
        return ['message' => $checked ? 'Asistencia confirmada.' : 'Asistencia desmarcada.'];
    }

    public static function start(array $params): array
    {
        $user = Auth::require();
        $match = MatchService::find((int) $params['id']);
        if (!MatchService::canManage($match, $user)) {
            throw new ApiException(403, 'FORBIDDEN', 'No puedes iniciar este partido.');
        }
        if ($match['status'] !== 'scheduled') {
            throw new ApiException(409, 'INVALID_STATUS', 'El partido no está en estado programado.');
        }
        $stmt = Database::pdo()->prepare("SELECT COUNT(*) FROM match_registrations WHERE match_id = ? AND status = 'confirmed'");
        $stmt->execute([$match['id']]);
        if ((int) $stmt->fetchColumn() < 2) {
            throw new ApiException(422, 'NOT_ENOUGH_PLAYERS', 'Se necesitan al menos 2 jugadores confirmados para iniciar.');
        }
        Database::pdo()->prepare("UPDATE matches SET status = 'in_progress' WHERE id = ?")->execute([$match['id']]);
        Audit::log('match.started', 'match', (int) $match['id']);
        return ['message' => 'Partido iniciado. Ya puedes registrar eventos.'];
    }

    public static function finalize(array $params): array
    {
        $user = Auth::require();
        $match = MatchService::find((int) $params['id']);
        if (!MatchService::canManage($match, $user)) {
            throw new ApiException(403, 'FORBIDDEN', 'No puedes finalizar este partido.');
        }
        if ($match['status'] !== 'in_progress') {
            throw new ApiException(409, 'INVALID_STATUS', 'Primero debes iniciar el partido.');
        }
        $data = Request::json();
        $input = Validator::validate($data, [
            'home_score' => 'required|int|min:0|max:99',
            'away_score' => 'required|int|min:0|max:99',
            'penalty_home' => 'nullable|int|min:0|max:99',
            'penalty_away' => 'nullable|int|min:0|max:99',
        ]);
        $stmt = Database::pdo()->prepare("SELECT COUNT(*) FROM match_events WHERE match_id = ? AND status = 'pending'");
        $stmt->execute([$match['id']]);
        $pending = (int) $stmt->fetchColumn();
        if ($pending > 0) {
            throw new ApiException(409, 'PENDING_EVENTS', "Hay $pending evento(s) pendiente(s) de validación. Valídalos o recházalos antes de finalizar.");
        }

        $pdo = Database::pdo();
        $pdo->beginTransaction();
        try {
            $stmt = $pdo->prepare(
                "UPDATE matches SET status = 'finished', home_score = ?, away_score = ?, finished_at = ? WHERE id = ?"
            );
            $stmt->execute([$input['home_score'], $input['away_score'], now_sql(), $match['id']]);
            TournamentService::onMatchFinalized(
                (int) $match['id'],
                (int) $input['home_score'],
                (int) $input['away_score'],
                isset($input['penalty_home']) ? (int) $input['penalty_home'] : null,
                isset($input['penalty_away']) ? (int) $input['penalty_away'] : null
            );
            $pdo->commit();
        } catch (\Throwable $e) {
            $pdo->rollBack();
            throw $e;
        }
        Audit::log('match.finished', 'match', (int) $match['id'], [
            'home_score' => (int) $input['home_score'],
            'away_score' => (int) $input['away_score'],
        ]);
        return self::show(['id' => (string) $match['id']]);
    }

    public static function cancel(array $params): array
    {
        $user = Auth::require();
        $match = MatchService::find((int) $params['id']);
        if (!MatchService::canManage($match, $user)) {
            throw new ApiException(403, 'FORBIDDEN', 'No puedes cancelar este partido.');
        }
        if (!in_array($match['status'], ['scheduled', 'in_progress'], true)) {
            throw new ApiException(409, 'INVALID_STATUS', 'Este partido ya no se puede cancelar.');
        }
        $data = Request::json();
        $reason = isset($data['reason']) ? mb_substr(trim((string) $data['reason']), 0, 255) : null;
        $pdo = Database::pdo();
        $pdo->beginTransaction();
        try {
            $pdo->prepare("UPDATE matches SET status = 'cancelled', cancelled_reason = ? WHERE id = ?")
                ->execute([$reason, $match['id']]);
            TournamentService::onMatchCancelled((int) $match['id']);
            $pdo->commit();
        } catch (\Throwable $e) {
            $pdo->rollBack();
            throw $e;
        }
        Audit::log('match.cancelled', 'match', (int) $match['id'], ['reason' => $reason]);
        return ['message' => 'Partido cancelado.'];
    }

    public static function balancePreview(array $params): array
    {
        $user = Auth::require();
        $match = MatchService::find((int) $params['id']);
        if (!MatchService::canManage($match, $user)) {
            throw new ApiException(403, 'FORBIDDEN', 'No puedes calcular equipos de este partido.');
        }
        if ($match['status'] !== 'scheduled') {
            throw new ApiException(409, 'BALANCE_LOCKED', 'Solo puedes balancear equipos antes de iniciar el partido.');
        }
        $teamCount = Request::intQuery('team_count', 2, 2, 4);
        $strategy = (string) Request::query('strategy', 'balanced');
        return BalanceService::preview((int) $match['id'], $teamCount, $strategy);
    }

    public static function balanceApply(array $params): array
    {
        $user = Auth::require();
        $match = MatchService::find((int) $params['id']);
        if (!MatchService::canManage($match, $user)) {
            throw new ApiException(403, 'FORBIDDEN', 'No puedes formar equipos en este partido.');
        }
        if ($match['status'] !== 'scheduled') {
            throw new ApiException(409, 'BALANCE_LOCKED', 'Solo puedes formar equipos antes de iniciar el partido.');
        }
        $data = Request::json();
        $teamCount = isset($data['team_count']) ? (int) $data['team_count'] : 2;
        $strategy = (string) ($data['strategy'] ?? 'balanced');
        $preview = BalanceService::preview((int) $match['id'], $teamCount, $strategy);
        $teams = MatchService::persistTeams((int) $match['id'], $preview);
        Audit::log('match.balanced', 'match', (int) $match['id'], ['team_count' => $teamCount, 'strategy' => $strategy, 'spread' => $preview['spread']]);
        return ['teams' => $teams, 'preview' => $preview, 'message' => 'Equipos creados correctamente.'];
    }

    public static function manualTeams(array $params): array
    {
        $user = Auth::require();
        $match = MatchService::find((int) $params['id']);
        if (!MatchService::canManage($match, $user)) {
            throw new ApiException(403, 'FORBIDDEN', 'No puedes formar equipos en este partido.');
        }
        if ($match['status'] !== 'scheduled') {
            throw new ApiException(409, 'BALANCE_LOCKED', 'Solo puedes formar equipos antes de iniciar el partido.');
        }
        $data = Request::json();
        $teams = $data['teams'] ?? null;
        if (!is_array($teams) || count($teams) < 2 || count($teams) > 4) {
            throw new ApiException(422, 'VALIDATION_ERROR', 'Debes enviar entre 2 y 4 equipos.');
        }
        $participants = MatchService::participantIds((int) $match['id']);
        $seen = [];
        $clean = [];
        foreach ($teams as $index => $team) {
            $name = trim((string) ($team['name'] ?? ''));
            $color = (string) ($team['color'] ?? '#1FD18A');
            $ids = $team['user_ids'] ?? [];
            if (mb_strlen($name) < 2 || mb_strlen($name) > 40) {
                throw new ApiException(422, 'VALIDATION_ERROR', 'Cada equipo necesita un nombre de 2 a 40 caracteres.');
            }
            if (!preg_match('/^#[0-9a-fA-F]{6}$/', $color)) {
                $color = '#1FD18A';
            }
            if (!is_array($ids) || $ids === []) {
                throw new ApiException(422, 'VALIDATION_ERROR', 'Cada equipo debe tener al menos un jugador.');
            }
            $cleanIds = [];
            foreach ($ids as $id) {
                $id = (int) $id;
                if (!in_array($id, $participants, true)) {
                    throw new ApiException(422, 'INVALID_PLAYER', 'Uno de los jugadores no está confirmado en el partido.');
                }
                if (isset($seen[$id])) {
                    throw new ApiException(422, 'DUPLICATE_PLAYER', 'Un jugador no puede estar en dos equipos.');
                }
                $seen[$id] = true;
                $cleanIds[] = $id;
            }
            $clean[] = ['name' => $name, 'color' => $color, 'user_ids' => $cleanIds];
        }
        $result = MatchService::persistManual((int) $match['id'], $clean);
        Audit::log('match.teams_manual', 'match', (int) $match['id'], ['team_count' => count($clean)]);
        return ['teams' => $result, 'message' => 'Equipos guardados manualmente.'];
    }

    public static function addEvent(array $params): array
    {
        $user = Auth::require();
        $match = MatchService::find((int) $params['id']);
        if (!MatchService::canManage($match, $user)) {
            throw new ApiException(403, 'FORBIDDEN', 'Solo el organizador, árbitro o administrador puede registrar eventos.');
        }
        if ($match['status'] !== 'in_progress') {
            throw new ApiException(409, 'MATCH_NOT_LIVE', 'Los eventos solo se registran con el partido en juego.');
        }
        $data = Request::json();
        $input = Validator::validate($data, [
            'player_id' => 'required|int|min:1',
            'team_id' => 'nullable|int|min:1',
            'assist_player_id' => 'nullable|int|min:1',
            'type' => 'required|in:goal,yellow_card,red_card,own_goal',
            'minute' => 'required|int|min:0|max:130',
            'notes' => 'nullable|string|max:255',
        ]);
        if (!MatchService::isParticipant((int) $match['id'], (int) $input['player_id'])) {
            throw new ApiException(422, 'INVALID_PLAYER', 'El jugador debe estar confirmado en este partido.');
        }
        if (!empty($input['assist_player_id'])) {
            if ($input['type'] !== 'goal') {
                throw new ApiException(422, 'INVALID_ASSIST', 'Solo un gol puede tener asistencia.');
            }
            if ((int) $input['assist_player_id'] === (int) $input['player_id']) {
                throw new ApiException(422, 'INVALID_ASSIST', 'Un jugador no puede asistirse a sí mismo.');
            }
            if (!MatchService::isParticipant((int) $match['id'], (int) $input['assist_player_id'])) {
                throw new ApiException(422, 'INVALID_ASSIST', 'El asistente debe estar confirmado en el partido.');
            }
        }
        if (!empty($input['team_id'])) {
            $stmt = Database::pdo()->prepare('SELECT 1 FROM match_team_members WHERE team_id = ? AND user_id = ? AND match_id = ?');
            $stmt->execute([$input['team_id'], $input['player_id'], $match['id']]);
            if (!$stmt->fetchColumn()) {
                throw new ApiException(422, 'INVALID_TEAM', 'El jugador no pertenece a ese equipo.');
            }
            if (!empty($input['assist_player_id'])) {
                $stmt->execute([$input['team_id'], $input['assist_player_id'], $match['id']]);
                if (!$stmt->fetchColumn()) {
                    throw new ApiException(422, 'INVALID_TEAM', 'El asistente no pertenece al mismo equipo.');
                }
            }
        }

        $canValidate = MatchService::canValidate($match, $user);
        $autoValidate = !empty($data['auto_validate']) && $canValidate;
        $status = $autoValidate ? 'validated' : 'pending';
        $stmt = Database::pdo()->prepare(
            'INSERT INTO match_events (match_id, team_id, player_id, assist_player_id, type, minute, status, notes,
                                       created_by, validated_by, validated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        );
        $stmt->execute([
            $match['id'],
            $input['team_id'] ?: null,
            $input['player_id'],
            $input['assist_player_id'] ?: null,
            $input['type'],
            $input['minute'],
            $status,
            $input['notes'] ?: null,
            $user['id'],
            $autoValidate ? $user['id'] : null,
            $autoValidate ? now_sql() : null,
        ]);
        $eventId = (int) Database::pdo()->lastInsertId();
        Audit::log('match.event_added', 'match_event', $eventId, ['match_id' => (int) $match['id'], 'type' => $input['type'], 'status' => $status]);
        return self::show(['id' => (string) $match['id']]);
    }

    public static function validateEvent(array $params): array
    {
        $user = Auth::require();
        $pdo = Database::pdo();
        $stmt = $pdo->prepare('SELECT e.*, m.referee_id, m.organizer_id, m.status AS match_status FROM match_events e JOIN matches m ON m.id = e.match_id WHERE e.id = ?');
        $stmt->execute([(int) $params['eventId']]);
        $event = $stmt->fetch();
        if (!$event) {
            throw new ApiException(404, 'EVENT_NOT_FOUND', 'El evento no existe.');
        }
        $match = MatchService::find((int) $event['match_id']);
        if (!MatchService::canValidate($match, $user)) {
            throw new ApiException(403, 'FORBIDDEN', 'Solo el árbitro asignado o un administrador pueden validar eventos.');
        }
        if ($event['match_status'] !== 'in_progress') {
            throw new ApiException(409, 'MATCH_NOT_LIVE', 'Solo se validan eventos con el partido en juego.');
        }
        if ($event['status'] !== 'pending') {
            throw new ApiException(409, 'EVENT_ALREADY_REVIEWED', 'Este evento ya fue validado o rechazado.');
        }
        $data = Request::json();
        $status = (string) ($data['status'] ?? 'validated');
        if (!in_array($status, ['validated', 'rejected'], true)) {
            throw new ApiException(422, 'VALIDATION_ERROR', 'Estado de evento no válido.');
        }
        $pdo->prepare('UPDATE match_events SET status = ?, validated_by = ?, validated_at = ? WHERE id = ?')
            ->execute([$status, $user['id'], now_sql(), $event['id']]);
        Audit::log('match.event_' . $status, 'match_event', (int) $event['id'], ['match_id' => (int) $event['match_id']]);
        return ['message' => $status === 'validated' ? 'Evento validado y sumado a las estadísticas.' : 'Evento rechazado.'];
    }

    public static function deleteEvent(array $params): array
    {
        $user = Auth::require();
        $pdo = Database::pdo();
        $stmt = $pdo->prepare('SELECT * FROM match_events WHERE id = ?');
        $stmt->execute([(int) $params['eventId']]);
        $event = $stmt->fetch();
        if (!$event) {
            throw new ApiException(404, 'EVENT_NOT_FOUND', 'El evento no existe.');
        }
        $match = MatchService::find((int) $event['match_id']);
        if (!MatchService::canManage($match, $user) && (int) $event['created_by'] !== (int) $user['id']) {
            throw new ApiException(403, 'FORBIDDEN', 'No puedes eliminar este evento.');
        }
        if ($event['status'] !== 'pending') {
            throw new ApiException(409, 'EVENT_LOCKED', 'Solo se pueden eliminar eventos pendientes. Los validados son inmutables.');
        }
        $pdo->prepare('DELETE FROM match_events WHERE id = ?')->execute([$event['id']]);
        Audit::log('match.event_deleted', 'match_event', (int) $event['id'], ['match_id' => (int) $event['match_id']]);
        return ['message' => 'Evento pendiente eliminado.'];
    }

    private static function formatMatch(array $match): array
    {
        foreach (['id', 'organizer_id', 'referee_id', 'tournament_id', 'max_players', 'team_size',
                  'home_score', 'away_score', 'confirmed_count', 'waitlist_count', 'checked_in_count', 'teams_count'] as $field) {
            if (array_key_exists($field, $match)) {
                $match[$field] = $match[$field] !== null ? (int) $match[$field] : null;
            }
        }
        if (isset($match['balance_meta']) && is_string($match['balance_meta'])) {
            $match['balance_meta'] = json_decode($match['balance_meta'], true);
        }
        return $match;
    }
}
