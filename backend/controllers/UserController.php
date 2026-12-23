<?php
declare(strict_types=1);

class UserController
{
    private const MAX_AVATAR_BYTES = 2 * 1024 * 1024; // 2MB
    private const ALLOWED_MIME_TO_EXT = [
        'image/jpeg' => 'jpg',
        'image/png' => 'png',
        'image/webp' => 'webp',
    ];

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
     * GET /api/user/profile
     */
    public static function getProfile(): void
    {
        $auth = AuthMiddleware::requireUser();
        $userId = (int) $auth['user_id'];

        $pdo = Database::getConnection();
        $stmt = $pdo->prepare(
            'SELECT id, username, email, avatar_url, role, created_at
             FROM users
             WHERE id = :id
             LIMIT 1'
        );
        $stmt->execute([':id' => $userId]);
        $user = $stmt->fetch();

        if (!$user) {
            Response::error('Không tìm thấy tài khoản người dùng', 404);
        }

        Response::success('Lấy thông tin tài khoản thành công', [
            'id' => (int) $user['id'],
            'username' => $user['username'],
            'email' => $user['email'],
            'avatar_url' => $user['avatar_url'],
            'role' => $user['role'],
            'created_at' => $user['created_at'],
        ]);
    }

    /**
     * PUT /api/user/profile
     * Cập nhật tên đăng nhập (username) và email của người dùng hiện tại
     */
    public static function updateProfile(): void
    {
        $auth = AuthMiddleware::requireUser();
        $userId = (int) $auth['user_id'];

        $body = self::getJsonBody();
        $username = trim((string) ($body['username'] ?? ''));
        $email = strtolower(trim((string) ($body['email'] ?? '')));

        if ($username === '' || $email === '') {
            Response::error('Vui lòng nhập đầy đủ tên đăng nhập và email', 400);
        }

        if (!preg_match('/^[a-zA-Z0-9_.-]{3,50}$/', $username)) {
            Response::error('Tên đăng nhập phải từ 3-50 ký tự và chỉ gồm chữ, số, dấu chấm, gạch dưới, gạch ngang', 400);
        }

        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            Response::error('Định dạng email không hợp lệ', 400);
        }

        $pdo = Database::getConnection();

        $dupStmt = $pdo->prepare(
            'SELECT id FROM users WHERE (username = :username OR email = :email) AND id <> :id LIMIT 1'
        );
        $dupStmt->execute([
            ':username' => $username,
            ':email' => $email,
            ':id' => $userId,
        ]);
        if ($dupStmt->fetch()) {
            Response::error('Email hoặc tên đăng nhập đã được sử dụng bởi tài khoản khác', 409);
        }

        $updateStmt = $pdo->prepare(
            'UPDATE users SET username = :username, email = :email WHERE id = :id'
        );
        $updateStmt->execute([
            ':username' => $username,
            ':email' => $email,
            ':id' => $userId,
        ]);

        $stmt = $pdo->prepare(
            'SELECT id, username, email, avatar_url, role, created_at
             FROM users
             WHERE id = :id
             LIMIT 1'
        );
        $stmt->execute([':id' => $userId]);
        $user = $stmt->fetch();

