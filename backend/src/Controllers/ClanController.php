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

final class ClanController
{
    public static function index(): array
    {
        $user = Auth::require();
        $pdo = Database::pdo();
        $search = trim((string) Request::query('search', ''));
        $where = ['1=1'];
        $params = [];
        if ($search !== '') {
            $where[] = '(c.name LIKE ? OR c.tag LIKE ?)';
            $like = '%' . $search . '%';
            $params[] = $like;
            $params[] = $like;
        }
        $whereSql = implode(' AND ', $where);
        $stmt = $pdo->prepare(
            "SELECT c.*, u.name AS creator_name,
                    (SELECT COUNT(*) FROM clan_members m WHERE m.clan_id = c.id AND m.status = 'active') AS member_count,
                    (SELECT COUNT(*) FROM clan_members m WHERE m.clan_id = c.id AND m.status = 'pending') AS pending_count,
                    mine.status AS my_status, mine.role AS my_role
             FROM clans c
             JOIN users u ON u.id = c.created_by
             LEFT JOIN clan_members mine ON mine.clan_id = c.id AND mine.user_id = ?
             WHERE $whereSql
             ORDER BY member_count DESC, c.name ASC"
        );
        $stmt->execute(array_merge([$user['id']], $params));
        return ['items' => $stmt->fetchAll()];
    }

    public static function show(array $params): array
    {
        $user = Auth::require();
        $pdo = Database::pdo();
        $id = (int) $params['id'];
        $stmt = $pdo->prepare(
            "SELECT c.*, u.name AS creator_name,
                    (SELECT COUNT(*) FROM clan_members m WHERE m.clan_id = c.id AND m.status = 'active') AS member_count
             FROM clans c JOIN users u ON u.id = c.created_by WHERE c.id = ?"
        );
        $stmt->execute([$id]);
        $clan = $stmt->fetch();
        if (!$clan) {
            throw new ApiException(404, 'CLAN_NOT_FOUND', 'El clan no existe.');
        }
        $stmt = $pdo->prepare('SELECT role, status FROM clan_members WHERE clan_id = ? AND user_id = ?');
        $stmt->execute([$id, $user['id']]);
        $mine = $stmt->fetch() ?: null;
        $isLeader = $mine && $mine['status'] === 'active' && $mine['role'] === 'leader';
        $isOfficer = $mine && $mine['status'] === 'active' && in_array($mine['role'], ['leader', 'officer'], true);

        $stmt = $pdo->prepare(
            "SELECT m.id, m.role, m.status, m.joined_at, u.id AS user_id, u.name,
                    pp.position, pp.avatar_color, COALESCE(s.avg_rating,0) AS avg_rating,
                    COALESCE(s.matches_played,0) AS matches_played
             FROM clan_members m
             JOIN users u ON u.id = m.user_id
             LEFT JOIN player_profiles pp ON pp.user_id = u.id
             LEFT JOIN v_player_stats s ON s.user_id = u.id
             WHERE m.clan_id = ? AND (m.status = 'active' OR ? = 1)
             ORDER BY FIELD(m.role,'leader','officer','member'), FIELD(m.status,'active','pending'), u.name"
        );
        $stmt->execute([$id, $isOfficer ? 1 : 0]);
        $members = $stmt->fetchAll();

        $stmt = $pdo->prepare(
            "SELECT p.id, p.content, p.created_at, u.id AS user_id, u.name, pp.avatar_color
             FROM clan_posts p JOIN users u ON u.id = p.user_id
             LEFT JOIN player_profiles pp ON pp.user_id = u.id
             WHERE p.clan_id = ? ORDER BY p.created_at DESC LIMIT 40"
        );
        $stmt->execute([$id]);
        $posts = $stmt->fetchAll();

        $stmt = $pdo->prepare(
            "SELECT ch.*, c1.name AS challenger_name, c1.tag AS challenger_tag, c1.color AS challenger_color,
                    c2.name AS opponent_name, c2.tag AS opponent_tag, c2.color AS opponent_color,
                    u.name AS proposed_by_name, m.title AS match_title
             FROM clan_challenges ch
             JOIN clans c1 ON c1.id = ch.challenger_clan_id
             JOIN clans c2 ON c2.id = ch.opponent_clan_id
             JOIN users u ON u.id = ch.proposed_by
             LEFT JOIN matches m ON m.id = ch.match_id
             WHERE ch.challenger_clan_id = ? OR ch.opponent_clan_id = ?
             ORDER BY FIELD(ch.status,'pending','accepted','completed','rejected','cancelled'), ch.proposed_date DESC"
        );
        $stmt->execute([$id, $id]);
        $challenges = $stmt->fetchAll();

        return [
            'clan' => $clan,
            'members' => $members,
            'posts' => $posts,
            'challenges' => $challenges,
            'my_membership' => $mine,
            'permissions' => [
                'is_member' => $mine && $mine['status'] === 'active',
                'is_leader' => $isLeader,
                'is_officer' => $isOfficer,
                'can_post' => $mine && $mine['status'] === 'active',
                'can_manage_members' => $isOfficer,
                'can_challenge' => $isOfficer,
            ],
        ];
    }

