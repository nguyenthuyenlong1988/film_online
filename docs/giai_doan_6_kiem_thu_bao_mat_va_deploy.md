# 🚀 GIAI ĐOẠN 6: KIỂM THỬ, BẢO MẬT & ĐƯA LÊN MẠNG — DEPLOY (NGÀY 8+)

> **Mục tiêu Ngày 8+:** Kiểm thử toàn diện toàn bộ hệ thống (Người xem + Hồ sơ cá nhân + Quản trị Admin + Responsive), siết chặt tất cả lỗ hổng bảo mật trước khi công khai, và đưa dự án `film_online` (PHP 8 + MySQL + Frontend) lên Hosting/VPS có **HTTPS** hoạt động ổn định.
> **Thời gian dự kiến:** 2 – 3 giờ.

---

## 1. Sơ đồ luồng công việc Giai đoạn 6

```mermaid
flowchart TD
    A[Bắt đầu Ngày 8+] --> B[Bước 1: Kiểm thử End-to-End 3 vai trò & Đa thiết bị]
    B --> C{Còn lỗi giao diện / API?}
    C -- Có --> D[Sửa lỗi & Test lại] --> B
    C -- Không --> E[Bước 2: Siết chặt Bảo mật — .gitignore, JWT, CORS, Drive Key, Upload Guard]
    E --> F[Bước 3: Dọn file test & Chuẩn bị cấu hình Production]
    F --> G[Bước 4: Upload mã nguồn, Import MySQL & Bật SSL HTTPS]
    G --> H[Bước 5: Smoke Test toàn bộ tính năng trên Domain thật]
    H --> I{Mọi tính năng chạy mượt trên HTTPS?}
    I -- Lỗi --> J[Kiểm tra F12 Network / Error Log trên Hosting] --> F
    I -- Thành công --> K[Hoàn thành & Bàn giao dự án 🎉]
```

---

## 2. Bước 1: Kiểm thử Tổng thể (End-to-End Testing)

Trước khi đưa lên mạng, chạy lần lượt toàn bộ bảng kịch bản dưới đây trên **máy tính (Desktop)** và **điện thoại (F12 → iPhone SE `375px`)**:

| Nhóm | STT | Kịch bản kiểm thử | Kết quả đạt yêu cầu |
| :--- | :---: | :--- | :--- |
| **Khách (Chưa login)** | 1 | Mở `index.html` | Hero Slider `100vh` (dot-grid + 6 phim mới nhất), Top 10 Phim bộ/Phim lẻ, các vùng Quốc gia (7 phim/vùng) hiển thị sắc nét |
| **Khách (Chưa login)** | 2 | Tìm kiếm, lọc Phim lẻ / Phim bộ / Thể loại / Quốc gia & bấm **Xem toàn bộ ›** | Chuyển sang lưới 8 cột, Bộ lọc thu gọn & phân trang pill `‹ Trang [1] / N ›` hoạt động chính xác |
| **Khách (Chưa login)** | 3 | Mở `watch.html` của 1 phim lẻ & 1 phim bộ | Video Google Drive phát mượt; phim lẻ ẩn danh sách tập; phim bộ chuyển tập không reload; lượt xem tăng `+1` |
| **Thành viên (`user`)** | 4 | Đăng ký tài khoản mới → Đăng nhập | Lưu JWT Token, hiện Avatar trên Header, hiện thêm vùng **Xem Tiếp** (tối đa 12 phim) ở Trang chủ |
| **Thành viên (`user`)** | 5 | Mở `watch.html` → Lưu mốc xem dở, bấm ❤️ Yêu thích, gửi Bình luận | Tự động vào lịch sử khi mở, hiển thị tổng thời lượng từ Drive API v3, lưu mốc & bình luận thành công |
| **Thành viên (`user`)** | 6 | Vào `profile.html` (4 tab) | Sửa Tên/Email (ẩn trường Vai trò), upload Avatar (đổi ngay trên Header), đổi mật khẩu, xem & xóa ở Yêu thích/Lịch sử (lưới 8 cột + phân trang) |
| **Bảo mật phân quyền** | 7 | Dùng tài khoản `user` mở `/frontend/admin/index.html` | Bị chặn ngay và đẩy về `index.html`; gọi API `/api/admin/*` trả `403 Forbidden` |
| **Quản trị (`admin`)** | 8 | Vào `/frontend/admin/index.html` với `admin@gmail.com` | CRUD Phim (preview 2:3 & 16:9), CRUD Tập phim (tự tách link Drive + lấy thời lượng), CRUD Thể loại & Quốc gia, Quản lý User, Kiểm duyệt Bình luận |
| **Responsive Mobile** | 9 | Mở F12 giả lập `375px` (iPhone SE) & `768px` (iPad) | Thanh thumbnail Slider không tràn mép, menu hamburger + menu Avatar không bị cắt, 4 tab `profile.html` hiển thị lưới 2×2, Sidebar Admin thu gọn dạng drawer |

