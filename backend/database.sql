-- ============================================================================
-- Database: film_online_db
-- Chuẩn hóa: MySQL 8+ / MariaDB (utf8mb4_unicode_ci)
-- Mô tả: 7 bảng cho dự án Web Xem Phim + Dữ liệu mẫu (Seed data)
-- ============================================================================

SET NAMES utf8mb4;
SET TIME_ZONE = '+07:00';

CREATE DATABASE IF NOT EXISTS `film_online_db`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `film_online_db`;

-- Tắt kiểm tra khóa ngoại tạm thời để chạy lại file SQL sạch sẽ nếu cần
SET FOREIGN_KEY_CHECKS = 0;

DROP TABLE IF EXISTS `watch_history`;
DROP TABLE IF EXISTS `favorites`;
DROP TABLE IF EXISTS `comments`;
DROP TABLE IF EXISTS `episodes`;
DROP TABLE IF EXISTS `movies`;
DROP TABLE IF EXISTS `users`;
DROP TABLE IF EXISTS `countries`;
DROP TABLE IF EXISTS `categories`;

SET FOREIGN_KEY_CHECKS = 1;

-- ============================================================================
-- 1. Bảng categories (Thể loại phim)
-- ============================================================================
CREATE TABLE `categories` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(100) NOT NULL,
  `slug` VARCHAR(120) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_categories_slug` (`slug`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 1b. Bảng countries (Danh mục quốc gia phim)
-- ============================================================================
CREATE TABLE `countries` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(100) NOT NULL,
  `slug` VARCHAR(120) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_countries_name` (`name`),
  UNIQUE KEY `uq_countries_slug` (`slug`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 2. Bảng movies (Thông tin phim)
-- ============================================================================
CREATE TABLE `movies` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `category_id` INT UNSIGNED NOT NULL,
  `title` VARCHAR(255) NOT NULL,
  `slug` VARCHAR(255) NOT NULL,
  `description` TEXT NULL,
  `poster_url` VARCHAR(500) NULL,
  `backdrop_url` VARCHAR(500) NULL,
  `country` VARCHAR(100) NOT NULL DEFAULT 'Mỹ',
  `release_year` SMALLINT UNSIGNED NULL,
  `type` ENUM('single', 'series') NOT NULL DEFAULT 'single',
  `views` INT UNSIGNED NOT NULL DEFAULT 0,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_movies_slug` (`slug`),
  KEY `idx_movies_category_id` (`category_id`),
  KEY `idx_movies_country` (`country`),
  KEY `idx_movies_type` (`type`),
  CONSTRAINT `fk_movies_category`
    FOREIGN KEY (`category_id`) REFERENCES `categories` (`id`)
    ON DELETE CASCADE
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 3. Bảng episodes (Danh sách tập phim & nguồn Google Drive)
-- ============================================================================
CREATE TABLE `episodes` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `movie_id` INT UNSIGNED NOT NULL,
  `episode_number` INT UNSIGNED NOT NULL,
  `title` VARCHAR(255) NOT NULL,
  `gdrive_id` VARCHAR(255) NOT NULL,
  `backup_gdrive_id` VARCHAR(255) NULL,
  `duration_seconds` INT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_episodes_movie_number` (`movie_id`, `episode_number`),
  KEY `idx_episodes_movie_id` (`movie_id`),
  CONSTRAINT `fk_episodes_movie`
    FOREIGN KEY (`movie_id`) REFERENCES `movies` (`id`)
    ON DELETE CASCADE
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 4. Bảng users (Tài khoản Admin & Người dùng)
-- ============================================================================
CREATE TABLE `users` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `username` VARCHAR(50) NOT NULL,
  `email` VARCHAR(150) NOT NULL,
  `password_hash` VARCHAR(255) NOT NULL,
  `avatar_url` VARCHAR(500) NULL DEFAULT NULL,
  `role` ENUM('admin', 'user') NOT NULL DEFAULT 'user',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_users_username` (`username`),
  UNIQUE KEY `uq_users_email` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 5. Bảng comments (Bình luận phim)
-- ============================================================================
CREATE TABLE `comments` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `movie_id` INT UNSIGNED NOT NULL,
  `user_id` INT UNSIGNED NOT NULL,
  `content` TEXT NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_comments_movie_id` (`movie_id`),
  KEY `idx_comments_user_id` (`user_id`),
  CONSTRAINT `fk_comments_movie`
    FOREIGN KEY (`movie_id`) REFERENCES `movies` (`id`)
    ON DELETE CASCADE
    ON UPDATE CASCADE,
  CONSTRAINT `fk_comments_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE CASCADE
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 6. Bảng favorites (Phim yêu thích — chống trùng bằng UNIQUE(user_id, movie_id))
-- ============================================================================
CREATE TABLE `favorites` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` INT UNSIGNED NOT NULL,
  `movie_id` INT UNSIGNED NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_favorites_user_movie` (`user_id`, `movie_id`),
  KEY `idx_favorites_movie_id` (`movie_id`),
  CONSTRAINT `fk_favorites_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE CASCADE
    ON UPDATE CASCADE,
  CONSTRAINT `fk_favorites_movie`
    FOREIGN KEY (`movie_id`) REFERENCES `movies` (`id`)
    ON DELETE CASCADE
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 7. Bảng watch_history (Lịch sử xem & Xem tiếp — 1 dòng duy nhất mỗi phim/user)
-- ============================================================================
CREATE TABLE `watch_history` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` INT UNSIGNED NOT NULL,
  `movie_id` INT UNSIGNED NOT NULL,
  `episode_id` INT UNSIGNED NOT NULL,
  `progress_seconds` INT UNSIGNED NOT NULL DEFAULT 0,
  `duration_seconds` INT UNSIGNED NOT NULL DEFAULT 0,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_watch_history_user_movie` (`user_id`, `movie_id`),
  KEY `idx_watch_history_movie_id` (`movie_id`),
  KEY `idx_watch_history_episode_id` (`episode_id`),
  CONSTRAINT `fk_watch_history_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE CASCADE
    ON UPDATE CASCADE,
  CONSTRAINT `fk_watch_history_movie`
    FOREIGN KEY (`movie_id`) REFERENCES `movies` (`id`)
    ON DELETE CASCADE
    ON UPDATE CASCADE,
  CONSTRAINT `fk_watch_history_episode`
    FOREIGN KEY (`episode_id`) REFERENCES `episodes` (`id`)
    ON DELETE CASCADE
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- DỮ LIỆU MẪU (SEED DATA)
-- ============================================================================

-- 1. Thể loại mẫu (3 thể loại)
INSERT INTO `categories` (`id`, `name`, `slug`) VALUES
  (1, 'Hành động', 'hanh-dong'),
  (2, 'Hoạt hình', 'hoat-hinh'),
  (3, 'Tình cảm', 'tinh-cam');

-- 1b. Quốc gia mẫu (8 quốc gia phổ biến)
INSERT INTO `countries` (`name`, `slug`) VALUES
  ('Anh', 'anh'),
  ('Hàn Quốc', 'han-quoc'),
  ('Mỹ', 'my'),
  ('Nhật Bản', 'nhat-ban'),
  ('Pháp', 'phap'),
  ('Thái Lan', 'thai-lan'),
  ('Trung Quốc', 'trung-quoc'),
  ('Việt Nam', 'viet-nam');

-- 2. Phim mẫu (4 bộ phim)
INSERT INTO `movies` (`id`, `category_id`, `title`, `slug`, `description`, `poster_url`, `backdrop_url`, `country`, `release_year`, `type`, `views`) VALUES
  (
    1,
    2,
    'Đảo Hải Tặc',
    'dao-hai-tac',
    'Hành trình chinh phục Đại Hải Trình và tìm kiếm kho báu huyền thoại One Piece của Monkey D. Luffy cùng băng hải tặc Mũ Rơm.',
    'https://image.tmdb.org/t/p/w780/uiIB9ctqZFbfRXXimtpmZb5dusi.jpg',
    'https://image.tmdb.org/t/p/w1280/v38qp4bySLTXYu3MF8r5GD51FN3.jpg',
    'Nhật Bản',
    1999,
    'series',
    1520
  ),
  (
    2,
    1,
    'Biệt Đội Siêu Anh Hùng',
    'biet-doi-sieu-anh-hung',
    'Những siêu anh hùng mạnh nhất Trái Đất tập hợp dưới sự chỉ huy của S.H.I.E.L.D. để ngăn chặn âm mưu xâm lược của Loki.',
    'https://image.tmdb.org/t/p/w780/RYMX2wcKCBAr24UyPD7xwmjaTn.jpg',
    'https://media.themoviedb.org/t/p/w1280/krgjV3rJtBcEpQehODKXNCt6uFL.jpg',
    'Mỹ',
    2012,
    'single',
    2340
  ),
  (
    3,
    3,
    'Tên Cậu Là Gì',
    'ten-cau-la-gi',
    'Câu chuyện kỳ diệu về hai bạn trẻ Mitsuha và Taki bất ngờ hoán đổi thân xác cho nhau qua những giấc mơ và hành trình tìm lại nhau.',
    'https://image.tmdb.org/t/p/w780/q719jXXEzOoYaps6babgKnONONX.jpg',
    'https://image.tmdb.org/t/p/w1280/mMtUybQ6hL24FXo0F3Z4j2KG7kZ.jpg',
    'Nhật Bản',
    2016,
    'single',
    1890
  ),
  (
    4,
    2,
    'Thanh Gươm Diệt Quỷ',
    'thanh-guom-diet-quy',
    'Tanjiro gia nhập Sát Quỷ Đội nhằm tìm cách chữa trị cho em gái Nezuko bị hóa quỷ và trả thù cho gia đình.',
    'https://image.tmdb.org/t/p/w780/xUfRZu2mi8jH6SzQEJGP6tjBuYj.jpg',
    'https://image.tmdb.org/t/p/w1280/37xamYKRUGCRux532lKcZdVGYuR.jpg',
    'Nhật Bản',
    2019,
    'series',
    3110
  );

-- 3. Tập phim mẫu (mỗi phim 1-2 tập sử dụng mã gdrive_id thật)
INSERT INTO `episodes` (`id`, `movie_id`, `episode_number`, `title`, `gdrive_id`, `backup_gdrive_id`) VALUES
  (1, 1, 1, 'Tập 1: Tôi là Luffy! Người sẽ trở thành Vua Hải Tặc', '1_PTV7zNDtv2lyV7SLT1Nz4ZuBKSXlaNv', NULL),
  (2, 1, 2, 'Tập 2: Thợ săn hải tặc Roronoa Zoro xuất hiện', '1hfqNPDuAb557zqSbCyh1T8WIR-_gExT0', '1rvfJLmxLsBP80Tq9hPV7ZnbDTjW5ePs-'),
  (3, 2, 1, 'Full HD Vietsub', '1hfqNPDuAb557zqSbCyh1T8WIR-_gExT0', NULL),
  (4, 3, 1, 'Full HD Vietsub', '1rvfJLmxLsBP80Tq9hPV7ZnbDTjW5ePs-', NULL),
  (5, 4, 1, 'Tập 1: Tàn khốc', '1_PTV7zNDtv2lyV7SLT1Nz4ZuBKSXlaNv', NULL),
  (6, 4, 2, 'Tập 2: Người thầy Sakonji Urokodaki', '1rvfJLmxLsBP80Tq9hPV7ZnbDTjW5ePs-', '1_PTV7zNDtv2lyV7SLT1Nz4ZuBKSXlaNv');

-- 4. Tài khoản mẫu (Mật khẩu gốc đều là: 123456 — đã mã hóa bằng bcrypt $2y$10$)
INSERT INTO `users` (`id`, `username`, `email`, `password_hash`, `avatar_url`, `role`) VALUES
  (1, 'admin', 'admin@gmail.com', '$2y$10$ck7sxGd8Qjnd3svVr3Nqpe.lfGrwBB0DOMVl4pcOQeNmyAKUPP/Ei', NULL, 'admin'),
  (2, 'nguyenvana', 'user@gmail.com', '$2y$10$VgUysusoCffpuaxlhu000OzYGzffzg5G4BWD8B6m3/vG5Nqlk7k66', NULL, 'user');

-- 5. Bình luận mẫu
INSERT INTO `comments` (`movie_id`, `user_id`, `content`) VALUES
  (1, 2, 'Phim tuổi thơ đỉnh cao, xem lại tập 2 vẫn rất cuốn!'),
  (4, 2, 'Đồ họa chiến đấu quá đẹp, âm thanh sống động.');

-- 6. Phim yêu thích mẫu (cho tài khoản user@gmail.com)
INSERT INTO `favorites` (`user_id`, `movie_id`) VALUES
  (2, 1),
  (2, 3);

-- 7. Lịch sử xem mẫu (cho tài khoản user@gmail.com)
INSERT INTO `watch_history` (`user_id`, `movie_id`, `episode_id`, `progress_seconds`, `duration_seconds`) VALUES
  (2, 1, 2, 1250, 2400),
  (2, 4, 5, 640, 1440);
