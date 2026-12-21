# 📝 Lưu ý trong quá trình phát triển (`film_online`)

Tài liệu này tổng hợp các lưu ý quan trọng về bảo mật, cấu hình môi trường và giới hạn kỹ thuật cần ghi nhớ trong suốt quá trình phát triển và triển khai dự án.

---

## 1. Bảo mật (Security)

### 1.1. Bảo mật Google Drive API Key
* **Giới hạn quyền API Key:** Vào **Google Cloud Console → APIs & Services → Credentials**, chọn API Key đang dùng và thiết lập **API restrictions** chỉ cho phép gọi duy nhất **Google Drive API** (không để quyền mở cho toàn bộ API khác).
* **Không đẩy lên Git công khai:** Đã tạo `.gitignore` chặn commit `backend/config/google.php`, `docs/hosting_info.md` (chứa mật khẩu Hosting/FTP/MySQL) và `.env` (dùng file mẫu `backend/config/google.example.php` khi chia sẻ repo), đồng thời truyền key qua biến môi trường `GOOGLE_DRIVE_API_KEY` khi deploy.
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
* **Chiều cao tối thiểu cho Google Drive Iframe trên điện thoại:** Khi dùng `ratio-16x9` trên màn hình điện thoại dọc (`375px`), chiều cao khung chỉ còn `~211px` — nhỏ hơn chiều cao tối thiểu của giao diện Google Drive `/preview` khiến thanh nút nổi phía dưới (Âm lượng, Cài đặt độ phân giải/tốc độ, Toàn màn hình) bị cắt khuất. Luôn đặt **`min-height: 300px`** cho `.player-container .ratio-16x9` ở `@media (max-width: 767.98px)` (kèm cho khung tràn mép 100% chiều ngang và bổ sung nút `⛶ Toàn màn hình` / `↗ Mở trên Drive` làm dự phòng cho iOS Safari).
* **Ảnh Poster / Backdrop lưu trên Google Drive:** Link chia sẻ dạng `/file/d/{ID}/view` là trang HTML nên không nhúng trực tiếp vào `<img>` được; hệ thống đã tự động chuyển sang `https://drive.google.com/thumbnail?id={ID}&sz=w1000` (hoặc `w1600` cho backdrop) ở cả Frontend preview và Backend khi lưu — lưu ý file ảnh trên Drive bắt buộc phải bật quyền chia sẻ **"Bất kỳ ai có đường liên kết (Người xem)"**.

### 2.2. Cấu hình Apache / XAMPP & Migration Database
* File `backend/.htaccess` đã cấu hình `RewriteCond %{HTTP:Authorization}` để đảm bảo Apache không cắt mất header `Authorization: Bearer <token>` khi gọi API.
* File ảnh đại diện người dùng tải lên được lưu tại `backend/uploads/avatars/` (chỉ chấp nhận `JPG`, `PNG`, `WEBP`, tối đa `2MB`).
* Khi nâng cấp từ bản database ban đầu (không chạy lại `backend/database.sql`), cần bổ sung các cột/bảng mới: `episodes.duration_seconds`, `movies.backdrop_url`, `movies.country` và bảng danh mục `countries (id, name, slug)`.
* **Cache trình duyệt với HTML/CSS/JS tĩnh trên Hosting (InfinityFree):** Ngoài việc tăng tham số version (`?v=...`) cho `style.css` và các file `.js`, đã bổ sung file `frontend/.htaccess` gắn header `Cache-Control: no-cache, no-store, must-revalidate` cho `.html/.htm` để tránh tình trạng trình duyệt giữ bản `index.html` cũ kết hợp với `home.js` mới sau khi deploy gây treo vòng xoay tải dữ liệu.
* **Truy cập qua IP LAN & HTTPS Production:** Biến `BACKEND_ORIGIN` và `API_BASE_URL` được gom duy nhất tại `frontend/js/config.js`, tự động kết hợp `window.location.origin` với prefix trước `/frontend` (không ghi cứng `http://` hay `localhost`) nên hoạt động trơn tru trên cả `localhost`, IP LAN (`192.168.x.x`) và Hosting HTTPS.
