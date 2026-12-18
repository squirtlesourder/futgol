<?php
declare(strict_types=1);

namespace App\Core;

final class Audit
{
    public static function log(string $action, ?string $entityType = null, ?int $entityId = null, array $details = []): void
    {
        try {
            $stmt = Database::pdo()->prepare(
                'INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details, ip_address, created_at)
                 VALUES (?, ?, ?, ?, ?, ?, ?)'
            );
            $stmt->execute([
                Auth::id(),
                $action,
                $entityType,
                $entityId,
                $details === [] ? null : json_encode($details, JSON_UNESCAPED_UNICODE),
                client_ip(),
                now_sql(),
            ]);
        } catch (\Throwable $e) {
            error_log('Audit error: ' . $e->getMessage());
        }
    }
}
