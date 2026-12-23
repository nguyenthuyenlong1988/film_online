<?php
declare(strict_types=1);

/**
 * Import danh sách tập phim từ videos.json vào bảng episodes của 1 bộ phim
 * - Bỏ qua (skip) các tập đã tồn tại trong DB theo (movie_id, episode_number)
 * - Tự động điền title ("Tập N"), gdrive_id và duration_seconds
 *
 * Cách dùng:
 *   php scripts/import_episodes_from_json.php <movie_id> [path_to_videos.json]
 */

require_once __DIR__ . '/../backend/config/database.php';

$movieId = isset($argv[1]) ? (int) $argv[1] : 0;
$jsonPath = $argv[2] ?? (__DIR__ . '/../videos.json');

if ($movieId <= 0) {
    fwrite(STDERR, "Cách dùng: php scripts/import_episodes_from_json.php <movie_id> [videos.json]\n");
    exit(1);
}

if (!is_file($jsonPath)) {
    fwrite(STDERR, "LỖI: Không tìm thấy file {$jsonPath}\n");
    exit(1);
}

$items = json_decode((string) file_get_contents($jsonPath), true);
if (!is_array($items)) {
    fwrite(STDERR, "LỖI: File JSON không hợp lệ.\n");
    exit(1);
}

function parseEpisodeNumber(string $name, int $fallbackIndex): int
{
    if (preg_match('/(?:tập|tap|episode|ep|e)\s*[-_.#]?\s*(\d+)/iu', $name, $m)) {
        return (int) $m[1];
    }
    if (preg_match('/\b(\d+)\b/u', $name, $m)) {
        return (int) $m[1];
    }
    return $fallbackIndex;
}

$pdo = Database::getConnection();

$movieStmt = $pdo->prepare('SELECT id, title FROM movies WHERE id = :id');
$movieStmt->execute([':id' => $movieId]);
$movie = $movieStmt->fetch(PDO::FETCH_ASSOC);
if (!$movie) {
    fwrite(STDERR, "LỖI: Không tìm thấy phim có id = {$movieId}\n");
    exit(1);
}

$existingStmt = $pdo->prepare('SELECT episode_number FROM episodes WHERE movie_id = :movie_id');
$existingStmt->execute([':movie_id' => $movieId]);
$existingNums = array_flip(array_map('intval', $existingStmt->fetchAll(PDO::FETCH_COLUMN)));

$insertStmt = $pdo->prepare(
    'INSERT INTO episodes (movie_id, episode_number, title, gdrive_id, duration_seconds)
     VALUES (:movie_id, :episode_number, :title, :gdrive_id, :duration_seconds)'
);

$inserted = 0;
$skipped = 0;

$pdo->beginTransaction();
try {
    foreach ($items as $idx => $item) {
        $epNum = parseEpisodeNumber((string) ($item['name'] ?? ''), $idx + 1);
        $gdriveId = trim((string) ($item['id'] ?? ''));
        if ($epNum <= 0 || $gdriveId === '') {
            continue;
        }

        if (isset($existingNums[$epNum])) {
            $skipped++;
            continue;
        }

        $durMs = $item['durationMillis'] ?? null;
        $durationSeconds = ($durMs !== null && is_numeric($durMs))
            ? (int) round(((float) $durMs) / 1000)
            : 0;

        $insertStmt->execute([
            ':movie_id' => $movieId,
            ':episode_number' => $epNum,
            ':title' => 'Tập ' . $epNum,
            ':gdrive_id' => $gdriveId,
            ':duration_seconds' => $durationSeconds,
        ]);

        $existingNums[$epNum] = true;
        $inserted++;
    }
    $pdo->commit();
} catch (Throwable $e) {
    $pdo->rollBack();
    fwrite(STDERR, 'LỖI IMPORT: ' . $e->getMessage() . "\n");
    exit(1);
}

$totalNow = (int) $pdo->query("SELECT COUNT(*) FROM episodes WHERE movie_id = {$movieId}")->fetchColumn();

echo "Phim      : #{$movie['id']} - {$movie['title']}\n";
echo "Đã skip   : {$skipped} tập (đã tồn tại)\n";
echo "Thêm mới  : {$inserted} tập\n";
echo "Tổng tập  : {$totalNow} tập hiện có trong DB localhost\n";