    public static function create(): array
    {
        $user = Auth::require();
        $data = Request::json();
        $input = Validator::validate($data, [
            'name' => 'required|string|min:3|max:80',
            'tag' => 'required|string|min:2|max:8',
            'description' => 'nullable|string|max:500',
            'color' => 'nullable|string|max:7',
            'is_open' => 'nullable|int|min:0|max:1',
        ]);
        $tag = strtoupper(preg_replace('/[^A-Za-z0-9]/', '', $input['tag']));
        if (strlen($tag) < 2) {
            throw new ApiException(422, 'VALIDATION_ERROR', 'El tag debe tener al menos 2 letras o números.', ['tag' => 'Tag inválido.']);
        }
        $color = $input['color'] ?? '#1FD18A';
        if (!preg_match('/^#[0-9a-fA-F]{6}$/', $color)) {
            $color = '#1FD18A';
        }
        $pdo = Database::pdo();
        $stmt = $pdo->prepare('SELECT id FROM clans WHERE name = ? OR tag = ?');
        $stmt->execute([$input['name'], $tag]);
        if ($stmt->fetchColumn()) {
            throw new ApiException(422, 'CLAN_EXISTS', 'Ya existe un clan con ese nombre o tag.');
        }
        $pdo->beginTransaction();
        try {
            $stmt = $pdo->prepare(
                'INSERT INTO clans (name, tag, description, color, is_open, created_by) VALUES (?, ?, ?, ?, ?, ?)'
            );
            $stmt->execute([$input['name'], $tag, $input['description'] ?: null, $color, $input['is_open'] ?? 1, $user['id']]);
            $clanId = (int) $pdo->lastInsertId();
            $pdo->prepare("INSERT INTO clan_members (clan_id, user_id, role, status) VALUES (?, ?, 'leader', 'active')")
                ->execute([$clanId, $user['id']]);
            $pdo->commit();
        } catch (\Throwable $e) {
            $pdo->rollBack();
            throw $e;
        }
        Audit::log('clan.created', 'clan', $clanId);
        return self::show(['id' => (string) $clanId]);
    }

    public static function join(array $params): array
    {
        $user = Auth::require();
        $id = (int) $params['id'];
        $pdo = Database::pdo();
        $stmt = $pdo->prepare('SELECT * FROM clans WHERE id = ?');
        $stmt->execute([$id]);
        $clan = $stmt->fetch();
        if (!$clan) {
            throw new ApiException(404, 'CLAN_NOT_FOUND', 'El clan no existe.');
        }
        $stmt = $pdo->prepare('SELECT * FROM clan_members WHERE clan_id = ? AND user_id = ?');
        $stmt->execute([$id, $user['id']]);
        $existing = $stmt->fetch();
        if ($existing && in_array($existing['status'], ['pending', 'active'], true)) {
            return ['status' => $existing['status'], 'message' => $existing['status'] === 'active' ? 'Ya eres miembro del clan.' : 'Tu solicitud ya está pendiente.'];
        }
        $status = (int) $clan['is_open'] === 1 ? 'active' : 'pending';
        if ($existing) {
            $pdo->prepare("UPDATE clan_members SET status = ?, role = 'member', joined_at = ? WHERE id = ?")
                ->execute([$status, now_sql(), $existing['id']]);
        } else {
            $pdo->prepare("INSERT INTO clan_members (clan_id, user_id, role, status) VALUES (?, ?, 'member', ?)")
                ->execute([$id, $user['id'], $status]);
        }
        Audit::log('clan.joined', 'clan', $id, ['status' => $status]);
        return [
            'status' => $status,
            'message' => $status === 'active' ? 'Te uniste al clan. Ya puedes publicar en el muro.' : 'Solicitud enviada. El líder debe aprobarla.',
        ];
    }

