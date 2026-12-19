<?php
declare(strict_types=1);

$allowedOriginsEnv = trim((string) (getenv('CORS_ALLOWED_ORIGIN') ?: '*'));
$requestOrigin = trim((string) ($_SERVER['HTTP_ORIGIN'] ?? ''));

if ($allowedOriginsEnv === '*') {
    header('Access-Control-Allow-Origin: *');
} else {
    $allowedList = array_values(array_filter(array_map('trim', explode(',', $allowedOriginsEnv))));
    if ($requestOrigin !== '' && in_array($requestOrigin, $allowedList, true)) {
        header('Access-Control-Allow-Origin: ' . $requestOrigin);
        header('Vary: Origin');
    } elseif ($allowedList !== []) {
        header('Access-Control-Allow-Origin: ' . $allowedList[0]);
        header('Vary: Origin');
    }
}

header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Authorization, Content-Type, Accept, X-Requested-With');
header('Access-Control-Max-Age: 86400');
header('Content-Type: application/json; charset=UTF-8');

if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') {
    http_response_code(200);
    exit;
}