---

## 3. Bước 2: Checklist Siết chặt Bảo mật (Security Hardening)

Đây là các điểm **bắt buộc phải xử lý** trước khi đẩy mã nguồn lên GitHub hoặc Hosting thật:

### 3.1. Tạo file `.gitignore` (Chống lộ mật khẩu & API Key)
Tạo `.gitignore` ở thư mục gốc `film_online/` để tuyệt đối không đẩy bí mật lên Git công khai:
```gitignore
# Cấu hình bí mật & biến môi trường
backend/config/google.php
.env

# File người dùng tải lên
backend/uploads/avatars/*
!backend/uploads/avatars/.gitkeep

# File tạm IDE / OS
.DS_Store
Thumbs.db
```

### 3.2. Khóa quyền Google Drive API Key
* Truy cập **Google Cloud Console → APIs & Services → Credentials**.
* Chọn API Key đang dùng → mục **API restrictions** → chọn **Restrict key** → chỉ tích chọn duy nhất **Google Drive API**.
* Truyền key qua biến môi trường `GOOGLE_DRIVE_API_KEY` trên Hosting/VPS thay vì để cứng trong code.

### 3.3. Đổi `JWT_SECRET` & Thu hẹp `CORS`
* **`backend/utils/JwtHelper.php`:** Thay `DEFAULT_SECRET` bằng chuỗi ngẫu nhiên dài tối thiểu 48–64 ký tự (hoặc cấu hình biến môi trường `JWT_SECRET`).
* **`backend/config/cors.php`:** Khi lên production, đổi `*` sang đúng tên miền thật của Frontend:
  ```php
  header('Access-Control-Allow-Origin: https://tenmiencuaban.com');
  ```

### 3.4. Chặn thực thi PHP trong thư mục `uploads/` (Chống Webshell)
Tạo file `backend/uploads/.htaccess` để ngăn chặn tuyệt đối việc kẻ xấu giả mạo ảnh tải lên file `.php` rồi gọi trực tiếp:
```apache
<FilesMatch "\.(php|phtml|php3|php4|php5|php8|phar)$">
    Require all denied
</FilesMatch>
Options -ExecCGI -Indexes
```

### 3.5. Ẩn chi tiết lỗi SQL & Dọn file test
* **Xóa 2 file test môi trường:** Xóa `backend/test-api.php` và `frontend/test.html` (chỉ dùng cho Ngày 1).
* **Chế độ Production trong `backend/index.php`:** Trong Global Exception Handler, khi chạy production chỉ trả thông báo chung `"Đã xảy ra lỗi hệ thống, vui lòng thử lại sau"` và ghi chi tiết `$e->getMessage()` vào `error_log()`, không lộ cấu trúc bảng MySQL ra ngoài.
* **Đổi mật khẩu Admin mẫu:** Đăng nhập `admin@gmail.com` → vào `profile.html#password` đổi mật khẩu mặc định `123456` sang mật khẩu mạnh ngay sau khi deploy.

---

## 4. Bước 3: Kiến trúc & Hướng dẫn Deploy lên mạng

### 4.1. Sơ đồ kiến trúc Production (HTTPS)

```mermaid
flowchart LR
    U[Người dùng Mobile / Desktop] -->|HTTPS 443| FE[Frontend HTML/CSS/JS]
    FE -->|Fetch API + Bearer JWT| BE[Backend API PHP 8 + .htaccess]
    BE -->|PDO utf8mb4| DB[(MySQL film_online_db)]
    BE -->|API v3 lấy thời lượng| GD[Google Drive API v3]
    U -->|Iframe /preview| GDV[Google Drive Video Player]
```

### 4.2. So sánh 2 phương án Deploy phổ biến

| Tiêu chí | Phương án A: Shared Hosting PHP + MySQL *(Khuyên dùng cho đồ án)* | Phương án B: Tách riêng Frontend + Backend |
| :--- | :--- | :--- |
| **Nhà cung cấp gợi ý** | InfinityFree (miễn phí), Hostinger, AZDIGI, Tenten | Frontend: Vercel / Cloudflare Pages (miễn phí)<br>Backend + DB: VPS / Hosting PHP 8 |
| **Độ khó** | ⭐ Rất dễ (Upload file + Import SQL) | ⭐⭐⭐ Trung bình (Cần cấu hình DNS & CORS 2 nơi) |
| **Tốc độ & Mở rộng** | Ổn định cho đồ án & web vừa | Rất nhanh nhờ CDN toàn cầu cho Frontend |

### 4.3. Chỉ cần sửa 2 file cấu hình khi lên Hosting (Phương án A)

