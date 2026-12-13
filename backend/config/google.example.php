<?php
declare(strict_types=1);

// Copy file này thành backend/config/google.php và dán Google Drive API v3 Key của bạn
// Hoặc truyền qua biến môi trường GOOGLE_DRIVE_API_KEY khi deploy production
if (!defined('GOOGLE_DRIVE_API_KEY')) {
    $envKey = getenv('GOOGLE_DRIVE_API_KEY');
    define(
        'GOOGLE_DRIVE_API_KEY',
        ($envKey !== false && $envKey !== '') ? $envKey : 'YOUR_GOOGLE_DRIVE_API_KEY_HERE'
    );
}