    public static function leave(array $params): array
    {
        $user = Auth::require();
        $id = (int) $params['id'];
        $pdo = Database::pdo();
        $stmt = $pdo->prepare('SELECT * FROM clan_members WHERE clan_id = ? AND user_id = ?');
        $stmt->execute([$id, $user['id']]);
        $member = $stmt->fetch();
        if (!$member) {
            throw new ApiException(404, 'NOT_MEMBER', 'No perteneces a este clan.');
        }
        if ($member['role'] === 'leader') {
            throw new ApiException(409, 'LEADER_CANNOT_LEAVE', 'El líder no puede abandonar el clan mientras siga siendo líder.');
        }
        $pdo->prepare('DELETE FROM clan_members WHERE id = ?')->execute([$member['id']]);
        Audit::log('clan.left', 'clan', $id);
        return ['message' => 'Saliste del clan.'];
    }

    public static function respondMember(array $params): array
    {
        $user = Auth::require();
        $id = (int) $params['id'];
        $memberId = (int) $params['memberId'];
        self::requireOfficer($id, $user);
        $data = Request::json();
        $accept = !empty($data['accept']);
        $pdo = Database::pdo();
        $stmt = $pdo->prepare('SELECT * FROM clan_members WHERE id = ? AND clan_id = ?');
        $stmt->execute([$memberId, $id]);
        $member = $stmt->fetch();
        if (!$member || $member['status'] !== 'pending') {
            throw new ApiException(404, 'PENDING_NOT_FOUND', 'La solicitud no existe o ya fue revisada.');
        }
        $pdo->prepare('UPDATE clan_members SET status = ? WHERE id = ?')
            ->execute([$accept ? 'active' : 'rejected', $memberId]);
        Audit::log('clan.member_' . ($accept ? 'approved' : 'rejected'), 'clan', $id, ['user_id' => (int) $member['user_id']]);
        return ['message' => $accept ? 'Solicitud aprobada.' : 'Solicitud rechazada.'];
    }

    public static function updateMemberRole(array $params): array
    {
        $user = Auth::require();
        $id = (int) $params['id'];
        $memberId = (int) $params['memberId'];
        self::requireLeader($id, $user);
        $data = Request::json();
        $role = (string) ($data['role'] ?? '');
        if (!in_array($role, ['officer', 'member'], true)) {
            throw new ApiException(422, 'VALIDATION_ERROR', 'Rol no válido.');
        }
        $pdo = Database::pdo();
        $stmt = $pdo->prepare("SELECT * FROM clan_members WHERE id = ? AND clan_id = ? AND role <> 'leader'");
        $stmt->execute([$memberId, $id]);
        if (!$stmt->fetch()) {
            throw new ApiException(404, 'MEMBER_NOT_FOUND', 'El miembro no existe o es el líder.');
        }
        $pdo->prepare('UPDATE clan_members SET role = ? WHERE id = ?')->execute([$role, $memberId]);
        Audit::log('clan.member_role', 'clan', $id, ['member_id' => $memberId, 'role' => $role]);
        return ['message' => 'Rol del miembro actualizado.'];
    }

    public static function removeMember(array $params): array
    {
        $user = Auth::require();
        $id = (int) $params['id'];
        $memberId = (int) $params['memberId'];
        self::requireOfficer($id, $user);
        $pdo = Database::pdo();
        $stmt = $pdo->prepare("SELECT * FROM clan_members WHERE id = ? AND clan_id = ? AND role <> 'leader'");
        $stmt->execute([$memberId, $id]);
        $member = $stmt->fetch();
        if (!$member) {
            throw new ApiException(404, 'MEMBER_NOT_FOUND', 'El miembro no existe o es el líder.');
        }
        $pdo->prepare('DELETE FROM clan_members WHERE id = ?')->execute([$memberId]);
        Audit::log('clan.member_removed', 'clan', $id, ['user_id' => (int) $member['user_id']]);
        return ['message' => 'Miembro eliminado del clan.'];
    }

