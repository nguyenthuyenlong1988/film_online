# ⚙️ GIAI ĐOẠN 3: XÂY DỰNG BACKEND API (NGÀY 3 - 4)

> **Mục tiêu Ngày 3 - 4:** Hoàn thiện toàn bộ "nhà bếp" Backend (PHP 8 + MySQL) theo đúng bản quy ước `docs/api-spec.md`. Đảm bảo mọi API (Công khai, Đăng nhập/JWT, Hồ sơ cá nhân/Avatar, Phim yêu thích, Lịch sử xem tiếp và Quản trị Admin) đều hoạt động trơn tru, trả về JSON chuẩn và đã vượt qua kiểm thử trước khi sang làm giao diện Frontend.
> **Thời gian dự kiến:** 2 ngày (mỗi ngày 2 – 3 giờ làm việc cùng AI Antigravity).

---

## 1. Sơ đồ luồng công việc Giai đoạn 3

Để AI Antigravity viết code sạch và ít lỗi nhất, chúng ta chia Giai đoạn 3 thành **2 ngày rõ ràng** theo nguyên tắc cuốn chiếu (code xong nhóm nào, test ngay nhóm đó):

```mermaid
flowchart TD
    subgraph NGAY3 [📅 NGÀY 3: Nền tảng, API Công khai & Xác thực]
        A1[Prompt 3.1: Tạo khung Backend, PDO, CORS, Router] --> A2[Prompt 3.2: Code API Công khai & Auth JWT]
        A2 --> A3[Test bằng trình duyệt / Thunder Client]
        A3 --> A4{Trả về JSON & Token đúng?}
        A4 -- Lỗi --> A2
    end

    subgraph NGAY4 [📅 NGÀY 4: Cá nhân hóa, Upload Avatar & Admin]
        B1[Prompt 3.3: Code API Profile, Đổi MK, Avatar, Yêu thích, Lịch sử] --> B2[Test nhóm API User kèm Bearer Token]
        B2 --> B3[Prompt 3.4: Code API Admin + Tự tách gdrive_id]
        B3 --> B4[Test nhóm API Admin]
        B4 --> B5{Toàn bộ API hoạt động tốt?}
        B5 -- Lỗi --> B1
        B5 -- Thành công --> C[Hoàn thành Giai đoạn 3 ✅]
    end

    A4 -- Đúng --> B1
```

---

## 2. Cấu trúc thư mục `/backend` chuẩn

Khi bạn giao việc cho AI Antigravity, thư mục `/backend` sẽ được tổ chức gọn gàng như sau:

```text
C:\laragon\www\film_online\backend\
├── config\
│   ├── database.php          # Kết nối MySQL bằng PDO (chống SQL Injection)
│   ├── cors.php              # Cấu hình CORS cho phép Frontend gọi API
│   └── google.php            # Cấu hình Google Drive API v3 Key
├── middleware\
│   └── AuthMiddleware.php    # Kiểm tra JWT Token (requireUser, requireAdmin, optionalAuthenticate)
├── controllers\
│   ├── PublicController.php  # Thể loại, quốc gia, danh sách phim (lọc/sort), chi tiết, view, comments
│   ├── AuthController.php    # Xử lý đăng ký, đăng nhập (tạo JWT Token)
│   ├── UserController.php    # Xử lý profile, đổi mật khẩu, upload avatar, gửi bình luận
│   ├── LibraryController.php # Xử lý phim yêu thích (favorites) & lịch sử xem (history)
│   └── AdminController.php   # Xử lý CRUD phim & tập phim (tự tách gdrive_id, lấy duration_seconds)
├── utils\
│   ├── JwtHelper.php         # Tạo và giải mã JWT Token (HMAC SHA256 thuần PHP)
│   ├── GoogleDriveHelper.php # Gọi Google Drive API v3 tự động lấy thời lượng video
│   └── Response.php          # Hàm trả về JSON chuẩn {status, message, data}
├── uploads\
│   └── avatars\              # Nơi lưu file ảnh đại diện do người dùng tải lên
├── .htaccess                 # Chuyển hướng mọi đường dẫn /api/... về index.php
└── index.php                 # Bộ định tuyến (Router) chính của toàn bộ API
```

---

## 3. Sơ đồ luồng xử lý một Request API

Hiểu sơ đồ này giúp bạn dễ dàng biết lỗi nằm ở đâu khi test API:

