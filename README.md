# 🎬 Film Online — Web Xem Phim Trực Tuyến (PHP 8 REST API + MySQL + Bootstrap 5)

Website xem phim trực tuyến với kiến trúc tách biệt **Backend RESTful API (PHP 8 thuần + PDO MySQL + JWT)** và **Frontend (HTML5, CSS3 Dark Mode, Bootstrap 5, Vanilla JS)**, phát video nhúng trực tiếp từ **Google Drive** và tích hợp sẵn **Admin Panel** quản trị toàn diện.

---

## ✨ Tính năng nổi bật

* **Giao diện người dùng (Frontend):**
  * **Hero Slider điện ảnh:** Toàn màn hình `100vh` phong cách Netflix/Tophim trên máy tính và **Coverflow Poster 3D** hỗ trợ vuốt cảm ứng riêng cho điện thoại (`< 768px`).
  * **Trang chủ trực quan:** Vùng **Xem Tiếp** (tối đa 12 phim), **Top 10 Phim bộ / Phim lẻ** xem nhiều nhất, các kệ phim trượt ngang theo **Quốc gia & Loại phim**, trang **Xem toàn bộ** lưới 8 cột kèm bộ lọc và phân trang.
  * **Xem phim mượt trên cả PC & Mobile:** Nhúng trình phát Google Drive, tự động lấy tổng thời lượng tập qua Google Drive API v3, nút đổi server dự phòng, tự động lưu lịch sử xem và tiến độ đang xem.
  * **Tài khoản cá nhân:** Đăng ký, đăng nhập (JWT), cập nhật hồ sơ & upload Avatar, quản lý Phim yêu thích, Lịch sử đã xem và Bình luận.
* **Trang quản trị (Admin Panel):**
  * Thống kê tổng quan, CRUD **Phim** (pulldown tìm kiếm không dấu cho Thể loại/Quốc gia, xem trước ảnh Poster/Backdrop hỗ trợ cả link ảnh Google Drive), CRUD **Tập phim** (dán nguyên link Drive tự tách ID & lấy thời lượng), quản lý **Người dùng**, **Thể loại**, **Quốc gia** và **Kiểm duyệt Bình luận**.

---

## 📁 Cấu trúc thư mục

```text
film_online/
├── backend/                     # RESTful API (PHP 8 + MySQL)
│   ├── config/
│   │   ├── database.php         # Kết nối PDO MySQL (hỗ trợ biến môi trường & fallback XAMPP)
│   │   ├── cors.php             # Cấu hình CORS (hỗ trợ LAN & Production)
│   │   └── google.example.php   # File mẫu cấu hình Google Drive API v3 Key
│   ├── controllers/             # Public, Auth, User, Library, Admin Controllers
│   ├── middleware/              # Xác thực JWT & phân quyền Admin
│   ├── utils/                   # Response JSON, JwtHelper, GoogleDriveHelper
│   ├── uploads/avatars/         # Lưu ảnh đại diện người dùng (đã chặn thực thi PHP)
│   ├── database.sql             # Cấu trúc 8 bảng + dữ liệu mẫu cơ bản
│   ├── seed_100_movies.sql      # (Tùy chọn) Dữ liệu mẫu 100 phim để trải nghiệm đầy đủ
│   └── index.php                # Router chính của API
├── frontend/                    # Giao diện Người dùng & Admin
│   ├── index.html               # Trang chủ & Danh mục lọc phim
│   ├── watch.html               # Trang xem phim & bình luận
│   ├── login.html               # Đăng nhập / Đăng ký
│   ├── profile.html             # Hồ sơ cá nhân, Yêu thích, Lịch sử
│   ├── js/config.js             # Cấu hình API_BASE_URL tự nhận theo domain / IP LAN
│   ├── assets/                  # CSS & JS của người dùng
│   └── admin/                   # Giao diện Admin Panel
└── docs/                        # Tài liệu API, hướng dẫn LAN & ghi chú phát triển
```

---

## 🛠️ Yêu cầu môi trường

* **XAMPP** (khuyến nghị bản PHP **8.0 trở lên**) hoặc Laragon / Apache + PHP 8 + MySQL/MariaDB.
* Apache bật sẵn module **`mod_rewrite`** (mặc định đã bật trên XAMPP) để routing API hoạt động qua `backend/.htaccess`.
* PHP bật extension **`pdo_mysql`**, **`fileinfo`**, **`curl`** (hoặc `allow_url_fopen = On` nếu dùng Google Drive API v3).

