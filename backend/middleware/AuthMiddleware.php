<?php
declare(strict_types=1);

class AuthMiddleware
{
    /**
     * Lấy chuỗi Bearer Token từ Authorization header (tương thích Apache/XAMPP/Laragon)
     */
    public static function extractBearerToken(): ?string
    {
        $authHeader = $_SERVER['HTTP_AUTHORIZATION']
            ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION']
            ?? null;

        if ($authHeader === null && function_exists('getallheaders')) {
            $headers = getallheaders();
            if (is_array($headers)) {
                foreach ($headers as $key => $value) {
                    if (strtolower((string) $key) === 'authorization') {
                        $authHeader = (string) $value;
                        break;
                    }
                }
            }
        }

        if (!is_string($authHeader) || trim($authHeader) === '') {
            return null;
        }

        if (preg_match('/^Bearer\s+(.+)$/i', trim($authHeader), $matches)) {
            return trim($matches[1]);
        }

        return null;
    }

    /**
     * Xác thực tùy chọn (dùng cho API công khai có cá nhân hóa nhẹ như GET /api/movies/{slug})
     *
     * @return array<string, mixed>|null
     */
    public static function optionalAuthenticate(): ?array
    {
        $token = self::extractBearerToken();
        if ($token === null) {
            return null;
        }

        $payload = JwtHelper::decode($token);
        if ($payload === null || empty($payload['user_id'])) {
            return null;
        }

        return $payload;
    }

    /**
     * Xác thực bắt buộc và kiểm tra phân quyền (user / admin)
     *
     * @return array<string, mixed>
     */
    public static function authenticate(?string $requiredRole = null): array
    {
        $token = self::extractBearerToken();
        if ($token === null) {
            Response::error('Vui lòng đăng nhập (thiếu Bearer Token)', 401);
        }

        $payload = JwtHelper::decode($token);
        if ($payload === null || empty($payload['user_id'])) {
            Response::error('Token không hợp lệ hoặc đã hết hạn', 401);
        }

        if ($requiredRole !== null && ($payload['role'] ?? '') !== $requiredRole) {
            Response::error('Bạn không có quyền thực hiện thao tác này', 403);
        }

        return $payload;
    }

    /**
     * Yêu cầu tài khoản đã đăng nhập (user hoặc admin)
     *
     * @return array<string, mixed>
     */
    public static function requireUser(): array
    {
        return self::authenticate(null);
    }

    /**
     * Yêu cầu tài khoản quản trị viên (role === 'admin')
     *
     * @return array<string, mixed>
     */
    public static function requireAdmin(): array
    {
        return self::authenticate('admin');
    }
}
