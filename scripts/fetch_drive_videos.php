<?php
declare(strict_types=1);

/**
 * Script lấy danh sách toàn bộ file video trong một thư mục Google Drive (API v3)
 * - Tự động xử lý phân trang (nextPageToken) với pageSize=100
 * - Đọc API Key từ biến môi trường GOOGLE_DRIVE_API_KEY (fallback backend/config/google.php)
 * - Sắp xếp tự nhiên (natural sort) theo số tập trong tên file
 * - Xuất ra videos.csv (UTF-8 BOM cho Excel) và videos.json tại thư mục hiện tại
 *
 * Cách dùng:
 *   php scripts/fetch_drive_videos.php [folder_url_hoac_folder_id]
 */

const DEFAULT_FOLDER_ID = '10B7XcHddeW2hBqdn4dIYPwh8VicYOVAk';

/**
 * Tách Folder ID từ link Google Drive hoặc giữ nguyên nếu là ID thuần
 */
function extractFolderId(string $input): string
{
    $input = trim($input);
    if ($input === '') {
        return DEFAULT_FOLDER_ID;
    }
    if (preg_match('#/folders/([a-zA-Z0-9_-]+)#', $input, $m)) {
        return $m[1];
    }
    return $input;
}

/**
 * Lấy Google Drive API Key từ biến môi trường GOOGLE_DRIVE_API_KEY
 * (fallback sang backend/config/google.php nếu chưa set env)
 */
function resolveApiKey(): string
{
    $envKey = getenv('GOOGLE_DRIVE_API_KEY');
    if ($envKey !== false && trim($envKey) !== '') {
        return trim($envKey);
    }

    $configPath = __DIR__ . '/../backend/config/google.php';
    if (is_file($configPath)) {
        require_once $configPath;
        if (defined('GOOGLE_DRIVE_API_KEY') && trim((string) GOOGLE_DRIVE_API_KEY) !== '') {
            return trim((string) GOOGLE_DRIVE_API_KEY);
        }
    }

    return '';
}

/**
 * Gọi GET JSON tới Google Drive API v3
 */
function httpGetJson(string $url): array
{
    if (function_exists('curl_init')) {
        $ch = curl_init($url);
        curl_setopt_array($ch, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_FOLLOWLOCATION => true,
            CURLOPT_TIMEOUT => 30,
            CURLOPT_CONNECTTIMEOUT => 10,
            CURLOPT_HTTPHEADER => ['Accept: application/json'],
        ]);
        $body = curl_exec($ch);
        $httpCode = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
        $err = curl_error($ch);
        curl_close($ch);

        if ($body === false) {
            throw new RuntimeException('Lỗi kết nối cURL: ' . $err);
        }
        $decoded = json_decode($body, true);
        if ($httpCode < 200 || $httpCode >= 300) {
            $apiMsg = $decoded['error']['message'] ?? $body;
            throw new RuntimeException("Google Drive API lỗi HTTP {$httpCode}: {$apiMsg}");
        }
        if (!is_array($decoded)) {
            throw new RuntimeException('Phản hồi JSON từ Google Drive API không hợp lệ.');
        }
        return $decoded;
    }

    $ctx = stream_context_create([
        'http' => [
            'method' => 'GET',
            'timeout' => 30,
            'ignore_errors' => true,
            'header' => "Accept: application/json\r\n",
        ],
    ]);
    $body = @file_get_contents($url, false, $ctx);
    if ($body === false) {
        throw new RuntimeException('Không thể gọi Google Drive API qua file_get_contents.');
    }
    $decoded = json_decode($body, true);
    if (!is_array($decoded) || isset($decoded['error'])) {
        $apiMsg = $decoded['error']['message'] ?? $body;
        throw new RuntimeException("Google Drive API lỗi: {$apiMsg}");
    }
    return $decoded;
}

/**
 * Trích xuất số tập đầu tiên từ tên file (ví dụ: "Tập 12", "Tap_05", "EP03", "E10", "01.mp4")
 * Trả về null nếu không phát hiện số
 */
function extractEpisodeNumber(string $filename): ?float
{
    $patterns = [
        '/(?:tập|tap|episode|ep|e)\s*[-_.#]?\s*(\d+(?:\.\d+)?)/iu',
        '/\b(\d+(?:\.\d+)?)\b/u',
    ];
    foreach ($patterns as $pattern) {
        if (preg_match($pattern, $filename, $m)) {
            return (float) $m[1];
        }
    }
    return null;
}

/**
 * Sắp xếp tự nhiên theo số tập trong tên file (Tập 1 -> Tập cuối)
 */
function compareEpisodesNaturally(array $a, array $b): int
{
    $epA = extractEpisodeNumber((string) $a['name']);
    $epB = extractEpisodeNumber((string) $b['name']);

    if ($epA !== null && $epB !== null && $epA !== $epB) {
        return $epA <=> $epB;
    }
    return strnatcasecmp((string) $a['name'], (string) $b['name']);
}

