<?php
declare(strict_types=1);

date_default_timezone_set('Asia/Ho_Chi_Minh');

$appEnv = strtolower((string) (getenv('APP_ENV') ?: 'development'));
$isProduction = ($appEnv === 'production');

if ($isProduction) {
    ini_set('display_errors', '0');
    error_reporting(E_ALL);
}

require_once __DIR__ . '/config/cors.php';
require_once __DIR__ . '/config/database.php';
if (is_file(__DIR__ . '/config/google.php')) {
    require_once __DIR__ . '/config/google.php';
} elseif (getenv('GOOGLE_DRIVE_API_KEY') !== false && !defined('GOOGLE_DRIVE_API_KEY')) {
    define('GOOGLE_DRIVE_API_KEY', (string) getenv('GOOGLE_DRIVE_API_KEY'));
}
require_once __DIR__ . '/utils/Response.php';
require_once __DIR__ . '/utils/JwtHelper.php';
require_once __DIR__ . '/utils/GoogleDriveHelper.php';
require_once __DIR__ . '/middleware/AuthMiddleware.php';
require_once __DIR__ . '/controllers/PublicController.php';
require_once __DIR__ . '/controllers/AuthController.php';
require_once __DIR__ . '/controllers/UserController.php';
require_once __DIR__ . '/controllers/LibraryController.php';
require_once __DIR__ . '/controllers/AdminController.php';

// Bắt mọi ngoại lệ chưa xử lý để luôn trả về JSON chuẩn thay vì HTML lỗi PHP
set_exception_handler(function (Throwable $e) use ($isProduction): void {
    if ($isProduction) {
        error_log(sprintf('[film_online] %s in %s:%d', $e->getMessage(), $e->getFile(), $e->getLine()));
        Response::error('Đã xảy ra lỗi hệ thống, vui lòng thử lại sau', 500);
    }

    Response::error('Lỗi hệ thống: ' . $e->getMessage(), 500);
});

/**
 * Router tối giản cho RESTful API (/api/...)
 */
class Router
{
    /** @var array<int, array{method: string, pattern: string, regex: string, handler: callable}> */
    private array $routes = [];

    public function add(string $method, string $pattern, callable $handler): void
    {
        $normalized = '/' . trim($pattern, '/');
        $regex = preg_replace('/\{([a-zA-Z_][a-zA-Z0-9_]*)\}/', '(?P<$1>[^/]+)', $normalized);
        $this->routes[] = [
            'method' => strtoupper($method),
            'pattern' => $normalized,
            'regex' => '#^' . $regex . '$#',
            'handler' => $handler,
        ];
    }

    public function get(string $pattern, callable $handler): void
    {
        $this->add('GET', $pattern, $handler);
    }

    public function post(string $pattern, callable $handler): void
    {
        $this->add('POST', $pattern, $handler);
    }

    public function put(string $pattern, callable $handler): void
    {
        $this->add('PUT', $pattern, $handler);
    }

    public function delete(string $pattern, callable $handler): void
    {
        $this->add('DELETE', $pattern, $handler);
    }

    public function dispatch(): void
    {
        $method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
        $uriPath = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';

        // Tự động loại bỏ phần thư mục gốc (VD: /film_online/backend)
        $scriptDir = str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? ''));
        $scriptDir = rtrim($scriptDir, '/');
        if ($scriptDir !== '' && str_starts_with($uriPath, $scriptDir)) {
            $uriPath = substr($uriPath, strlen($scriptDir));
        }

        // Hỗ trợ trường hợp gọi qua /index.php/api/...
        if (str_starts_with($uriPath, '/index.php')) {
            $uriPath = substr($uriPath, strlen('/index.php'));
        }

        $path = '/' . trim($uriPath, '/');
        $allowedMethods = [];

        foreach ($this->routes as $route) {
            if (preg_match($route['regex'], $path, $matches)) {
                if ($route['method'] === $method) {
                    $params = array_filter(
                        $matches,
                        static fn($key): bool => is_string($key),
                        ARRAY_FILTER_USE_KEY
                    );
                    ($route['handler'])($params);
                    return;
                }
                $allowedMethods[] = $route['method'];
            }
        }

        if ($allowedMethods !== []) {
            header('Allow: ' . implode(', ', array_unique($allowedMethods)));
            Response::error('Phương thức HTTP không được hỗ trợ cho endpoint này', 405);
        }

        Response::error('Không tìm thấy endpoint API: ' . $path, 404);
    }
}

$router = new Router();

// Endpoint kiểm tra sức khỏe hệ thống & kết nối Database
$router->get('/api/health', function (): void {
    $pdo = Database::getConnection();
    $dbName = $pdo->query('SELECT DATABASE()')->fetchColumn();

    Response::success('Backend API và kết nối MySQL hoạt động tốt!', [
        'database' => $dbName,
        'php_version' => PHP_VERSION,
        'timestamp' => date('Y-m-d H:i:s'),
    ]);
});

