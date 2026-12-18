<?php
declare(strict_types=1);

namespace App\Services;

use App\Core\ApiException;
use App\Core\Audit;
use App\Core\Database;

final class QrService
{
    public static function generate(int $matchId, int $teamId, array $user, bool $force = false): array
    {
        $match = MatchService::find($matchId);
        if (!MatchService::canManage($match, $user)) {
            throw new ApiException(403, 'FORBIDDEN', 'Solo el organizador, el árbitro asignado o un administrador pueden generar QR.');
        }
        if (!in_array($match['status'], ['scheduled', 'in_progress'], true)) {
            throw new ApiException(409, 'MATCH_CLOSED', 'No se pueden generar QR para un partido finalizado o cancelado.');
        }
        $pdo = Database::pdo();
        $stmt = $pdo->prepare('SELECT id FROM match_teams WHERE id = ? AND match_id = ?');
        $stmt->execute([$teamId, $matchId]);
        if (!$stmt->fetchColumn()) {
            throw new ApiException(422, 'TEAM_NOT_IN_MATCH', 'El equipo no pertenece a este partido.');
        }

        $stmt = $pdo->prepare(
            'SELECT id FROM qr_codes WHERE team_id = ? AND used_at IS NULL AND revoked_at IS NULL LIMIT 1'
        );
        $stmt->execute([$teamId]);
        $activeId = $stmt->fetchColumn();
        if ($activeId && !$force) {
            throw new ApiException(409, 'QR_ACTIVE', 'Ya existe un QR activo para este equipo. Reemítelo si necesitas uno nuevo.');
        }

        $pdo->beginTransaction();
        try {
            if ($activeId) {
                $pdo->prepare('UPDATE qr_codes SET revoked_at = ? WHERE id = ?')
                    ->execute([now_sql(), $activeId]);
            }
            $token = 'FTG-' . bin2hex(random_bytes(24));
            $hash = hash('sha256', $token);
            $prefix = substr($token, 4, 8);
            $expires = date('Y-m-d H:i:s', time() + ((int) config('app.qr_ttl_minutes', 720) * 60));
            $stmt = $pdo->prepare(
                'INSERT INTO qr_codes (match_id, team_id, token_hash, token_prefix, expires_at, created_by)
                 VALUES (?, ?, ?, ?, ?, ?)'
            );
            $stmt->execute([$matchId, $teamId, $hash, $prefix, $expires, $user['id']]);
            $qrId = (int) $pdo->lastInsertId();
            $pdo->commit();
        } catch (\Throwable $e) {
            $pdo->rollBack();
            throw $e;
        }

        Audit::log('qr.generated', 'qr_code', $qrId, ['match_id' => $matchId, 'team_id' => $teamId]);
        return [
            'id' => $qrId,
            'token' => $token,
            'token_prefix' => $prefix,
            'expires_at' => $expires,
            'match_id' => $matchId,
            'team_id' => $teamId,
            'note' => 'Este token se muestra una sola vez. Compártelo únicamente con el equipo autorizado.',
        ];
    }