```mermaid
sequenceDiagram
    participant FE as Frontend / Thunder Client
    participant HT as .htaccess & index.php (Router)
    participant MW as AuthMiddleware (JWT)
    participant CT as Controller (PHP)
    participant DB as MySQL (7 Bảng)

    FE->>HT: Gửi Request (VD: POST /api/user/favorites/1 + Token)
    HT->>HT: Kiểm tra CORS & tìm đúng Route
    HT->>MW: Kiểm tra Header "Authorization: Bearer <token>"
    alt Token sai hoặc hết hạn
        MW-->>FE: Trả về lỗi 401 Unauthorized (JSON)
    else Token hợp lệ
        MW->>CT: Chuyển tiếp kèm user_id & role
        CT->>DB: Thực thi truy vấn PDO
        DB-->>CT: Trả kết quả dữ liệu
        CT-->>FE: Trả về 200 OK (JSON chuẩn)
    end
```

---

## 4. Kế hoạch chi tiết Ngày 3: Nền tảng, API Công khai & Xác thực

### Bước 1: Dựng khung kết nối & Cấu hình CORS
* **CORS (Cross-Origin Resource Sharing):** Bắt buộc phải có ở đầu file `index.php` để trình duyệt không chặn Frontend khi gọi sang Backend.
* **URL đẹp với `.htaccess`:** Giúp đường dẫn gọn gàng là `http://localhost/film_online/backend/api/movies` thay vì phải viết `index.php?route=movies`.

### Bước 2: Hoàn thiện Nhóm API Công khai
* `GET /api/health`: Kiểm tra trạng thái Backend API và kết nối MySQL.
* `GET /api/categories`: Trả về danh sách thể loại.
* `GET /api/countries`: Trả về danh sách quốc gia phim hiện có.
* `GET /api/movies`: Hỗ trợ tìm kiếm (`?search=`), lọc thể loại (`?category=`), quốc gia (`?country=`), loại phim (`?type=single|series`), sắp xếp (`?sort=views|latest`) và phân trang (`?page=1&limit=24`).
* `GET /api/movies/{slug}`: Trả về thông tin phim (gồm `backdrop_url`, `country`) kèm mảng `episodes` (sắp xếp theo `episode_number` tăng dần, tự động gọi Google Drive API v3 lấy & cache `duration_seconds` nếu chưa có) và bổ sung `is_favorite`, `watch_progress` nếu gửi kèm token.
* `POST /api/movies/{id}/view`: Cộng thêm 1 vào cột `views`.
* `GET /api/movies/{id}/comments`: Lấy danh sách bình luận kèm `username` và `avatar_url` của người bình luận.

### Bước 3: Hoàn thiện Xác thực (JWT Token)
* `POST /api/auth/register`: Kiểm tra trùng email/username, mã hóa mật khẩu bằng `password_hash()` (bcrypt) rồi lưu vào bảng `users`.
* `POST /api/auth/login`: Xác thực mật khẩu bằng `password_verify()`, nếu đúng sẽ tạo và trả về một chuỗi **JWT Token** (chứa `user_id` và `role`).