    public static function createPost(array $params): array
    {
        $user = Auth::require();
        $id = (int) $params['id'];
        $pdo = Database::pdo();
        $stmt = $pdo->prepare("SELECT 1 FROM clan_members WHERE clan_id = ? AND user_id = ? AND status = 'active'");
        $stmt->execute([$id, $user['id']]);
        if (!$stmt->fetchColumn()) {
            throw new ApiException(403, 'NOT_MEMBER', 'Debes ser miembro activo para publicar.');
        }
        $data = Request::json();
        $input = Validator::validate($data, ['content' => 'required|string|min:2|max:1000']);
        $pdo->prepare('INSERT INTO clan_posts (clan_id, user_id, content, created_at) VALUES (?, ?, ?, ?)')
            ->execute([$id, $user['id'], $input['content'], now_sql()]);
        Audit::log('clan.post_created', 'clan', $id);
        return self::show(['id' => (string) $id]);
    }

    public static function deletePost(array $params): array
    {
        $user = Auth::require();
        $id = (int) $params['id'];
        $postId = (int) $params['postId'];
        $pdo = Database::pdo();
        $stmt = $pdo->prepare('SELECT * FROM clan_posts WHERE id = ? AND clan_id = ?');
        $stmt->execute([$postId, $id]);
        $post = $stmt->fetch();
        if (!$post) {
            throw new ApiException(404, 'POST_NOT_FOUND', 'La publicación no existe.');
        }
        $stmt = $pdo->prepare("SELECT role FROM clan_members WHERE clan_id = ? AND user_id = ? AND status = 'active'");
        $stmt->execute([$id, $user['id']]);
        $role = $stmt->fetchColumn();
        if ((int) $post['user_id'] !== (int) $user['id'] && !in_array($role, ['leader', 'officer'], true) && $user['role'] !== 'admin') {
            throw new ApiException(403, 'FORBIDDEN', 'No puedes eliminar esta publicación.');
        }
        $pdo->prepare('DELETE FROM clan_posts WHERE id = ?')->execute([$postId]);
        Audit::log('clan.post_deleted', 'clan', $id, ['post_id' => $postId]);
        return self::show(['id' => (string) $id]);
    }

    public static function createChallenge(): array
    {
        $user = Auth::require();
        $data = Request::json();
        $input = Validator::validate($data, [
            'challenger_clan_id' => 'required|int|min:1',
            'opponent_clan_id' => 'required|int|min:1',
            'proposed_date' => 'required|datetime',
            'location' => 'required|string|min:3|max:150',
            'message' => 'nullable|string|max:500',
        ]);
        if ((int) $input['challenger_clan_id'] === (int) $input['opponent_clan_id']) {
            throw new ApiException(422, 'SAME_CLAN', 'Un clan no puede desafiarse a sí mismo.');
        }
        if (strtotime($input['proposed_date']) < time()) {
            throw new ApiException(422, 'DATE_IN_PAST', 'La fecha del desafío debe ser futura.');
        }
        self::requireOfficer((int) $input['challenger_clan_id'], $user);
        $pdo = Database::pdo();
        $stmt = $pdo->prepare('SELECT id, name FROM clans WHERE id = ?');
        $stmt->execute([$input['opponent_clan_id']]);
        if (!$stmt->fetch()) {
            throw new ApiException(422, 'CLAN_NOT_FOUND', 'El clan rival no existe.');
        }
        $stmt = $pdo->prepare(
            "SELECT id FROM clan_challenges
             WHERE status = 'pending' AND ((challenger_clan_id = ? AND opponent_clan_id = ?) OR (challenger_clan_id = ? AND opponent_clan_id = ?))"
        );
        $stmt->execute([
            $input['challenger_clan_id'], $input['opponent_clan_id'],
            $input['opponent_clan_id'], $input['challenger_clan_id'],
        ]);
        if ($stmt->fetchColumn()) {
            throw new ApiException(409, 'CHALLENGE_PENDING', 'Ya existe un desafío pendiente entre estos clanes.');
        }
        $pdo->prepare(
            "INSERT INTO clan_challenges (challenger_clan_id, opponent_clan_id, proposed_by, message, proposed_date, location, status)
             VALUES (?, ?, ?, ?, ?, ?, 'pending')"
        )->execute([
            $input['challenger_clan_id'],
            $input['opponent_clan_id'],
            $user['id'],
            $input['message'] ?: null,
            $input['proposed_date'],
            $input['location'],
        ]);
        $challengeId = (int) $pdo->lastInsertId();
        Audit::log('clan.challenge_created', 'clan_challenge', $challengeId);
        return ['id' => $challengeId, 'message' => 'Desafío enviado. El clan rival debe aceptarlo.'];
    }

