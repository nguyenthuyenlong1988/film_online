<?php
declare(strict_types=1);

class PublicController
{
    /**
     * GET /api/categories
     */
    public static function getCategories(): void
    {
        $pdo = Database::getConnection();
        $stmt = $pdo->query('SELECT id, name, slug FROM categories ORDER BY id ASC');
        $rows = $stmt->fetchAll();

        $categories = array_map(static fn(array $row): array => [
            'id' => (int) $row['id'],
            'name' => $row['name'],
            'slug' => $row['slug'],
        ], $rows);

        Response::success('Lấy danh sách thể loại thành công', $categories);
    }

    /**
     * GET /api/countries
     */
    public static function getCountries(): void
    {
        $defaultCountries = [
            'Việt Nam',
            'Hàn Quốc',
            'Mỹ',
            'Nhật Bản',
            'Trung Quốc',
            'Thái Lan',
            'Anh',
            'Pháp',
        ];

        try {
            $pdo = Database::getConnection();
            try {
                $stmt = $pdo->query('SELECT name FROM countries ORDER BY name ASC');
                $rows = $stmt->fetchAll(PDO::FETCH_COLUMN);
                if ($rows !== []) {
                    Response::success('Lấy danh sách quốc gia thành công', array_values($rows));
                }
            } catch (Throwable) {
                // Fallback nếu bảng countries chưa được tạo
            }

            $stmt = $pdo->query(
                "SELECT DISTINCT country
                 FROM movies
                 WHERE country IS NOT NULL AND TRIM(country) <> ''
                 ORDER BY country ASC"
            );
            $rows = $stmt->fetchAll(PDO::FETCH_COLUMN);
            $countries = $rows !== [] ? array_values($rows) : $defaultCountries;
        } catch (Throwable) {
            $countries = $defaultCountries;
        }

        Response::success('Lấy danh sách quốc gia thành công', $countries);
    }