// --- CHƯƠNG TRÌNH CHÍNH ---
$folderArg = $argv[1] ?? DEFAULT_FOLDER_ID;
$folderId = extractFolderId($folderArg);
$apiKey = resolveApiKey();

if ($apiKey === '') {
    fwrite(STDERR, "LỖI: Chưa cấu hình biến môi trường GOOGLE_DRIVE_API_KEY (hoặc backend/config/google.php).\n");
    exit(1);
}

$query = sprintf("'%s' in parents and mimeType contains 'video/' and trashed = false", $folderId);
$fields = 'nextPageToken,files(id,name,webViewLink,videoMediaMetadata/durationMillis)';

$allFiles = [];
$pageToken = null;
$pageCount = 0;

try {
    do {
        $pageCount++;
        $params = [
            'q' => $query,
            'fields' => $fields,
            'pageSize' => 100,
            'supportsAllDrives' => 'true',
            'includeItemsFromAllDrives' => 'true',
            'key' => $apiKey,
        ];
        if ($pageToken !== null && $pageToken !== '') {
            $params['pageToken'] = $pageToken;
        }

        $url = 'https://www.googleapis.com/drive/v3/files?' . http_build_query($params);
        $res = httpGetJson($url);

        $files = $res['files'] ?? [];
        foreach ($files as $file) {
            $id = (string) ($file['id'] ?? '');
            if ($id === '') {
                continue;
            }
            $durationMillisRaw = $file['videoMediaMetadata']['durationMillis'] ?? null;
            $durationMillis = ($durationMillisRaw !== null && is_numeric($durationMillisRaw))
                ? (int) $durationMillisRaw
                : null;

            $allFiles[] = [
                'id' => $id,
                'name' => (string) ($file['name'] ?? ''),
                'webViewLink' => (string) ($file['webViewLink'] ?? ''),
                'durationMillis' => $durationMillis,
                'embed_url' => sprintf('https://drive.google.com/file/d/%s/preview', $id),
            ];
        }

        $pageToken = $res['nextPageToken'] ?? null;
    } while ($pageToken !== null && $pageToken !== '');
} catch (Throwable $e) {
    fwrite(STDERR, 'LỖI: ' . $e->getMessage() . "\n");
    exit(1);
}

// Sắp xếp tự nhiên theo số tập (Tập 1 -> Tập cuối)
usort($allFiles, 'compareEpisodesNaturally');

$cwd = getcwd() ?: '.';
$jsonPath = $cwd . DIRECTORY_SEPARATOR . 'videos.json';
$csvPath = $cwd . DIRECTORY_SEPARATOR . 'videos.csv';

// 1. Xuất videos.json
$jsonContent = json_encode($allFiles, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
if ($jsonContent === false || file_put_contents($jsonPath, $jsonContent . PHP_EOL) === false) {
    fwrite(STDERR, "LỖI: Không thể ghi file {$jsonPath}\n");
    exit(1);
}

// 2. Xuất videos.csv (kèm UTF-8 BOM để mở trực tiếp trên Excel không lỗi tiếng Việt)
$fp = fopen($csvPath, 'wb');
if ($fp === false) {
    fwrite(STDERR, "LỖI: Không thể ghi file {$csvPath}\n");
    exit(1);
}
fwrite($fp, "\xEF\xBB\xBF");
fputcsv($fp, ['id', 'name', 'webViewLink', 'durationMillis', 'embed_url']);
foreach ($allFiles as $row) {
    fputcsv($fp, [
        $row['id'],
        $row['name'],
        $row['webViewLink'],
        $row['durationMillis'] ?? '',
        $row['embed_url'],
    ]);
}
fclose($fp);

echo "Hoàn tất!\n";
echo "Folder ID : {$folderId}\n";
echo "Số trang  : {$pageCount}\n";
echo "Tổng video: " . count($allFiles) . "\n";
echo "JSON      : {$jsonPath}\n";
echo "CSV       : {$csvPath}\n";

if (count($allFiles) > 0) {
    echo "\n--- 5 video đầu tiên ---\n";
    foreach (array_slice($allFiles, 0, 5) as $idx => $item) {
        $dur = $item['durationMillis'] !== null ? round($item['durationMillis'] / 1000) . 's' : 'N/A';
        echo sprintf("%2d. %s | id=%s | dur=%s\n", $idx + 1, $item['name'], $item['id'], $dur);
    }
    if (count($allFiles) > 5) {
        echo "...\n--- 3 video cuối cùng ---\n";
        $total = count($allFiles);
        foreach (array_slice($allFiles, -3) as $offset => $item) {
            $dur = $item['durationMillis'] !== null ? round($item['durationMillis'] / 1000) . 's' : 'N/A';
            echo sprintf("%2d. %s | id=%s | dur=%s\n", $total - 2 + $offset, $item['name'], $item['id'], $dur);
        }
    }
}
