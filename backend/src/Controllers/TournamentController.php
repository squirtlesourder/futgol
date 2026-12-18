<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Core\ApiException;
use App\Core\Audit;
use App\Core\Auth;
use App\Core\Database;
use App\Core\Request;
use App\Core\Validator;
use App\Services\TournamentService;

final class TournamentController
{
    public static function index(): array
    {
        $user = Auth::require();
        $pdo = Database::pdo();
        $status = (string) Request::query('status', '');
        $where = ['1=1'];
        $params = [];
        if ($status !== '' && in_array($status, ['draft', 'open', 'in_progress', 'finished', 'cancelled'], true)) {
            $where[] = 't.status = ?';
            $params[] = $status;
        }
        $whereSql = implode(' AND ', $where);
        $stmt = $pdo->prepare(
            "SELECT t.*, u.name AS creator_name, ct.name AS champion_name, ct.color AS champion_color,
                    (SELECT COUNT(*) FROM tournament_teams tt WHERE tt.tournament_id = t.id) AS team_count,
                    (SELECT COUNT(*) FROM tournament_matches tm WHERE tm.tournament_id = t.id) AS fixture_count
             FROM tournaments t
             JOIN users u ON u.id = t.created_by
             LEFT JOIN tournament_teams ct ON ct.id = t.champion_team_id
             WHERE $whereSql ORDER BY FIELD(t.status,'in_progress','open','draft','finished','cancelled'), t.start_date DESC"
        );
        $stmt->execute($params);
        $items = $stmt->fetchAll();
        foreach ($items as &$item) {
            $item['id'] = (int) $item['id'];
            $item['team_count'] = (int) $item['team_count'];
            $item['fixture_count'] = (int) $item['fixture_count'];
            $item['max_teams'] = (int) $item['max_teams'];
            $item['team_size'] = (int) $item['team_size'];
            $item['can_manage'] = $user['role'] === 'admin' || (int) $item['created_by'] === (int) $user['id'];
        }
        unset($item);
        return ['items' => $items];
    }

    public static function show(array $params): array
    {
        $user = Auth::require();
        $pdo = Database::pdo();
        $id = (int) $params['id'];
        $stmt = $pdo->prepare(
            "SELECT t.*, u.name AS creator_name, ct.name AS champion_name, ct.color AS champion_color
             FROM tournaments t JOIN users u ON u.id = t.created_by
             LEFT JOIN tournament_teams ct ON ct.id = t.champion_team_id
             WHERE t.id = ? LIMIT 1"
        );
        $stmt->execute([$id]);
        $tournament = $stmt->fetch();
        if (!$tournament) {
            throw new ApiException(404, 'TOURNAMENT_NOT_FOUND', 'El torneo no existe.');
        }
        foreach (['id', 'max_teams', 'team_size', 'points_win', 'points_draw', 'champion_team_id'] as $field) {
            $tournament[$field] = $tournament[$field] !== null ? (int) $tournament[$field] : null;
        }

        $stmt = $pdo->prepare(
            "SELECT tt.*, u.name AS captain_name,
                    (SELECT COUNT(*) FROM tournament_team_members m WHERE m.team_id = tt.id) AS member_count
             FROM tournament_teams tt JOIN users u ON u.id = tt.captain_id
             WHERE tt.tournament_id = ? ORDER BY tt.id"
        );
        $stmt->execute([$id]);
        $teams = $stmt->fetchAll();
        foreach ($teams as &$team) {
            $team['id'] = (int) $team['id'];
            $team['captain_id'] = (int) $team['captain_id'];
            $team['clan_id'] = $team['clan_id'] !== null ? (int) $team['clan_id'] : null;
            $team['member_count'] = (int) $team['member_count'];
            $stmt = $pdo->prepare(
                "SELECT u.id, u.name, pp.position, pp.avatar_color,
                        (ttm.user_id = tt.captain_id) AS is_captain
                 FROM tournament_team_members ttm
                 JOIN users u ON u.id = ttm.user_id
                 LEFT JOIN player_profiles pp ON pp.user_id = u.id
                 JOIN tournament_teams tt ON tt.id = ttm.team_id
                 WHERE ttm.team_id = ? ORDER BY is_captain DESC, u.name"
            );
            $stmt->execute([$team['id']]);
            $team['members'] = $stmt->fetchAll();
        }
        unset($team);

        $fixtures = TournamentService::fixtures($id);
        $standings = TournamentService::standings($id);
        $rounds = [];
        foreach ($fixtures as $fixture) {
            $rounds[$fixture['round_no']][] = $fixture;
        }

        return [
            'tournament' => $tournament,
            'teams' => $teams,
            'standings' => $standings,
            'fixtures' => $fixtures,
            'bracket' => $rounds,
            'round_count' => $rounds === [] ? 0 : max(array_keys($rounds)),
            'permissions' => [
                'can_manage' => $user['role'] === 'admin' || (int) $tournament['created_by'] === (int) $user['id'],
                'can_generate' => in_array($tournament['status'], ['draft', 'open'], true)
                    && count($fixtures) === 0 && count($teams) >= 2
                    && ($user['role'] === 'admin' || (int) $tournament['created_by'] === (int) $user['id']),
            ],
        ];
    }

