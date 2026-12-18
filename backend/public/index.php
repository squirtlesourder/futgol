<?php
declare(strict_types=1);

use App\Core\ApiException;
use App\Core\Csrf;
use App\Core\Response;
use App\Core\Router;

require __DIR__ . '/../src/bootstrap.php';

$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if ($origin !== '' && in_array($origin, config('app.frontend_urls', []), true)) {
    header('Access-Control-Allow-Origin: ' . $origin);
    header('Access-Control-Allow-Credentials: true');
    header('Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type, X-CSRF-Token, X-Requested-With');
    header('Access-Control-Max-Age: 600');
    header('Vary: Origin');
}

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'OPTIONS') {
    http_response_code(204);
    exit;
}

try {
    Csrf::verify();
    $router = new Router();
    require __DIR__ . '/../src/routes.php';
    $router->dispatch(
        strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET'),
        \App\Core\Request::path()
    );
} catch (ApiException $e) {
    Response::error($e->status, $e->errorCode, $e->getMessage(), $e->fields);
} catch (\PDOException $e) {
    error_log('PDO error: ' . $e->getMessage());
    Response::error(500, 'DATABASE_ERROR', 'Ocurrió un error al procesar los datos. Inténtalo nuevamente.');
} catch (\Throwable $e) {
    error_log('Unhandled error: ' . $e->getMessage() . ' @ ' . $e->getFile() . ':' . $e->getLine());
    Response::error(500, 'SERVER_ERROR', 'Ocurrió un error inesperado en el servidor.');
}
