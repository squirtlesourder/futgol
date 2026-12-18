<?php
declare(strict_types=1);

namespace App\Core;

final class Response
{
    public static function json(mixed $data, int $status = 200): never
    {
        http_response_code($status);
        header('Content-Type: application/json; charset=utf-8');
        header('Cache-Control: no-store');
        echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        exit;
    }

    public static function ok(mixed $data = null, int $status = 200): never
    {
        self::json(['success' => true, 'data' => $data], $status);
    }

    public static function error(int $status, string $code, string $message, array $fields = []): never
    {
        $payload = ['success' => false, 'error' => ['code' => $code, 'message' => $message]];
        if ($fields !== []) {
            $payload['error']['fields'] = $fields;
        }
        self::json($payload, $status);
    }

    public static function noContent(): never
    {
        http_response_code(204);
        exit;
    }
}
