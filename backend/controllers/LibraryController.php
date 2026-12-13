<?php
declare(strict_types=1);

class LibraryController
{
    /**
     * Đọc JSON Request Body an toàn
     *
     * @return array<string, mixed>
     */
    private static function getJsonBody(): array
    {
        $raw = file_get_contents('php://input');
        if ($raw === false || trim($raw) === '') {
            return [];
        }

        $decoded = json_decode($raw, true);
        if (!is_array($decoded)) {
            Response::error('Dữ liệu JSON gửi lên không hợp lệ', 400);
        }

        return $decoded;
    }

    /**
     * GET /api/user/favorites
     */
    public static function getFavorites(): void
    {
        $auth = AuthMiddleware::requireUser();
        $userId = (int) $auth['user_id'];

        $pdo = Database::getConnection();
        $stmt = $pdo->prepare(
            'SELECT
                m.id AS movie_id,
                m.title,
                m.slug,
                m.poster_url,
                m.release_year,
                m.type,
                m.views,
                f.created_at AS favorited_at
             FROM favorites f
             INNER JOIN movies m ON m.id = f.movie_id
             WHERE f.user_id = :user_id
             ORDER BY f.created_at DESC, f.id DESC'
        );
        $stmt->execute([':user_id' => $userId]);
        $rows = $stmt->fetchAll();

        $favorites = array_map(static fn(array $row): array => [
            'movie_id' => (int) $row['movie_id'],
            'title' => $row['title'],
            'slug' => $row['slug'],
            'poster_url' => $row['poster_url'],
            'release_year' => $row['release_year'] !== null ? (int) $row['release_year'] : null,
            'type' => $row['type'],
            'views' => (int) $row['views'],
            'favorited_at' => $row['favorited_at'],
        ], $rows);

        Response::success('Lấy danh sách phim yêu thích thành công', $favorites);
    }

    /**
     * POST /api/user/favorites/{movie_id}
     */
    public static function addFavorite(string $movieIdParam): void
    {
        $auth = AuthMiddleware::requireUser();
        $userId = (int) $auth['user_id'];

        if (!ctype_digit($movieIdParam) || (int) $movieIdParam <= 0) {
            Response::error('ID phim không hợp lệ', 400);
        }

        $movieId = (int) $movieIdParam;
        $pdo = Database::getConnection();

        $movieStmt = $pdo->prepare('SELECT 1 FROM movies WHERE id = :id LIMIT 1');
        $movieStmt->execute([':id' => $movieId]);
        if (!$movieStmt->fetchColumn()) {
            Response::error('Không tìm thấy phim', 404);
        }

        $existsStmt = $pdo->prepare(
            'SELECT 1 FROM favorites WHERE user_id = :user_id AND movie_id = :movie_id LIMIT 1'
        );
        $existsStmt->execute([':user_id' => $userId, ':movie_id' => $movieId]);
        if ($existsStmt->fetchColumn()) {
            Response::error('Phim này đã có trong danh sách yêu thích của bạn', 409);
        }

        $insertStmt = $pdo->prepare(
            'INSERT INTO favorites (user_id, movie_id) VALUES (:user_id, :movie_id)'
        );
        $insertStmt->execute([
            ':user_id' => $userId,
            ':movie_id' => $movieId,
        ]);

        $favStmt = $pdo->prepare(
            'SELECT created_at FROM favorites WHERE user_id = :user_id AND movie_id = :movie_id LIMIT 1'
        );
        $favStmt->execute([':user_id' => $userId, ':movie_id' => $movieId]);
        $favoritedAt = (string) $favStmt->fetchColumn();

        Response::success('Đã thêm phim vào danh sách yêu thích', [
            'movie_id' => $movieId,
            'favorited_at' => $favoritedAt,
        ], 201);
    }

    /**
     * DELETE /api/user/favorites/{movie_id}
     */
    public static function removeFavorite(string $movieIdParam): void
    {
        $auth = AuthMiddleware::requireUser();
        $userId = (int) $auth['user_id'];

        if (!ctype_digit($movieIdParam) || (int) $movieIdParam <= 0) {
            Response::error('ID phim không hợp lệ', 400);
        }

        $movieId = (int) $movieIdParam;
        $pdo = Database::getConnection();

        $stmt = $pdo->prepare(
            'DELETE FROM favorites WHERE user_id = :user_id AND movie_id = :movie_id'
        );
        $stmt->execute([
            ':user_id' => $userId,
            ':movie_id' => $movieId,
        ]);

        if ($stmt->rowCount() === 0) {
            Response::error('Phim không tồn tại trong danh sách yêu thích', 404);
        }

        Response::success('Đã xóa phim khỏi danh sách yêu thích', [
            'movie_id' => $movieId,
        ]);
    }