---

## 🚀 Phần 1: Hướng dẫn cài đặt và chạy trên máy tính (Localhost)

### Bước 1: Tải mã nguồn vào thư mục `htdocs` của XAMPP
Mở Terminal / Git Bash tại `C:\xampp\htdocs` và chạy:

```bash
git clone https://github.com/nguyenthuyenlong1988/film_online.git
```

> Hoặc tải file ZIP từ GitHub rồi giải nén thành thư mục `C:\xampp\htdocs\film_online`.

---

### Bước 2: Khởi động Apache & MySQL
1. Mở **XAMPP Control Panel**.
2. Nhấn **Start** cho cả **Apache** và **MySQL** (chờ cả hai chuyển nền xanh lá).

---

### Bước 3: Tạo và nạp cơ sở dữ liệu (Database)
1. Mở trình duyệt truy cập **phpMyAdmin**: `http://localhost/phpmyadmin`
2. Chọn tab **Import (Nhập)** ở thanh trên cùng:
   * Bấm **Choose File** → chọn file `backend/database.sql` → bấm **Import (Thực hiện)**.
   * File này sẽ tự động tạo database `film_online_db`, đủ 8 bảng và dữ liệu mẫu ban đầu.
3. *(Tùy chọn — khuyên dùng)* Để trang chủ có đủ 100 bộ phim đa quốc gia/thể loại cho các kệ phim và Top 10:
   * Nhấp chọn database `film_online_db` ở cột trái → vào tab **Import** → chọn file `backend/seed_100_movies.sql` → bấm **Import**.

---

### Bước 4: Kiểm tra cấu hình Database
Mặc định `backend/config/database.php` đã cấu hình khớp sẵn với XAMPP chuẩn:

| Thông số | Giá trị mặc định |
| :--- | :--- |
| Host | `127.0.0.1` (Port `3306`) |
| Database | `film_online_db` |
| Username | `root` |
| Password | *(để trống)* |

> Nếu MySQL trên máy bạn có đặt mật khẩu hoặc dùng cổng khác (ví dụ `3307`), hãy mở `backend/config/database.php` để chỉnh lại `DEFAULT_PASS` / `DEFAULT_PORT` (hoặc truyền qua biến môi trường `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASS`).

---

### Bước 5: Cấu hình Google Drive API v3 Key *(Tùy chọn)*
Tính năng này giúp hệ thống **tự động lấy tổng thời lượng video** khi Admin thêm tập phim từ Google Drive (nếu bỏ qua, web vẫn xem phim bình thường).