    public static function create(): array
    {
        $user = Auth::require();
        $data = Request::json();
        $input = Validator::validate($data, [
            'name' => 'required|string|min:4|max:120',
            'description' => 'nullable|string|max:2000',
            'format' => 'required|in:league,knockout',
            'max_teams' => 'nullable|int|min:2|max:32',
            'team_size' => 'nullable|int|min:1|max:20',
            'start_date' => 'nullable|date',
            'end_date' => 'nullable|date',
            'location' => 'nullable|string|max:150',
            'rules' => 'nullable|string|max:3000',
            'points_win' => 'nullable|int|min:0|max:9',
            'points_draw' => 'nullable|int|min:0|max:9',
        ]);
        if (!empty($input['end_date']) && !empty($input['start_date']) && $input['end_date'] < $input['start_date']) {
            throw new ApiException(422, 'VALIDATION_ERROR', 'La fecha de término no puede ser anterior al inicio.', ['end_date' => 'Debe ser posterior al inicio.']);
        }
        $maxTeams = $input['max_teams'] ?? 8;
        $teamSize = $input['team_size'] ?? 7;
        if ($teamSize * 2 > 40) {
            throw new ApiException(422, 'VALIDATION_ERROR', 'El tamaño de equipo es demasiado grande.');
        }
        $stmt = Database::pdo()->prepare(
            "INSERT INTO tournaments (name, description, format, status, max_teams, team_size, points_win, points_draw,
                                      start_date, end_date, location, rules, created_by)
             VALUES (?, ?, ?, 'draft', ?, ?, ?, ?, ?, ?, ?, ?, ?)"
        );
        $stmt->execute([
            $input['name'],
            $input['description'] ?: null,
            $input['format'],
            $maxTeams,
            $teamSize,
            $input['points_win'] ?? 3,
            $input['points_draw'] ?? 1,
            $input['start_date'] ?: null,
            $input['end_date'] ?: null,
            $input['location'] ?: null,
            $input['rules'] ?: null,
            $user['id'],
        ]);
        $id = (int) Database::pdo()->lastInsertId();
        Audit::log('tournament.created', 'tournament', $id);
        return self::show(['id' => (string) $id]);
    }

    public static function update(array $params): array
    {
        $user = Auth::require();
        $id = (int) $params['id'];
        $pdo = Database::pdo();
        $stmt = $pdo->prepare('SELECT * FROM tournaments WHERE id = ?');
        $stmt->execute([$id]);
        $tournament = $stmt->fetch();
        if (!$tournament) {
            throw new ApiException(404, 'TOURNAMENT_NOT_FOUND', 'El torneo no existe.');
        }
        if ($user['role'] !== 'admin' && (int) $tournament['created_by'] !== (int) $user['id']) {
            throw new ApiException(403, 'FORBIDDEN', 'No puedes administrar este torneo.');
        }
        if ($tournament['status'] === 'finished') {
            throw new ApiException(409, 'TOURNAMENT_FINISHED', 'Un torneo finalizado no se puede editar.');
        }
        $data = Request::json();
        $rules = [
            'name' => 'required|string|min:4|max:120',
            'description' => 'nullable|string|max:2000',
            'format' => 'required|in:league,knockout',
            'max_teams' => 'required|int|min:2|max:32',
            'team_size' => 'required|int|min:1|max:20',
            'start_date' => 'nullable|date',
            'end_date' => 'nullable|date',
            'location' => 'nullable|string|max:150',
            'rules' => 'nullable|string|max:3000',
            'points_win' => 'nullable|int|min:0|max:9',
            'points_draw' => 'nullable|int|min:0|max:9',
            'status' => 'nullable|in:draft,open,cancelled',
        ];
        $fields = array_intersect_key($data, $rules);
        if ($fields === []) {
            throw new ApiException(422, 'VALIDATION_ERROR', 'No hay campos para actualizar.');
        }
        $clean = Validator::validate($fields, array_intersect_key($rules, $fields));
        if (isset($clean['format']) && $clean['format'] !== $tournament['format']) {
            $stmt = $pdo->prepare('SELECT COUNT(*) FROM tournament_matches WHERE tournament_id = ?');
            $stmt->execute([$id]);
            if ((int) $stmt->fetchColumn() > 0) {
                throw new ApiException(409, 'FORMAT_LOCKED', 'No puedes cambiar el formato después de generar el fixture.');
            }
        }
        $sets = [];
        $values = [];
        foreach (array_keys($fields) as $field) {
            $sets[] = "$field = ?";
            $values[] = $clean[$field] === '' ? null : $clean[$field];
        }
        $values[] = $id;
        $pdo->prepare('UPDATE tournaments SET ' . implode(', ', $sets) . ' WHERE id = ?')->execute($values);
        Audit::log('tournament.updated', 'tournament', $id);
        return self::show(['id' => (string) $id]);
    }

    public static function addTeam(array $params): array
    {
        $user = Auth::require();
        $id = (int) $params['id'];
        $pdo = Database::pdo();
        $stmt = $pdo->prepare('SELECT * FROM tournaments WHERE id = ?');
        $stmt->execute([$id]);
        $tournament = $stmt->fetch();
        if (!$tournament) {
            throw new ApiException(404, 'TOURNAMENT_NOT_FOUND', 'El torneo no existe.');
        }
        if ($user['role'] !== 'admin' && (int) $tournament['created_by'] !== (int) $user['id']) {
            throw new ApiException(403, 'FORBIDDEN', 'No puedes administrar este torneo.');
        }
        if (!in_array($tournament['status'], ['draft', 'open'], true)) {
            throw new ApiException(409, 'TOURNAMENT_LOCKED', 'Solo puedes agregar equipos antes de generar el fixture.');
        }
        $data = Request::json();
        $input = Validator::validate($data, [
            'name' => 'required|string|min:2|max:80',
            'clan_id' => 'nullable|int|min:1',
            'captain_id' => 'nullable|int|min:1',
            'color' => 'nullable|string|max:7',
            'member_ids' => 'nullable|array',
        ]);
        $stmt = $pdo->prepare('SELECT COUNT(*) FROM tournament_teams WHERE tournament_id = ?');
        $stmt->execute([$id]);
        if ((int) $stmt->fetchColumn() >= (int) $tournament['max_teams']) {
            throw new ApiException(422, 'TOURNAMENT_FULL', 'El torneo alcanzó el máximo de equipos.');
        }
        $captainId = $input['captain_id'] ?? (int) $user['id'];
        $memberIds = is_array($input['member_ids'] ?? null) ? array_map('intval', $input['member_ids']) : [];
        $memberIds = array_values(array_unique(array_merge([$captainId], $memberIds)));
        self::assertUsersAvailable($id, $memberIds);
        if ($input['clan_id'] ?? null) {
            $stmt = $pdo->prepare('SELECT id FROM clans WHERE id = ?');
            $stmt->execute([$input['clan_id']]);
            if (!$stmt->fetchColumn()) {
                throw new ApiException(422, 'INVALID_CLAN', 'El clan indicado no existe.');
            }
        }
        $color = $input['color'] ?? '#1FD18A';
        if (!preg_match('/^#[0-9a-fA-F]{6}$/', $color)) {
            $color = '#1FD18A';
        }

        $pdo->beginTransaction();
        try {
            $stmt = $pdo->prepare(
                'INSERT INTO tournament_teams (tournament_id, name, clan_id, captain_id, color) VALUES (?, ?, ?, ?, ?)'
            );
            $stmt->execute([$id, $input['name'], $input['clan_id'] ?: null, $captainId, $color]);
            $teamId = (int) $pdo->lastInsertId();
            $stmt = $pdo->prepare('INSERT INTO tournament_team_members (team_id, user_id) VALUES (?, ?)');
            foreach ($memberIds as $memberId) {
                $stmt->execute([$teamId, $memberId]);
            }
            $pdo->commit();
        } catch (\Throwable $e) {
            $pdo->rollBack();
            throw $e;
        }
        Audit::log('tournament.team_added', 'tournament', $id, ['team_id' => $teamId]);
        return self::show(['id' => (string) $id]);
    }

    public static function addMembers(array $params): array
    {
        $user = Auth::require();
        $id = (int) $params['id'];
        $teamId = (int) $params['teamId'];
        $pdo = Database::pdo();
        self::requireManage($id, $user);
        $stmt = $pdo->prepare('SELECT * FROM tournament_teams WHERE id = ? AND tournament_id = ?');
        $stmt->execute([$teamId, $id]);
        if (!$stmt->fetch()) {
            throw new ApiException(404, 'TEAM_NOT_FOUND', 'El equipo no pertenece al torneo.');
        }
        $data = Request::json();
        $ids = $data['user_ids'] ?? [];
        if (!is_array($ids) || $ids === []) {
            throw new ApiException(422, 'VALIDATION_ERROR', 'Selecciona al menos un jugador.');
        }
        $ids = array_values(array_unique(array_map('intval', $ids)));
        self::assertUsersAvailable($id, $ids);
        $stmt = $pdo->prepare('INSERT IGNORE INTO tournament_team_members (team_id, user_id) VALUES (?, ?)');
        foreach ($ids as $memberId) {
            $stmt->execute([$teamId, $memberId]);
        }
        Audit::log('tournament.members_added', 'tournament', $id, ['team_id' => $teamId, 'count' => count($ids)]);
        return self::show(['id' => (string) $id]);
    }

    public static function removeMember(array $params): array
    {
        $user = Auth::require();
        $id = (int) $params['id'];
        $teamId = (int) $params['teamId'];
        $userId = (int) $params['userId'];
        self::requireManage($id, $user);
        $pdo = Database::pdo();
        $stmt = $pdo->prepare('SELECT * FROM tournament_teams WHERE id = ? AND tournament_id = ?');
        $stmt->execute([$teamId, $id]);
        $team = $stmt->fetch();
        if (!$team) {
            throw new ApiException(404, 'TEAM_NOT_FOUND', 'El equipo no pertenece al torneo.');
        }
        if ((int) $team['captain_id'] === $userId) {
            throw new ApiException(409, 'CAPTAIN_LOCKED', 'No puedes quitar al capitán del equipo.');
        }
        $pdo->prepare('DELETE FROM tournament_team_members WHERE team_id = ? AND user_id = ?')->execute([$teamId, $userId]);
        Audit::log('tournament.member_removed', 'tournament', $id, ['team_id' => $teamId, 'user_id' => $userId]);
        return self::show(['id' => (string) $id]);
    }

    public static function deleteTeam(array $params): array
    {
        $user = Auth::require();
        $id = (int) $params['id'];
        $teamId = (int) $params['teamId'];
        self::requireManage($id, $user);
        $pdo = Database::pdo();
        $stmt = $pdo->prepare('SELECT COUNT(*) FROM tournament_matches WHERE tournament_id = ?');
        $stmt->execute([$id]);
        if ((int) $stmt->fetchColumn() > 0) {
            throw new ApiException(409, 'FIXTURE_EXISTS', 'No puedes eliminar equipos después de generar el fixture.');
        }
        $pdo->prepare('DELETE FROM tournament_teams WHERE id = ? AND tournament_id = ?')->execute([$teamId, $id]);
        Audit::log('tournament.team_deleted', 'tournament', $id, ['team_id' => $teamId]);
        return self::show(['id' => (string) $id]);
    }

    public static function generate(array $params): array
    {
        $user = Auth::require();
        $id = (int) $params['id'];
        self::requireManage($id, $user);
        $fixtures = TournamentService::generate($id);
        Audit::log('tournament.fixture_generated', 'tournament', $id, ['fixtures' => count($fixtures)]);
        return self::show(['id' => (string) $id]);
    }

    private static function requireManage(int $id, array $user): void
    {
        $stmt = Database::pdo()->prepare('SELECT * FROM tournaments WHERE id = ?');
        $stmt->execute([$id]);
        $tournament = $stmt->fetch();
        if (!$tournament) {
            throw new ApiException(404, 'TOURNAMENT_NOT_FOUND', 'El torneo no existe.');
        }
        if ($user['role'] !== 'admin' && (int) $tournament['created_by'] !== (int) $user['id']) {
            throw new ApiException(403, 'FORBIDDEN', 'No puedes administrar este torneo.');
        }
        if (!in_array($tournament['status'], ['draft', 'open'], true)) {
            throw new ApiException(409, 'TOURNAMENT_LOCKED', 'El torneo ya está en juego o finalizado.');
        }
    }

    private static function assertUsersAvailable(int $tournamentId, array $userIds): void
    {
        if ($userIds === []) {
            return;
        }
        $placeholders = implode(',', array_fill(0, count($userIds), '?'));
        $stmt = Database::pdo()->prepare(
            "SELECT COUNT(*) FROM users WHERE id IN ($placeholders) AND is_active = 1"
        );
        $stmt->execute($userIds);
        if ((int) $stmt->fetchColumn() !== count($userIds)) {
            throw new ApiException(422, 'INVALID_USER', 'Uno de los jugadores no existe o está inactivo.');
        }
        $stmt = Database::pdo()->prepare(
            "SELECT u.name FROM tournament_team_members m
             JOIN tournament_teams t ON t.id = m.team_id
             JOIN users u ON u.id = m.user_id
             WHERE t.tournament_id = ? AND m.user_id IN ($placeholders) LIMIT 1"
        );
        $stmt->execute(array_merge([$tournamentId], $userIds));
        $name = $stmt->fetchColumn();
        if ($name) {
            throw new ApiException(422, 'PLAYER_ALREADY_IN_TOURNAMENT', "$name ya pertenece a otro equipo de este torneo.");
        }
    }
}