    public static function validate(string $token, array $user): array
    {
        $token = trim($token);
        if ($token === '' || strlen($token) > 120) {
            throw new ApiException(422, 'INVALID_TOKEN', 'Ingresa un token QR válido.');
        }
        $pdo = Database::pdo();
        $hash = hash('sha256', $token);
        $stmt = $pdo->prepare(
            'SELECT q.*, m.title, m.status AS match_status, m.match_date, m.organizer_id, m.referee_id,
                    mt.name AS team_name, mt.color AS team_color, mt.slot,
                    u.name AS created_by_name, vu.name AS used_by_name
             FROM qr_codes q
             JOIN matches m ON m.id = q.match_id
             JOIN match_teams mt ON mt.id = q.team_id
             JOIN users u ON u.id = q.created_by
             LEFT JOIN users vu ON vu.id = q.used_by
             WHERE q.token_hash = ? LIMIT 1'
        );
        $stmt->execute([$hash]);
        $qr = $stmt->fetch();

        if (!$qr) {
            self::logValidation(null, null, null, $user['id'], 'invalid');
            throw new ApiException(404, 'QR_INVALID', 'El código QR no es válido. Verifica que pertenezca a Futgool.');
        }

        $match = MatchService::find((int) $qr['match_id']);
        if (!MatchService::canValidateQr($match, $user)) {
            self::logValidation((int) $qr['id'], (int) $qr['match_id'], (int) $qr['team_id'], $user['id'], 'forbidden');
            throw new ApiException(403, 'QR_FORBIDDEN', 'No estás autorizado para validar este QR. Solo el árbitro, organizador o administrador pueden hacerlo.');
        }

        if ($qr['revoked_at'] !== null) {
            self::logValidation((int) $qr['id'], (int) $qr['match_id'], (int) $qr['team_id'], $user['id'], 'revoked');
            throw new ApiException(409, 'QR_REVOKED', 'Este QR fue revocado. Solicita uno nuevo al organizador.');
        }
        if ($qr['used_at'] !== null) {
            self::logValidation((int) $qr['id'], (int) $qr['match_id'], (int) $qr['team_id'], $user['id'], 'already_used');
            throw new ApiException(409, 'QR_ALREADY_USED', 'Este QR ya fue utilizado el ' . $qr['used_at'] . '. Cada código es de un solo uso.');
        }
        if (strtotime($qr['expires_at']) < time()) {
            self::logValidation((int) $qr['id'], (int) $qr['match_id'], (int) $qr['team_id'], $user['id'], 'expired');
            throw new ApiException(409, 'QR_EXPIRED', 'El QR expiró. Genera uno nuevo desde el partido.');
        }
        if (!in_array($match['status'], ['scheduled', 'in_progress'], true)) {
            self::logValidation((int) $qr['id'], (int) $qr['match_id'], (int) $qr['team_id'], $user['id'], 'forbidden');
            throw new ApiException(409, 'QR_MATCH_CLOSED', 'El partido ya está finalizado o cancelado.');
        }

        $pdo->beginTransaction();
        try {
            $stmt = $pdo->prepare(
                'UPDATE qr_codes SET used_at = ?, used_by = ?
                 WHERE id = ? AND used_at IS NULL AND revoked_at IS NULL'
            );
            $stmt->execute([now_sql(), $user['id'], $qr['id']]);
            if ($stmt->rowCount() !== 1) {
                $pdo->rollBack();
                self::logValidation((int) $qr['id'], (int) $qr['match_id'], (int) $qr['team_id'], $user['id'], 'already_used');
                throw new ApiException(409, 'QR_ALREADY_USED', 'Este QR acaba de ser utilizado. No puede reutilizarse.');
            }

            $pdo->prepare('UPDATE match_teams SET checked_in_at = ? WHERE id = ?')
                ->execute([now_sql(), $qr['team_id']]);

            $stmt = $pdo->prepare(
                'UPDATE match_registrations mr
                 JOIN match_team_members mtm ON mtm.match_id = mr.match_id AND mtm.user_id = mr.user_id
                 SET mr.checked_in = 1, mr.checked_in_at = ?
                 WHERE mr.match_id = ? AND mtm.team_id = ?'
            );
            $stmt->execute([now_sql(), $qr['match_id'], $qr['team_id']]);

            self::logValidation((int) $qr['id'], (int) $qr['match_id'], (int) $qr['team_id'], $user['id'], 'success');
            $pdo->commit();
        } catch (ApiException $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        } catch (\Throwable $e) {
            $pdo->rollBack();
            throw $e;
        }

        $stmt = $pdo->prepare(
            "SELECT u.id, u.name, pp.avatar_color, COALESCE(pp.position,'polivalente') AS position
             FROM match_team_members mtm
             JOIN users u ON u.id = mtm.user_id
             LEFT JOIN player_profiles pp ON pp.user_id = u.id
             WHERE mtm.team_id = ? ORDER BY u.name"
        );
        $stmt->execute([$qr['team_id']]);
        $members = $stmt->fetchAll();

        Audit::log('qr.validated', 'qr_code', (int) $qr['id'], [
            'match_id' => (int) $qr['match_id'],
            'team_id' => (int) $qr['team_id'],
        ]);

        return [
            'qr_id' => (int) $qr['id'],
            'match' => [
                'id' => (int) $qr['match_id'],
                'title' => $qr['title'],
                'match_date' => $qr['match_date'],
                'status' => $qr['match_status'],
            ],
            'team' => [
                'id' => (int) $qr['team_id'],
                'name' => $qr['team_name'],
                'color' => $qr['team_color'],
                'members' => $members,
            ],
            'validated_at' => now_sql(),
            'validated_by' => $user['name'],
            'message' => 'Asistencia del equipo validada correctamente. El QR quedó inutilizado.',
        ];
    }

    public static function metadata(int $matchId): array
    {
        $stmt = Database::pdo()->prepare(
            "SELECT q.id, q.team_id, q.token_prefix, q.expires_at, q.used_at, q.revoked_at, q.created_at,
                    mt.name AS team_name, mt.color AS team_color, u.name AS created_by_name,
                    vu.name AS used_by_name,
                    CASE
                      WHEN q.used_at IS NOT NULL THEN 'used'
                      WHEN q.revoked_at IS NOT NULL THEN 'revoked'
                      WHEN q.expires_at < NOW() THEN 'expired'
                      ELSE 'active'
                    END AS status
             FROM qr_codes q
             JOIN match_teams mt ON mt.id = q.team_id
             JOIN users u ON u.id = q.created_by
             LEFT JOIN users vu ON vu.id = q.used_by
             WHERE q.match_id = ? ORDER BY q.created_at DESC"
        );
        $stmt->execute([$matchId]);
        return $stmt->fetchAll();
    }

    private static function logValidation(?int $qrId, ?int $matchId, ?int $teamId, int $userId, string $result): void
    {
        try {
            Database::pdo()->prepare(
                'INSERT INTO qr_validations (qr_id, match_id, team_id, validated_by, result, ip_address, user_agent, created_at)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
            )->execute([
                $qrId,
                $matchId,
                $teamId,
                $userId,
                $result,
                client_ip(),
                substr((string) ($_SERVER['HTTP_USER_AGENT'] ?? ''), 0, 255),
                now_sql(),
            ]);
        } catch (\Throwable $e) {
            error_log('QR validation log error: ' . $e->getMessage());
        }
    }
}