1. Nhân bản file `backend/config/google.example.php` thành **`backend/config/google.php`**.
2. Mở `backend/config/google.php` và thay `YOUR_GOOGLE_DRIVE_API_KEY_HERE` bằng API Key Google Drive v3 của bạn (tạo miễn phí tại [Google Cloud Console](https://console.cloud.google.com/) → bật *Google Drive API* → tạo *API Key*).

---

### Bước 6: Mở website và đăng nhập thử
Truy cập trên trình duyệt máy tính:

* **Trang chủ xem phim:** http://localhost/film_online/frontend/index.html
* **Trang quản trị Admin:** http://localhost/film_online/frontend/admin/index.html
* **Kiểm tra trạng thái API:** http://localhost/film_online/backend/api/health

**Tài khoản mẫu đi kèm trong `database.sql`:**

| Vai trò | Email đăng nhập | Mật khẩu |
| :--- | :--- | :--- |
| **Admin** | `admin@gmail.com` | `123456` |
| **User** | `user@gmail.com` | `123456` |

---

## 📶 Phần 2: Cấu hình để điện thoại & thiết bị khác trong cùng Wi-Fi (LAN) truy cập được

Dự án đã được thiết kế sẵn `frontend/js/config.js` tự động lấy địa chỉ API theo `window.location.origin` (không ghi cứng `localhost`) và bật CORS trong `backend/config/cors.php`, nên bạn **không cần sửa bất kỳ dòng code nào**. Chỉ cần thực hiện 4 bước mạng trên máy tính chạy XAMPP:

### Bước 1: Xem địa chỉ IPv4 LAN của máy chủ
1. Nhấn `Win + R` → gõ `cmd` → nhấn **Enter**.
2. Chạy lệnh:
   ```cmd
   ipconfig
   ```
3. Tìm mục **Wireless LAN adapter Wi-Fi** (hoặc **Ethernet adapter** nếu cắm dây mạng) → ghi lại dòng **IPv4 Address**, ví dụ:
   ```text
   IPv4 Address. . . . . . . . . . . : 192.168.1.5
   ```

---

### Bước 2: Đảm bảo Apache lắng nghe kết nối từ mạng ngoài
1. Mở **XAMPP Control Panel** → dòng **Apache** bấm **Config** → chọn **`Apache (httpd.conf)`**.
2. Nhấn `Ctrl + F` tìm `Listen`:
   * Đảm bảo đang là `Listen 80` (nếu là `Listen 127.0.0.1:80` thì sửa lại thành `Listen 80`, lưu lại rồi **Restart Apache**).
   * *(Nếu Apache chạy cổng khác như `8080`, khi mở trên điện thoại nhớ thêm `:8080` sau địa chỉ IP).*

---

### Bước 3: Mở cổng 80 trên Windows Firewall & chuyển Wi-Fi sang Private
1. Chuyển mạng Wi-Fi của máy tính sang chế độ riêng tư:
   * Vào **Windows Settings → Network & internet → Wi-Fi → [Tên Wi-Fi đang kết nối]** → chọn **Private network**.
2. Mở **PowerShell** bằng quyền quản trị (**Run as administrator**) và chạy đúng 1 lệnh sau để mở Port 80 cho Apache:
   ```powershell
   New-NetFirewallRule -DisplayName "XAMPP Apache LAN (Port 80)" -Direction Inbound -Protocol TCP -LocalPort 80 -Action Allow
   ```

---

### Bước 4: Mở website trên điện thoại / máy tính bảng / laptop khác
1. Kết nối điện thoại vào **cùng mạng Wi-Fi** với máy tính (tắt tạm 4G/5G).
2. Mở Chrome / Safari trên điện thoại và nhập (thay `192.168.1.5` bằng IPv4 ở Bước 1):
   * **Trang xem phim:** `http://192.168.1.5/film_online/frontend/index.html`
   * **Trang Admin:** `http://192.168.1.5/film_online/frontend/admin/index.html`
   * **Kiểm tra API:** `http://192.168.1.5/film_online/backend/api/health`

### Xử lý nhanh lỗi thường gặp khi vào qua Wi-Fi
| Triệu chứng | Nguyên nhân | Cách khắc phục |
| :--- | :--- | :--- |
| Quay mãi rồi báo *Timed out / Can't be reached* | Windows Firewall chặn Port 80 hoặc Wi-Fi đang ở chế độ *Public* | Chạy lại lệnh PowerShell mở Port 80 và chuyển Wi-Fi sang **Private network** |
| Chỉ hiện Header & Footer, không hiện phim | Cache cũ trên trình duyệt hoặc API chưa chạy | Tải lại cứng / mở tab ẩn danh và kiểm tra `http://<IP>/film_online/backend/api/health` |
| Không kết nối được dù đã mở Firewall | Dùng Wi-Fi khách (*Guest Wi-Fi*) hoặc Router bật *AP Isolation* | Chuyển cả 2 thiết bị sang Wi-Fi chính hoặc tắt *AP Isolation* trong Router |
| Hôm sau không vào được bằng IP cũ | Router cấp IP LAN động mới sau khi khởi động lại máy | Chạy lại `ipconfig` xem IP mới, hoặc gán IP tĩnh (*DHCP Reservation*) trên Router |

> Xem hướng dẫn chi tiết kèm sơ đồ mạng tại [`docs/huong_dan_truy_cap_mang_lan.md`](docs/huong_dan_truy_cap_mang_lan.md).

---

## 📚 Tài liệu tham khảo thêm

* [`docs/api-spec.md`](docs/api-spec.md) — Đặc tả đầy đủ các RESTful API Endpoints.
* [`docs/huong_dan_truy_cap_mang_lan.md`](docs/huong_dan_truy_cap_mang_lan.md) — Hướng dẫn chi tiết truy cập qua mạng Wi-Fi (LAN).
* [`docs/luu_y_phat_trien.md`](docs/luu_y_phat_trien.md) — Các lưu ý bảo mật, môi trường và giới hạn kỹ thuật.
* [`docs/cai_tien_du_an.md`](docs/cai_tien_du_an.md) — Nhật ký các tính năng & cải tiến đã triển khai.
