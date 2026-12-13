<?php
declare(strict_types=1);

class JwtHelper
{
    private const DEFAULT_SECRET = 'film_online_jwt_secret_key_change_in_production_2026!@#';
    private const DEFAULT_TTL = 86400; // 24 giờ

    private static function getSecret(): string
    {
        $envSecret = getenv('JWT_SECRET');
        return ($envSecret !== false && $envSecret !== '') ? $envSecret : self::DEFAULT_SECRET;
    }

    public static function getDefaultTtl(): int
    {
        return self::DEFAULT_TTL;
    }

    private static function base64UrlEncode(string $data): string
    {
        return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
    }

    private static function base64UrlDecode(string $data): string|false
    {
        $remainder = strlen($data) % 4;
        if ($remainder !== 0) {
            $data .= str_repeat('=', 4 - $remainder);
        }
        return base64_decode(strtr($data, '-_', '+/'), true);
    }

    /**
     * Tạo chuỗi JWT chuẩn HMAC SHA256
     *
     * @param array<string, mixed> $payload
     */
    public static function encode(array $payload, int $ttlSeconds = self::DEFAULT_TTL): string
    {
        $now = time();
        $header = [
            'alg' => 'HS256',
            'typ' => 'JWT',
        ];

        $payload['iat'] = $payload['iat'] ?? $now;
        $payload['exp'] = $payload['exp'] ?? ($now + $ttlSeconds);

        $headerEncoded = self::base64UrlEncode((string) json_encode($header, JSON_UNESCAPED_UNICODE));
        $payloadEncoded = self::base64UrlEncode((string) json_encode($payload, JSON_UNESCAPED_UNICODE));

        $signingInput = $headerEncoded . '.' . $payloadEncoded;
        $signature = hash_hmac('sha256', $signingInput, self::getSecret(), true);
        $signatureEncoded = self::base64UrlEncode($signature);

        return $signingInput . '.' . $signatureEncoded;
    }

    /**
     * Giải mã và xác thực JWT; trả về null nếu sai chữ ký hoặc đã hết hạn
     *
     * @return array<string, mixed>|null
     */
    public static function decode(string $token): ?array
    {
        $parts = explode('.', $token);
        if (count($parts) !== 3) {
            return null;
        }

        [$headerEncoded, $payloadEncoded, $signatureEncoded] = $parts;

        $headerJson = self::base64UrlDecode($headerEncoded);
        $payloadJson = self::base64UrlDecode($payloadEncoded);
        $signature = self::base64UrlDecode($signatureEncoded);

        if ($headerJson === false || $payloadJson === false || $signature === false) {
            return null;
        }

        $header = json_decode($headerJson, true);
        $payload = json_decode($payloadJson, true);

        if (!is_array($header) || !is_array($payload)) {
            return null;
        }

        if (($header['alg'] ?? '') !== 'HS256') {
            return null;
        }

        $expectedSignature = hash_hmac(
            'sha256',
            $headerEncoded . '.' . $payloadEncoded,
            self::getSecret(),
            true
        );

        if (!hash_equals($expectedSignature, $signature)) {
            return null;
        }

        if (isset($payload['exp']) && time() >= (int) $payload['exp']) {
            return null;
        }

        return $payload;
    }
}