1. **File `backend/config/database.php`:** Cập nhật thông tin MySQL do Hosting cấp (không dùng `root`/rỗng):
   ```php
   private const DB_HOST = 'sqlxxx.hosting.com'; // Hoặc 'localhost'
   private const DB_NAME = 'u123456_film_online';
   private const DB_USER = 'u123456_admin';
   private const DB_PASS = 'MatKhauManhCuaHosting!@#';
   ```
2. **File `frontend/assets/js/api.js`:** Cập nhật đúng tên miền thật (dùng **HTTPS** để không bị lỗi Mixed Content):
   ```javascript
   const BACKEND_ORIGIN = 'https://tenmiencuaban.com/backend';
   const API_BASE_URL = 'https://tenmiencuaban.com/backend/api';
   ```

### 4.4. Quy trình Upload 5 bước trên cPanel / Hosting
1. **Tạo Database MySQL** trên cPanel → tạo User MySQL mới và gán quyền `ALL PRIVILEGES` cho database đó.
2. **Import SQL:** Mở phpMyAdmin trên Hosting → import `backend/database.sql` (nếu Hosting không cho phép lệnh `CREATE DATABASE`, bỏ 2 dòng `CREATE DATABASE` / `USE` ở đầu file rồi import trực tiếp vào database đã tạo).
3. **Upload mã nguồn:** Nén 2 thư mục `backend/` và `frontend/` (nhớ bỏ file test) → Upload vào `public_html/` → giải nén (hoặc đặt nội dung `frontend/` trực tiếp tại `public_html/` để truy cập gọn là `https://tenmiencuaban.com/`).
4. **Cấp quyền ghi thư mục Avatar:** Đảm bảo thư mục `backend/uploads/avatars/` có quyền ghi (`CHMOD 755` hoặc `775`) để tính năng upload ảnh đại diện hoạt động.
5. **Bật SSL (HTTPS):** Kích hoạt **Let's Encrypt SSL** miễn phí trên Hosting và kiểm tra lại đường dẫn `https://tenmiencuaban.com/backend/api/health`.

---

## 5. Bộ 2 Prompt giao việc chuẩn cho AI Antigravity (Ngày 8+)

### 📌 Prompt 6.1: Tự động gia cố bảo mật & dọn dẹp trước khi Deploy
> *"Hãy đọc `docs/giai_doan_6_kiem_thu_bao_mat_va_deploy.md` và `docs/luu_y_phat_trien.md`.
> Bước 1 của Giai đoạn 6: Hãy giúp tôi chuẩn bị mã nguồn sẵn sàng lên Production:
> 1. Tạo file `.gitignore` ở thư mục gốc chặn commit file bí mật (`backend/config/google.php`, `.env`, ảnh upload trong `backend/uploads/avatars/`).
> 2. Tạo file `backend/uploads/.htaccess` chặn thực thi mọi file `.php` bên trong thư mục uploads.
> 3. Tạo file mẫu `backend/config/google.example.php` và cập nhật `backend/index.php` để hỗ trợ chế độ `APP_ENV=production` (ẩn chi tiết lỗi SQL, ghi log qua `error_log()`).
> 4. Xóa 2 file test thừa của Ngày 1 (`backend/test-api.php`, `frontend/test.html`)."*

### 📌 Prompt 6.2: Rà soát đường dẫn & Tự động hóa cấu hình Production
> *"Bước 2 của Giai đoạn 6: Hãy rà soát toàn bộ `/frontend` và `/backend` để đảm bảo:
> 1. Không còn URL hardcode `http://localhost/...` rải rác ngoài `frontend/assets/js/api.js`.
> 2. Cập nhật `backend/config/database.php` và `backend/config/cors.php` hỗ trợ đọc biến môi trường (`DB_HOST`, `DB_NAME`, `DB_USER`, `DB_PASS`, `CORS_ALLOWED_ORIGIN`) có fallback về cấu hình local XAMPP để vừa chạy được trên máy cá nhân vừa deploy sạch lên Hosting/VPS."*

---

## 6. Checklist nghiệm thu bàn giao dự án

- [ ] Toàn bộ 9 kịch bản kiểm thử End-to-End (Khách, User, Admin, Mobile `375px`) đều vượt qua không lỗi Console.
- [x] Đã rà soát toàn bộ mã nguồn: không còn URL hardcode `localhost` rải rác; `database.php`, `cors.php` và `api.js` tự thích ứng môi trường Local & Production.
- [x] Đã có `.gitignore`, `backend/uploads/.htaccess` chống chạy PHP và đã xóa file test Ngày 1.
- [ ] Google Drive API Key đã được giới hạn chỉ cho **Google Drive API** trên Google Cloud Console.
- [ ] Đã đổi `JWT_SECRET`, mật khẩu `admin@gmail.com` và thu hẹp CORS về tên miền thật.
- [ ] Truy cập `https://tenmiencuaban.com` tải nhanh, không lỗi Mixed Content (HTTP/HTTPS), phát video Google Drive mượt, upload Avatar & lưu lịch sử hoạt động ổn định.
