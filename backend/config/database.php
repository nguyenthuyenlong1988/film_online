<?php
declare(strict_types=1);

class Database
{
    private static ?PDO $instance = null;

    private const DEFAULT_HOST = '127.0.0.1';
    private const DEFAULT_PORT = '3306';
    private const DEFAULT_NAME = 'film_online_db';
    private const DEFAULT_USER = 'root';
    private const DEFAULT_PASS = '';
    private const DEFAULT_CHARSET = 'utf8mb4';

    private function __construct()
    {
    }

    private static function env(string $key, string $default): string
    {
        $val = getenv($key);
        return ($val !== false && $val !== '') ? $val : $default;
    }

    public static function getConnection(): PDO
    {
        if (self::$instance === null) {
            $host = self::env('DB_HOST', self::DEFAULT_HOST);
            $port = self::env('DB_PORT', self::DEFAULT_PORT);
            $name = self::env('DB_NAME', self::DEFAULT_NAME);
            $user = self::env('DB_USER', self::DEFAULT_USER);
            // Cho phép DB_PASS rỗng trên local XAMPP
            $passEnv = getenv('DB_PASS');
            $pass = $passEnv !== false ? $passEnv : self::DEFAULT_PASS;
            $charset = self::env('DB_CHARSET', self::DEFAULT_CHARSET);

            $dsn = sprintf(
                'mysql:host=%s;port=%s;dbname=%s;charset=%s',
                $host,
                $port,
                $name,
                $charset
            );

            self::$instance = new PDO($dsn, $user, $pass, [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES => false,
            ]);
        }

        return self::$instance;
    }
}
