<?php
declare(strict_types=1);

class AdminController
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
     * Tự động tạo slug thân thiện từ tiêu đề tiếng Việt
     */
    private static function slugify(string $text): string
    {
        $text = mb_strtolower(trim($text), 'UTF-8');

        $vietnameseMap = [
            '/[àáạảãâầấậẩẫăằắặẳẵ]/u' => 'a',
            '/[èéẹẻẽêềếệểễ]/u' => 'e',
            '/[ìíịỉĩ]/u' => 'i',
            '/[òóọỏõôồốộổỗơờớợởỡ]/u' => 'o',
            '/[ùúụủũưừứựửữ]/u' => 'u',
            '/[ỳýỵỷỹ]/u' => 'y',
            '/đ/u' => 'd',
        ];

        foreach ($vietnameseMap as $pattern => $replacement) {
            $text = (string) preg_replace($pattern, $replacement, $text);
        }

        $text = (string) preg_replace('/[^a-z0-9]+/', '-', $text);
        return trim($text, '-');
    }

    /**
     * Tự động tách gdrive_id từ đường link Google Drive đầy đủ hoặc nhận trực tiếp ID
     * Trả về null nếu không thể trích xuất ID hợp lệ
     */
    public static function extractGdriveId(string $input): ?string
    {
        $value = trim($input);
        if ($value === '') {
            return null;
        }

        // 1. Dạng phổ biến: https://drive.google.com/file/d/{ID}/view?usp=sharing hoặc /preview
        if (preg_match('#/d/([a-zA-Z0-9_-]{10,100})#', $value, $matches)) {
            return $matches[1];
        }

        // 2. Dạng query param: https://drive.google.com/open?id={ID} hoặc /uc?id={ID}
        if (preg_match('#[?&]id=([a-zA-Z0-9_-]{10,100})#', $value, $matches)) {
            return $matches[1];
        }

        // 3. Truyền trực tiếp mã gdrive_id thuần (không chứa dấu / hay khoảng trắng)
        if (preg_match('/^[a-zA-Z0-9_-]{10,100}$/', $value)) {
            return $value;
        }

        return null;
    }

    /**
     * Tự động chuyển link chia sẻ ảnh Google Drive (/file/d/{ID}/view, ?id={ID})
     * sang link ảnh trực tiếp hoạt động trong thẻ <img> & CSS background-image
     */
    private static function normalizeImageUrl(?string $url, int $width = 1000): ?string
    {
        if ($url === null) {
            return null;
        }
        $trimmed = trim($url);
        if ($trimmed === '') {
            return null;
        }

        if (preg_match('#drive\.google\.com/(?:file/d/|open\?id=|uc\?[^"\']*id=)([a-zA-Z0-9_-]{10,100})#i', $trimmed, $m)) {
            return sprintf('https://drive.google.com/thumbnail?id=%s&sz=w%d', $m[1], $width);
        }

        return $trimmed;
    }

    /**
     * Format bản ghi phim chuẩn JSON
     *
     * @param array<string, mixed> $row
     * @return array<string, mixed>
     */
    private static function formatMovie(array $row, ?array $topicIds = null, ?array $actorIds = null): array
    {
        $data = [
            'id' => (int) $row['id'],
            'category_id' => (int) $row['category_id'],
            'title' => $row['title'],
            'original_title' => $row['original_title'] ?? null,
            'slug' => $row['slug'],
            'description' => $row['description'],
            'poster_url' => $row['poster_url'],
            'backdrop_url' => $row['backdrop_url'] ?? null,
            'trailer_url' => $row['trailer_url'] ?? null,
            'country' => $row['country'] ?? null,
            'director' => $row['director'] ?? null,
            'release_year' => $row['release_year'] !== null ? (int) $row['release_year'] : null,
            'type' => $row['type'],
            'status' => $row['status'] ?? 'completed',
            'language_type' => $row['language_type'] ?? 'vietsub',
            'imdb_rating' => isset($row['imdb_rating']) && $row['imdb_rating'] !== null ? (float) $row['imdb_rating'] : null,
            'tmdb_rating' => isset($row['tmdb_rating']) && $row['tmdb_rating'] !== null ? (float) $row['tmdb_rating'] : null,
            'is_featured' => isset($row['is_featured']) ? (int) $row['is_featured'] : 0,
            'views' => (int) $row['views'],
            'created_at' => $row['created_at'],
        ];
        if ($topicIds !== null) {
            $data['topic_ids'] = $topicIds;
        }
        if ($actorIds !== null) {
            $data['actor_ids'] = $actorIds;
        }
        return $data;
    }

    private static function parseOptionalRating(mixed $raw, string $label): ?float
    {
        if ($raw === null || $raw === '') {
            return null;
        }
        if (!is_numeric($raw)) {
            Response::error("Điểm {$label} không hợp lệ (0.0 – 10.0)", 400);
        }
        $val = round((float) $raw, 1);
        if ($val < 0.0 || $val > 10.0) {
            Response::error("Điểm {$label} phải nằm trong khoảng 0.0 – 10.0", 400);
        }
        return $val;
    }

    /**
     * Đồng bộ danh sách topic_ids, actor_ids và tên vai diễn (actor_roles) của 1 phim
     *
     * @param array<int, mixed>|null $topicIds
     * @param array<int, mixed>|null $actorIds
     * @param array<string|int, mixed>|null $actorRoles
     */
    private static function syncMovieRelations(PDO $pdo, int $movieId, ?array $topicIds, ?array $actorIds, ?array $actorRoles = null): void
    {
        if ($topicIds !== null) {
            $delT = $pdo->prepare('DELETE FROM movie_topics WHERE movie_id = :mid');
            $delT->execute([':mid' => $movieId]);
            $insT = $pdo->prepare('INSERT IGNORE INTO movie_topics (movie_id, topic_id) VALUES (:mid, :tid)');
            foreach ($topicIds as $tidRaw) {
                $tid = (int) $tidRaw;
                if ($tid > 0) {
                    $insT->execute([':mid' => $movieId, ':tid' => $tid]);
                }
            }
        }
        if ($actorIds !== null) {
            // Giữ lại tên vai diễn cũ nếu client không gửi actor_roles
            $existingRoles = [];
            if ($actorRoles === null) {
                $rStmt = $pdo->prepare('SELECT actor_id, character_name FROM movie_actors WHERE movie_id = :mid');
                $rStmt->execute([':mid' => $movieId]);
                foreach ($rStmt->fetchAll() as $r) {
                    $existingRoles[(int) $r['actor_id']] = $r['character_name'];
                }
            }

            $delA = $pdo->prepare('DELETE FROM movie_actors WHERE movie_id = :mid');
            $delA->execute([':mid' => $movieId]);
            $insA = $pdo->prepare('INSERT IGNORE INTO movie_actors (movie_id, actor_id, character_name) VALUES (:mid, :aid, :role)');
            foreach ($actorIds as $aidRaw) {
                $aid = (int) $aidRaw;
                if ($aid > 0) {
                    $roleVal = null;
                    if ($actorRoles !== null) {
                        $rawRole = $actorRoles[(string) $aid] ?? ($actorRoles[$aid] ?? null);
                        $roleVal = ($rawRole !== null && trim((string) $rawRole) !== '') ? mb_substr(trim((string) $rawRole), 0, 150, 'UTF-8') : null;
                    } else {
                        $roleVal = $existingRoles[$aid] ?? null;
                    }
                    $insA->execute([':mid' => $movieId, ':aid' => $aid, ':role' => $roleVal]);
                }
            }
        }
    }

    /**
     * GET /api/admin/movies/{id}
     * Trả về thông tin đầy đủ 1 phim kèm topic_ids & actor_ids để mở Modal sửa
     */
    public static function getMovieDetail(string $idParam): void
    {
        AuthMiddleware::requireAdmin();
        if (!ctype_digit($idParam) || (int) $idParam <= 0) {
            Response::error('ID phim không hợp lệ', 400);
        }
        $movieId = (int) $idParam;
        $pdo = Database::getConnection();
        $stmt = $pdo->prepare('SELECT * FROM movies WHERE id = :id LIMIT 1');
        $stmt->execute([':id' => $movieId]);
        $movie = $stmt->fetch();
        if (!$movie) {
            Response::error('Không tìm thấy phim', 404);
        }

        $tStmt = $pdo->prepare('SELECT topic_id FROM movie_topics WHERE movie_id = :mid');
        $tStmt->execute([':mid' => $movieId]);
        $topicIds = array_map('intval', $tStmt->fetchAll(PDO::FETCH_COLUMN));

        $aStmt = $pdo->prepare('SELECT actor_id, character_name FROM movie_actors WHERE movie_id = :mid');
        $aStmt->execute([':mid' => $movieId]);
        $actorIds = [];
        $actorRoles = [];
        foreach ($aStmt->fetchAll() as $row) {
            $aid = (int) $row['actor_id'];
            $actorIds[] = $aid;
            $actorRoles[(string) $aid] = $row['character_name'] ?? '';
        }

        $payload = self::formatMovie($movie, $topicIds, $actorIds);
        $payload['actor_roles'] = (object) $actorRoles;

        Response::success('Lấy chi tiết phim thành công', $payload);
    }

    /**
     * PUT /api/admin/movies/{id}/featured
     * Bật/tắt ghim phim lên Hero Slider 1 chạm
     */
    public static function toggleMovieFeatured(string $idParam): void
    {
        AuthMiddleware::requireAdmin();
        if (!ctype_digit($idParam) || (int) $idParam <= 0) {
            Response::error('ID phim không hợp lệ', 400);
        }
        $movieId = (int) $idParam;
        $body = self::getJsonBody();
        $isFeatured = !empty($body['is_featured']) ? 1 : 0;

        $pdo = Database::getConnection();
        $stmt = $pdo->prepare('UPDATE movies SET is_featured = :feat WHERE id = :id');
        $stmt->execute([':feat' => $isFeatured, ':id' => $movieId]);

        Response::success(
            $isFeatured === 1 ? 'Đã ghim phim lên Hero Slider' : 'Đã bỏ ghim phim khỏi Hero Slider',
            ['id' => $movieId, 'is_featured' => $isFeatured]
        );
    }

    /**
     * Format bản ghi tập phim chuẩn JSON
     *
     * @param array<string, mixed> $row
     * @return array<string, mixed>
     */
    private static function formatEpisode(array $row): array
    {
        return [
            'id' => (int) $row['id'],
            'movie_id' => (int) $row['movie_id'],
            'episode_number' => (int) $row['episode_number'],
            'title' => $row['title'],
            'gdrive_id' => $row['gdrive_id'],
            'backup_gdrive_id' => $row['backup_gdrive_id'],
            'duration_seconds' => (int) ($row['duration_seconds'] ?? 0),
        ];
    }

    // ========================================================================
    // QUẢN LÝ PHIM (CRUD MOVIES)
    // ========================================================================

    /**
     * POST /api/admin/movies
     */
    public static function createMovie(): void
    {
        AuthMiddleware::requireAdmin();

        $body = self::getJsonBody();
        $categoryId = isset($body['category_id']) ? filter_var($body['category_id'], FILTER_VALIDATE_INT) : false;
        $title = trim((string) ($body['title'] ?? ''));
        $originalTitle = isset($body['original_title']) && trim((string) $body['original_title']) !== ''
            ? trim((string) $body['original_title'])
            : null;
        $slugInput = trim((string) ($body['slug'] ?? ''));
        $description = isset($body['description']) ? trim((string) $body['description']) : null;
        $posterUrl = self::normalizeImageUrl(isset($body['poster_url']) ? (string) $body['poster_url'] : null, 1000);
        $backdropUrl = self::normalizeImageUrl(isset($body['backdrop_url']) ? (string) $body['backdrop_url'] : null, 1600);
        $trailerUrl = isset($body['trailer_url']) && trim((string) $body['trailer_url']) !== ''
            ? trim((string) $body['trailer_url'])
            : null;
        $country = isset($body['country']) && trim((string) $body['country']) !== ''
            ? trim((string) $body['country'])
            : 'Mỹ';
        $director = isset($body['director']) && trim((string) $body['director']) !== ''
            ? trim((string) $body['director'])
            : null;
        $releaseYearRaw = $body['release_year'] ?? null;
        $type = trim((string) ($body['type'] ?? 'single'));
        $status = trim((string) ($body['status'] ?? 'completed'));
        $languageType = trim((string) ($body['language_type'] ?? 'vietsub'));
        $imdbRating = self::parseOptionalRating($body['imdb_rating'] ?? null, 'IMDb');
        $tmdbRating = self::parseOptionalRating($body['tmdb_rating'] ?? null, 'TMDb');
        $isFeatured = !empty($body['is_featured']) ? 1 : 0;
        $topicIds = isset($body['topic_ids']) && is_array($body['topic_ids']) ? $body['topic_ids'] : [];
        $actorIds = isset($body['actor_ids']) && is_array($body['actor_ids']) ? $body['actor_ids'] : [];
        $actorRoles = isset($body['actor_roles']) && is_array($body['actor_roles']) ? $body['actor_roles'] : null;

        if (!in_array($status, ['upcoming', 'ongoing', 'completed'], true)) {
            $status = 'completed';
        }
        if (!in_array($languageType, ['vietsub', 'thuyetminh', 'longtieng', 'bilingual'], true)) {
            $languageType = 'vietsub';
        }

        if ($categoryId === false || $categoryId <= 0 || $title === '') {
            Response::error('Vui lòng nhập đầy đủ category_id và title của phim', 400);
        }

        if (!in_array($type, ['single', 'series'], true)) {
            Response::error('Loại phim (type) chỉ chấp nhận single hoặc series', 400);
        }

        $releaseYear = null;
        if ($releaseYearRaw !== null && $releaseYearRaw !== '') {
            $yearInt = filter_var($releaseYearRaw, FILTER_VALIDATE_INT);
            if ($yearInt === false || $yearInt < 1900 || $yearInt > 2100) {
                Response::error('Năm phát hành (release_year) không hợp lệ', 400);
            }
            $releaseYear = $yearInt;
        }

        $slug = $slugInput !== '' ? self::slugify($slugInput) : self::slugify($title);
        if ($slug === '') {
            Response::error('Không thể tạo slug hợp lệ cho phim', 400);
        }

        $pdo = Database::getConnection();

        $catStmt = $pdo->prepare('SELECT 1 FROM categories WHERE id = :id LIMIT 1');
        $catStmt->execute([':id' => $categoryId]);
        if (!$catStmt->fetchColumn()) {
            Response::error('Thể loại (category_id) không tồn tại', 400);
        }

        $slugStmt = $pdo->prepare('SELECT 1 FROM movies WHERE slug = :slug LIMIT 1');
        $slugStmt->execute([':slug' => $slug]);
        if ($slugStmt->fetchColumn()) {
            Response::error('Slug phim đã tồn tại, vui lòng chọn slug khác', 409);
        }

        $pdo->beginTransaction();
        try {
            $insertStmt = $pdo->prepare(
                'INSERT INTO movies (category_id, title, original_title, slug, description, poster_url, backdrop_url, trailer_url, country, director, release_year, type, status, language_type, imdb_rating, tmdb_rating, is_featured)
                 VALUES (:category_id, :title, :original_title, :slug, :description, :poster_url, :backdrop_url, :trailer_url, :country, :director, :release_year, :type, :status, :language_type, :imdb_rating, :tmdb_rating, :is_featured)'
            );
            $insertStmt->execute([
                ':category_id' => $categoryId,
                ':title' => $title,
                ':original_title' => $originalTitle,
                ':slug' => $slug,
                ':description' => $description !== '' ? $description : null,
                ':poster_url' => $posterUrl !== '' ? $posterUrl : null,
                ':backdrop_url' => $backdropUrl !== '' ? $backdropUrl : null,
                ':trailer_url' => $trailerUrl,
                ':country' => $country,
                ':director' => $director,
                ':release_year' => $releaseYear,
                ':type' => $type,
                ':status' => $status,
                ':language_type' => $languageType,
                ':imdb_rating' => $imdbRating,
                ':tmdb_rating' => $tmdbRating,
                ':is_featured' => $isFeatured,
            ]);

            $newId = (int) $pdo->lastInsertId();
            self::syncMovieRelations($pdo, $newId, $topicIds, $actorIds, $actorRoles);
            $pdo->commit();
        } catch (Throwable $e) {
            $pdo->rollBack();
            throw $e;
        }

        $fetchStmt = $pdo->prepare('SELECT * FROM movies WHERE id = :id LIMIT 1');
        $fetchStmt->execute([':id' => $newId]);
        $movie = $fetchStmt->fetch();

        Response::success('Thêm phim mới thành công', self::formatMovie($movie, array_map('intval', $topicIds), array_map('intval', $actorIds)), 201);
    }

    /**
     * PUT /api/admin/movies/{id}
     */
    public static function updateMovie(string $idParam): void
    {
        AuthMiddleware::requireAdmin();

        if (!ctype_digit($idParam) || (int) $idParam <= 0) {
            Response::error('ID phim không hợp lệ', 400);
        }

        $movieId = (int) $idParam;
        $pdo = Database::getConnection();

        $existingStmt = $pdo->prepare('SELECT * FROM movies WHERE id = :id LIMIT 1');
        $existingStmt->execute([':id' => $movieId]);
        $existing = $existingStmt->fetch();

        if (!$existing) {
            Response::error('Không tìm thấy phim cần cập nhật', 404);
        }

        $body = self::getJsonBody();

        $categoryId = array_key_exists('category_id', $body)
            ? filter_var($body['category_id'], FILTER_VALIDATE_INT)
            : (int) $existing['category_id'];

        $title = array_key_exists('title', $body)
            ? trim((string) $body['title'])
            : (string) $existing['title'];

        $originalTitle = array_key_exists('original_title', $body)
            ? (trim((string) $body['original_title']) !== '' ? trim((string) $body['original_title']) : null)
            : ($existing['original_title'] ?? null);

        $slug = array_key_exists('slug', $body)
            ? self::slugify((string) $body['slug'])
            : (string) $existing['slug'];

        $description = array_key_exists('description', $body)
            ? (trim((string) $body['description']) !== '' ? trim((string) $body['description']) : null)
            : $existing['description'];

        $posterUrl = array_key_exists('poster_url', $body)
            ? self::normalizeImageUrl($body['poster_url'] !== null ? (string) $body['poster_url'] : null, 1000)
            : $existing['poster_url'];

        $backdropUrl = array_key_exists('backdrop_url', $body)
            ? self::normalizeImageUrl($body['backdrop_url'] !== null ? (string) $body['backdrop_url'] : null, 1600)
            : ($existing['backdrop_url'] ?? null);

        $trailerUrl = array_key_exists('trailer_url', $body)
            ? (trim((string) ($body['trailer_url'] ?? '')) !== '' ? trim((string) $body['trailer_url']) : null)
            : ($existing['trailer_url'] ?? null);

        $country = array_key_exists('country', $body)
            ? (trim((string) $body['country']) !== '' ? trim((string) $body['country']) : 'Mỹ')
            : ($existing['country'] ?? 'Mỹ');

        $director = array_key_exists('director', $body)
            ? (trim((string) ($body['director'] ?? '')) !== '' ? trim((string) $body['director']) : null)
            : ($existing['director'] ?? null);

        $type = array_key_exists('type', $body)
            ? trim((string) $body['type'])
            : (string) $existing['type'];

        $status = array_key_exists('status', $body)
            ? trim((string) $body['status'])
            : (string) ($existing['status'] ?? 'completed');
        if (!in_array($status, ['upcoming', 'ongoing', 'completed'], true)) {
            $status = 'completed';
        }

        $languageType = array_key_exists('language_type', $body)
            ? trim((string) $body['language_type'])
            : (string) ($existing['language_type'] ?? 'vietsub');
        if (!in_array($languageType, ['vietsub', 'thuyetminh', 'longtieng', 'bilingual'], true)) {
            $languageType = 'vietsub';
        }

        $imdbRating = array_key_exists('imdb_rating', $body)
            ? self::parseOptionalRating($body['imdb_rating'], 'IMDb')
            : (isset($existing['imdb_rating']) && $existing['imdb_rating'] !== null ? (float) $existing['imdb_rating'] : null);

        $tmdbRating = array_key_exists('tmdb_rating', $body)
            ? self::parseOptionalRating($body['tmdb_rating'], 'TMDb')
            : (isset($existing['tmdb_rating']) && $existing['tmdb_rating'] !== null ? (float) $existing['tmdb_rating'] : null);

        $isFeatured = array_key_exists('is_featured', $body)
            ? (!empty($body['is_featured']) ? 1 : 0)
            : (int) ($existing['is_featured'] ?? 0);

        $topicIds = array_key_exists('topic_ids', $body) && is_array($body['topic_ids']) ? $body['topic_ids'] : null;
        $actorIds = array_key_exists('actor_ids', $body) && is_array($body['actor_ids']) ? $body['actor_ids'] : null;
        $actorRoles = array_key_exists('actor_roles', $body) && is_array($body['actor_roles']) ? $body['actor_roles'] : null;

        $releaseYear = $existing['release_year'] !== null ? (int) $existing['release_year'] : null;
        if (array_key_exists('release_year', $body)) {
            if ($body['release_year'] === null || $body['release_year'] === '') {
                $releaseYear = null;
            } else {
                $yearInt = filter_var($body['release_year'], FILTER_VALIDATE_INT);
                if ($yearInt === false || $yearInt < 1900 || $yearInt > 2100) {
                    Response::error('Năm phát hành (release_year) không hợp lệ', 400);
                }
                $releaseYear = $yearInt;
            }
        }

        if ($categoryId === false || $categoryId <= 0 || $title === '' || $slug === '') {
            Response::error('Dữ liệu cập nhật phim không hợp lệ (category_id, title, slug)', 400);
        }

        if (!in_array($type, ['single', 'series'], true)) {
            Response::error('Loại phim (type) chỉ chấp nhận single hoặc series', 400);
        }

        $catStmt = $pdo->prepare('SELECT 1 FROM categories WHERE id = :id LIMIT 1');
        $catStmt->execute([':id' => $categoryId]);
        if (!$catStmt->fetchColumn()) {
            Response::error('Thể loại (category_id) không tồn tại', 400);
        }

        $slugStmt = $pdo->prepare('SELECT 1 FROM movies WHERE slug = :slug AND id <> :id LIMIT 1');
        $slugStmt->execute([':slug' => $slug, ':id' => $movieId]);
        if ($slugStmt->fetchColumn()) {
            Response::error('Slug phim đã được sử dụng bởi phim khác', 409);
        }

        $pdo->beginTransaction();
        try {
            $updateStmt = $pdo->prepare(
                'UPDATE movies
                 SET category_id = :category_id,
                     title = :title,
                     original_title = :original_title,
                     slug = :slug,
                     description = :description,
                     poster_url = :poster_url,
                     backdrop_url = :backdrop_url,
                     trailer_url = :trailer_url,
                     country = :country,
                     director = :director,
                     release_year = :release_year,
                     type = :type,
                     status = :status,
                     language_type = :language_type,
                     imdb_rating = :imdb_rating,
                     tmdb_rating = :tmdb_rating,
                     is_featured = :is_featured
                 WHERE id = :id'
            );
            $updateStmt->execute([
                ':category_id' => $categoryId,
                ':title' => $title,
                ':original_title' => $originalTitle,
                ':slug' => $slug,
                ':description' => $description,
                ':poster_url' => $posterUrl,
                ':backdrop_url' => $backdropUrl,
                ':trailer_url' => $trailerUrl,
                ':country' => $country,
                ':director' => $director,
                ':release_year' => $releaseYear,
                ':type' => $type,
                ':status' => $status,
                ':language_type' => $languageType,
                ':imdb_rating' => $imdbRating,
                ':tmdb_rating' => $tmdbRating,
                ':is_featured' => $isFeatured,
                ':id' => $movieId,
            ]);
            self::syncMovieRelations($pdo, $movieId, $topicIds, $actorIds, $actorRoles);
            $pdo->commit();
        } catch (Throwable $e) {
            $pdo->rollBack();
            throw $e;
        }

        $fetchStmt = $pdo->prepare('SELECT * FROM movies WHERE id = :id LIMIT 1');
        $fetchStmt->execute([':id' => $movieId]);
        $updated = $fetchStmt->fetch();

        Response::success('Cập nhật thông tin phim thành công', self::formatMovie($updated));
    }

    /**
     * DELETE /api/admin/movies/{id}
     */
    public static function deleteMovie(string $idParam): void
    {
        AuthMiddleware::requireAdmin();

        if (!ctype_digit($idParam) || (int) $idParam <= 0) {
            Response::error('ID phim không hợp lệ', 400);
        }

        $movieId = (int) $idParam;
        $pdo = Database::getConnection();

        $stmt = $pdo->prepare('DELETE FROM movies WHERE id = :id');
        $stmt->execute([':id' => $movieId]);

        if ($stmt->rowCount() === 0) {
            Response::error('Không tìm thấy phim để xóa', 404);
        }

        Response::success('Xóa phim thành công', ['id' => $movieId]);
    }

    // ========================================================================
    // QUẢN LÝ TẬP PHIM (CRUD EPISODES)
    // ========================================================================

    /**
     * POST /api/admin/episodes
     */
    public static function createEpisode(): void
    {
        AuthMiddleware::requireAdmin();

        $body = self::getJsonBody();
        $movieId = isset($body['movie_id']) ? filter_var($body['movie_id'], FILTER_VALIDATE_INT) : false;
        $episodeNumber = isset($body['episode_number']) ? filter_var($body['episode_number'], FILTER_VALIDATE_INT) : false;
        $title = trim((string) ($body['title'] ?? ''));

        $gdriveRaw = (string) ($body['gdrive_url_or_id'] ?? $body['gdrive_id'] ?? '');
        $backupRaw = $body['backup_gdrive_url_or_id'] ?? $body['backup_gdrive_id'] ?? null;

        if ($movieId === false || $movieId <= 0 || $episodeNumber === false || $episodeNumber <= 0 || $title === '') {
            Response::error('Vui lòng nhập đầy đủ movie_id, episode_number và title của tập phim', 400);
        }

        $gdriveId = self::extractGdriveId($gdriveRaw);
        if ($gdriveId === null) {
            Response::error('Không thể tách gdrive_id từ đường dẫn Google Drive cung cấp', 400);
        }

        $backupGdriveId = null;
        if ($backupRaw !== null && trim((string) $backupRaw) !== '') {
            $backupGdriveId = self::extractGdriveId((string) $backupRaw);
            if ($backupGdriveId === null) {
                Response::error('Không thể tách backup_gdrive_id từ đường dẫn Google Drive dự phòng', 400);
            }
        }

        $pdo = Database::getConnection();

        $movieStmt = $pdo->prepare('SELECT 1 FROM movies WHERE id = :id LIMIT 1');
        $movieStmt->execute([':id' => $movieId]);
        if (!$movieStmt->fetchColumn()) {
            Response::error('Không tìm thấy bộ phim tương ứng', 404);
        }

        $dupStmt = $pdo->prepare(
            'SELECT 1 FROM episodes WHERE movie_id = :movie_id AND episode_number = :episode_number LIMIT 1'
        );
        $dupStmt->execute([
            ':movie_id' => $movieId,
            ':episode_number' => $episodeNumber,
        ]);
        if ($dupStmt->fetchColumn()) {
            Response::error('Số tập này đã tồn tại trong bộ phim', 409);
        }

        // Tự động lấy tổng thời lượng video từ Google Drive API v3 (trừ khi admin truyền thủ công)
        $durationSeconds = 0;
        if (isset($body['duration_seconds']) && filter_var($body['duration_seconds'], FILTER_VALIDATE_INT) !== false && (int) $body['duration_seconds'] > 0) {
            $durationSeconds = (int) $body['duration_seconds'];
        } else {
            $fetchedDuration = GoogleDriveHelper::fetchVideoDurationSeconds($gdriveId);
            if ($fetchedDuration !== null && $fetchedDuration > 0) {
                $durationSeconds = $fetchedDuration;
            }
        }

        $insertStmt = $pdo->prepare(
            'INSERT INTO episodes (movie_id, episode_number, title, gdrive_id, backup_gdrive_id, duration_seconds)
             VALUES (:movie_id, :episode_number, :title, :gdrive_id, :backup_gdrive_id, :duration_seconds)'
        );
        $insertStmt->execute([
            ':movie_id' => $movieId,
            ':episode_number' => $episodeNumber,
            ':title' => $title,
            ':gdrive_id' => $gdriveId,
            ':backup_gdrive_id' => $backupGdriveId,
            ':duration_seconds' => $durationSeconds,
        ]);

        $newId = (int) $pdo->lastInsertId();
        $fetchStmt = $pdo->prepare('SELECT * FROM episodes WHERE id = :id LIMIT 1');
        $fetchStmt->execute([':id' => $newId]);
        $episode = $fetchStmt->fetch();

        Response::success('Thêm tập phim mới thành công', self::formatEpisode($episode), 201);
    }

    /**
     * PUT /api/admin/episodes/{id}
     */
    public static function updateEpisode(string $idParam): void
    {
        AuthMiddleware::requireAdmin();

        if (!ctype_digit($idParam) || (int) $idParam <= 0) {
            Response::error('ID tập phim không hợp lệ', 400);
        }

        $episodeId = (int) $idParam;
        $pdo = Database::getConnection();

        $existingStmt = $pdo->prepare('SELECT * FROM episodes WHERE id = :id LIMIT 1');
        $existingStmt->execute([':id' => $episodeId]);
        $existing = $existingStmt->fetch();

        if (!$existing) {
            Response::error('Không tìm thấy tập phim cần cập nhật', 404);
        }

        $body = self::getJsonBody();
        $movieId = (int) $existing['movie_id'];

        $episodeNumber = array_key_exists('episode_number', $body)
            ? filter_var($body['episode_number'], FILTER_VALIDATE_INT)
            : (int) $existing['episode_number'];

        $title = array_key_exists('title', $body)
            ? trim((string) $body['title'])
            : (string) $existing['title'];

        $originalTitle = array_key_exists('original_title', $body)
            ? (trim((string) $body['original_title']) !== '' ? trim((string) $body['original_title']) : null)
            : ($existing['original_title'] ?? null);

        if ($episodeNumber === false || $episodeNumber <= 0 || $title === '') {
            Response::error('episode_number và title không hợp lệ', 400);
        }

        $gdriveId = (string) $existing['gdrive_id'];
        if (array_key_exists('gdrive_url_or_id', $body) || array_key_exists('gdrive_id', $body)) {
            $raw = (string) ($body['gdrive_url_or_id'] ?? $body['gdrive_id'] ?? '');
            $extracted = self::extractGdriveId($raw);
            if ($extracted === null) {
                Response::error('Không thể tách gdrive_id từ đường dẫn Google Drive cung cấp', 400);
            }
            $gdriveId = $extracted;
        }

        $backupGdriveId = $existing['backup_gdrive_id'];
        if (array_key_exists('backup_gdrive_url_or_id', $body) || array_key_exists('backup_gdrive_id', $body)) {
            $backupRaw = $body['backup_gdrive_url_or_id'] ?? $body['backup_gdrive_id'] ?? null;
            if ($backupRaw === null || trim((string) $backupRaw) === '') {
                $backupGdriveId = null;
            } else {
                $extractedBackup = self::extractGdriveId((string) $backupRaw);
                if ($extractedBackup === null) {
                    Response::error('Không thể tách backup_gdrive_id từ đường dẫn Google Drive dự phòng', 400);
                }
                $backupGdriveId = $extractedBackup;
            }
        }

        $dupStmt = $pdo->prepare(
            'SELECT 1 FROM episodes WHERE movie_id = :movie_id AND episode_number = :episode_number AND id <> :id LIMIT 1'
        );
        $dupStmt->execute([
            ':movie_id' => $movieId,
            ':episode_number' => $episodeNumber,
            ':id' => $episodeId,
        ]);
        if ($dupStmt->fetchColumn()) {
            Response::error('Số tập này đã tồn tại trong bộ phim', 409);
        }

        $durationSeconds = (int) ($existing['duration_seconds'] ?? 0);
        if (array_key_exists('duration_seconds', $body) && filter_var($body['duration_seconds'], FILTER_VALIDATE_INT) !== false && (int) $body['duration_seconds'] >= 0) {
            $durationSeconds = (int) $body['duration_seconds'];
        } elseif ($gdriveId !== (string) $existing['gdrive_id'] || $durationSeconds <= 0) {
            $fetchedDuration = GoogleDriveHelper::fetchVideoDurationSeconds($gdriveId);
            if ($fetchedDuration !== null && $fetchedDuration > 0) {
                $durationSeconds = $fetchedDuration;
            }
        }

        $updateStmt = $pdo->prepare(
            'UPDATE episodes
             SET episode_number = :episode_number,
                 title = :title,
                 gdrive_id = :gdrive_id,
                 backup_gdrive_id = :backup_gdrive_id,
                 duration_seconds = :duration_seconds
             WHERE id = :id'
        );
        $updateStmt->execute([
            ':episode_number' => $episodeNumber,
            ':title' => $title,
            ':gdrive_id' => $gdriveId,
            ':backup_gdrive_id' => $backupGdriveId,
            ':duration_seconds' => $durationSeconds,
            ':id' => $episodeId,
        ]);

        $fetchStmt = $pdo->prepare('SELECT * FROM episodes WHERE id = :id LIMIT 1');
        $fetchStmt->execute([':id' => $episodeId]);
        $updated = $fetchStmt->fetch();

        Response::success('Cập nhật tập phim thành công', self::formatEpisode($updated));
    }

    /**
     * DELETE /api/admin/episodes/{id}
     */
    public static function deleteEpisode(string $idParam): void
    {
        AuthMiddleware::requireAdmin();

        if (!ctype_digit($idParam) || (int) $idParam <= 0) {
            Response::error('ID tập phim không hợp lệ', 400);
        }

        $episodeId = (int) $idParam;
        $pdo = Database::getConnection();

        $stmt = $pdo->prepare('DELETE FROM episodes WHERE id = :id');
        $stmt->execute([':id' => $episodeId]);

        if ($stmt->rowCount() === 0) {
            Response::error('Không tìm thấy tập phim để xóa', 404);
        }

        Response::success('Xóa tập phim thành công', ['id' => $episodeId]);
    }

    // ========================================================================
    // QUẢN LÝ NGƯỜI DÙNG (USER MANAGEMENT)
    // ========================================================================

    /**
     * GET /api/admin/users?search=&role=&page=&limit=
     */
    public static function getUsers(): void
    {
        AuthMiddleware::requireAdmin();

        $search = isset($_GET['search']) ? trim((string) $_GET['search']) : '';
        $role = isset($_GET['role']) ? trim((string) $_GET['role']) : '';
        $pageRaw = $_GET['page'] ?? '1';
        $limitRaw = $_GET['limit'] ?? '20';

        if (!ctype_digit((string) $pageRaw) || !ctype_digit((string) $limitRaw)) {
            Response::error('Tham số phân trang không hợp lệ', 400);
        }

        $page = (int) $pageRaw;
        $limit = (int) $limitRaw;
        if ($page < 1 || $limit < 1 || $limit > 100) {
            Response::error('Tham số phân trang không hợp lệ', 400);
        }

        if ($role !== '' && !in_array($role, ['admin', 'user'], true)) {
            Response::error('Tham số role chỉ chấp nhận admin hoặc user', 400);
        }

        $where = [];
        $params = [];

        if ($search !== '') {
            $where[] = '(username LIKE :search_u OR email LIKE :search_e)';
            $params[':search_u'] = '%' . $search . '%';
            $params[':search_e'] = '%' . $search . '%';
        }

        if ($role !== '') {
            $where[] = 'role = :role';
            $params[':role'] = $role;
        }

        $whereSql = $where !== [] ? 'WHERE ' . implode(' AND ', $where) : '';
        $pdo = Database::getConnection();

        $countStmt = $pdo->prepare("SELECT COUNT(*) FROM users {$whereSql}");
        $countStmt->execute($params);
        $totalItems = (int) $countStmt->fetchColumn();

        $offset = ($page - 1) * $limit;
        $stmt = $pdo->prepare(
            "SELECT id, username, email, avatar_url, role, created_at
             FROM users
             {$whereSql}
             ORDER BY created_at DESC, id DESC
             LIMIT :limit OFFSET :offset"
        );
        foreach ($params as $key => $value) {
            $stmt->bindValue($key, $value, PDO::PARAM_STR);
        }
        $stmt->bindValue(':limit', $limit, PDO::PARAM_INT);
        $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
        $stmt->execute();
        $rows = $stmt->fetchAll();

        $items = array_map(static fn(array $row): array => [
            'id' => (int) $row['id'],
            'username' => $row['username'],
            'email' => $row['email'],
            'avatar_url' => $row['avatar_url'],
            'role' => $row['role'],
            'created_at' => $row['created_at'],
        ], $rows);

        $totalPages = $totalItems > 0 ? (int) ceil($totalItems / $limit) : 0;

        Response::success('Lấy danh sách người dùng thành công', [
            'items' => $items,
            'pagination' => [
                'page' => $page,
                'limit' => $limit,
                'total_items' => $totalItems,
                'total_pages' => $totalPages,
            ],
        ]);
    }

    /**
     * PUT /api/admin/users/{id}/role
     */
    public static function updateUserRole(string $idParam): void
    {
        $auth = AuthMiddleware::requireAdmin();

        if (!ctype_digit($idParam) || (int) $idParam <= 0) {
            Response::error('ID người dùng không hợp lệ', 400);
        }

        $userId = (int) $idParam;
        if ((int) $auth['user_id'] === $userId) {
            Response::error('Không thể tự thay đổi vai trò của chính tài khoản đang đăng nhập', 400);
        }

        $body = self::getJsonBody();
        $role = trim((string) ($body['role'] ?? ''));
        if (!in_array($role, ['admin', 'user'], true)) {
            Response::error('Vai trò (role) chỉ chấp nhận admin hoặc user', 400);
        }

        $pdo = Database::getConnection();
        $checkStmt = $pdo->prepare('SELECT id, username, email FROM users WHERE id = :id LIMIT 1');
        $checkStmt->execute([':id' => $userId]);
        $user = $checkStmt->fetch();

        if (!$user) {
            Response::error('Không tìm thấy tài khoản người dùng', 404);
        }

        $updateStmt = $pdo->prepare('UPDATE users SET role = :role WHERE id = :id');
        $updateStmt->execute([
            ':role' => $role,
            ':id' => $userId,
        ]);

        Response::success('Cập nhật vai trò người dùng thành công', [
            'id' => (int) $user['id'],
            'username' => $user['username'],
            'email' => $user['email'],
            'role' => $role,
        ]);
    }

    /**
     * DELETE /api/admin/users/{id}
     */
    public static function deleteUser(string $idParam): void
    {
        $auth = AuthMiddleware::requireAdmin();

        if (!ctype_digit($idParam) || (int) $idParam <= 0) {
            Response::error('ID người dùng không hợp lệ', 400);
        }

        $userId = (int) $idParam;
        if ((int) $auth['user_id'] === $userId) {
            Response::error('Không thể tự xóa chính tài khoản đang đăng nhập', 400);
        }

        $pdo = Database::getConnection();
        $stmt = $pdo->prepare('DELETE FROM users WHERE id = :id');
        $stmt->execute([':id' => $userId]);

        if ($stmt->rowCount() === 0) {
            Response::error('Không tìm thấy tài khoản người dùng để xóa', 404);
        }

        Response::success('Xóa tài khoản người dùng thành công', ['id' => $userId]);
    }

    // ========================================================================
    // QUẢN LÝ THỂ LOẠI (CRUD CATEGORIES)
    // ========================================================================

    /**
     * GET /api/admin/categories
     */
    public static function getCategories(): void
    {
        AuthMiddleware::requireAdmin();

        $pdo = Database::getConnection();
        $stmt = $pdo->query(
            'SELECT c.id, c.name, c.slug, COUNT(m.id) AS movie_count
             FROM categories c
             LEFT JOIN movies m ON m.category_id = c.id
             GROUP BY c.id, c.name, c.slug
             ORDER BY c.id ASC'
        );
        $rows = $stmt->fetchAll();

        $items = array_map(static fn(array $row): array => [
            'id' => (int) $row['id'],
            'name' => $row['name'],
            'slug' => $row['slug'],
            'movie_count' => (int) $row['movie_count'],
        ], $rows);

        Response::success('Lấy danh sách thể loại thành công', $items);
    }

    /**
     * POST /api/admin/categories
     */
    public static function createCategory(): void
    {
        AuthMiddleware::requireAdmin();

        $body = self::getJsonBody();
        $name = trim((string) ($body['name'] ?? ''));
        $slugInput = trim((string) ($body['slug'] ?? ''));

        if ($name === '') {
            Response::error('Vui lòng nhập tên thể loại', 400);
        }

        $slug = $slugInput !== '' ? self::slugify($slugInput) : self::slugify($name);
        if ($slug === '') {
            Response::error('Không thể tạo slug hợp lệ cho thể loại', 400);
        }

        $pdo = Database::getConnection();
        $dupStmt = $pdo->prepare('SELECT 1 FROM categories WHERE slug = :slug OR name = :name LIMIT 1');
        $dupStmt->execute([':slug' => $slug, ':name' => $name]);
        if ($dupStmt->fetchColumn()) {
            Response::error('Thể loại hoặc slug này đã tồn tại', 409);
        }

        $insertStmt = $pdo->prepare('INSERT INTO categories (name, slug) VALUES (:name, :slug)');
        $insertStmt->execute([':name' => $name, ':slug' => $slug]);

        Response::success('Thêm thể loại thành công', [
            'id' => (int) $pdo->lastInsertId(),
            'name' => $name,
            'slug' => $slug,
        ], 201);
    }

    /**
     * PUT /api/admin/categories/{id}
     */
    public static function updateCategory(string $idParam): void
    {
        AuthMiddleware::requireAdmin();

        if (!ctype_digit($idParam) || (int) $idParam <= 0) {
            Response::error('ID thể loại không hợp lệ', 400);
        }

        $categoryId = (int) $idParam;
        $pdo = Database::getConnection();

        $existingStmt = $pdo->prepare('SELECT * FROM categories WHERE id = :id LIMIT 1');
        $existingStmt->execute([':id' => $categoryId]);
        $existing = $existingStmt->fetch();
        if (!$existing) {
            Response::error('Không tìm thấy thể loại cần cập nhật', 404);
        }

        $body = self::getJsonBody();
        $name = array_key_exists('name', $body) ? trim((string) $body['name']) : (string) $existing['name'];
        $slugInput = array_key_exists('slug', $body) ? trim((string) $body['slug']) : '';
        $slug = $slugInput !== '' ? self::slugify($slugInput) : self::slugify($name);

        if ($name === '' || $slug === '') {
            Response::error('Tên và slug thể loại không hợp lệ', 400);
        }

        $dupStmt = $pdo->prepare(
            'SELECT 1 FROM categories WHERE (slug = :slug OR name = :name) AND id <> :id LIMIT 1'
        );
        $dupStmt->execute([':slug' => $slug, ':name' => $name, ':id' => $categoryId]);
        if ($dupStmt->fetchColumn()) {
            Response::error('Tên hoặc slug thể loại đã được sử dụng', 409);
        }

        $updateStmt = $pdo->prepare('UPDATE categories SET name = :name, slug = :slug WHERE id = :id');
        $updateStmt->execute([':name' => $name, ':slug' => $slug, ':id' => $categoryId]);

        Response::success('Cập nhật thể loại thành công', [
            'id' => $categoryId,
            'name' => $name,
            'slug' => $slug,
        ]);
    }

    /**
     * DELETE /api/admin/categories/{id}
     */
    public static function deleteCategory(string $idParam): void
    {
        AuthMiddleware::requireAdmin();

        if (!ctype_digit($idParam) || (int) $idParam <= 0) {
            Response::error('ID thể loại không hợp lệ', 400);
        }

        $categoryId = (int) $idParam;
        $pdo = Database::getConnection();

        $checkStmt = $pdo->prepare('SELECT 1 FROM categories WHERE id = :id LIMIT 1');
        $checkStmt->execute([':id' => $categoryId]);
        if (!$checkStmt->fetchColumn()) {
            Response::error('Không tìm thấy thể loại để xóa', 404);
        }

        $movieCountStmt = $pdo->prepare('SELECT COUNT(*) FROM movies WHERE category_id = :id');
        $movieCountStmt->execute([':id' => $categoryId]);
        if ((int) $movieCountStmt->fetchColumn() > 0) {
            Response::error('Không thể xóa thể loại đang có phim liên kết', 409);
        }

        $delStmt = $pdo->prepare('DELETE FROM categories WHERE id = :id');
        $delStmt->execute([':id' => $categoryId]);

        Response::success('Xóa thể loại thành công', ['id' => $categoryId]);
    }

    // ========================================================================
    // QUẢN LÝ QUỐC GIA (CRUD COUNTRIES)
    // ========================================================================

    /**
     * GET /api/admin/countries
     */
    public static function getCountries(): void
    {
        AuthMiddleware::requireAdmin();

        $pdo = Database::getConnection();
        $stmt = $pdo->query(
            'SELECT co.id, co.name, co.slug, COUNT(m.id) AS movie_count
             FROM countries co
             LEFT JOIN movies m ON m.country = co.name
             GROUP BY co.id, co.name, co.slug
             ORDER BY co.name ASC'
        );
        $rows = $stmt->fetchAll();

        $items = array_map(static fn(array $row): array => [
            'id' => (int) $row['id'],
            'name' => $row['name'],
            'slug' => $row['slug'],
            'movie_count' => (int) $row['movie_count'],
        ], $rows);

        Response::success('Lấy danh sách quốc gia thành công', $items);
    }

    /**
     * POST /api/admin/countries
     */
    public static function createCountry(): void
    {
        AuthMiddleware::requireAdmin();

        $body = self::getJsonBody();
        $name = trim((string) ($body['name'] ?? ''));
        $slugInput = trim((string) ($body['slug'] ?? ''));

        if ($name === '') {
            Response::error('Vui lòng nhập tên quốc gia', 400);
        }

        $slug = $slugInput !== '' ? self::slugify($slugInput) : self::slugify($name);
        if ($slug === '') {
            Response::error('Không thể tạo slug hợp lệ cho quốc gia', 400);
        }

        $pdo = Database::getConnection();
        $dupStmt = $pdo->prepare('SELECT 1 FROM countries WHERE slug = :slug OR name = :name LIMIT 1');
        $dupStmt->execute([':slug' => $slug, ':name' => $name]);
        if ($dupStmt->fetchColumn()) {
            Response::error('Quốc gia này đã tồn tại', 409);
        }

        $insertStmt = $pdo->prepare('INSERT INTO countries (name, slug) VALUES (:name, :slug)');
        $insertStmt->execute([':name' => $name, ':slug' => $slug]);

        Response::success('Thêm quốc gia thành công', [
            'id' => (int) $pdo->lastInsertId(),
            'name' => $name,
            'slug' => $slug,
        ], 201);
    }

    /**
     * PUT /api/admin/countries/{id}
     * Tự đồng bộ movies.country khi đổi tên quốc gia
     */
    public static function updateCountry(string $idParam): void
    {
        AuthMiddleware::requireAdmin();

        if (!ctype_digit($idParam) || (int) $idParam <= 0) {
            Response::error('ID quốc gia không hợp lệ', 400);
        }

        $countryId = (int) $idParam;
        $pdo = Database::getConnection();

        $existingStmt = $pdo->prepare('SELECT * FROM countries WHERE id = :id LIMIT 1');
        $existingStmt->execute([':id' => $countryId]);
        $existing = $existingStmt->fetch();
        if (!$existing) {
            Response::error('Không tìm thấy quốc gia cần cập nhật', 404);
        }

        $body = self::getJsonBody();
        $oldName = (string) $existing['name'];
        $name = array_key_exists('name', $body) ? trim((string) $body['name']) : $oldName;
        $slugInput = array_key_exists('slug', $body) ? trim((string) $body['slug']) : '';
        $slug = $slugInput !== '' ? self::slugify($slugInput) : self::slugify($name);

        if ($name === '' || $slug === '') {
            Response::error('Tên và slug quốc gia không hợp lệ', 400);
        }

        $dupStmt = $pdo->prepare(
            'SELECT 1 FROM countries WHERE (slug = :slug OR name = :name) AND id <> :id LIMIT 1'
        );
        $dupStmt->execute([':slug' => $slug, ':name' => $name, ':id' => $countryId]);
        if ($dupStmt->fetchColumn()) {
            Response::error('Tên hoặc slug quốc gia đã tồn tại', 409);
        }

        $pdo->beginTransaction();
        try {
            $updateStmt = $pdo->prepare('UPDATE countries SET name = :name, slug = :slug WHERE id = :id');
            $updateStmt->execute([':name' => $name, ':slug' => $slug, ':id' => $countryId]);

            if ($oldName !== $name) {
                $syncMoviesStmt = $pdo->prepare('UPDATE movies SET country = :new_name WHERE country = :old_name');
                $syncMoviesStmt->execute([':new_name' => $name, ':old_name' => $oldName]);
            }

            $pdo->commit();
        } catch (Throwable $e) {
            $pdo->rollBack();
            throw $e;
        }

        Response::success('Cập nhật quốc gia thành công', [
            'id' => $countryId,
            'name' => $name,
            'slug' => $slug,
        ]);
    }

    /**
     * DELETE /api/admin/countries/{id}
     */
    public static function deleteCountry(string $idParam): void
    {
        AuthMiddleware::requireAdmin();

        if (!ctype_digit($idParam) || (int) $idParam <= 0) {
            Response::error('ID quốc gia không hợp lệ', 400);
        }

        $countryId = (int) $idParam;
        $pdo = Database::getConnection();

        $existingStmt = $pdo->prepare('SELECT name FROM countries WHERE id = :id LIMIT 1');
        $existingStmt->execute([':id' => $countryId]);
        $existing = $existingStmt->fetch();
        if (!$existing) {
            Response::error('Không tìm thấy quốc gia để xóa', 404);
        }

        $movieCountStmt = $pdo->prepare('SELECT COUNT(*) FROM movies WHERE country = :name');
        $movieCountStmt->execute([':name' => $existing['name']]);
        if ((int) $movieCountStmt->fetchColumn() > 0) {
            Response::error('Không thể xóa quốc gia đang có phim liên kết', 409);
        }

        $delStmt = $pdo->prepare('DELETE FROM countries WHERE id = :id');
        $delStmt->execute([':id' => $countryId]);

        Response::success('Xóa quốc gia thành công', ['id' => $countryId]);
    }

    // ========================================================================
    // KIỂM DUYỆT BÌNH LUẬN (COMMENT MODERATION)
    // ========================================================================

    /**
     * GET /api/admin/comments?search=&page=&limit=
     */
    public static function getComments(): void
    {
        AuthMiddleware::requireAdmin();

        $search = isset($_GET['search']) ? trim((string) $_GET['search']) : '';
        $pageRaw = $_GET['page'] ?? '1';
        $limitRaw = $_GET['limit'] ?? '20';

        if (!ctype_digit((string) $pageRaw) || !ctype_digit((string) $limitRaw)) {
            Response::error('Tham số phân trang không hợp lệ', 400);
        }

        $page = (int) $pageRaw;
        $limit = (int) $limitRaw;
        if ($page < 1 || $limit < 1 || $limit > 100) {
            Response::error('Tham số phân trang không hợp lệ', 400);
        }

        $whereSql = '';
        $params = [];
        if ($search !== '') {
            $whereSql = 'WHERE (c.content LIKE :s_content OR u.username LIKE :s_user OR m.title LIKE :s_movie)';
            $like = '%' . $search . '%';
            $params[':s_content'] = $like;
            $params[':s_user'] = $like;
            $params[':s_movie'] = $like;
        }

        $pdo = Database::getConnection();

        $countStmt = $pdo->prepare(
            "SELECT COUNT(*)
             FROM comments c
             INNER JOIN users u ON u.id = c.user_id
             INNER JOIN movies m ON m.id = c.movie_id
             {$whereSql}"
        );
        $countStmt->execute($params);
        $totalItems = (int) $countStmt->fetchColumn();

        $offset = ($page - 1) * $limit;
        $stmt = $pdo->prepare(
            "SELECT
                c.id,
                c.movie_id,
                m.title AS movie_title,
                m.slug AS movie_slug,
                c.user_id,
                u.username,
                u.avatar_url,
                c.content,
                c.is_spoiler,
                c.gif_url,
                c.created_at
             FROM comments c
             INNER JOIN users u ON u.id = c.user_id
             INNER JOIN movies m ON m.id = c.movie_id
             {$whereSql}
             ORDER BY c.created_at DESC, c.id DESC
             LIMIT :limit OFFSET :offset"
        );
        foreach ($params as $key => $value) {
            $stmt->bindValue($key, $value, PDO::PARAM_STR);
        }
        $stmt->bindValue(':limit', $limit, PDO::PARAM_INT);
        $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
        $stmt->execute();
        $rows = $stmt->fetchAll();

        $items = array_map(static fn(array $row): array => [
            'id' => (int) $row['id'],
            'movie_id' => (int) $row['movie_id'],
            'movie_title' => $row['movie_title'],
            'movie_slug' => $row['movie_slug'],
            'user_id' => (int) $row['user_id'],
            'username' => $row['username'],
            'avatar_url' => $row['avatar_url'],
            'content' => $row['content'],
            'is_spoiler' => (int) ($row['is_spoiler'] ?? 0),
            'gif_url' => $row['gif_url'] ?? null,
            'created_at' => $row['created_at'],
        ], $rows);

        $totalPages = $totalItems > 0 ? (int) ceil($totalItems / $limit) : 0;

        Response::success('Lấy danh sách bình luận thành công', [
            'items' => $items,
            'pagination' => [
                'page' => $page,
                'limit' => $limit,
                'total_items' => $totalItems,
                'total_pages' => $totalPages,
            ],
        ]);
    }

    /**
     * DELETE /api/admin/comments/{id}
     */
    public static function deleteComment(string $idParam): void
    {
        AuthMiddleware::requireAdmin();

        if (!ctype_digit($idParam) || (int) $idParam <= 0) {
            Response::error('ID bình luận không hợp lệ', 400);
        }

        $commentId = (int) $idParam;
        $pdo = Database::getConnection();

        $stmt = $pdo->prepare('DELETE FROM comments WHERE id = :id');
        $stmt->execute([':id' => $commentId]);

        if ($stmt->rowCount() === 0) {
            Response::error('Không tìm thấy bình luận để xóa', 404);
        }

        Response::success('Xóa bình luận thành công', ['id' => $commentId]);
    }

    // ========================================================================
    // QUẢN LÝ CHỦ ĐỀ (CRUD TOPICS — BLK-02 "Bạn đang quan tâm gì?")
    // ========================================================================

    /**
     * GET /api/admin/topics
     */
    public static function getTopics(): void
    {
        AuthMiddleware::requireAdmin();
        $pdo = Database::getConnection();

        $rows = $pdo->query(
            'SELECT t.id, t.name, t.slug, t.bg_gradient, t.sort_order, t.is_active,
                    COUNT(mt.movie_id) AS movie_count
             FROM topics t
             LEFT JOIN movie_topics mt ON mt.topic_id = t.id
             GROUP BY t.id
             ORDER BY t.sort_order ASC, t.id ASC'
        )->fetchAll();

        $items = array_map(static fn(array $r): array => [
            'id' => (int) $r['id'],
            'name' => $r['name'],
            'slug' => $r['slug'],
            'bg_gradient' => $r['bg_gradient'],
            'sort_order' => (int) $r['sort_order'],
            'is_active' => (int) $r['is_active'],
            'movie_count' => (int) $r['movie_count'],
        ], $rows);

        Response::success('Lấy danh sách chủ đề thành công', $items);
    }

    /**
     * POST /api/admin/topics
     */
    public static function createTopic(): void
    {
        AuthMiddleware::requireAdmin();
        $body = self::getJsonBody();
        $name = trim((string) ($body['name'] ?? ''));
        $slugInput = trim((string) ($body['slug'] ?? ''));
        $bgGradient = trim((string) ($body['bg_gradient'] ?? 'linear-gradient(150deg, #b9366f 0%, #9b275a 100%)'));
        $sortOrder = isset($body['sort_order']) ? max(0, (int) $body['sort_order']) : 10;
        $isActive = array_key_exists('is_active', $body) ? (!empty($body['is_active']) ? 1 : 0) : 1;

        if ($name === '') {
            Response::error('Vui lòng nhập tên chủ đề', 400);
        }
        $slug = $slugInput !== '' ? self::slugify($slugInput) : self::slugify($name);
        if ($slug === '') {
            Response::error('Không thể tạo slug hợp lệ cho chủ đề', 400);
        }

        $pdo = Database::getConnection();
        $check = $pdo->prepare('SELECT 1 FROM topics WHERE slug = :slug LIMIT 1');
        $check->execute([':slug' => $slug]);
        if ($check->fetchColumn()) {
            Response::error('Slug chủ đề đã tồn tại', 409);
        }

        $ins = $pdo->prepare(
            'INSERT INTO topics (name, slug, bg_gradient, sort_order, is_active)
             VALUES (:name, :slug, :bg, :ord, :active)'
        );
        $ins->execute([
            ':name' => $name,
            ':slug' => $slug,
            ':bg' => $bgGradient !== '' ? $bgGradient : 'linear-gradient(150deg, #b9366f 0%, #9b275a 100%)',
            ':ord' => $sortOrder,
            ':active' => $isActive,
        ]);

        Response::success('Thêm chủ đề mới thành công', [
            'id' => (int) $pdo->lastInsertId(),
            'name' => $name,
            'slug' => $slug,
            'bg_gradient' => $bgGradient,
            'sort_order' => $sortOrder,
            'is_active' => $isActive,
            'movie_count' => 0,
        ], 201);
    }

    /**
     * PUT /api/admin/topics/{id}
     */
    public static function updateTopic(string $idParam): void
    {
        AuthMiddleware::requireAdmin();
        if (!ctype_digit($idParam) || (int) $idParam <= 0) {
            Response::error('ID chủ đề không hợp lệ', 400);
        }
        $topicId = (int) $idParam;
        $pdo = Database::getConnection();

        $curStmt = $pdo->prepare('SELECT * FROM topics WHERE id = :id LIMIT 1');
        $curStmt->execute([':id' => $topicId]);
        $cur = $curStmt->fetch();
        if (!$cur) {
            Response::error('Không tìm thấy chủ đề', 404);
        }

        $body = self::getJsonBody();
        $name = array_key_exists('name', $body) ? trim((string) $body['name']) : (string) $cur['name'];
        $slugInput = array_key_exists('slug', $body) ? trim((string) $body['slug']) : (string) $cur['slug'];
        $slug = $slugInput !== '' ? self::slugify($slugInput) : self::slugify($name);
        $bgGradient = array_key_exists('bg_gradient', $body) ? trim((string) $body['bg_gradient']) : (string) $cur['bg_gradient'];
        $sortOrder = array_key_exists('sort_order', $body) ? max(0, (int) $body['sort_order']) : (int) $cur['sort_order'];
        $isActive = array_key_exists('is_active', $body) ? (!empty($body['is_active']) ? 1 : 0) : (int) $cur['is_active'];

        if ($name === '' || $slug === '') {
            Response::error('Tên và slug chủ đề không hợp lệ', 400);
        }

        $dup = $pdo->prepare('SELECT 1 FROM topics WHERE slug = :slug AND id <> :id LIMIT 1');
        $dup->execute([':slug' => $slug, ':id' => $topicId]);
        if ($dup->fetchColumn()) {
            Response::error('Slug chủ đề đã được sử dụng', 409);
        }

        $upd = $pdo->prepare(
            'UPDATE topics SET name = :name, slug = :slug, bg_gradient = :bg, sort_order = :ord, is_active = :active WHERE id = :id'
        );
        $upd->execute([
            ':name' => $name,
            ':slug' => $slug,
            ':bg' => $bgGradient,
            ':ord' => $sortOrder,
            ':active' => $isActive,
            ':id' => $topicId,
        ]);

        Response::success('Cập nhật chủ đề thành công', [
            'id' => $topicId,
            'name' => $name,
            'slug' => $slug,
            'bg_gradient' => $bgGradient,
            'sort_order' => $sortOrder,
            'is_active' => $isActive,
        ]);
    }

    /**
     * DELETE /api/admin/topics/{id}
     */
    public static function deleteTopic(string $idParam): void
    {
        AuthMiddleware::requireAdmin();
        if (!ctype_digit($idParam) || (int) $idParam <= 0) {
            Response::error('ID chủ đề không hợp lệ', 400);
        }
        $topicId = (int) $idParam;
        $pdo = Database::getConnection();
        $stmt = $pdo->prepare('DELETE FROM topics WHERE id = :id');
        $stmt->execute([':id' => $topicId]);
        if ($stmt->rowCount() === 0) {
            Response::error('Không tìm thấy chủ đề để xóa', 404);
        }
        Response::success('Xóa chủ đề thành công', ['id' => $topicId]);
    }

    // ========================================================================
    // QUẢN LÝ DIỄN VIÊN (CRUD ACTORS — Live Search & Chi tiết phim)
    // ========================================================================

    /**
     * GET /api/admin/actors?search=&page=&limit=
     */
    public static function getActors(): void
    {
        AuthMiddleware::requireAdmin();
        $search = isset($_GET['search']) ? trim((string) $_GET['search']) : '';
        $page = max(1, (int) ($_GET['page'] ?? 1));
        $limit = min(200, max(1, (int) ($_GET['limit'] ?? 50)));
        $offset = ($page - 1) * $limit;

        $whereSql = '';
        $params = [];
        if ($search !== '') {
            $whereSql = 'WHERE a.name LIKE :search OR a.slug LIKE :search2';
            $params[':search'] = '%' . $search . '%';
            $params[':search2'] = '%' . $search . '%';
        }

        $pdo = Database::getConnection();
        $cntStmt = $pdo->prepare("SELECT COUNT(*) FROM actors a {$whereSql}");
        $cntStmt->execute($params);
        $totalItems = (int) $cntStmt->fetchColumn();

        $stmt = $pdo->prepare(
            "SELECT a.id, a.name, a.slug, a.avatar_url, COUNT(ma.movie_id) AS movie_count
             FROM actors a
             LEFT JOIN movie_actors ma ON ma.actor_id = a.id
             {$whereSql}
             GROUP BY a.id
             ORDER BY a.name ASC, a.id DESC
             LIMIT :limit OFFSET :offset"
        );
        foreach ($params as $k => $v) {
            $stmt->bindValue($k, $v, PDO::PARAM_STR);
        }
        $stmt->bindValue(':limit', $limit, PDO::PARAM_INT);
        $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
        $stmt->execute();

        $items = array_map(static fn(array $r): array => [
            'id' => (int) $r['id'],
            'name' => $r['name'],
            'slug' => $r['slug'],
            'avatar_url' => $r['avatar_url'],
            'movie_count' => (int) $r['movie_count'],
        ], $stmt->fetchAll());

        Response::success('Lấy danh sách diễn viên thành công', [
            'items' => $items,
            'pagination' => [
                'page' => $page,
                'limit' => $limit,
                'total_items' => $totalItems,
                'total_pages' => $totalItems > 0 ? (int) ceil($totalItems / $limit) : 0,
            ],
        ]);
    }

    /**
     * POST /api/admin/actors
     */
    public static function createActor(): void
    {
        AuthMiddleware::requireAdmin();
        $body = self::getJsonBody();
        $name = trim((string) ($body['name'] ?? ''));
        $slugInput = trim((string) ($body['slug'] ?? ''));
        $avatarUrl = self::normalizeImageUrl(isset($body['avatar_url']) ? (string) $body['avatar_url'] : null, 400);

        if ($name === '') {
            Response::error('Vui lòng nhập tên diễn viên', 400);
        }
        $slug = $slugInput !== '' ? self::slugify($slugInput) : self::slugify($name);
        if ($slug === '') {
            Response::error('Không thể tạo slug hợp lệ cho diễn viên', 400);
        }

        $pdo = Database::getConnection();
        $dup = $pdo->prepare('SELECT 1 FROM actors WHERE slug = :slug LIMIT 1');
        $dup->execute([':slug' => $slug]);
        if ($dup->fetchColumn()) {
            Response::error('Slug diễn viên đã tồn tại', 409);
        }

        $ins = $pdo->prepare('INSERT INTO actors (name, slug, avatar_url) VALUES (:name, :slug, :avatar)');
        $ins->execute([':name' => $name, ':slug' => $slug, ':avatar' => $avatarUrl]);

        Response::success('Thêm diễn viên thành công', [
            'id' => (int) $pdo->lastInsertId(),
            'name' => $name,
            'slug' => $slug,
            'avatar_url' => $avatarUrl,
            'movie_count' => 0,
        ], 201);
    }

    /**
     * PUT /api/admin/actors/{id}
     */
    public static function updateActor(string $idParam): void
    {
        AuthMiddleware::requireAdmin();
        if (!ctype_digit($idParam) || (int) $idParam <= 0) {
            Response::error('ID diễn viên không hợp lệ', 400);
        }
        $actorId = (int) $idParam;
        $pdo = Database::getConnection();

        $curStmt = $pdo->prepare('SELECT * FROM actors WHERE id = :id LIMIT 1');
        $curStmt->execute([':id' => $actorId]);
        $cur = $curStmt->fetch();
        if (!$cur) {
            Response::error('Không tìm thấy diễn viên', 404);
        }

        $body = self::getJsonBody();
        $name = array_key_exists('name', $body) ? trim((string) $body['name']) : (string) $cur['name'];
        $slugInput = array_key_exists('slug', $body) ? trim((string) $body['slug']) : (string) $cur['slug'];
        $slug = $slugInput !== '' ? self::slugify($slugInput) : self::slugify($name);
        $avatarUrl = array_key_exists('avatar_url', $body)
            ? self::normalizeImageUrl($body['avatar_url'] !== null ? (string) $body['avatar_url'] : null, 400)
            : $cur['avatar_url'];

        if ($name === '' || $slug === '') {
            Response::error('Tên và slug diễn viên không hợp lệ', 400);
        }

        $dup = $pdo->prepare('SELECT 1 FROM actors WHERE slug = :slug AND id <> :id LIMIT 1');
        $dup->execute([':slug' => $slug, ':id' => $actorId]);
        if ($dup->fetchColumn()) {
            Response::error('Slug diễn viên đã được sử dụng', 409);
        }

        $upd = $pdo->prepare('UPDATE actors SET name = :name, slug = :slug, avatar_url = :avatar WHERE id = :id');
        $upd->execute([':name' => $name, ':slug' => $slug, ':avatar' => $avatarUrl, ':id' => $actorId]);

        Response::success('Cập nhật diễn viên thành công', [
            'id' => $actorId,
            'name' => $name,
            'slug' => $slug,
            'avatar_url' => $avatarUrl,
        ]);
    }

    /**
     * DELETE /api/admin/actors/{id}
     */
    public static function deleteActor(string $idParam): void
    {
        AuthMiddleware::requireAdmin();
        if (!ctype_digit($idParam) || (int) $idParam <= 0) {
            Response::error('ID diễn viên không hợp lệ', 400);
        }
        $actorId = (int) $idParam;
        $pdo = Database::getConnection();
        $stmt = $pdo->prepare('DELETE FROM actors WHERE id = :id');
        $stmt->execute([':id' => $actorId]);
        if ($stmt->rowCount() === 0) {
            Response::error('Không tìm thấy diễn viên để xóa', 404);
        }
        Response::success('Xóa diễn viên thành công', ['id' => $actorId]);
    }

    // ========================================================================
    // HỘP THƯ BÁO LỖI PHÁT PHIM (EPISODE REPORTS)
    // ========================================================================

    /**
     * GET /api/admin/reports?status=all|pending|resolved&page=1&limit=20
     */
    public static function getReports(): void
    {
        AuthMiddleware::requireAdmin();
        $statusFilter = trim((string) ($_GET['status'] ?? 'all'));
        $page = max(1, (int) ($_GET['page'] ?? 1));
        $limit = min(100, max(1, (int) ($_GET['limit'] ?? 20)));

        $pdo = Database::getConnection();
        $pendingCount = (int) $pdo->query("SELECT COUNT(*) FROM episode_reports WHERE status = 'pending'")->fetchColumn();

        $where = '';
        $params = [];
        if (in_array($statusFilter, ['pending', 'resolved'], true)) {
            $where = 'WHERE r.status = :status';
            $params[':status'] = $statusFilter;
        }

        $cntStmt = $pdo->prepare("SELECT COUNT(*) FROM episode_reports r {$where}");
        $cntStmt->execute($params);
        $totalItems = (int) $cntStmt->fetchColumn();

        $offset = ($page - 1) * $limit;
        $stmt = $pdo->prepare(
            "SELECT
                r.id,
                r.movie_id,
                m.title AS movie_title,
                m.slug AS movie_slug,
                r.episode_id,
                e.episode_number,
                e.title AS episode_title,
                r.user_id,
                u.username,
                r.reason,
                r.note,
                r.status,
                r.created_at
             FROM episode_reports r
             INNER JOIN movies m ON m.id = r.movie_id
             INNER JOIN episodes e ON e.id = r.episode_id
             LEFT JOIN users u ON u.id = r.user_id
             {$where}
             ORDER BY (r.status = 'pending') DESC, r.created_at DESC, r.id DESC
             LIMIT :limit OFFSET :offset"
        );
        foreach ($params as $k => $v) {
            $stmt->bindValue($k, $v, PDO::PARAM_STR);
        }
        $stmt->bindValue(':limit', $limit, PDO::PARAM_INT);
        $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
        $stmt->execute();

        $items = array_map(static fn(array $r): array => [
            'id' => (int) $r['id'],
            'movie_id' => (int) $r['movie_id'],
            'movie_title' => $r['movie_title'],
            'movie_slug' => $r['movie_slug'],
            'episode_id' => (int) $r['episode_id'],
            'episode_number' => (int) $r['episode_number'],
            'episode_title' => $r['episode_title'],
            'username' => $r['username'] ?: 'Khách',
            'reason' => $r['reason'],
            'note' => $r['note'],
            'status' => $r['status'],
            'created_at' => $r['created_at'],
        ], $stmt->fetchAll());

        Response::success('Lấy danh sách báo lỗi thành công', [
            'pending_count' => $pendingCount,
            'items' => $items,
            'pagination' => [
                'page' => $page,
                'limit' => $limit,
                'total_items' => $totalItems,
                'total_pages' => $totalItems > 0 ? (int) ceil($totalItems / $limit) : 0,
            ],
        ]);
    }

    /**
     * PUT /api/admin/reports/{id}/status
     */
    public static function updateReportStatus(string $idParam): void
    {
        AuthMiddleware::requireAdmin();
        if (!ctype_digit($idParam) || (int) $idParam <= 0) {
            Response::error('ID báo lỗi không hợp lệ', 400);
        }
        $id = (int) $idParam;
        $body = self::getJsonBody();
        $status = trim((string) ($body['status'] ?? 'resolved'));
        if (!in_array($status, ['pending', 'resolved'], true)) {
            Response::error('Trạng thái không hợp lệ (pending | resolved)', 400);
        }

        $pdo = Database::getConnection();
        $stmt = $pdo->prepare('UPDATE episode_reports SET status = :st WHERE id = :id');
        $stmt->execute([':st' => $status, ':id' => $id]);
        if ($stmt->rowCount() === 0) {
            $chk = $pdo->prepare('SELECT 1 FROM episode_reports WHERE id = :id LIMIT 1');
            $chk->execute([':id' => $id]);
            if (!$chk->fetchColumn()) {
                Response::error('Không tìm thấy báo lỗi', 404);
            }
        }

        $pendingCount = (int) $pdo->query("SELECT COUNT(*) FROM episode_reports WHERE status = 'pending'")->fetchColumn();
        Response::success('Đã cập nhật trạng thái báo lỗi', [
            'id' => $id,
            'status' => $status,
            'pending_count' => $pendingCount,
        ]);
    }

    /**
     * DELETE /api/admin/reports/{id}
     */
    public static function deleteReport(string $idParam): void
    {
        AuthMiddleware::requireAdmin();
        if (!ctype_digit($idParam) || (int) $idParam <= 0) {
            Response::error('ID báo lỗi không hợp lệ', 400);
        }
        $id = (int) $idParam;
        $pdo = Database::getConnection();
        $stmt = $pdo->prepare('DELETE FROM episode_reports WHERE id = :id');
        $stmt->execute([':id' => $id]);
        if ($stmt->rowCount() === 0) {
            Response::error('Không tìm thấy báo lỗi để xóa', 404);
        }
        $pendingCount = (int) $pdo->query("SELECT COUNT(*) FROM episode_reports WHERE status = 'pending'")->fetchColumn();
        Response::success('Đã xóa báo lỗi', ['id' => $id, 'pending_count' => $pendingCount]);
    }
}