#### 💡 Ví dụ minh họa cách dùng Token ở các API cần đăng nhập:
Sau khi gọi `POST /api/auth/login`, bạn nhận được:
```json
{
  "status": "success",
  "message": "Đăng nhập thành công",
  "data": {
    "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "user": { "id": 2, "username": "nguoixem1", "role": "user", "avatar_url": null }
  }
}
```
Ở các API cá nhân hóa (như Đổi mật khẩu, Yêu thích, Lịch sử), Frontend chỉ cần gắn dòng này vào phần **Headers**:
```http
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

---

## 5. Kế hoạch chi tiết Ngày 4: Cá nhân hóa (User) & Quản trị (Admin)

### Bước 4: Hồ sơ cá nhân, Đổi mật khẩu & Upload Avatar
* `GET /api/user/profile`: Lấy thông tin cá nhân của User đang đăng nhập (tuyệt đối **không** trả về `password_hash`).
* `PUT /api/user/change-password`: Kiểm tra `current_password` có khớp mật khẩu cũ không, nếu khớp mới mã hóa và cập nhật `new_password`.
* `POST /api/user/avatar`: Nhận file ảnh (`multipart/form-data`), kiểm tra MIME thực qua `finfo` (`jpg`, `png`, `webp`) và dung lượng tối đa 2MB, đổi tên file tránh trùng, tự xóa avatar cũ trên đĩa, lưu vào `/backend/uploads/avatars/` và cập nhật `users.avatar_url` (đồng thời hỗ trợ cập nhật URL JSON).

### Bước 5: Phim yêu thích & Lịch sử xem tiếp
* **Phim yêu thích (`/api/user/favorites`):**
  * `GET`: Lấy danh sách phim user đã thích (JOIN bảng `favorites` với `movies`).
  * `POST /api/user/favorites/{movie_id}`: Thêm phim yêu thích (dùng `INSERT IGNORE` để tránh lỗi nếu bấm 2 lần).
  * `DELETE /api/user/favorites/{movie_id}`: Xóa phim khỏi danh sách yêu thích.
* **Lịch sử xem tiếp (`/api/user/history`):**
  * `GET`: Lấy danh sách phim đã xem sắp xếp theo `updated_at DESC` (phim mới xem lên đầu), kèm `type` (`single`/`series`), `episode_number`, `progress_seconds`, `duration_seconds`.
  * `POST`: Dùng câu lệnh SQL **`INSERT INTO watch_history ... ON DUPLICATE KEY UPDATE`** để nếu user xem lại phim cũ hoặc chuyển tập mới, hệ thống tự cập nhật tập mới nhất và số giây mới nhất vào đúng 1 dòng duy nhất.

### Bước 6: API Quản trị Admin, Tự tách `gdrive_id` & Lấy thời lượng Google Drive API v3
* Mọi đường dẫn `/api/admin/*` đều đi qua `AuthMiddleware::requireAdmin()` kiểm tra `role === 'admin'` (trả `403 Forbidden` nếu là user thường).
* **CRUD Phim (`POST`, `PUT`, `DELETE /api/admin/movies`):** Hỗ trợ đầy đủ `backdrop_url`, `country` và tự sinh `slug` tiếng Việt không dấu nếu bỏ trống.
* **CRUD Tập phim (`POST`, `PUT`, `DELETE /api/admin/episodes`):** Admin chỉ cần dán link chia sẻ Google Drive, Backend dùng Regex tự trích xuất `gdrive_id` / `backup_gdrive_id` và tự gọi `GoogleDriveHelper::fetchVideoDurationSeconds()` (Google Drive API v3) để lưu chính xác `duration_seconds`.

#### 💡 Ví dụ minh họa luồng tự động tách `gdrive_id`:
```text
Admin dán link:  https://drive.google.com/file/d/1aBcDeFgHiJkLmNoPqRsTuVwXyZ123456/view?usp=sharing
                                                   │
                                      [Backend PHP dùng Regex tách]
                                                   ▼
Lưu vào MySQL:   gdrive_id = "1aBcDeFgHiJkLmNoPqRsTuVwXyZ123456"
```

---

## 6. Bộ 4 Prompt giao việc chuẩn cho AI Antigravity

Hãy mở dự án `C:\laragon\www\film_online` trong **AI Antigravity** và chạy tuần tự từng Prompt sau:

### 📌 Prompt 3.1: Khởi tạo khung Backend, Database PDO, CORS & Router
> *"Hãy đọc file `docs/api-spec.md` và `backend/database.sql`.
> Bước 1 của Giai đoạn 3: Hãy xây dựng bộ khung cơ bản cho thư mục `/backend` bằng PHP 8 thuần (không dùng framework nặng):
> 1. `config/database.php`: Kết nối MySQL `film_online_db` (user: `root`, pass: trống) bằng PDO, bật chế độ báo lỗi Exception và charset `utf8mb4`.
> 2. `config/cors.php`: Cấu hình CORS cho phép mọi nguồn (`*`), hỗ trợ các method `GET, POST, PUT, DELETE, OPTIONS` và header `Authorization, Content-Type`.
> 3. `utils/Response.php`: Hàm trả về JSON chuẩn `{status, message, data}` kèm HTTP status code.
> 4. `.htaccess` và `index.php`: Thiết lập Router sạch để xử lý các đường dẫn `/api/...`."*

### 📌 Prompt 3.2: Code Nhóm API Công khai & Xác thực JWT
> *"Bước 2 của Giai đoạn 3: Dựa theo `docs/api-spec.md`, hãy code:
> 1. `utils/JwtHelper.php` (viết bằng PHP thuần dùng HMAC SHA256, không cần cài Composer) và `middleware/AuthMiddleware.php` để kiểm tra Bearer Token và phân quyền `user` / `admin`.
> 2. `controllers/PublicController.php`: Hoàn thiện các API `GET /api/categories`, `GET /api/movies` (có lọc category, search, phân trang), `GET /api/movies/{slug}` (kèm danh sách episodes), `POST /api/movies/{id}/view`, `GET /api/movies/{id}/comments`.
> 3. `controllers/AuthController.php`: Hoàn thiện `POST /api/auth/register` và `POST /api/auth/login` trả về JWT Token.
> Sau đó đăng ký toàn bộ các route này vào `index.php`."*

### 📌 Prompt 3.3: Code Nhóm API Cá nhân hóa (Profile, Avatar, Yêu thích, Lịch sử)
> *"Bước 3 của Giai đoạn 3: Dựa theo `docs/api-spec.md`, hãy code các API yêu cầu đăng nhập (có gắn `AuthMiddleware`):
> 1. `controllers/UserController.php`:
>    - `GET /api/user/profile` (không trả về password_hash).
>    - `PUT /api/user/change-password` (kiểm tra mật khẩu cũ trước khi đổi).
>    - `POST /api/user/avatar` (nhận file ảnh upload, kiểm tra định dạng jpg/png/webp tối đa 2MB, lưu vào thư mục `/backend/uploads/avatars/` và cập nhật `avatar_url` trong DB).
>    - `POST /api/movies/{id}/comments` (thêm bình luận mới).
> 2. `controllers/LibraryController.php`:
>    - Quản lý yêu thích: `GET /api/user/favorites`, `POST /api/user/favorites/{movie_id}`, `DELETE /api/user/favorites/{movie_id}`.
>    - Quản lý lịch sử xem tiếp: `GET /api/user/history` (kèm thông tin phim, tập và số giây đang xem), `POST /api/user/history` (dùng `ON DUPLICATE KEY UPDATE` để lưu tiến độ xem), `DELETE /api/user/history/{movie_id}`.
> Đăng ký toàn bộ vào `index.php`."*

### 📌 Prompt 3.4: Code Nhóm API Quản trị Admin
> *"Bước 4 của Giai đoạn 3: Hãy code `controllers/AdminController.php` với `AuthMiddleware` bắt buộc `role === 'admin'`:
> - `POST /api/admin/movies`, `PUT /api/admin/movies/{id}`, `DELETE /api/admin/movies/{id}`.
> - `POST /api/admin/episodes`: Viết thêm hàm helper tự động tách `gdrive_id` nếu admin gửi lên nguyên đường link Google Drive đầy đủ (ví dụ `https://drive.google.com/file/d/XXX/view`).
> Đăng ký toàn bộ vào `index.php`."*

---

## 7. Hướng dẫn kiểm thử API (Dành cho người không code)

Bạn không cần viết code để test API. Hãy cài tiện ích **Thunder Client** (miễn phí, có sẵn trong kho Extensions của VS Code / AI Antigravity) hoặc dùng **Postman**, sau đó chạy thử theo bảng kịch bản sau:

| STT | Kịch bản test | Method & URL mẫu | Dữ liệu gửi lên (Body / Header) | Kết quả mong đợi |
| :--- | :--- | :--- | :--- | :--- |
| 1 | Lấy danh sách phim | `GET .../backend/api/movies` | Không cần | Trả về JSON chứa 4 bộ phim mẫu |
| 2 | Đăng nhập User | `POST .../backend/api/auth/login` | JSON: `{"email":"user@gmail.com", "password":"123456"}` | Nhận được chuỗi `access_token` |
| 3 | Xem hồ sơ cá nhân | `GET .../backend/api/user/profile` | Header: `Authorization: Bearer <token>` | Hiện thông tin user (không có mật khẩu) |
| 4 | Lưu tiến độ xem | `POST .../backend/api/user/history` | Header Token + JSON: `{"movie_id":1, "episode_id":1, "progress_seconds":300, "duration_seconds":1200}` | Trả về `"status": "success"` |
| 5 | Thử quyền Admin bằng nick User | `POST .../backend/api/admin/movies` | Dùng Token của `user@gmail.com` | Bị chặn với lỗi `403 Forbidden` (Bảo mật tốt!) |
| 6 | Đăng nhập Admin & Thêm tập | `POST .../backend/api/admin/episodes` | Dùng Token của `admin@gmail.com` + dán link Drive đầy đủ | Lưu thành công và tự tách đúng `gdrive_id` |

> **Mẹo xử lý lỗi nhanh:** Nếu gọi API thấy báo lỗi `500 Internal Server Error` hoặc trả về đoạn mã HTML lỗi PHP thay vì JSON, hãy copy nguyên văn đoạn lỗi đó dán vào AI Antigravity và nhắn: *"API này đang báo lỗi sau, hãy kiểm tra và sửa lại giúp tôi"*.

---

## 8. Checklist nghiệm thu cuối Giai đoạn 3

Đánh dấu `[x]` trước khi chuyển sang **Giai đoạn 4 (Xây dựng Frontend)**:

- [x] Mở `http://localhost/film_online/backend/api/movies` trên trình duyệt trả về JSON danh sách phim rõ ràng, tiếng Việt không bị lỗi font.
- [x] Đăng ký tài khoản mới và Đăng nhập thành công, nhận được JWT Token.
- [x] Đổi mật khẩu thành công và đăng nhập lại được bằng mật khẩu mới.
- [x] Upload được ảnh đại diện và thấy file ảnh xuất hiện trong thư mục `backend/uploads/avatars/`.
- [x] Thêm/xóa phim yêu thích và lưu/xem lịch sử xem tiếp hoạt động đúng trong MySQL.
- [x] Tài khoản `user` bị chặn khi gọi `/api/admin/*`, còn tài khoản `admin` thêm/sửa/xóa phim, tập phim, tự tách `gdrive_id` và tự lấy `duration_seconds` qua Drive API v3 thành công.