// ============================================================================
// NHÓM A: API CÔNG KHAI (PUBLIC)
// ============================================================================
$router->get('/api/home', fn() => PublicController::getHome());
$router->get('/api/search/suggest', fn() => PublicController::searchSuggest());
$router->get('/api/topics', fn() => PublicController::getTopics());
$router->get('/api/categories', fn() => PublicController::getCategories());
$router->get('/api/countries', fn() => PublicController::getCountries());
$router->get('/api/movies', fn() => PublicController::getMovies());
$router->get('/api/movies/{slug}', fn(array $params) => PublicController::getMovieBySlug($params['slug']));
$router->post('/api/movies/{id}/view', fn(array $params) => PublicController::incrementView($params['id']));
$router->get('/api/movies/{id}/comments', fn(array $params) => PublicController::getComments($params['id']));
$router->post('/api/episodes/{id}/report', fn(array $params) => PublicController::reportEpisode($params['id']));

// ============================================================================
// NHÓM B: API XÁC THỰC & HỒ SƠ CÁ NHÂN (AUTH & USER PROFILE)
// ============================================================================
$router->post('/api/auth/register', fn() => AuthController::register());
$router->post('/api/auth/login', fn() => AuthController::login());
$router->get('/api/user/profile', fn() => UserController::getProfile());
$router->put('/api/user/profile', fn() => UserController::updateProfile());
$router->put('/api/user/change-password', fn() => UserController::changePassword());
$router->post('/api/user/avatar', fn() => UserController::updateAvatar());
$router->post('/api/movies/{id}/comments', fn(array $params) => UserController::createComment($params['id']));

// ============================================================================
// NHÓM C: API CÁ NHÂN HÓA (PHIM YÊU THÍCH & LỊCH SỬ XEM)
// ============================================================================
$router->get('/api/user/favorites', fn() => LibraryController::getFavorites());
$router->post('/api/user/favorites/{movie_id}', fn(array $params) => LibraryController::addFavorite($params['movie_id']));
$router->delete('/api/user/favorites/{movie_id}', fn(array $params) => LibraryController::removeFavorite($params['movie_id']));
$router->get('/api/user/history', fn() => LibraryController::getHistory());
$router->post('/api/user/history', fn() => LibraryController::saveHistory());
$router->delete('/api/user/history/{movie_id}', fn(array $params) => LibraryController::removeHistory($params['movie_id']));

// ============================================================================
// NHÓM D: API QUẢN TRỊ (ADMIN PANEL)
// ============================================================================
$router->get('/api/admin/movies/{id}', fn(array $params) => AdminController::getMovieDetail($params['id']));
$router->post('/api/admin/movies', fn() => AdminController::createMovie());
$router->put('/api/admin/movies/{id}', fn(array $params) => AdminController::updateMovie($params['id']));
$router->put('/api/admin/movies/{id}/featured', fn(array $params) => AdminController::toggleMovieFeatured($params['id']));
$router->delete('/api/admin/movies/{id}', fn(array $params) => AdminController::deleteMovie($params['id']));
$router->post('/api/admin/episodes', fn() => AdminController::createEpisode());
$router->put('/api/admin/episodes/{id}', fn(array $params) => AdminController::updateEpisode($params['id']));
$router->delete('/api/admin/episodes/{id}', fn(array $params) => AdminController::deleteEpisode($params['id']));
$router->get('/api/admin/users', fn() => AdminController::getUsers());
$router->put('/api/admin/users/{id}/role', fn(array $params) => AdminController::updateUserRole($params['id']));
$router->delete('/api/admin/users/{id}', fn(array $params) => AdminController::deleteUser($params['id']));
$router->get('/api/admin/categories', fn() => AdminController::getCategories());
$router->post('/api/admin/categories', fn() => AdminController::createCategory());
$router->put('/api/admin/categories/{id}', fn(array $params) => AdminController::updateCategory($params['id']));
$router->delete('/api/admin/categories/{id}', fn(array $params) => AdminController::deleteCategory($params['id']));
$router->get('/api/admin/countries', fn() => AdminController::getCountries());
$router->post('/api/admin/countries', fn() => AdminController::createCountry());
$router->put('/api/admin/countries/{id}', fn(array $params) => AdminController::updateCountry($params['id']));
$router->delete('/api/admin/countries/{id}', fn(array $params) => AdminController::deleteCountry($params['id']));
$router->get('/api/admin/comments', fn() => AdminController::getComments());
$router->delete('/api/admin/comments/{id}', fn(array $params) => AdminController::deleteComment($params['id']));
$router->get('/api/admin/topics', fn() => AdminController::getTopics());
$router->post('/api/admin/topics', fn() => AdminController::createTopic());
$router->put('/api/admin/topics/{id}', fn(array $params) => AdminController::updateTopic($params['id']));
$router->delete('/api/admin/topics/{id}', fn(array $params) => AdminController::deleteTopic($params['id']));
$router->get('/api/admin/actors', fn() => AdminController::getActors());
$router->post('/api/admin/actors', fn() => AdminController::createActor());
$router->put('/api/admin/actors/{id}', fn(array $params) => AdminController::updateActor($params['id']));
$router->delete('/api/admin/actors/{id}', fn(array $params) => AdminController::deleteActor($params['id']));
$router->get('/api/admin/reports', fn() => AdminController::getReports());
$router->put('/api/admin/reports/{id}/status', fn(array $params) => AdminController::updateReportStatus($params['id']));
$router->delete('/api/admin/reports/{id}', fn(array $params) => AdminController::deleteReport($params['id']));

$router->dispatch();
