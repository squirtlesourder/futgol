<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Core\ApiException;
use App\Core\Audit;
use App\Core\Auth;
use App\Core\Database;
use App\Core\Request;
use App\Services\MatchService;
use App\Services\QrService;

final class QrController
{
    public static function generate(array $params): array
    {
        $user = Auth::require();
        $data = Request::json();
        $teamId = filter_var($data['team_id'] ?? null, FILTER_VALIDATE_INT);
        if ($teamId === false || $teamId === null) {
            throw new ApiException(422, 'VALIDATION_ERROR', 'Selecciona un equipo para generar el QR.', ['team_id' => 'Equipo requerido.']);
        }
        return QrService::generate((int) $params['id'], (int) $teamId, $user, !empty($data['force']));
    }

    public static function index(array $params): array
    {
        $user = Auth::require();
        $match = MatchService::find((int) $params['id']);
        if (!MatchService::canManage($match, $user)) {
            throw new ApiException(403, 'FORBIDDEN', 'Solo el organizador, árbitro o administrador pueden ver los QR del partido.');
        }
        return ['items' => QrService::metadata((int) $match['id'])];
    }

    public static function validate(): array
    {
        $user = Auth::require();
        $data = Request::json();
        $token = trim((string) ($data['token'] ?? ''));
        return QrService::validate($token, $user);
    }

    public static function revoke(array $params): array
    {
        $user = Auth::require();
        $pdo = Database::pdo();
        $stmt = $pdo->prepare(
            'SELECT q.*, m.organizer_id, m.referee_id FROM qr_codes q JOIN matches m ON m.id = q.match_id WHERE q.id = ?'
        );
        $stmt->execute([(int) $params['id']]);
        $qr = $stmt->fetch();
        if (!$qr) {
            throw new ApiException(404, 'QR_NOT_FOUND', 'El código QR no existe.');
        }
        $match = MatchService::find((int) $qr['match_id']);
        if (!MatchService::canManage($match, $user)) {
            throw new ApiException(403, 'FORBIDDEN', 'No puedes revocar este QR.');
        }
        if ($qr['used_at'] !== null) {
            throw new ApiException(409, 'QR_ALREADY_USED', 'Un QR ya utilizado no puede revocarse.');
        }
        $pdo->prepare('UPDATE qr_codes SET revoked_at = ? WHERE id = ? AND revoked_at IS NULL')
            ->execute([now_sql(), $qr['id']]);
        Audit::log('qr.revoked', 'qr_code', (int) $qr['id'], ['match_id' => (int) $qr['match_id']]);
        return ['message' => 'QR revocado.'];
    }
}