    /**
     * GET /api/movies?category=&country=&search=&type=&page=&limit=
     */
    public static function getMovies(): void
    {
        $category = isset($_GET['category']) ? trim((string) $_GET['category']) : '';
        $country = isset($_GET['country']) ? trim((string) $_GET['country']) : '';
        $search = isset($_GET['search']) ? trim((string) $_GET['search']) : '';
        $type = isset($_GET['type']) ? trim((string) $_GET['type']) : '';
        $sort = isset($_GET['sort']) ? trim((string) $_GET['sort']) : 'latest';

        $pageRaw = $_GET['page'] ?? '1';
        $limitRaw = $_GET['limit'] ?? '12';

        if (!ctype_digit((string) $pageRaw) || !ctype_digit((string) $limitRaw)) {
            Response::error('Tham số phân trang không hợp lệ', 400);
        }

        $page = (int) $pageRaw;
        $limit = (int) $limitRaw;

        if ($page < 1 || $limit < 1 || $limit > 100) {
            Response::error('Tham số phân trang không hợp lệ', 400);
        }

        if ($type !== '' && !in_array($type, ['single', 'series'], true)) {
            Response::error('Tham số type chỉ chấp nhận single hoặc series', 400);
        }

        $where = [];
        $params = [];

        if ($category !== '') {
            $where[] = 'c.slug = :category';
            $params[':category'] = $category;
        }

        if ($country !== '') {
            $where[] = 'm.country = :country';
            $params[':country'] = $country;
        }

        if ($search !== '') {
            $where[] = 'm.title LIKE :search';
            $params[':search'] = '%' . $search . '%';
        }

        if ($type !== '') {
            $where[] = 'm.type = :type';
            $params[':type'] = $type;
        }

        $whereSql = $where !== [] ? 'WHERE ' . implode(' AND ', $where) : '';
        $pdo = Database::getConnection();

        $countSql = "SELECT COUNT(*)
                     FROM movies m
                     INNER JOIN categories c ON c.id = m.category_id
                     {$whereSql}";
        $countStmt = $pdo->prepare($countSql);
        $countStmt->execute($params);
        $totalItems = (int) $countStmt->fetchColumn();

        $orderBySql = $sort === 'views'
            ? 'ORDER BY m.views DESC, m.id DESC'
            : 'ORDER BY m.created_at DESC, m.id DESC';

        $offset = ($page - 1) * $limit;
        $listSql = "SELECT
                        m.*,
                        c.name AS category_name,
                        c.slug AS category_slug
                    FROM movies m
                    INNER JOIN categories c ON c.id = m.category_id
                    {$whereSql}
                    {$orderBySql}
                    LIMIT :limit OFFSET :offset";

        $listStmt = $pdo->prepare($listSql);
        foreach ($params as $key => $value) {
            $listStmt->bindValue($key, $value, PDO::PARAM_STR);
        }
        $listStmt->bindValue(':limit', $limit, PDO::PARAM_INT);
        $listStmt->bindValue(':offset', $offset, PDO::PARAM_INT);
        $listStmt->execute();
        $rows = $listStmt->fetchAll();

        $items = array_map(static fn(array $row): array => [
            'id' => (int) $row['id'],
            'category_id' => (int) $row['category_id'],
            'category_name' => $row['category_name'],
            'category_slug' => $row['category_slug'],
            'title' => $row['title'],
            'slug' => $row['slug'],
            'description' => $row['description'],
            'poster_url' => $row['poster_url'],
            'backdrop_url' => $row['backdrop_url'] ?? null,
            'country' => $row['country'] ?? null,
            'release_year' => $row['release_year'] !== null ? (int) $row['release_year'] : null,
            'type' => $row['type'],
            'views' => (int) $row['views'],
            'created_at' => $row['created_at'],
        ], $rows);

        $totalPages = $totalItems > 0 ? (int) ceil($totalItems / $limit) : 0;

        Response::success('Lấy danh sách phim thành công', [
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
     * GET /api/movies/{slug}
     */
    public static function getMovieBySlug(string $slug): void
    {
        $slug = trim($slug);
        if ($slug === '') {
            Response::error('Slug phim không hợp lệ', 400);
        }

        $pdo = Database::getConnection();
        $stmt = $pdo->prepare(
            'SELECT
                m.*,
                c.name AS category_name,
                c.slug AS category_slug
             FROM movies m
             INNER JOIN categories c ON c.id = m.category_id
             WHERE m.slug = :slug
             LIMIT 1'
        );
        $stmt->execute([':slug' => $slug]);
        $movie = $stmt->fetch();

        if (!$movie) {
            Response::error('Không tìm thấy bộ phim yêu cầu', 404);
        }

        $movieId = (int) $movie['id'];

        $epStmt = $pdo->prepare(
            'SELECT id, movie_id, episode_number, title, gdrive_id, backup_gdrive_id, duration_seconds
             FROM episodes
             WHERE movie_id = :movie_id
             ORDER BY episode_number ASC, id ASC'
        );
        $epStmt->execute([':movie_id' => $movieId]);
        $epRows = $epStmt->fetchAll();

        $updateDurStmt = $pdo->prepare('UPDATE episodes SET duration_seconds = :duration_seconds WHERE id = :id');
        $episodes = [];

        foreach ($epRows as $ep) {
            $epId = (int) $ep['id'];
            $durationSeconds = (int) ($ep['duration_seconds'] ?? 0);

            // Tự động gọi Google Drive API v3 lấy thời lượng thật và lưu cache vào DB nếu chưa có
            if ($durationSeconds <= 0 && !empty($ep['gdrive_id'])) {
                $fetchedDuration = GoogleDriveHelper::fetchVideoDurationSeconds((string) $ep['gdrive_id']);
                if ($fetchedDuration !== null && $fetchedDuration > 0) {
                    $durationSeconds = $fetchedDuration;
                    $updateDurStmt->execute([
                        ':duration_seconds' => $durationSeconds,
                        ':id' => $epId,
                    ]);
                }
            }

            $episodes[] = [
                'id' => $epId,
                'movie_id' => (int) $ep['movie_id'],
                'episode_number' => (int) $ep['episode_number'],
                'title' => $ep['title'],
                'gdrive_id' => $ep['gdrive_id'],
                'backup_gdrive_id' => $ep['backup_gdrive_id'],
                'duration_seconds' => $durationSeconds,
            ];
        }

        $isFavorite = false;
        $watchProgress = null;

        $authUser = AuthMiddleware::optionalAuthenticate();
        if ($authUser !== null) {
            $userId = (int) $authUser['user_id'];

            $favStmt = $pdo->prepare(
                'SELECT 1 FROM favorites WHERE user_id = :user_id AND movie_id = :movie_id LIMIT 1'
            );
            $favStmt->execute([':user_id' => $userId, ':movie_id' => $movieId]);
            $isFavorite = (bool) $favStmt->fetchColumn();

            $histStmt = $pdo->prepare(
                'SELECT
                    wh.episode_id,
                    e.episode_number,
                    wh.progress_seconds,
                    wh.duration_seconds
                 FROM watch_history wh
                 INNER JOIN episodes e ON e.id = wh.episode_id
                 WHERE wh.user_id = :user_id AND wh.movie_id = :movie_id
                 LIMIT 1'
            );
            $histStmt->execute([':user_id' => $userId, ':movie_id' => $movieId]);
            $histRow = $histStmt->fetch();
            if ($histRow) {
                $watchProgress = [
                    'episode_id' => (int) $histRow['episode_id'],
                    'episode_number' => (int) $histRow['episode_number'],
                    'progress_seconds' => (int) $histRow['progress_seconds'],
                    'duration_seconds' => (int) $histRow['duration_seconds'],
                ];
            }
        }

        Response::success('Lấy chi tiết phim thành công', [
            'id' => $movieId,
            'category_id' => (int) $movie['category_id'],
            'category_name' => $movie['category_name'],
            'category_slug' => $movie['category_slug'],
            'title' => $movie['title'],
            'slug' => $movie['slug'],
            'description' => $movie['description'],
            'poster_url' => $movie['poster_url'],
            'backdrop_url' => $movie['backdrop_url'] ?? null,
            'country' => $movie['country'] ?? null,
            'release_year' => $movie['release_year'] !== null ? (int) $movie['release_year'] : null,
            'type' => $movie['type'],
            'views' => (int) $movie['views'],
            'created_at' => $movie['created_at'],
            'is_favorite' => $isFavorite,
            'watch_progress' => $watchProgress,
            'episodes' => $episodes,
        ]);
    }

    /**
     * POST /api/movies/{id}/view
     */
    public static function incrementView(string $id): void
    {
        if (!ctype_digit($id) || (int) $id <= 0) {
            Response::error('ID phim không hợp lệ', 400);
        }

        $movieId = (int) $id;
        $pdo = Database::getConnection();

        $updateStmt = $pdo->prepare('UPDATE movies SET views = views + 1 WHERE id = :id');
        $updateStmt->execute([':id' => $movieId]);

        if ($updateStmt->rowCount() === 0) {
            Response::error('Không tìm thấy phim để cập nhật lượt xem', 404);
        }

        $viewsStmt = $pdo->prepare('SELECT views FROM movies WHERE id = :id LIMIT 1');
        $viewsStmt->execute([':id' => $movieId]);
        $views = (int) $viewsStmt->fetchColumn();

        Response::success('Đã tăng lượt xem', [
            'movie_id' => $movieId,
            'views' => $views,
        ]);
    }

    /**
     * GET /api/movies/{id}/comments?page=&limit=
     */
    public static function getComments(string $id): void
    {
        if (!ctype_digit($id) || (int) $id <= 0) {
            Response::error('ID phim không hợp lệ', 400);
        }

        $movieId = (int) $id;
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

        $pdo = Database::getConnection();

        $movieCheck = $pdo->prepare('SELECT 1 FROM movies WHERE id = :id LIMIT 1');
        $movieCheck->execute([':id' => $movieId]);
        if (!$movieCheck->fetchColumn()) {
            Response::error('Không tìm thấy phim', 404);
        }

        $countStmt = $pdo->prepare('SELECT COUNT(*) FROM comments WHERE movie_id = :movie_id');
        $countStmt->execute([':movie_id' => $movieId]);
        $totalItems = (int) $countStmt->fetchColumn();

        $offset = ($page - 1) * $limit;
        $stmt = $pdo->prepare(
            'SELECT
                c.id,
                c.movie_id,
                c.user_id,
                u.username,
                u.avatar_url,
                c.content,
                c.created_at
             FROM comments c
             INNER JOIN users u ON u.id = c.user_id
             WHERE c.movie_id = :movie_id
             ORDER BY c.created_at DESC, c.id DESC
             LIMIT :limit OFFSET :offset'
        );
        $stmt->bindValue(':movie_id', $movieId, PDO::PARAM_INT);
        $stmt->bindValue(':limit', $limit, PDO::PARAM_INT);
        $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
        $stmt->execute();
        $rows = $stmt->fetchAll();

        $items = array_map(static fn(array $row): array => [
            'id' => (int) $row['id'],
            'movie_id' => (int) $row['movie_id'],
            'user_id' => (int) $row['user_id'],
            'username' => $row['username'],
            'avatar_url' => $row['avatar_url'],
            'content' => $row['content'],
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
}
