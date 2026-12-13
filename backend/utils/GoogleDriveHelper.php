<?php
declare(strict_types=1);

class GoogleDriveHelper
{
    /**
     * Gọi Google Drive API v3 lấy chính xác tổng thời lượng video (tính bằng giây)
     * Trả về null nếu không lấy được (file chưa xử lý xong, sai ID, lỗi mạng...)
     */
    public static function fetchVideoDurationSeconds(string $gdriveId): ?int
    {
        $gdriveId = trim($gdriveId);
        $apiKey = defined('GOOGLE_DRIVE_API_KEY') ? trim((string) GOOGLE_DRIVE_API_KEY) : '';

        if ($gdriveId === '' || $apiKey === '') {
            return null;
        }

        $url = sprintf(
            'https://www.googleapis.com/drive/v3/files/%s?fields=videoMediaMetadata&key=%s',
            rawurlencode($gdriveId),
            rawurlencode($apiKey)
        );

        $responseBody = self::httpGet($url);
        if ($responseBody === null) {
            return null;
        }

        $decoded = json_decode($responseBody, true);
        if (!is_array($decoded)) {
            return null;
        }

        $durationMillis = $decoded['videoMediaMetadata']['durationMillis'] ?? null;
        if ($durationMillis === null || !is_numeric($durationMillis)) {
            return null;
        }

        $seconds = (int) round(((float) $durationMillis) / 1000);
        return $seconds > 0 ? $seconds : null;
    }

    private static function httpGet(string $url): ?string
    {
        if (function_exists('curl_init')) {
            $ch = curl_init($url);
            if ($ch !== false) {
                curl_setopt_array($ch, [
                    CURLOPT_RETURNTRANSFER => true,
                    CURLOPT_FOLLOWLOCATION => true,
                    CURLOPT_CONNECTTIMEOUT => 4,
                    CURLOPT_TIMEOUT => 6,
                    CURLOPT_HTTPHEADER => ['Accept: application/json'],
                ]);

                $result = curl_exec($ch);
                $httpCode = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
                curl_close($ch);

                if (is_string($result) && $httpCode === 200) {
                    return $result;
                }
                return null;
            }
        }

        $context = stream_context_create([
            'http' => [
                'method' => 'GET',
                'timeout' => 6,
                'header' => "Accept: application/json\r\n",
                'ignore_errors' => true,
            ],
        ]);

        $result = @file_get_contents($url, false, $context);
        return is_string($result) ? $result : null;
    }
}