        Response::success('Cập nhật thông tin tài khoản thành công', [
            'id' => (int) $user['id'],
            'username' => $user['username'],
            'email' => $user['email'],
            'avatar_url' => $user['avatar_url'],
            'role' => $user['role'],
            'created_at' => $user['created_at'],
        ]);
    }

    /**
     * PUT /api/user/change-password
     */
    public static function changePassword(): void
    {
        $auth = AuthMiddleware::requireUser();
        $userId = (int) $auth['user_id'];

        $body = self::getJsonBody();
        $currentPassword = (string) ($body['current_password'] ?? '');
        $newPassword = (string) ($body['new_password'] ?? '');

        if ($currentPassword === '' || $newPassword === '') {
            Response::error('Vui lòng nhập đầy đủ mật khẩu hiện tại và mật khẩu mới', 400);
        }

        if (strlen($newPassword) < 6) {
            Response::error('Mật khẩu mới phải có ít nhất 6 ký tự', 400);
        }

        if ($currentPassword === $newPassword) {
            Response::error('Mật khẩu mới không được trùng với mật khẩu hiện tại', 400);
        }

        $pdo = Database::getConnection();
        $stmt = $pdo->prepare('SELECT password_hash FROM users WHERE id = :id LIMIT 1');
        $stmt->execute([':id' => $userId]);
        $user = $stmt->fetch();

        if (!$user) {
            Response::error('Không tìm thấy tài khoản người dùng', 404);
        }

        if (!password_verify($currentPassword, (string) $user['password_hash'])) {
            Response::error('Mật khẩu hiện tại không chính xác', 400);
        }

        $newHash = password_hash($newPassword, PASSWORD_BCRYPT);
        $updateStmt = $pdo->prepare('UPDATE users SET password_hash = :password_hash WHERE id = :id');
        $updateStmt->execute([
            ':password_hash' => $newHash,
            ':id' => $userId,
        ]);

        Response::success('Đổi mật khẩu thành công', null);
    }

    /**
     * POST /api/user/avatar
     * Hỗ trợ upload file (multipart/form-data, field: avatar) hoặc cập nhật URL (JSON: avatar_url)
     */
    public static function updateAvatar(): void
    {
        $auth = AuthMiddleware::requireUser();
        $userId = (int) $auth['user_id'];
        $pdo = Database::getConnection();

        $oldAvatarStmt = $pdo->prepare('SELECT avatar_url FROM users WHERE id = :id LIMIT 1');
        $oldAvatarStmt->execute([':id' => $userId]);
        $oldUser = $oldAvatarStmt->fetch();
        if (!$oldUser) {
            Response::error('Không tìm thấy tài khoản người dùng', 404);
        }

        $newAvatarUrl = null;

        // Cách 1: Upload file ảnh qua multipart/form-data
        if (isset($_FILES['avatar'])) {
            $file = $_FILES['avatar'];

            if (($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
                $errorCode = (int) ($file['error'] ?? UPLOAD_ERR_NO_FILE);
                if ($errorCode === UPLOAD_ERR_INI_SIZE || $errorCode === UPLOAD_ERR_FORM_SIZE) {
                    Response::error('Dung lượng ảnh vượt quá giới hạn cho phép (tối đa 2MB)', 400);
                }
                Response::error('Tải lên ảnh đại diện thất bại, vui lòng thử lại', 400);
            }

            $fileSize = (int) ($file['size'] ?? 0);
            if ($fileSize <= 0 || $fileSize > self::MAX_AVATAR_BYTES) {
                Response::error('Định dạng ảnh không hợp lệ (chỉ chấp nhận JPG, PNG, WEBP tối đa 2MB)', 400);
            }

            $tmpPath = (string) ($file['tmp_name'] ?? '');
            if ($tmpPath === '' || !is_uploaded_file($tmpPath)) {
                Response::error('File tải lên không hợp lệ', 400);
            }

            $finfo = new finfo(FILEINFO_MIME_TYPE);
            $mimeType = (string) $finfo->file($tmpPath);

            if (!isset(self::ALLOWED_MIME_TO_EXT[$mimeType])) {
                Response::error('Định dạng ảnh không hợp lệ (chỉ chấp nhận JPG, PNG, WEBP tối đa 2MB)', 400);
            }

            $ext = self::ALLOWED_MIME_TO_EXT[$mimeType];
            $uploadDir = dirname(__DIR__) . '/uploads/avatars';
            if (!is_dir($uploadDir) && !mkdir($uploadDir, 0755, true) && !is_dir($uploadDir)) {
                Response::error('Không thể tạo thư mục lưu ảnh đại diện', 500);
            }

            $filename = sprintf('user_%d_%d.%s', $userId, time(), $ext);
            $destination = $uploadDir . '/' . $filename;

            if (!move_uploaded_file($tmpPath, $destination)) {
                Response::error('Không thể lưu file ảnh đại diện lên máy chủ', 500);
            }

            $newAvatarUrl = '/uploads/avatars/' . $filename;

            // Xóa ảnh cũ trên đĩa nếu nằm trong /uploads/avatars/
            $oldUrl = (string) ($oldUser['avatar_url'] ?? '');
            if (str_starts_with($oldUrl, '/uploads/avatars/')) {
                $oldFile = dirname(__DIR__) . $oldUrl;
                if (is_file($oldFile) && realpath($oldFile) !== realpath($destination)) {
                    @unlink($oldFile);
                }
            }
        } else {
            // Cách 2: Cập nhật bằng URL JSON
            $body = self::getJsonBody();
            $avatarUrl = trim((string) ($body['avatar_url'] ?? ''));

            if ($avatarUrl === '') {
                Response::error('Vui lòng chọn file ảnh (field avatar) hoặc cung cấp avatar_url', 400);
            }

            if (strlen($avatarUrl) > 500) {
                Response::error('Đường dẫn avatar_url quá dài (tối đa 500 ký tự)', 400);
            }

            $isHttpUrl = filter_var($avatarUrl, FILTER_VALIDATE_URL) !== false
                && preg_match('#^https?://#i', $avatarUrl) === 1;
            $isLocalUpload = str_starts_with($avatarUrl, '/uploads/avatars/');

            if (!$isHttpUrl && !$isLocalUpload) {
                Response::error('Đường dẫn avatar_url không hợp lệ', 400);
            }

            $newAvatarUrl = $avatarUrl;
        }

        $updateStmt = $pdo->prepare('UPDATE users SET avatar_url = :avatar_url WHERE id = :id');
        $updateStmt->execute([
            ':avatar_url' => $newAvatarUrl,
            ':id' => $userId,
        ]);

        Response::success('Cập nhật ảnh đại diện thành công', [
            'avatar_url' => $newAvatarUrl,
        ]);
    }

    /**
     * POST /api/movies/{id}/comments
     */
    public static function createComment(string $movieIdParam): void
    {
        $auth = AuthMiddleware::requireUser();
        $userId = (int) $auth['user_id'];

        if (!ctype_digit($movieIdParam) || (int) $movieIdParam <= 0) {
            Response::error('ID phim không hợp lệ', 400);
        }

        $movieId = (int) $movieIdParam;
        $body = self::getJsonBody();
        $content = trim((string) ($body['content'] ?? ''));
        $isSpoiler = !empty($body['is_spoiler']) ? 1 : 0;
        $gifUrlRaw = isset($body['gif_url']) ? trim((string) $body['gif_url']) : '';
        $gifUrl = null;
        if ($gifUrlRaw !== '') {
            if (!preg_match('#^https?://#i', $gifUrlRaw) || mb_strlen($gifUrlRaw, 'UTF-8') > 500) {
                Response::error('Đường dẫn ảnh GIF không hợp lệ (chỉ chấp nhận http/https)', 400);
            }
            $gifUrl = $gifUrlRaw;
        }

        if ($content === '' && $gifUrl === null) {
            Response::error('Nội dung bình luận hoặc ảnh GIF không được để trống', 400);
        }

        if (mb_strlen($content, 'UTF-8') > 1000) {
            Response::error('Nội dung bình luận tối đa 1000 ký tự', 400);
        }

        $pdo = Database::getConnection();

        $movieStmt = $pdo->prepare('SELECT 1 FROM movies WHERE id = :id LIMIT 1');
        $movieStmt->execute([':id' => $movieId]);
        if (!$movieStmt->fetchColumn()) {
            Response::error('Không tìm thấy phim', 404);
        }

        $insertStmt = $pdo->prepare(
            'INSERT INTO comments (movie_id, user_id, content, is_spoiler, gif_url)
             VALUES (:movie_id, :user_id, :content, :is_spoiler, :gif_url)'
        );
        $insertStmt->execute([
            ':movie_id' => $movieId,
            ':user_id' => $userId,
            ':content' => $content,
            ':is_spoiler' => $isSpoiler,
            ':gif_url' => $gifUrl,
        ]);

        $commentId = (int) $pdo->lastInsertId();

        $fetchStmt = $pdo->prepare(
            'SELECT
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
             WHERE c.id = :id
             LIMIT 1'
        );
        $fetchStmt->execute([':id' => $commentId]);
        $comment = $fetchStmt->fetch();

        Response::success('Đăng bình luận thành công', [
            'id' => (int) $comment['id'],
            'movie_id' => (int) $comment['movie_id'],
            'user_id' => (int) $comment['user_id'],
            'username' => $comment['username'],
            'avatar_url' => $comment['avatar_url'],
            'content' => $comment['content'],
            'is_spoiler' => (int) ($comment['is_spoiler'] ?? 0),
            'gif_url' => $comment['gif_url'] ?? null,
            'created_at' => $comment['created_at'],
        ], 201);
    }
}
