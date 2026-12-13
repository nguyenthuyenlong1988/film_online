<?php
declare(strict_types=1);

class Response
{
    public static function json(
        string $status,
        string $message,
        mixed $data = null,
        int $statusCode = 200
    ): never {
        http_response_code($statusCode);
        header('Content-Type: application/json; charset=UTF-8');

        echo json_encode([
            'status' => $status,
            'message' => $message,
            'data' => $data,
        ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);

        exit;
    }

    public static function success(
        string $message = 'Thao tác thành công',
        mixed $data = null,
        int $statusCode = 200
    ): never {
        self::json('success', $message, $data, $statusCode);
    }

    public static function error(
        string $message = 'Đã xảy ra lỗi',
        int $statusCode = 400,
        mixed $data = null
    ): never {
        self::json('error', $message, $data, $statusCode);
    }
}
