<?php
declare(strict_types=1);

// Copia este archivo como config.php y ajusta tus credenciales locales.
return [
    'db' => [
        'host' => '127.0.0.1',
        'port' => 3306,
        'name' => 'futgool',
        'user' => 'root',
        'pass' => '',
    ],
    'app' => [
        'env' => 'local',
        'timezone' => 'America/Santiago',
        'session_name' => 'FUTGOOLSESSID',
        'session_lifetime' => 86400,
        'qr_ttl_minutes' => 720,
        'password_cost' => 12,
        'frontend_urls' => [
            'http://localhost:5173',
            'http://127.0.0.1:5173',
            'http://localhost',
            'http://127.0.0.1',
        ],
    ],
];