    /**
     * GET /api/user/history
     */
    public static function getHistory(): void
    {
        $auth = AuthMiddleware::requireUser();
        $userId = (int) $auth['user_id'];

        $pdo = Database::getConnection();
        $stmt = $pdo->prepare(
            'SELECT
                wh.movie_id,
                m.title,
                m.slug,
                m.poster_url,
                m.type,
                wh.episode_id,
                e.episode_number,
                e.title AS episode_title,
                wh.progress_seconds,
                wh.duration_seconds,
                wh.updated_at
             FROM watch_history wh
             INNER JOIN movies m ON m.id = wh.movie_id
             INNER JOIN episodes e ON e.id = wh.episode_id
             WHERE wh.user_id = :user_id
             ORDER BY wh.updated_at DESC, wh.id DESC'
        );
        $stmt->execute([':user_id' => $userId]);
        $rows = $stmt->fetchAll();

        $history = array_map(static fn(array $row): array => [
            'movie_id' => (int) $row['movie_id'],
            'title' => $row['title'],
            'slug' => $row['slug'],
            'poster_url' => $row['poster_url'],
            'type' => $row['type'],
            'episode_id' => (int) $row['episode_id'],
            'episode_number' => (int) $row['episode_number'],
            'episode_title' => $row['episode_title'],
            'progress_seconds' => (int) $row['progress_seconds'],
            'duration_seconds' => (int) $row['duration_seconds'],
            'updated_at' => $row['updated_at'],
        ], $rows);

        Response::success('Lấy lịch sử xem thành công', $history);
    }

    /**
     * POST /api/user/history
     * Lưu hoặc cập nhật tiến độ xem bằng ON DUPLICATE KEY UPDATE
     */
    public static function saveHistory(): void
    {
        $auth = AuthMiddleware::requireUser();
        $userId = (int) $auth['user_id'];

        $body = self::getJsonBody();
        $movieId = isset($body['movie_id']) ? filter_var($body['movie_id'], FILTER_VALIDATE_INT) : false;
        $episodeId = isset($body['episode_id']) ? filter_var($body['episode_id'], FILTER_VALIDATE_INT) : false;
        $progressSeconds = isset($body['progress_seconds']) ? filter_var($body['progress_seconds'], FILTER_VALIDATE_INT) : 0;
        $durationSeconds = isset($body['duration_seconds']) ? filter_var($body['duration_seconds'], FILTER_VALIDATE_INT) : 0;

        if (
            $movieId === false || $movieId <= 0
            || $episodeId === false || $episodeId <= 0
            || $progressSeconds === false || $progressSeconds < 0
            || $durationSeconds === false || $durationSeconds < 0
        ) {
            Response::error('Thiếu thông tin movie_id hoặc episode_id, hoặc số giây không hợp lệ', 400);
        }

        if ($durationSeconds > 0 && $progressSeconds > $durationSeconds) {
            $progressSeconds = $durationSeconds;
        }

        $pdo = Database::getConnection();

        // Đảm bảo tập phim tồn tại và thuộc đúng bộ phim đó
        $epCheck = $pdo->prepare(
            'SELECT 1 FROM episodes WHERE id = :episode_id AND movie_id = :movie_id LIMIT 1'
        );
        $epCheck->execute([
            ':episode_id' => $episodeId,
            ':movie_id' => $movieId,
        ]);
        if (!$epCheck->fetchColumn()) {
            Response::error('Không tìm thấy tập phim tương ứng với bộ phim đã chọn', 404);
        }

        $upsertStmt = $pdo->prepare(
            'INSERT INTO watch_history (user_id, movie_id, episode_id, progress_seconds, duration_seconds)
             VALUES (:user_id, :movie_id, :episode_id, :progress_seconds, :duration_seconds)
             ON DUPLICATE KEY UPDATE
                episode_id = VALUES(episode_id),
                progress_seconds = VALUES(progress_seconds),
                duration_seconds = VALUES(duration_seconds),
                updated_at = CURRENT_TIMESTAMP'
        );
        $upsertStmt->execute([
            ':user_id' => $userId,
            ':movie_id' => $movieId,
            ':episode_id' => $episodeId,
            ':progress_seconds' => $progressSeconds,
            ':duration_seconds' => $durationSeconds,
        ]);

        $fetchStmt = $pdo->prepare(
            'SELECT updated_at FROM watch_history WHERE user_id = :user_id AND movie_id = :movie_id LIMIT 1'
        );
        $fetchStmt->execute([
            ':user_id' => $userId,
            ':movie_id' => $movieId,
        ]);
        $updatedAt = (string) $fetchStmt->fetchColumn();

        Response::success('Đã lưu tiến độ xem phim', [
            'movie_id' => $movieId,
            'episode_id' => $episodeId,
            'progress_seconds' => $progressSeconds,
            'duration_seconds' => $durationSeconds,
            'updated_at' => $updatedAt,
        ]);
    }

    /**
     * DELETE /api/user/history/{movie_id}
     */
    public static function removeHistory(string $movieIdParam): void
    {
        $auth = AuthMiddleware::requireUser();
        $userId = (int) $auth['user_id'];

        if (!ctype_digit($movieIdParam) || (int) $movieIdParam <= 0) {
            Response::error('ID phim không hợp lệ', 400);
        }

        $movieId = (int) $movieIdParam;
        $pdo = Database::getConnection();

        $stmt = $pdo->prepare(
            'DELETE FROM watch_history WHERE user_id = :user_id AND movie_id = :movie_id'
        );
        $stmt->execute([
            ':user_id' => $userId,
            ':movie_id' => $movieId,
        ]);

        if ($stmt->rowCount() === 0) {
            Response::error('Không tìm thấy phim trong lịch sử xem', 404);
        }

        Response::success('Đã xóa phim khỏi lịch sử xem', [
            'movie_id' => $movieId,
        ]);
    }
}
