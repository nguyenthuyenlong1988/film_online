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
        $language = isset($_GET['language']) ? trim((string) $_GET['language']) : '';
        $topic = isset($_GET['topic']) ? trim((string) $_GET['topic']) : '';
        $actor = isset($_GET['actor']) ? trim((string) $_GET['actor']) : '';
        $status = isset($_GET['status']) ? trim((string) $_GET['status']) : '';
        $featured = isset($_GET['featured']) ? trim((string) $_GET['featured']) : '';
        $year = isset($_GET['year']) ? trim((string) $_GET['year']) : '';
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
            $slugSearch = self::normalizeSlugSearch($search);
            if ($slugSearch !== '') {
                $where[] = '(m.title LIKE :search OR m.original_title LIKE :search_orig OR m.slug LIKE :search_slug)';
                $params[':search_slug'] = '%' . $slugSearch . '%';
            } else {
                $where[] = '(m.title LIKE :search OR m.original_title LIKE :search_orig)';
            }
            $params[':search'] = '%' . $search . '%';
            $params[':search_orig'] = '%' . $search . '%';
        }

        if ($type !== '') {
            $where[] = 'm.type = :type';
            $params[':type'] = $type;
        }

        if ($language !== '' && in_array($language, ['vietsub', 'thuyetminh', 'longtieng', 'bilingual'], true)) {
            $where[] = 'm.language_type = :language';
            $params[':language'] = $language;
        }

        if ($status !== '' && in_array($status, ['upcoming', 'ongoing', 'completed'], true)) {
            $where[] = 'm.status = :status';
            $params[':status'] = $status;
        }

        if ($featured === '1') {
            $where[] = 'm.is_featured = 1';
        }

        if ($year !== '') {
            if ($year === 'older') {
                $where[] = 'm.release_year IS NOT NULL AND m.release_year < 2020';
            } elseif (ctype_digit($year)) {
                $yInt = (int) $year;
                if ($yInt >= 1900 && $yInt <= 2100) {
                    $where[] = 'm.release_year = :release_year';
                    $params[':release_year'] = (string) $yInt;
                }
            }
        }

        $topicJoin = '';
        if ($topic !== '') {
            $topicJoin = 'INNER JOIN movie_topics mt ON mt.movie_id = m.id INNER JOIN topics t ON t.id = mt.topic_id';
            $where[] = 't.slug = :topic';
            $params[':topic'] = $topic;
        }

        $actorJoin = '';
        if ($actor !== '') {
            $actorJoin = 'INNER JOIN movie_actors ma ON ma.movie_id = m.id INNER JOIN actors a ON a.id = ma.actor_id';
            $where[] = 'a.slug = :actor';
            $params[':actor'] = $actor;
        }

        $whereSql = $where !== [] ? 'WHERE ' . implode(' AND ', $where) : '';
        $pdo = Database::getConnection();

        $countSql = "SELECT COUNT(DISTINCT m.id)
                     FROM movies m
                     INNER JOIN categories c ON c.id = m.category_id
                     {$topicJoin}
                     {$actorJoin}
                     {$whereSql}";
        $countStmt = $pdo->prepare($countSql);
        $countStmt->execute($params);
        $totalItems = (int) $countStmt->fetchColumn();

        $orderBySql = match ($sort) {
            'views' => 'ORDER BY m.views DESC, m.id DESC',
            'updated_at' => 'ORDER BY m.updated_at DESC, m.id DESC',
            'imdb' => 'ORDER BY COALESCE(m.imdb_rating, m.tmdb_rating, 0) DESC, m.views DESC, m.id DESC',
            default => 'ORDER BY m.created_at DESC, m.id DESC',
        };

        $offset = ($page - 1) * $limit;
        $listSql = "SELECT DISTINCT
                        m.*,
                        c.name AS category_name,
                        c.slug AS category_slug,
                        COALESCE(ep.max_ep, 1) AS latest_episode
                    FROM movies m
                    INNER JOIN categories c ON c.id = m.category_id
                    LEFT JOIN (
                        SELECT movie_id, MAX(episode_number) AS max_ep
                        FROM episodes
                        GROUP BY movie_id
                    ) ep ON ep.movie_id = m.id
                    {$topicJoin}
                    {$actorJoin}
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
            'original_title' => $row['original_title'] ?? null,
            'slug' => $row['slug'],
            'description' => $row['description'],
            'poster_url' => $row['poster_url'],
            'backdrop_url' => $row['backdrop_url'] ?? null,
            'country' => $row['country'] ?? null,
            'release_year' => $row['release_year'] !== null ? (int) $row['release_year'] : null,
            'type' => $row['type'],
            'status' => $row['status'] ?? 'completed',
            'language_type' => $row['language_type'] ?? 'vietsub',
            'imdb_rating' => isset($row['imdb_rating']) && $row['imdb_rating'] !== null ? (float) $row['imdb_rating'] : null,
            'tmdb_rating' => isset($row['tmdb_rating']) && $row['tmdb_rating'] !== null ? (float) $row['tmdb_rating'] : null,
            'latest_episode' => isset($row['latest_episode']) ? (int) $row['latest_episode'] : 1,
            'is_featured' => isset($row['is_featured']) ? (int) $row['is_featured'] : 0,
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

        // Lấy danh sách chủ đề của phim
        $topics = [];
        try {
            $tStmt = $pdo->prepare(
                'SELECT t.id, t.name, t.slug
                 FROM movie_topics mt
                 INNER JOIN topics t ON t.id = mt.topic_id
                 WHERE mt.movie_id = :movie_id
                 ORDER BY t.sort_order ASC, t.id ASC'
            );
            $tStmt->execute([':movie_id' => $movieId]);
            $topics = array_map(static fn(array $r): array => [
                'id' => (int) $r['id'],
                'name' => $r['name'],
                'slug' => $r['slug'],
            ], $tStmt->fetchAll());
        } catch (Throwable) {
            $topics = [];
        }

        // Lấy danh sách diễn viên kèm tên vai diễn
        $actors = [];
        try {
            $aStmt = $pdo->prepare(
                'SELECT a.id, a.name, a.slug, a.avatar_url, ma.character_name
                 FROM movie_actors ma
                 INNER JOIN actors a ON a.id = ma.actor_id
                 WHERE ma.movie_id = :movie_id'
            );
            $aStmt->execute([':movie_id' => $movieId]);
            $actors = array_map(static fn(array $r): array => [
                'id' => (int) $r['id'],
                'name' => $r['name'],
                'slug' => $r['slug'],
                'avatar_url' => $r['avatar_url'] ?? null,
                'character_name' => $r['character_name'] ?? null,
            ], $aStmt->fetchAll());
        } catch (Throwable) {
            $actors = [];
        }

        // Đếm số lượng bình luận của phim
        $cmtCountStmt = $pdo->prepare('SELECT COUNT(*) FROM comments WHERE movie_id = :movie_id');
        $cmtCountStmt->execute([':movie_id' => $movieId]);
        $commentsCount = (int) $cmtCountStmt->fetchColumn();

        // Lấy 12 phim đề xuất (ưu tiên cùng thể loại / quốc gia)
        $relatedStmt = $pdo->prepare(
            'SELECT
                m.*,
                c.name AS category_name,
                c.slug AS category_slug,
                COALESCE(MAX(e.episode_number), 1) AS latest_episode,
                COUNT(e.id) AS episode_count
             FROM movies m
             INNER JOIN categories c ON c.id = m.category_id
             LEFT JOIN episodes e ON e.movie_id = m.id
             WHERE m.id <> :movie_id
             GROUP BY m.id
             ORDER BY (m.category_id = :cat_id) DESC, (m.country = :country) DESC, m.views DESC, m.id DESC
             LIMIT 12'
        );
        $relatedStmt->bindValue(':movie_id', $movieId, PDO::PARAM_INT);
        $relatedStmt->bindValue(':cat_id', (int) $movie['category_id'], PDO::PARAM_INT);
        $relatedStmt->bindValue(':country', (string) ($movie['country'] ?? 'Mỹ'), PDO::PARAM_STR);
        $relatedStmt->execute();
        $relatedMovies = array_map(
            static fn(array $r): array => self::formatHomeMovie($r),
            $relatedStmt->fetchAll()
        );

        // Tính thời lượng phim (phút) dựa trên tập đầu tiên (nếu có)
        $durationMinutes = null;
        if (!empty($episodes) && $episodes[0]['duration_seconds'] > 0) {
            $durationMinutes = (int) round($episodes[0]['duration_seconds'] / 60);
        }

        Response::success('Lấy chi tiết phim thành công', [
            'id' => $movieId,
            'category_id' => (int) $movie['category_id'],
            'category_name' => $movie['category_name'],
            'category_slug' => $movie['category_slug'],
            'title' => $movie['title'],
            'original_title' => $movie['original_title'] ?? null,
            'slug' => $movie['slug'],
            'description' => $movie['description'],
            'poster_url' => $movie['poster_url'],
            'backdrop_url' => $movie['backdrop_url'] ?? null,
            'trailer_url' => $movie['trailer_url'] ?? null,
            'country' => $movie['country'] ?? null,
            'director' => $movie['director'] ?? null,
            'release_year' => $movie['release_year'] !== null ? (int) $movie['release_year'] : null,
            'type' => $movie['type'],
            'status' => $movie['status'] ?? 'completed',
            'language_type' => $movie['language_type'] ?? 'vietsub',
            'imdb_rating' => isset($movie['imdb_rating']) && $movie['imdb_rating'] !== null ? (float) $movie['imdb_rating'] : null,
            'tmdb_rating' => isset($movie['tmdb_rating']) && $movie['tmdb_rating'] !== null ? (float) $movie['tmdb_rating'] : null,
            'is_featured' => isset($movie['is_featured']) ? (int) $movie['is_featured'] : 0,
            'views' => (int) $movie['views'],
            'duration_minutes' => $durationMinutes,
            'comments_count' => $commentsCount,
            'created_at' => $movie['created_at'],
            'is_favorite' => $isFavorite,
            'watch_progress' => $watchProgress,
            'topics' => $topics,
            'actors' => $actors,
            'episodes' => $episodes,
            'related_movies' => $relatedMovies,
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

        $sort = strtolower(trim((string) ($_GET['sort'] ?? 'latest')));
        $orderSql = $sort === 'popular'
            ? 'CHAR_LENGTH(c.content) DESC, c.created_at DESC, c.id DESC'
            : 'c.created_at DESC, c.id DESC';

        $offset = ($page - 1) * $limit;
        $stmt = $pdo->prepare(
            "SELECT
                c.id,
                c.movie_id,
                c.user_id,
                u.username,
                u.avatar_url,
                c.content,
                c.is_spoiler,
                c.gif_url,
                c.created_at
             FROM comments c
             INNER JOIN users u ON u.id = c.user_id
             WHERE c.movie_id = :movie_id
             ORDER BY {$orderSql}
             LIMIT :limit OFFSET :offset"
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
     * Chuẩn hóa 1 bản ghi phim trả về cho Trang chủ (SCR-01)
     *
     * @param array<string, mixed> $row
     * @return array<string, mixed>
     */
    private static function formatHomeMovie(array $row, array $favMap = []): array
    {
        $id = (int) $row['id'];
        return [
            'id' => $id,
            'title' => $row['title'],
            'original_title' => $row['original_title'] ?? null,
            'slug' => $row['slug'],
            'description' => $row['description'] ?? null,
            'poster_url' => $row['poster_url'] ?? null,
            'backdrop_url' => $row['backdrop_url'] ?? null,
            'country' => $row['country'] ?? 'Mỹ',
            'release_year' => isset($row['release_year']) && $row['release_year'] !== null ? (int) $row['release_year'] : null,
            'type' => $row['type'] ?? 'single',
            'status' => $row['status'] ?? 'completed',
            'language_type' => $row['language_type'] ?? 'vietsub',
            'imdb_rating' => isset($row['imdb_rating']) && $row['imdb_rating'] !== null ? (float) $row['imdb_rating'] : null,
            'tmdb_rating' => isset($row['tmdb_rating']) && $row['tmdb_rating'] !== null ? (float) $row['tmdb_rating'] : null,
            'latest_episode' => isset($row['latest_episode']) ? (int) $row['latest_episode'] : 1,
            'episode_count' => isset($row['episode_count']) ? (int) $row['episode_count'] : 1,
            'views' => (int) ($row['views'] ?? 0),
            'category_name' => $row['category_name'] ?? null,
            'category_slug' => $row['category_slug'] ?? null,
            'is_favorited' => isset($favMap[$id]),
        ];
    }

    /**
     * GET /api/topics
     */
    public static function getTopics(): void
    {
        $pdo = Database::getConnection();
        $rows = $pdo->query(
            'SELECT id, name, slug, bg_gradient, sort_order
             FROM topics
             WHERE is_active = 1
             ORDER BY sort_order ASC, id ASC'
        )->fetchAll();

        $items = array_map(static fn(array $r): array => [
            'id' => (int) $r['id'],
            'name' => $r['name'],
            'slug' => $r['slug'],
            'bg_gradient' => $r['bg_gradient'],
        ], $rows);

        Response::success('Lấy danh sách chủ đề thành công', $items);
    }

    /**
     * Chuẩn hóa từ khóa tiếng Việt có dấu sang dạng slug không dấu để tìm kiếm không dấu chính xác
     */
    private static function normalizeSlugSearch(string $text): string
    {
        $text = mb_strtolower(trim($text), 'UTF-8');
        $map = [
            'à' => 'a', 'á' => 'a', 'ạ' => 'a', 'ả' => 'a', 'ã' => 'a',
            'â' => 'a', 'ầ' => 'a', 'ấ' => 'a', 'ậ' => 'a', 'ẩ' => 'a', 'ẫ' => 'a',
            'ă' => 'a', 'ằ' => 'a', 'ắ' => 'a', 'ặ' => 'a', 'ẳ' => 'a', 'ẵ' => 'a',
            'è' => 'e', 'é' => 'e', 'ẹ' => 'e', 'ẻ' => 'e', 'ẽ' => 'e',
            'ê' => 'e', 'ề' => 'e', 'ế' => 'e', 'ệ' => 'e', 'ể' => 'e', 'ễ' => 'e',
            'ì' => 'i', 'í' => 'i', 'ị' => 'i', 'ỉ' => 'i', 'ĩ' => 'i',
            'ò' => 'o', 'ó' => 'o', 'ọ' => 'o', 'ỏ' => 'o', 'õ' => 'o',
            'ô' => 'o', 'ồ' => 'o', 'ố' => 'o', 'ộ' => 'o', 'ổ' => 'o', 'ỗ' => 'o',
            'ơ' => 'o', 'ờ' => 'o', 'ớ' => 'o', 'ợ' => 'o', 'ở' => 'o', 'ỡ' => 'o',
            'ù' => 'u', 'ú' => 'u', 'ụ' => 'u', 'ủ' => 'u', 'ũ' => 'u',
            'ư' => 'u', 'ừ' => 'u', 'ứ' => 'u', 'ự' => 'u', 'ử' => 'u', 'ữ' => 'u',
            'ỳ' => 'y', 'ý' => 'y', 'ỵ' => 'y', 'ỷ' => 'y', 'ỹ' => 'y',
            'đ' => 'd',
        ];
        $ascii = strtr($text, $map);
        $slug = preg_replace('/[^a-z0-9]+/', '-', $ascii) ?? '';
        return trim($slug, '-');
    }

    /**
     * GET /api/search/suggest?q=<keyword>
     * Live Search Dropdown (>= 2 ký tự) hỗ trợ tìm không dấu, trả về cả PHIM và DIỄN VIÊN kèm movie_count
     */
    public static function searchSuggest(): void
    {
        $q = isset($_GET['q']) ? trim((string) $_GET['q']) : '';
        if (mb_strlen($q, 'UTF-8') < 2) {
            Response::success('Gợi ý tìm kiếm', ['movies' => [], 'actors' => []]);
        }

        $pdo = Database::getConnection();
        $like = '%' . $q . '%';
        $slugQ = self::normalizeSlugSearch($q);
        $likeSlug = $slugQ !== '' ? '%' . $slugQ . '%' : $like;

        $movStmt = $pdo->prepare(
            "SELECT
                m.id, m.title, m.original_title, m.slug, m.poster_url, m.release_year,
                m.type, m.status,
                COALESCE((SELECT MAX(e.episode_number) FROM episodes e WHERE e.movie_id = m.id), 1) AS latest_episode
             FROM movies m
             WHERE m.title LIKE :q1 OR m.original_title LIKE :q2 OR m.slug LIKE :q3
             ORDER BY m.views DESC, m.id DESC
             LIMIT 6"
        );
        $movStmt->execute([':q1' => $like, ':q2' => $like, ':q3' => $likeSlug]);
        $movies = array_map(static function (array $r): array {
            $badge = $r['status'] === 'upcoming'
                ? 'Sắp chiếu'
                : ($r['type'] === 'series'
                    ? ($r['status'] === 'completed'
                        ? 'Hoàn tất (' . (int) $r['latest_episode'] . '/' . (int) $r['latest_episode'] . ')'
                        : 'Tập ' . (int) $r['latest_episode'])
                    : 'Full');
            return [
                'id' => (int) $r['id'],
                'title' => $r['title'],
                'original_title' => $r['original_title'],
                'slug' => $r['slug'],
                'poster_url' => $r['poster_url'],
                'release_year' => $r['release_year'] !== null ? (int) $r['release_year'] : null,
                'badge_text' => $badge,
            ];
        }, $movStmt->fetchAll());

        $actors = [];
        try {
            $actStmt = $pdo->prepare(
                'SELECT a.id, a.name, a.slug, a.avatar_url, COUNT(ma.movie_id) AS movie_count
                 FROM actors a
                 LEFT JOIN movie_actors ma ON ma.actor_id = a.id
                 WHERE a.name LIKE :q1 OR a.slug LIKE :q2
                 GROUP BY a.id
                 ORDER BY movie_count DESC, a.name ASC
                 LIMIT 6'
            );
            $actStmt->execute([':q1' => $like, ':q2' => $likeSlug]);
            $actors = array_map(static fn(array $r): array => [
                'id' => (int) $r['id'],
                'name' => $r['name'],
                'slug' => $r['slug'],
                'avatar_url' => $r['avatar_url'],
                'movie_count' => (int) $r['movie_count'],
            ], $actStmt->fetchAll());
        } catch (Throwable) {
            $actors = [];
        }

        Response::success('Gợi ý tìm kiếm thành công', [
            'movies' => $movies,
            'actors' => $actors,
        ]);
    }

    /**
     * GET /api/home
     * Endpoint tổng hợp toàn bộ dữ liệu cho Màn hình Trang chủ (SCR-01) trong 1 request
     */
    public static function getHome(): void
    {
        $pdo = Database::getConnection();
        $auth = AuthMiddleware::optionalAuthenticate();
        $userId = $auth ? (int) $auth['user_id'] : null;

        $favMap = [];
        if ($userId !== null) {
            $favStmt = $pdo->prepare('SELECT movie_id FROM favorites WHERE user_id = :uid');
            $favStmt->execute([':uid' => $userId]);
            foreach ($favStmt->fetchAll(PDO::FETCH_COLUMN) as $mid) {
                $favMap[(int) $mid] = true;
            }
        }

        $movieSelect = "SELECT
                            m.*,
                            c.name AS category_name,
                            c.slug AS category_slug,
                            COALESCE(ep.max_ep, 1) AS latest_episode,
                            COALESCE(ep.ep_cnt, 1) AS episode_count
                        FROM movies m
                        INNER JOIN categories c ON c.id = m.category_id
                        LEFT JOIN (
                            SELECT movie_id, MAX(episode_number) AS max_ep, COUNT(*) AS ep_cnt
                            FROM episodes
                            GROUP BY movie_id
                        ) ep ON ep.movie_id = m.id";

        $fetchMovies = static function (string $whereOrderLimit, array $params = []) use ($pdo, $movieSelect, $favMap): array {
            $stmt = $pdo->prepare($movieSelect . ' ' . $whereOrderLimit);
            $stmt->execute($params);
            return array_map(
                static fn(array $row): array => self::formatHomeMovie($row, $favMap),
                $stmt->fetchAll()
            );
        };

        $totalMovies = (int) $pdo->query('SELECT COUNT(*) FROM movies')->fetchColumn();

        // BLK-01: Hero Slider (9 phim nổi bật)
        $hero = $fetchMovies('ORDER BY m.is_featured DESC, m.id DESC LIMIT 9');

        // BLK-02: Topics (top 5 + tổng số)
        $topicsTotal = 0;
        $topicsItems = [];
        try {
            $topicsTotal = (int) $pdo->query('SELECT COUNT(*) FROM topics WHERE is_active = 1')->fetchColumn();
            $topicsItems = array_map(
                static fn(array $r): array => [
                    'id' => (int) $r['id'],
                    'name' => $r['name'],
                    'slug' => $r['slug'],
                    'bg_gradient' => $r['bg_gradient'],
                ],
                $pdo->query('SELECT id, name, slug, bg_gradient FROM topics WHERE is_active = 1 ORDER BY sort_order ASC, id ASC LIMIT 5')->fetchAll()
            );
        } catch (Throwable) {
            // Bỏ qua nếu chưa có bảng topics
        }

        // BLK-03: Xem Tiếp (chỉ Member)
        $continueWatching = [];
        if ($userId !== null) {
            $cwStmt = $pdo->prepare(
                'SELECT
                    wh.movie_id, m.title, m.original_title, m.slug, m.poster_url, m.type,
                    wh.episode_id, e.episode_number, wh.progress_seconds, wh.duration_seconds, wh.updated_at
                 FROM watch_history wh
                 INNER JOIN movies m ON m.id = wh.movie_id
                 INNER JOIN episodes e ON e.id = wh.episode_id
                 WHERE wh.user_id = :uid
                 ORDER BY wh.updated_at DESC, wh.id DESC
                 LIMIT 12'
            );
            $cwStmt->execute([':uid' => $userId]);
            $continueWatching = array_map(static fn(array $r): array => [
                'movie_id' => (int) $r['movie_id'],
                'title' => $r['title'],
                'original_title' => $r['original_title'],
                'slug' => $r['slug'],
                'poster_url' => $r['poster_url'],
                'type' => $r['type'],
                'episode_number' => (int) $r['episode_number'],
                'progress_seconds' => (int) $r['progress_seconds'],
                'duration_seconds' => (int) $r['duration_seconds'],
            ], $cwStmt->fetchAll());
        }

        // BLK-04..06: 3 kệ Quốc gia 16:9
        $regionalShelves = [
            [
                'key' => 'kr',
                'title' => 'Phim Hàn Quốc mới',
                'title_class' => 'shelf-title-purple',
                'country' => 'Hàn Quốc',
                'items' => $fetchMovies('WHERE m.country = :c ORDER BY m.updated_at DESC, m.id DESC LIMIT 10', [':c' => 'Hàn Quốc']),
            ],
            [
                'key' => 'cn',
                'title' => 'Phim Trung Quốc mới',
                'title_class' => 'shelf-title-gold',
                'country' => 'Trung Quốc',
                'items' => $fetchMovies('WHERE m.country = :c ORDER BY m.updated_at DESC, m.id DESC LIMIT 10', [':c' => 'Trung Quốc']),
            ],
            [
                'key' => 'us',
                'title' => 'Phim Âu Mỹ mới',
                'title_class' => 'shelf-title-blue',
                'country' => 'Mỹ',
                'items' => $fetchMovies('WHERE m.country = :c ORDER BY m.updated_at DESC, m.id DESC LIMIT 10', [':c' => 'Mỹ']),
            ],
        ];

        // BLK-07: Cộng đồng (Bình luận mới + Sôi nổi nhất + Yêu thích nhất + Thể loại hot)
        $recentComments = array_map(static fn(array $r): array => [
            'id' => (int) $r['id'],
            'content' => $r['content'],
            'created_at' => $r['created_at'],
            'user' => [
                'username' => $r['username'],
                'avatar_url' => $r['avatar_url'],
                'role' => $r['role'],
            ],
            'movie' => [
                'title' => $r['movie_title'],
                'slug' => $r['movie_slug'],
                'poster_url' => $r['movie_poster'],
                'backdrop_url' => $r['movie_backdrop'],
            ],
        ], $pdo->query(
            'SELECT
                cm.id, cm.content, cm.created_at,
                u.username, u.avatar_url, u.role,
                m.title AS movie_title, m.slug AS movie_slug, m.poster_url AS movie_poster, m.backdrop_url AS movie_backdrop
             FROM comments cm
             INNER JOIN users u ON u.id = cm.user_id
             INNER JOIN movies m ON m.id = cm.movie_id
             ORDER BY cm.created_at DESC, cm.id DESC
             LIMIT 10'
        )->fetchAll());

        $trendingMovies = array_map(static fn(array $r): array => [
            'id' => (int) $r['id'],
            'title' => $r['title'],
            'slug' => $r['slug'],
            'poster_url' => $r['poster_url'],
            'views' => (int) $r['views'],
        ], $pdo->query(
            'SELECT m.id, m.title, m.slug, m.poster_url, m.views,
                    ((m.views * 0.01) + (COUNT(c.id) * 5)) AS hot_score
             FROM movies m
             LEFT JOIN comments c ON c.movie_id = m.id
             GROUP BY m.id
             ORDER BY hot_score DESC, m.views DESC
             LIMIT 5'
        )->fetchAll());

        $topFavoritedMovies = array_map(static fn(array $r): array => [
            'id' => (int) $r['id'],
            'title' => $r['title'],
            'slug' => $r['slug'],
            'poster_url' => $r['poster_url'],
            'fav_count' => (int) $r['fav_count'],
        ], $pdo->query(
            'SELECT m.id, m.title, m.slug, m.poster_url, COUNT(f.id) AS fav_count
             FROM movies m
             LEFT JOIN favorites f ON f.movie_id = m.id
             GROUP BY m.id
             ORDER BY fav_count DESC, m.views DESC
             LIMIT 5'
        )->fetchAll());

        $hotCategories = array_map(static fn(array $r): array => [
            'id' => (int) $r['id'],
            'name' => $r['name'],
            'slug' => $r['slug'],
            'total_views' => (int) $r['total_views'],
        ], $pdo->query(
            'SELECT c.id, c.name, c.slug, COALESCE(SUM(m.views), 0) AS total_views
             FROM categories c
             LEFT JOIN movies m ON m.category_id = c.id
             GROUP BY c.id
             ORDER BY total_views DESC, c.id ASC
             LIMIT 8'
        )->fetchAll());

        // BLK-08..15
        $bilingualMovies = $fetchMovies("WHERE m.language_type = 'bilingual' ORDER BY m.updated_at DESC, m.id DESC LIMIT 12");
        $recentlyUpdated = $fetchMovies('ORDER BY m.updated_at DESC, m.id DESC LIMIT 15');
        $top10Series = $fetchMovies("WHERE m.type = 'series' ORDER BY m.views DESC, m.id DESC LIMIT 10");
        $top10Single = $fetchMovies("WHERE m.type = 'single' ORDER BY m.views DESC, m.id DESC LIMIT 10");
        $editorialHorror = $fetchMovies("WHERE c.slug = 'kinh-di' ORDER BY m.views DESC, m.id DESC LIMIT 12");
        $latestSeries = $fetchMovies("WHERE m.type = 'series' ORDER BY m.created_at DESC, m.id DESC LIMIT 12");
        $cinemaMovies = $fetchMovies("WHERE m.type = 'single' ORDER BY m.imdb_rating DESC, m.views DESC LIMIT 12");
        $animeSpotlight = $fetchMovies("WHERE c.slug = 'hoat-hinh' ORDER BY m.views DESC, m.id DESC LIMIT 13");

        Response::success('Lấy dữ liệu trang chủ thành công', [
            'total_movies' => $totalMovies,
            'hero' => $hero,
            'topics' => [
                'total' => $topicsTotal,
                'items' => $topicsItems,
            ],
            'continue_watching' => $continueWatching,
            'regional_shelves' => $regionalShelves,
            'community' => [
                'recent_comments' => $recentComments,
                'trending_movies' => $trendingMovies,
                'top_favorited_movies' => $topFavoritedMovies,
                'hot_categories' => $hotCategories,
            ],
            'bilingual_movies' => $bilingualMovies,
            'recently_updated' => $recentlyUpdated,
            'top10_series' => $top10Series,
            'top10_single' => $top10Single,
            'editorial_horror' => $editorialHorror,
            'latest_series' => $latestSeries,
            'cinema_movies' => $cinemaMovies,
            'anime_spotlight' => $animeSpotlight,
        ]);
    }

    /**
     * POST /api/episodes/{id}/report
     * Cho phép cả khách lẫn thành viên gửi báo lỗi phát phim trực tiếp về hộp thư Admin
     */
    public static function reportEpisode(string $episodeIdParam): void
    {
        if (!ctype_digit($episodeIdParam) || (int) $episodeIdParam <= 0) {
            Response::error('ID tập phim không hợp lệ', 400);
        }
        $episodeId = (int) $episodeIdParam;

        $raw = file_get_contents('php://input');
        $body = $raw !== false && $raw !== '' ? json_decode($raw, true) : [];
        if (!is_array($body)) {
            $body = [];
        }

        $reason = trim((string) ($body['reason'] ?? ''));
        $note = isset($body['note']) ? trim((string) $body['note']) : null;
        if ($reason === '') {
            Response::error('Vui lòng chọn lý do báo lỗi', 400);
        }
        $reason = mb_substr($reason, 0, 120, 'UTF-8');
        if ($note !== null && $note !== '') {
            $note = mb_substr($note, 0, 500, 'UTF-8');
        } else {
            $note = null;
        }

        $pdo = Database::getConnection();
        $epStmt = $pdo->prepare('SELECT id, movie_id FROM episodes WHERE id = :id LIMIT 1');
        $epStmt->execute([':id' => $episodeId]);
        $ep = $epStmt->fetch();
        if (!$ep) {
            Response::error('Không tìm thấy tập phim', 404);
        }

        $authUser = AuthMiddleware::optionalAuthenticate();
        $userId = $authUser !== null ? (int) $authUser['user_id'] : null;

        $ins = $pdo->prepare(
            'INSERT INTO episode_reports (movie_id, episode_id, user_id, reason, note, status)
             VALUES (:movie_id, :episode_id, :user_id, :reason, :note, :status)'
        );
        $ins->execute([
            ':movie_id' => (int) $ep['movie_id'],
            ':episode_id' => $episodeId,
            ':user_id' => $userId,
            ':reason' => $reason,
            ':note' => $note,
            ':status' => 'pending',
        ]);

        Response::success('Đã gửi báo lỗi tới quản trị viên. Cảm ơn bạn đã đóng góp!', [
            'id' => (int) $pdo->lastInsertId(),
            'status' => 'pending',
        ], 201);
    }
}
