<?php
declare(strict_types=1);

class AuthController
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
     * POST /api/auth/register
     */
    public static function register(): void
    {
        $body = self::getJsonBody();

        $username = trim((string) ($body['username'] ?? ''));
        $email = strtolower(trim((string) ($body['email'] ?? '')));
        $password = (string) ($body['password'] ?? '');

        if ($username === '' || $email === '' || $password === '') {
            Response::error('Vui lòng nhập đầy đủ username, email và password', 400);
        }

        if (!preg_match('/^[a-zA-Z0-9_.-]{3,50}$/', $username)) {
            Response::error('Tên đăng nhập phải từ 3-50 ký tự và chỉ gồm chữ, số, dấu chấm, gạch dưới, gạch ngang', 400);
        }

        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            Response::error('Định dạng email không hợp lệ', 400);
        }

        if (strlen($password) < 6) {
            Response::error('Mật khẩu phải có ít nhất 6 ký tự', 400);
        }

        $pdo = Database::getConnection();

        $checkStmt = $pdo->prepare(
            'SELECT id FROM users WHERE email = :email OR username = :username LIMIT 1'
        );
        $checkStmt->execute([
            ':email' => $email,
            ':username' => $username,
        ]);

        if ($checkStmt->fetch()) {
            Response::error('Email hoặc tên đăng nhập đã tồn tại', 409);
        }

        $passwordHash = password_hash($password, PASSWORD_BCRYPT);

        $insertStmt = $pdo->prepare(
            'INSERT INTO users (username, email, password_hash, role)
             VALUES (:username, :email, :password_hash, :role)'
        );
        $insertStmt->execute([
            ':username' => $username,
            ':email' => $email,
            ':password_hash' => $passwordHash,
            ':role' => 'user',
        ]);

        $newUserId = (int) $pdo->lastInsertId();

        $userStmt = $pdo->prepare(
            'SELECT id, username, email, avatar_url, role, created_at
             FROM users
             WHERE id = :id
             LIMIT 1'
        );
        $userStmt->execute([':id' => $newUserId]);
        $user = $userStmt->fetch();

        Response::success('Đăng ký tài khoản thành công', [
            'id' => (int) $user['id'],
            'username' => $user['username'],
            'email' => $user['email'],
            'avatar_url' => $user['avatar_url'],
            'role' => $user['role'],
            'created_at' => $user['created_at'],
        ], 201);
    }

    /**
     * POST /api/auth/login
     */
    public static function login(): void
    {
        $body = self::getJsonBody();

        $email = strtolower(trim((string) ($body['email'] ?? '')));
        $password = (string) ($body['password'] ?? '');

        if ($email === '' || $password === '') {
            Response::error('Vui lòng nhập đầy đủ email và mật khẩu', 400);
        }

        $pdo = Database::getConnection();
        $stmt = $pdo->prepare(
            'SELECT id, username, email, password_hash, avatar_url, role
             FROM users
             WHERE email = :email
             LIMIT 1'
        );
        $stmt->execute([':email' => $email]);
        $user = $stmt->fetch();

        if (!$user || !password_verify($password, (string) $user['password_hash'])) {
            Response::error('Email hoặc mật khẩu không chính xác', 401);
        }

        $ttl = JwtHelper::getDefaultTtl();
        $accessToken = JwtHelper::encode([
            'user_id' => (int) $user['id'],
            'username' => $user['username'],
            'email' => $user['email'],
            'role' => $user['role'],
        ], $ttl);

        Response::success('Đăng nhập thành công', [
            'access_token' => $accessToken,
            'token_type' => 'Bearer',
            'expires_in' => $ttl,
            'user' => [
                'id' => (int) $user['id'],
                'username' => $user['username'],
                'email' => $user['email'],
                'avatar_url' => $user['avatar_url'],
                'role' => $user['role'],
            ],
        ]);
    }
}
