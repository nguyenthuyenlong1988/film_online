# 📝 Lưu ý trong quá trình phát triển (`film_online`)

Tài liệu này tổng hợp các lưu ý quan trọng về bảo mật, cấu hình môi trường và giới hạn kỹ thuật cần ghi nhớ trong suốt quá trình phát triển và triển khai dự án.

---

## 1. Bảo mật (Security)

### 1.1. Bảo mật Google Drive API Key
* **Giới hạn quyền API Key:** Vào **Google Cloud Console → APIs & Services → Credentials**, chọn API Key đang dùng và thiết lập **API restrictions** chỉ cho phép gọi duy nhất **Google Drive API** (không để quyền mở cho toàn bộ API khác).
* **Không đẩy lên Git công khai:** Đã tạo `.gitignore` chặn commit `backend/config/google.php` và `.env` (dùng file mẫu `backend/config/google.example.php` khi chia sẻ repo) và truyền key qua biến môi trường `GOOGLE_DRIVE_API_KEY` khi deploy.
* **Thu hồi & tạo mới nếu lỡ lộ key:** Nếu key từng xuất hiện trong log công khai hoặc repo public, hãy xóa (Revoke) key cũ và tạo key mới ngay lập tức.

### 1.2. Bảo mật JWT & Cơ sở dữ liệu khi lên Production
* **JWT Secret:** Đổi khóa `DEFAULT_SECRET` trong `backend/utils/JwtHelper.php` sang chuỗi ngẫu nhiên dài (ít nhất 32–64 ký tự) hoặc cấu hình qua biến môi trường `JWT_SECRET`.
* **Tài khoản Database:** Không dùng `root` với mật khẩu trống trên môi trường production; tạo user MySQL riêng chỉ có quyền trên `film_online_db`.
* **CORS:** Khi lên production, thu hẹp `Access-Control-Allow-Origin: *` trong `backend/config/cors.php` về đúng tên miền Frontend thực tế.
* **Tài khoản Admin mẫu:** Đổi mật khẩu mặc định (`123456`) của tài khoản `admin@gmail.com` trước khi triển khai thật.

---

## 2. Lưu ý kỹ thuật đã xử lý trong dự án

### 2.1. Phát video bằng Google Drive Iframe & Thời lượng video
* Do chính sách **Cross-Origin** của trình duyệt, JavaScript trên Frontend không thể đọc `currentTime` hoặc điều khiển tua video bên trong `<iframe>` của `drive.google.com`.
* Hệ thống sử dụng **Google Drive API v3** (`fields=videoMediaMetadata`) tại `backend/utils/GoogleDriveHelper.php` để tự động lấy `duration_seconds` thật của video và lưu cache vào cột `episodes.duration_seconds` trong MySQL.
* Khi người dùng mở trang `watch.html` (đã đăng nhập), hệ thống tự động ghi nhận phim + tập vào bảng `watch_history` và cho phép người dùng nhập nhanh mốc xem dở (`Phút:Giây`) để vẽ thanh tiến độ màu đỏ.

### 2.2. Cấu hình Apache / XAMPP & Migration Database
* File `backend/.htaccess` đã cấu hình `RewriteCond %{HTTP:Authorization}` để đảm bảo Apache không cắt mất header `Authorization: Bearer <token>` khi gọi API.
* File ảnh đại diện người dùng tải lên được lưu tại `backend/uploads/avatars/` (chỉ chấp nhận `JPG`, `PNG`, `WEBP`, tối đa `2MB`).
* Khi nâng cấp từ bản database ban đầu (không chạy lại `backend/database.sql`), cần bổ sung các cột/bảng mới: `episodes.duration_seconds`, `movies.backdrop_url`, `movies.country` và bảng danh mục `countries (id, name, slug)`.
* **Cache trình duyệt với CSS/JS tĩnh:** Khi chỉnh sửa `style.css` hoặc các file `.js` trên XAMPP/Laragon, cần tăng tham số version (`?v=...`) trong thẻ `<link>`/`<script>` hoặc nhấn `Ctrl + F5` để tránh trình duyệt nạp bản cache cũ gây lệch giao diện.