    public static function respondChallenge(array $params): array
    {
        $user = Auth::require();
        $challengeId = (int) $params['id'];
        $pdo = Database::pdo();
        $stmt = $pdo->prepare('SELECT * FROM clan_challenges WHERE id = ?');
        $stmt->execute([$challengeId]);
        $challenge = $stmt->fetch();
        if (!$challenge) {
            throw new ApiException(404, 'CHALLENGE_NOT_FOUND', 'El desafío no existe.');
        }
        if ($challenge['status'] !== 'pending') {
            throw new ApiException(409, 'CHALLENGE_REVIEWED', 'Este desafío ya fue respondido.');
        }
        self::requireOfficer((int) $challenge['opponent_clan_id'], $user);
        $data = Request::json();
        $accept = !empty($data['accept']);
        if (!$accept) {
            $pdo->prepare("UPDATE clan_challenges SET status = 'rejected', responded_by = ?, responded_at = ? WHERE id = ?")
                ->execute([$user['id'], now_sql(), $challengeId]);
            Audit::log('clan.challenge_rejected', 'clan_challenge', $challengeId);
            return ['message' => 'Desafío rechazado.'];
        }

        $stmt = $pdo->prepare('SELECT * FROM clans WHERE id IN (?, ?)');
        $stmt->execute([$challenge['challenger_clan_id'], $challenge['opponent_clan_id']]);
        $clans = [];
        foreach ($stmt->fetchAll() as $clan) {
            $clans[(int) $clan['id']] = $clan;
        }
        $home = $clans[(int) $challenge['challenger_clan_id']] ?? null;
        $away = $clans[(int) $challenge['opponent_clan_id']] ?? null;
        if (!$home || !$away) {
            throw new ApiException(409, 'CLAN_MISSING', 'Uno de los clanes ya no existe.');
        }

        $pdo->beginTransaction();
        try {
            $title = mb_substr('Clan War · ' . $home['name'] . ' vs ' . $away['name'], 0, 120);
            $stmt = $pdo->prepare(
                "INSERT INTO matches (title, description, match_date, location, max_players, team_size, status,
                                      organizer_id, registration_closes_at)
                 VALUES (?, ?, ?, ?, 20, 10, 'scheduled', ?, ?)"
            );
            $stmt->execute([
                $title,
                'Desafío oficial entre clanes Futgool. ' . ($challenge['message'] ?: ''),
                $challenge['proposed_date'],
                $challenge['location'],
                $user['id'],
                date('Y-m-d H:i:s', strtotime($challenge['proposed_date']) - 7200),
            ]);
            $matchId = (int) $pdo->lastInsertId();
            $pdo->prepare(
                "UPDATE clan_challenges SET status = 'accepted', responded_by = ?, responded_at = ?, match_id = ? WHERE id = ?"
            )->execute([$user['id'], now_sql(), $matchId, $challengeId]);
            $pdo->commit();
        } catch (\Throwable $e) {
            $pdo->rollBack();
            throw $e;
        }
        Audit::log('clan.challenge_accepted', 'clan_challenge', $challengeId, ['match_id' => $matchId]);
        return ['message' => 'Desafío aceptado. Se creó el partido para coordinar la inscripción.', 'match_id' => $matchId];
    }

    private static function requireOfficer(int $clanId, array $user): void
    {
        if ($user['role'] === 'admin') {
            return;
        }
        $stmt = Database::pdo()->prepare(
            "SELECT role FROM clan_members WHERE clan_id = ? AND user_id = ? AND status = 'active'"
        );
        $stmt->execute([$clanId, $user['id']]);
        $role = $stmt->fetchColumn();
        if (!in_array($role, ['leader', 'officer'], true)) {
            throw new ApiException(403, 'FORBIDDEN', 'Solo el líder o un oficial del clan puede realizar esta acción.');
        }
    }

    private static function requireLeader(int $clanId, array $user): void
    {
        if ($user['role'] === 'admin') {
            return;
        }
        $stmt = Database::pdo()->prepare(
            "SELECT role FROM clan_members WHERE clan_id = ? AND user_id = ? AND status = 'active'"
        );
        $stmt->execute([$clanId, $user['id']]);
        if ($stmt->fetchColumn() !== 'leader') {
            throw new ApiException(403, 'FORBIDDEN', 'Solo el líder del clan puede realizar esta acción.');
        }
    }
}
