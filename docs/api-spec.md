# 📑 API Specification — Dự án Web Xem Phim (`film_online`)

Tài liệu này là **"bản hợp đồng" giao tiếp chuẩn** giữa **Backend API (PHP 8)** và **Frontend (HTML/CSS/JS)** cho dự án `film_online`. Mọi tên endpoint, phương thức HTTP, tên trường dữ liệu và cấu trúc JSON phải tuân thủ đúng tài liệu này.

---

## 1. Quy chuẩn chung

### 1.1. Base URL
* **Môi trường XAMPP:** `http://localhost/film_online/backend`
* **Môi trường Laragon:** `http://film_online.test/backend` (hoặc `http://localhost/film_online/backend`)

### 1.2. Headers mặc định
* **Request gửi JSON:**
  ```http
  Content-Type: application/json
  Accept: application/json
  ```
* **Request yêu cầu đăng nhập (User / Admin):**
  ```http
  Authorization: Bearer <access_token>
  ```
* **Response CORS từ Backend:**
  ```http
  Access-Control-Allow-Origin: *
  Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS
  Access-Control-Allow-Headers: Content-Type, Authorization
  Content-Type: application/json; charset=UTF-8
  ```

### 1.3. Cấu trúc JSON phản hồi chuẩn
* **Thành công (`200 OK` / `201 Created`):**
  ```json
  {
    "status": "success",
    "message": "Mô tả kết quả thành công",
    "data": {}
  }
  ```
* **Thất bại (`400`, `401`, `403`, `404`, `409`, `422`, `500`):**
  ```json
  {
    "status": "error",
    "message": "Mô tả chi tiết lỗi",
    "data": null
  }
  ```

### 1.4. Mã trạng thái HTTP sử dụng
| HTTP Code | Ý nghĩa |
| :--- | :--- |
| `200 OK` | Yêu cầu thành công (GET, PUT, DELETE, POST thông thường) |
| `201 Created` | Tạo mới tài nguyên thành công (đăng ký, thêm phim, thêm tập, bình luận...) |
| `400 Bad Request` | Dữ liệu gửi lên không hợp lệ hoặc thiếu tham số bắt buộc |
| `401 Unauthorized` | Chưa đăng nhập, thiếu token hoặc token hết hạn/không hợp lệ |
| `403 Forbidden` | Đã đăng nhập nhưng không có quyền truy cập (ví dụ: User gọi API Admin) |
| `404 Not Found` | Không tìm thấy tài nguyên (phim, tập phim, người dùng...) |
| `409 Conflict` | Xung đột dữ liệu (trùng email, username, slug, số tập...) |
| `500 Internal Server Error` | Lỗi hệ thống / cơ sở dữ liệu |

---

## 2. Tổng hợp danh sách Endpoint

| Nhóm | Method | Endpoint | Quyền | Mô tả ngắn |
| :--- | :--- | :--- | :--- | :--- |
| **A. Công khai** | `GET` | `/api/home` | Công khai (Optional Auth) | Tổng hợp toàn bộ dữ liệu Trang chủ `SCR-01` trong 1 request |
| **A. Công khai** | `GET` | `/api/search/suggest` | Công khai | Gợi ý tìm kiếm trực tiếp (`Live Search >= 2 ký tự`: Phim + Diễn viên) |
| **A. Công khai** | `GET` | `/api/topics` | Công khai | Lấy danh sách chủ đề phim nổi bật (`Bạn đang quan tâm gì?`) |
| **A. Công khai** | `GET` | `/api/categories` | Công khai | Lấy danh sách thể loại |
| **A. Công khai** | `GET` | `/api/countries` | Công khai | Lấy danh sách quốc gia |
| **A. Công khai** | `GET` | `/api/movies` | Công khai | Lấy danh sách phim (lọc, tìm kiếm, phân trang) |
| **A. Công khai** | `GET` | `/api/movies/{slug}` | Công khai | Lấy chi tiết 1 phim kèm danh sách tập |
| **A. Công khai** | `POST` | `/api/movies/{id}/view` | Công khai | Tăng lượt xem phim lên +1 |
| **A. Công khai** | `GET` | `/api/movies/{id}/comments` | Công khai | Lấy danh sách bình luận của phim |
| **B. Auth & Profile** | `POST` | `/api/auth/register` | Công khai | Đăng ký tài khoản mới |
| **B. Auth & Profile** | `POST` | `/api/auth/login` | Công khai | Đăng nhập, trả về `access_token` |
| **B. Auth & Profile** | `GET` | `/api/user/profile` | User | Lấy thông tin hồ sơ hiện tại |
| **B. Auth & Profile** | `PUT` | `/api/user/profile` | User | Cập nhật tên đăng nhập và email |
| **B. Auth & Profile** | `PUT` | `/api/user/change-password` | User | Đổi mật khẩu |
| **B. Auth & Profile** | `POST` | `/api/user/avatar` | User | Upload ảnh đại diện hoặc cập nhật URL |
| **B. Auth & Profile** | `POST` | `/api/movies/{id}/comments` | User | Gửi bình luận mới cho phim |
| **C. Cá nhân hóa** | `GET` | `/api/user/favorites` | User | Lấy danh sách phim yêu thích |
| **C. Cá nhân hóa** | `POST` | `/api/user/favorites/{movie_id}` | User | Thêm phim vào yêu thích |
| **C. Cá nhân hóa** | `DELETE` | `/api/user/favorites/{movie_id}` | User | Bỏ phim khỏi yêu thích |
| **C. Cá nhân hóa** | `GET` | `/api/user/history` | User | Lấy lịch sử xem kèm tập & tiến độ |
| **C. Cá nhân hóa** | `POST` | `/api/user/history` | User | Lưu/cập nhật tiến độ xem phim |
| **C. Cá nhân hóa** | `DELETE` | `/api/user/history/{movie_id}` | User | Xóa 1 phim khỏi lịch sử xem |
| **D. Admin** | `GET` | `/api/admin/movies/{id}` | Admin | Lấy chi tiết 1 phim kèm `topic_ids` và `actor_ids` để sửa |
| **D. Admin** | `POST` | `/api/admin/movies` | Admin | Thêm phim mới (hỗ trợ đầy đủ trường `SCR-01` + `topic_ids`, `actor_ids`) |
| **D. Admin** | `PUT` | `/api/admin/movies/{id}` | Admin | Cập nhật thông tin phim & đồng bộ Chủ đề / Diễn viên |
| **D. Admin** | `PUT` | `/api/admin/movies/{id}/featured` | Admin | Bật/tắt ghim phim lên Hero Slider 1 chạm |
| **D. Admin** | `DELETE` | `/api/admin/movies/{id}` | Admin | Xóa phim |
| **D. Admin** | `POST` | `/api/admin/episodes` | Admin | Thêm tập phim mới |
| **D. Admin** | `PUT` | `/api/admin/episodes/{id}` | Admin | Cập nhật thông tin tập phim |
| **D. Admin** | `DELETE` | `/api/admin/episodes/{id}` | Admin | Xóa tập phim |
| **D. Admin** | `GET` | `/api/admin/users` | Admin | Lấy danh sách người dùng (tìm kiếm, lọc role, phân trang) |
| **D. Admin** | `PUT` | `/api/admin/users/{id}/role` | Admin | Đổi vai trò người dùng (`admin` / `user`) |
| **D. Admin** | `DELETE` | `/api/admin/users/{id}` | Admin | Xóa tài khoản người dùng |
| **D. Admin** | `POST` | `/api/admin/categories` | Admin | Thêm thể loại phim mới |
| **D. Admin** | `PUT` | `/api/admin/categories/{id}` | Admin | Sửa thông tin thể loại phim |
| **D. Admin** | `DELETE` | `/api/admin/categories/{id}` | Admin | Xóa thể loại phim (chặn nếu đang có phim) |
| **D. Admin** | `POST` | `/api/admin/countries` | Admin | Thêm quốc gia mới |
| **D. Admin** | `PUT` | `/api/admin/countries/{id}` | Admin | Sửa tên quốc gia (đồng bộ `movies.country`) |
| **D. Admin** | `DELETE` | `/api/admin/countries/{id}` | Admin | Xóa quốc gia (chặn nếu đang có phim) |
| **D. Admin** | `GET` | `/api/admin/comments` | Admin | Lấy danh sách bình luận toàn trang (tìm kiếm, phân trang) |
| **D. Admin** | `DELETE` | `/api/admin/comments/{id}` | Admin | Xóa bình luận spam / vi phạm |
| **D. Admin** | `GET/POST/PUT/DELETE` | `/api/admin/topics` | Admin | CRUD Chủ đề hiển thị ở khối `Bạn đang quan tâm gì?` |
| **D. Admin** | `GET/POST/PUT/DELETE` | `/api/admin/actors` | Admin | CRUD Diễn viên phục vụ Live Search & gắn vào phim |

---

## 3. Chi tiết từng nhóm API

---

### NHÓM A: API CÔNG KHAI (PUBLIC)

#### A.1. Lấy danh sách thể loại phim
* **Method:** `GET`
* **Endpoint:** `/api/categories`
* **Headers:**
  ```http
  Accept: application/json
  ```
* **Request Body:** Không có.
* **Response thành công (`200 OK`):**
  ```json
  {
    "status": "success",
    "message": "Lấy danh sách thể loại thành công",
    "data": [
      {
        "id": 1,
        "name": "Hành động",
        "slug": "hanh-dong"
      },
      {
        "id": 2,
        "name": "Hoạt hình",
        "slug": "hoat-hinh"
      },
      {
        "id": 3,
        "name": "Tình cảm",
        "slug": "tinh-cam"
      }
    ]
  }
  ```
* **Response thất bại (`500 Internal Server Error`):**
  ```json
  {
    "status": "error",
    "message": "Lỗi hệ thống khi lấy danh sách thể loại",
    "data": null
  }
  ```

---

#### A.1b. Lấy danh sách quốc gia phim
* **Method:** `GET`
* **Endpoint:** `/api/countries`
* **Headers:**
  ```http
  Accept: application/json
  ```
* **Request Body:** Không có.
* **Response thành công (`200 OK`):**
  ```json
  {
    "status": "success",
    "message": "Lấy danh sách quốc gia thành công",
    "data": [
      "Anh",
      "Hàn Quốc",
      "Mỹ",
      "Nhật Bản",
      "Pháp",
      "Thái Lan",
      "Trung Quốc",
      "Việt Nam"
    ]
  }
  ```
* **Response thất bại (`500 Internal Server Error`):**
  ```json
  {
    "status": "error",
    "message": "Lỗi hệ thống khi lấy danh sách quốc gia",
    "data": null
  }
  ```

---

#### A.2. Lấy danh sách phim (lọc, tìm kiếm, phân trang)
* **Method:** `GET`
* **Endpoint:** `/api/movies`
* **Query Parameters (tùy chọn):**
  * `category` (string): Lọc theo `slug` thể loại (ví dụ: `?category=hoat-hinh`).
  * `country` (string): Lọc theo quốc gia sản xuất (ví dụ: `?country=Hàn+Quốc`).
  * `search` (string): Tìm kiếm theo tên phim (ví dụ: `?search=hai+tac`).
  * `type` (string): Lọc theo loại phim `single` (phim lẻ) hoặc `series` (phim bộ).
  * `sort` (string, mặc định `latest`): Sắp xếp theo `latest` (mới nhất) hoặc `views` (lượt xem cao nhất — dùng cho Top 10).
  * `page` (int, mặc định `1`): Trang hiện tại.
  * `limit` (int, mặc định `12`): Số phim mỗi trang.
* **Headers:**
  ```http
  Accept: application/json
  ```
* **Request Body:** Không có.
* **Response thành công (`200 OK`):**
  ```json
  {
    "status": "success",
    "message": "Lấy danh sách phim thành công",
    "data": {
      "items": [
        {
          "id": 1,
          "category_id": 2,
          "category_name": "Hoạt hình",
          "category_slug": "hoat-hinh",
          "title": "Đảo Hải Tặc",
          "slug": "dao-hai-tac",
          "description": "Hành trình tìm kiếm kho báu One Piece của Luffy và băng Mũ Rơm.",
          "poster_url": "https://example.com/posters/one-piece.jpg",
          "backdrop_url": "https://example.com/backdrops/one-piece.jpg",
          "country": "Nhật Bản",
          "release_year": 1999,
          "type": "series",
          "views": 1520,
          "created_at": "2026-12-13 10:00:00"
        }
      ],
      "pagination": {
        "page": 1,
        "limit": 12,
        "total_items": 24,
        "total_pages": 2
      }
    }
  }
  ```
* **Response thất bại (`400 Bad Request`):**
  ```json
  {
    "status": "error",
    "message": "Tham số phân trang không hợp lệ",
    "data": null
  }
  ```

---

#### A.3. Lấy chi tiết 1 phim kèm danh sách tập (`episodes`)
* **Method:** `GET`
* **Endpoint:** `/api/movies/{slug}`
* **Headers:**
  ```http
  Accept: application/json
  Authorization: Bearer <access_token>   # Tùy chọn: nếu có, trả thêm is_favorite & watch_progress
  ```
* **Request Body:** Không có.
* **Response thành công (`200 OK`):**
  ```json
  {
    "status": "success",
    "message": "Lấy chi tiết phim thành công",
    "data": {
      "id": 1,
      "category_id": 2,
      "category_name": "Hoạt hình",
      "category_slug": "hoat-hinh",
      "title": "Đảo Hải Tặc",
      "slug": "dao-hai-tac",
      "description": "Hành trình tìm kiếm kho báu One Piece của Luffy và băng Mũ Rơm.",
      "poster_url": "https://example.com/posters/one-piece.jpg",
      "backdrop_url": "https://example.com/backdrops/one-piece.jpg",
      "country": "Nhật Bản",
      "release_year": 1999,
      "type": "series",
      "views": 1520,
      "created_at": "2026-12-13 10:00:00",
      "is_favorite": true,
      "watch_progress": {
        "episode_id": 102,
        "episode_number": 2,
        "progress_seconds": 1250,
        "duration_seconds": 2400
      },
      "episodes": [
        {
          "id": 101,
          "movie_id": 1,
          "episode_number": 1,
          "title": "Tập 1: Tôi là Luffy!",
          "gdrive_id": "1AbCdEfGhIjKlMnOpQrStUvWxYz",
          "backup_gdrive_id": null,
          "duration_seconds": 1440
        },
        {
          "id": 102,
          "movie_id": 1,
          "episode_number": 2,
          "title": "Tập 2: Thợ săn hải tặc",
          "gdrive_id": "2ZyXwVuTsRqPoNmLkJiHgFeDcBa",
          "backup_gdrive_id": "3BackupIdExample1234567890",
          "duration_seconds": 1455
        }
      ]
    }
  }
  ```
  > *Ghi chú:* Nếu người dùng chưa đăng nhập hoặc chưa xem phim này, `is_favorite` trả về `false` và `watch_progress` trả về `null`.
* **Response thất bại (`404 Not Found`):**
  ```json
  {
    "status": "error",
    "message": "Không tìm thấy bộ phim yêu cầu",
    "data": null
  }
  ```

---

#### A.4. Tăng lượt xem phim lên +1
* **Method:** `POST`
* **Endpoint:** `/api/movies/{id}/view`
* **Headers:**
  ```http
  Accept: application/json
  ```
* **Request Body:** Không cần (có thể để rỗng `{}`).
* **Response thành công (`200 OK`):**
  ```json
  {
    "status": "success",
    "message": "Đã tăng lượt xem",
    "data": {
      "movie_id": 1,
      "views": 1521
    }
  }
  ```
* **Response thất bại (`404 Not Found`):**
  ```json
  {
    "status": "error",
    "message": "Không tìm thấy phim để cập nhật lượt xem",
    "data": null
  }
  ```

---

#### A.5. Lấy danh sách bình luận của phim
* **Method:** `GET`
* **Endpoint:** `/api/movies/{id}/comments`
* **Query Parameters (tùy chọn):**
  * `page` (int, mặc định `1`)
  * `limit` (int, mặc định `20`)
* **Headers:**
  ```http
  Accept: application/json
  ```
* **Request Body:** Không có.
* **Response thành công (`200 OK`):**
  ```json
  {
    "status": "success",
    "message": "Lấy danh sách bình luận thành công",
    "data": {
      "items": [
        {
          "id": 10,
          "movie_id": 1,
          "user_id": 2,
          "username": "nguyenvana",
          "avatar_url": "/uploads/avatars/user_2.jpg",
          "content": "Phim hay quá, tập 2 xem rất cuốn!",
          "created_at": "2026-12-13 13:05:00"
        }
      ],
      "pagination": {
        "page": 1,
        "limit": 20,
        "total_items": 1,
        "total_pages": 1
      }
    }
  }
  ```
* **Response thất bại (`404 Not Found`):**
  ```json
  {
    "status": "error",
    "message": "Không tìm thấy phim",
    "data": null
  }
  ```

---

### NHÓM B: API XÁC THỰC & HỒ SƠ CÁ NHÂN (AUTH & USER PROFILE)

#### B.1. Đăng ký tài khoản mới
* **Method:** `POST`
* **Endpoint:** `/api/auth/register`
* **Headers:**
  ```http
  Content-Type: application/json
  Accept: application/json
  ```
* **Request Body:**
  ```json
  {
    "username": "nguyenvana",
    "email": "user@gmail.com",
    "password": "StrongPassword123"
  }
  ```
* **Response thành công (`201 Created`):**
  ```json
  {
    "status": "success",
    "message": "Đăng ký tài khoản thành công",
    "data": {
      "id": 2,
      "username": "nguyenvana",
      "email": "user@gmail.com",
      "avatar_url": null,
      "role": "user",
      "created_at": "2026-12-13 13:00:00"
    }
  }
  ```
* **Response thất bại (`400 Bad Request` / `409 Conflict`):**
  ```json
  {
    "status": "error",
    "message": "Email hoặc tên đăng nhập đã tồn tại",
    "data": null
  }
  ```
  *(Hoặc `400 Bad Request` nếu thiếu trường, email sai định dạng, hoặc mật khẩu dưới 6 ký tự.)*

---

#### B.2. Đăng nhập
* **Method:** `POST`
* **Endpoint:** `/api/auth/login`
* **Headers:**
  ```http
  Content-Type: application/json
  Accept: application/json
  ```
* **Request Body:**
  ```json
  {
    "email": "user@gmail.com",
    "password": "StrongPassword123"
  }
  ```
* **Response thành công (`200 OK`):**
  ```json
  {
    "status": "success",
    "message": "Đăng nhập thành công",
    "data": {
      "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
      "token_type": "Bearer",
      "expires_in": 86400,
      "user": {
        "id": 2,
        "username": "nguyenvana",
        "email": "user@gmail.com",
        "avatar_url": "/uploads/avatars/user_2.jpg",
        "role": "user"
      }
    }
  }
  ```
* **Response thất bại (`401 Unauthorized`):**
  ```json
  {
    "status": "error",
    "message": "Email hoặc mật khẩu không chính xác",
    "data": null
  }
  ```

---

#### B.3. Lấy thông tin hồ sơ người dùng hiện tại
* **Method:** `GET`
* **Endpoint:** `/api/user/profile`
* **Headers:**
  ```http
  Accept: application/json
  Authorization: Bearer <access_token>
  ```
* **Request Body:** Không có.
* **Response thành công (`200 OK`):**
  ```json
  {
    "status": "success",
    "message": "Lấy thông tin tài khoản thành công",
    "data": {
      "id": 2,
      "username": "nguyenvana",
      "email": "user@gmail.com",
      "avatar_url": "/uploads/avatars/user_2.jpg",
      "role": "user",
      "created_at": "2026-12-13 13:00:00"
    }
  }
  ```
* **Response thất bại (`401 Unauthorized`):**
  ```json
  {
    "status": "error",
    "message": "Token không hợp lệ hoặc đã hết hạn",
    "data": null
  }
  ```

---

#### B.3b. Cập nhật thông tin hồ sơ cá nhân (`username`, `email`)
* **Method:** `PUT`
* **Endpoint:** `/api/user/profile`
* **Headers:**
  ```http
  Content-Type: application/json
  Accept: application/json
  Authorization: Bearer <access_token>
  ```
* **Request Body:**
  ```json
  {
    "username": "nguyenvana_new",
    "email": "user_new@gmail.com"
  }
  ```
* **Response thành công (`200 OK`):**
  ```json
  {
    "status": "success",
    "message": "Cập nhật thông tin tài khoản thành công",
    "data": {
      "id": 2,
      "username": "nguyenvana_new",
      "email": "user_new@gmail.com",
      "avatar_url": "/uploads/avatars/user_2.jpg",
      "role": "user",
      "created_at": "2026-12-13 13:00:00"
    }
  }
  ```
* **Response thất bại (`400 Bad Request` / `409 Conflict`):**
  ```json
  {
    "status": "error",
    "message": "Email hoặc tên đăng nhập đã được sử dụng bởi tài khoản khác",
    "data": null
  }
  ```

---

#### B.4. Đổi mật khẩu
* **Method:** `PUT`
* **Endpoint:** `/api/user/change-password`
* **Headers:**
  ```http
  Content-Type: application/json
  Accept: application/json
  Authorization: Bearer <access_token>
  ```
* **Request Body:**
  ```json
  {
    "current_password": "StrongPassword123",
    "new_password": "NewPassword456"
  }
  ```
* **Response thành công (`200 OK`):**
  ```json
  {
    "status": "success",
    "message": "Đổi mật khẩu thành công",
    "data": null
  }
  ```
* **Response thất bại (`400 Bad Request` / `401 Unauthorized`):**
  ```json
  {
    "status": "error",
    "message": "Mật khẩu hiện tại không chính xác",
    "data": null
  }
  ```
  *(Hoặc `400 Bad Request` nếu `new_password` ngắn hơn 6 ký tự hoặc trùng mật khẩu cũ; `401 Unauthorized` nếu thiếu/sai token.)*

---

#### B.5. Upload ảnh đại diện (hoặc cập nhật URL)
* **Method:** `POST`
* **Endpoint:** `/api/user/avatar`
* **Headers:**
  * *Cách 1 — Upload file ảnh (khuyến nghị):*
    ```http
    Content-Type: multipart/form-data
    Accept: application/json
    Authorization: Bearer <access_token>
    ```
  * *Cách 2 — Cập nhật bằng đường dẫn URL ảnh:*
    ```http
    Content-Type: application/json
    Accept: application/json
    Authorization: Bearer <access_token>
    ```
* **Request Body:**
  * *Cách 1 (`multipart/form-data`):* Form field `avatar` chứa file ảnh (`.jpg`, `.jpeg`, `.png`, `.webp`, dung lượng tối đa `2MB`).
  * *Cách 2 (`application/json`):*
    ```json
    {
      "avatar_url": "https://example.com/avatars/user_2.png"
    }
    ```
* **Response thành công (`200 OK`):**
  ```json
  {
    "status": "success",
    "message": "Cập nhật ảnh đại diện thành công",
    "data": {
      "avatar_url": "/uploads/avatars/user_2_1734070200.jpg"
    }
  }
  ```
* **Response thất bại (`400 Bad Request` / `401 Unauthorized`):**
  ```json
  {
    "status": "error",
    "message": "Định dạng ảnh không hợp lệ (chỉ chấp nhận JPG, PNG, WEBP tối đa 2MB)",
    "data": null
  }
  ```

---

#### B.6. Gửi bình luận mới cho phim
* **Method:** `POST`
* **Endpoint:** `/api/movies/{id}/comments`
* **Headers:**
  ```http
  Content-Type: application/json
  Accept: application/json
  Authorization: Bearer <access_token>
  ```
* **Request Body:**
  ```json
  {
    "content": "Phim hay quá, hình ảnh rất nét!"
  }
  ```
* **Response thành công (`201 Created`):**
  ```json
  {
    "status": "success",
    "message": "Đăng bình luận thành công",
    "data": {
      "id": 11,
      "movie_id": 1,
      "user_id": 2,
      "username": "nguyenvana",
      "avatar_url": "/uploads/avatars/user_2.jpg",
      "content": "Phim hay quá, hình ảnh rất nét!",
      "created_at": "2026-12-13 13:20:00"
    }
  }
  ```
* **Response thất bại (`400 Bad Request` / `401 Unauthorized` / `404 Not Found`):**
  ```json
  {
    "status": "error",
    "message": "Nội dung bình luận không được để trống",
    "data": null
  }
  ```

---

### NHÓM C: API CÁ NHÂN HÓA (PHIM YÊU THÍCH & LỊCH SỬ XEM)

#### C.1. Lấy danh sách phim yêu thích
* **Method:** `GET`
* **Endpoint:** `/api/user/favorites`
* **Headers:**
  ```http
  Accept: application/json
  Authorization: Bearer <access_token>
  ```
* **Request Body:** Không có.
* **Response thành công (`200 OK`):**
  ```json
  {
    "status": "success",
    "message": "Lấy danh sách phim yêu thích thành công",
    "data": [
      {
        "movie_id": 1,
        "title": "Đảo Hải Tặc",
        "slug": "dao-hai-tac",
        "poster_url": "https://example.com/posters/one-piece.jpg",
        "release_year": 1999,
        "type": "series",
        "views": 1520,
        "favorited_at": "2026-12-13 12:30:00"
      }
    ]
  }
  ```
* **Response thất bại (`401 Unauthorized`):**
  ```json
  {
    "status": "error",
    "message": "Vui lòng đăng nhập để xem danh sách yêu thích",
    "data": null
  }
  ```

---

#### C.2. Thêm phim vào danh sách yêu thích
* **Method:** `POST`
* **Endpoint:** `/api/user/favorites/{movie_id}`
* **Headers:**
  ```http
  Accept: application/json
  Authorization: Bearer <access_token>
  ```
* **Request Body:** Không có.
* **Response thành công (`201 Created`):**
  ```json
  {
    "status": "success",
    "message": "Đã thêm phim vào danh sách yêu thích",
    "data": {
      "movie_id": 1,
      "favorited_at": "2026-12-13 13:25:00"
    }
  }
  ```
* **Response thất bại (`404 Not Found` / `409 Conflict` / `401 Unauthorized`):**
  ```json
  {
    "status": "error",
    "message": "Phim này đã có trong danh sách yêu thích của bạn",
    "data": null
  }
  ```

---

#### C.3. Bỏ phim khỏi danh sách yêu thích
* **Method:** `DELETE`
* **Endpoint:** `/api/user/favorites/{movie_id}`
* **Headers:**
  ```http
  Accept: application/json
  Authorization: Bearer <access_token>
  ```
* **Request Body:** Không có.
* **Response thành công (`200 OK`):**
  ```json
  {
    "status": "success",
    "message": "Đã xóa phim khỏi danh sách yêu thích",
    "data": {
      "movie_id": 1
    }
  }
  ```
* **Response thất bại (`404 Not Found` / `401 Unauthorized`):**
  ```json
  {
    "status": "error",
    "message": "Phim không tồn tại trong danh sách yêu thích",
    "data": null
  }
  ```

---

#### C.4. Lấy danh sách lịch sử xem (kèm tập & số giây đang xem dở)
* **Method:** `GET`
* **Endpoint:** `/api/user/history`
* **Headers:**
  ```http
  Accept: application/json
  Authorization: Bearer <access_token>
  ```
* **Request Body:** Không có.
* **Response thành công (`200 OK`):**
  *(Sắp xếp giảm dần theo `updated_at` — phim xem gần nhất lên đầu.)*
  ```json
  {
    "status": "success",
    "message": "Lấy lịch sử xem thành công",
    "data": [
      {
        "movie_id": 1,
        "title": "Đảo Hải Tặc",
        "slug": "dao-hai-tac",
        "poster_url": "https://example.com/posters/one-piece.jpg",
        "type": "series",
        "episode_id": 102,
        "episode_number": 2,
        "episode_title": "Tập 2: Thợ săn hải tặc",
        "progress_seconds": 1250,
        "duration_seconds": 2400,
        "updated_at": "2026-12-13 13:15:00"
      }
    ]
  }
  ```
  > *Ghi chú tích hợp Frontend:* Khi người dùng bấm vào một mục lịch sử, Frontend điều hướng đến `watch.html?slug={slug}&ep={episode_number}&t={progress_seconds}` và tính `%` tiến độ bằng `Math.round((progress_seconds / duration_seconds) * 100)`.
* **Response thất bại (`401 Unauthorized`):**
  ```json
  {
    "status": "error",
    "message": "Vui lòng đăng nhập để xem lịch sử",
    "data": null
  }
  ```

---

#### C.5. Lưu / Cập nhật tiến độ xem phim
* **Method:** `POST`
* **Endpoint:** `/api/user/history`
* **Headers:**
  ```http
  Content-Type: application/json
  Accept: application/json
  Authorization: Bearer <access_token>
  ```
* **Request Body:**
  ```json
  {
    "movie_id": 1,
    "episode_id": 102,
    "progress_seconds": 1250,
    "duration_seconds": 2400
  }
  ```
  > *Logic Backend:* Sử dụng `INSERT ... ON DUPLICATE KEY UPDATE` trên khóa `UNIQUE (user_id, movie_id)` để mỗi bộ phim chỉ giữ 1 bản ghi mới nhất cho mỗi người dùng.
* **Response thành công (`200 OK`):**
  ```json
  {
    "status": "success",
    "message": "Đã lưu tiến độ xem phim",
    "data": {
      "movie_id": 1,
      "episode_id": 102,
      "progress_seconds": 1250,
      "duration_seconds": 2400,
      "updated_at": "2026-12-13 13:26:00"
    }
  }
  ```
* **Response thất bại (`400 Bad Request` / `404 Not Found` / `401 Unauthorized`):**
  ```json
  {
    "status": "error",
    "message": "Thiếu thông tin movie_id hoặc episode_id, hoặc số giây không hợp lệ",
    "data": null
  }
  ```

---

#### C.6. Xóa 1 phim khỏi lịch sử xem
* **Method:** `DELETE`
* **Endpoint:** `/api/user/history/{movie_id}`
* **Headers:**
  ```http
  Accept: application/json
  Authorization: Bearer <access_token>
  ```
* **Request Body:** Không có.
* **Response thành công (`200 OK`):**
  ```json
  {
    "status": "success",
    "message": "Đã xóa phim khỏi lịch sử xem",
    "data": {
      "movie_id": 1
    }
  }
  ```
* **Response thất bại (`404 Not Found` / `401 Unauthorized`):**
  ```json
  {
    "status": "error",
    "message": "Không tìm thấy phim trong lịch sử xem",
    "data": null
  }
  ```

---

### NHÓM D: API QUẢN TRỊ (ADMIN PANEL)

> Tất cả các API trong nhóm D yêu cầu token của tài khoản có `role = "admin"`. Nếu gửi token của tài khoản `user` thường, Backend phải trả về `403 Forbidden`.

#### D.1. Thêm phim mới
* **Method:** `POST`
* **Endpoint:** `/api/admin/movies`
* **Headers:**
  ```http
  Content-Type: application/json
  Accept: application/json
  Authorization: Bearer <admin_access_token>
  ```
* **Request Body:**
  ```json
  {
    "category_id": 1,
    "title": "Biệt Đội Siêu Anh Hùng",
    "slug": "biet-doi-sieu-anh-hung",
    "description": "Các siêu anh hùng tập hợp để bảo vệ Trái Đất.",
    "poster_url": "https://example.com/posters/avengers.jpg",
    "backdrop_url": "https://example.com/backdrops/avengers.jpg",
    "country": "Mỹ",
    "release_year": 2012,
    "type": "single"
  }
  ```
  > *Ghi chú:* Nếu bỏ trống `slug`, Backend tự động sinh `slug` từ `title`. Trường `type` chỉ nhận `"single"` hoặc `"series"`.
* **Response thành công (`201 Created`):**
  ```json
  {
    "status": "success",
    "message": "Thêm phim mới thành công",
    "data": {
      "id": 5,
      "category_id": 1,
      "title": "Biệt Đội Siêu Anh Hùng",
      "slug": "biet-doi-sieu-anh-hung",
      "description": "Các siêu anh hùng tập hợp để bảo vệ Trái Đất.",
      "poster_url": "https://example.com/posters/avengers.jpg",
      "backdrop_url": "https://example.com/backdrops/avengers.jpg",
      "country": "Mỹ",
      "release_year": 2012,
      "type": "single",
      "views": 0,
      "created_at": "2026-12-13 13:30:00"
    }
  }
  ```
* **Response thất bại (`400 Bad Request` / `403 Forbidden` / `409 Conflict`):**
  ```json
  {
    "status": "error",
    "message": "Bạn không có quyền thực hiện thao tác này",
    "data": null
  }
  ```
  *(Hoặc `409 Conflict` nếu `slug` đã tồn tại; `400 Bad Request` nếu thiếu `title`, `category_id` không tồn tại, hoặc `type` không hợp lệ.)*

---

#### D.2. Sửa thông tin phim
* **Method:** `PUT`
* **Endpoint:** `/api/admin/movies/{id}`
* **Headers:**
  ```http
  Content-Type: application/json
  Accept: application/json
  Authorization: Bearer <admin_access_token>
  ```
* **Request Body:**
  ```json
  {
    "category_id": 1,
    "title": "Biệt Đội Siêu Anh Hùng (Bản Đặc Biệt)",
    "slug": "biet-doi-sieu-anh-hung",
    "description": "Mô tả phim đã được cập nhật.",
    "poster_url": "https://example.com/posters/avengers-new.jpg",
    "backdrop_url": "https://example.com/backdrops/avengers-new.jpg",
    "country": "Mỹ",
    "release_year": 2012,
    "type": "single"
  }
  ```
* **Response thành công (`200 OK`):**
  ```json
  {
    "status": "success",
    "message": "Cập nhật thông tin phim thành công",
    "data": {
      "id": 5,
      "category_id": 1,
      "title": "Biệt Đội Siêu Anh Hùng (Bản Đặc Biệt)",
      "slug": "biet-doi-sieu-anh-hung",
      "description": "Mô tả phim đã được cập nhật.",
      "poster_url": "https://example.com/posters/avengers-new.jpg",
      "backdrop_url": "https://example.com/backdrops/avengers-new.jpg",
      "country": "Mỹ",
      "release_year": 2012,
      "type": "single",
      "views": 0,
      "created_at": "2026-12-13 13:30:00"
    }
  }
  ```
* **Response thất bại (`400 Bad Request` / `403 Forbidden` / `404 Not Found` / `409 Conflict`):**
  ```json
  {
    "status": "error",
    "message": "Không tìm thấy phim cần cập nhật",
    "data": null
  }
  ```

---

#### D.3. Xóa phim
* **Method:** `DELETE`
* **Endpoint:** `/api/admin/movies/{id}`
* **Headers:**
  ```http
  Accept: application/json
  Authorization: Bearer <admin_access_token>
  ```
* **Request Body:** Không có.
* **Response thành công (`200 OK`):**
  *(Khi xóa phim, Database tự động xóa các bản ghi liên quan trong `episodes`, `comments`, `favorites`, `watch_history` nhờ `ON DELETE CASCADE`.)*
  ```json
  {
    "status": "success",
    "message": "Xóa phim thành công",
    "data": {
      "id": 5
    }
  }
  ```
* **Response thất bại (`403 Forbidden` / `404 Not Found`):**
  ```json
  {
    "status": "error",
    "message": "Không tìm thấy phim để xóa",
    "data": null
  }
  ```

---

#### D.4. Thêm tập phim mới
* **Method:** `POST`
* **Endpoint:** `/api/admin/episodes`
* **Headers:**
  ```http
  Content-Type: application/json
  Accept: application/json
  Authorization: Bearer <admin_access_token>
  ```
* **Request Body:**
  ```json
  {
    "movie_id": 1,
    "episode_number": 3,
    "title": "Tập 3: Morgan tay rìu",
    "gdrive_url_or_id": "https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz/view?usp=sharing",
    "backup_gdrive_url_or_id": "https://drive.google.com/file/d/9ZyXwVuTsRqPoNmLkJiHgFeDcBa/view"
  }
  ```
  > *Ghi chú xử lý Backend:* Backend hỗ trợ nhận cả đường dẫn Google Drive đầy đủ (`gdrive_url_or_id` / `gdrive_id`) lẫn mã ID thuần; tự dùng regex `/\/d\/([a-zA-Z0-9_-]+)/` để tách và lưu `gdrive_id` và `backup_gdrive_id` vào database.
* **Response thành công (`201 Created`):**
  ```json
  {
    "status": "success",
    "message": "Thêm tập phim mới thành công",
    "data": {
      "id": 103,
      "movie_id": 1,
      "episode_number": 3,
      "title": "Tập 3: Morgan tay rìu",
      "gdrive_id": "1AbCdEfGhIjKlMnOpQrStUvWxYz",
      "backup_gdrive_id": "9ZyXwVuTsRqPoNmLkJiHgFeDcBa",
      "duration_seconds": 1440
    }
  }
  ```
* **Response thất bại (`400 Bad Request` / `403 Forbidden` / `404 Not Found` / `409 Conflict`):**
  ```json
  {
    "status": "error",
    "message": "Không thể tách gdrive_id từ đường dẫn Google Drive cung cấp",
    "data": null
  }
  ```

---

#### D.5. Sửa thông tin tập phim
* **Method:** `PUT`
* **Endpoint:** `/api/admin/episodes/{id}`
* **Headers:**
  ```http
  Content-Type: application/json
  Accept: application/json
  Authorization: Bearer <admin_access_token>
  ```
* **Request Body:**
  ```json
  {
    "episode_number": 3,
    "title": "Tập 3: Morgan tay rìu (Bản HD)",
    "gdrive_url_or_id": "1AbCdEfGhIjKlMnOpQrStUvWxYz",
    "backup_gdrive_url_or_id": null
  }
  ```
* **Response thành công (`200 OK`):**
  ```json
  {
    "status": "success",
    "message": "Cập nhật tập phim thành công",
    "data": {
      "id": 103,
      "movie_id": 1,
      "episode_number": 3,
      "title": "Tập 3: Morgan tay rìu (Bản HD)",
      "gdrive_id": "1AbCdEfGhIjKlMnOpQrStUvWxYz",
      "backup_gdrive_id": null,
      "duration_seconds": 1440
    }
  }
  ```
* **Response thất bại (`400 Bad Request` / `403 Forbidden` / `404 Not Found`):**
  ```json
  {
    "status": "error",
    "message": "Không tìm thấy tập phim cần cập nhật",
    "data": null
  }
  ```

---

#### D.6. Xóa tập phim
* **Method:** `DELETE`
* **Endpoint:** `/api/admin/episodes/{id}`
* **Headers:**
  ```http
  Accept: application/json
  Authorization: Bearer <admin_access_token>
  ```
* **Request Body:** Không có.
* **Response thành công (`200 OK`):**
  ```json
  {
    "status": "success",
    "message": "Xóa tập phim thành công",
    "data": {
      "id": 103
    }
  }
  ```
* **Response thất bại (`403 Forbidden` / `404 Not Found`):**
  ```json
  {
    "status": "error",
    "message": "Không tìm thấy tập phim để xóa",
    "data": null
  }
  ```

---

#### D.7. Lấy danh sách người dùng
* **Method:** `GET`
* **Endpoint:** `/api/admin/users`
* **Query Parameters (tùy chọn):**
  * `search` (string): Tìm theo `username` hoặc `email`.
  * `role` (string): Lọc theo `admin` hoặc `user`.
  * `page` (int, mặc định `1`), `limit` (int, mặc định `20`).
* **Headers:**
  ```http
  Accept: application/json
  Authorization: Bearer <admin_access_token>
  ```
* **Request Body:** Không có.
* **Response thành công (`200 OK`):**
  ```json
  {
    "status": "success",
    "message": "Lấy danh sách người dùng thành công",
    "data": {
      "items": [
        {
          "id": 1,
          "username": "admin",
          "email": "admin@gmail.com",
          "avatar_url": null,
          "role": "admin",
          "created_at": "2026-12-13 13:00:00"
        },
        {
          "id": 2,
          "username": "nguyenvana",
          "email": "user@gmail.com",
          "avatar_url": "/uploads/avatars/user_2.jpg",
          "role": "user",
          "created_at": "2026-12-13 13:05:00"
        }
      ],
      "pagination": {
        "page": 1,
        "limit": 20,
        "total_items": 2,
        "total_pages": 1
      }
    }
  }
  ```
* **Response thất bại (`403 Forbidden`):**
  ```json
  {
    "status": "error",
    "message": "Bạn không có quyền thực hiện thao tác này",
    "data": null
  }
  ```

---

#### D.8. Đổi vai trò người dùng (`admin` / `user`)
* **Method:** `PUT`
* **Endpoint:** `/api/admin/users/{id}/role`
* **Headers:**
  ```http
  Content-Type: application/json
  Accept: application/json
  Authorization: Bearer <admin_access_token>
  ```
* **Request Body:**
  ```json
  {
    "role": "admin"
  }
  ```
* **Response thành công (`200 OK`):**
  ```json
  {
    "status": "success",
    "message": "Cập nhật vai trò người dùng thành công",
    "data": {
      "id": 2,
      "username": "nguyenvana",
      "email": "user@gmail.com",
      "role": "admin"
    }
  }
  ```
* **Response thất bại (`400 Bad Request` / `403 Forbidden` / `404 Not Found`):**
  ```json
  {
    "status": "error",
    "message": "Không thể tự thay đổi vai trò của chính tài khoản đang đăng nhập",
    "data": null
  }
  ```

---

#### D.9. Xóa tài khoản người dùng
* **Method:** `DELETE`
* **Endpoint:** `/api/admin/users/{id}`
* **Headers:**
  ```http
  Accept: application/json
  Authorization: Bearer <admin_access_token>
  ```
* **Request Body:** Không có.
* **Response thành công (`200 OK`):**
  ```json
  {
    "status": "success",
    "message": "Xóa tài khoản người dùng thành công",
    "data": {
      "id": 2
    }
  }
  ```
* **Response thất bại (`400 Bad Request` / `403 Forbidden` / `404 Not Found`):**
  ```json
  {
    "status": "error",
    "message": "Không thể tự xóa chính tài khoản đang đăng nhập",
    "data": null
  }
  ```

---

#### D.10. Thêm thể loại phim mới
* **Method:** `POST`
* **Endpoint:** `/api/admin/categories`
* **Headers:**
  ```http
  Content-Type: application/json
  Accept: application/json
  Authorization: Bearer <admin_access_token>
  ```
* **Request Body:**
  ```json
  {
    "name": "Tài liệu",
    "slug": "tai-lieu"
  }
  ```
  > *Ghi chú:* Nếu bỏ trống `slug`, Backend tự sinh từ `name`.
* **Response thành công (`201 Created`):**
  ```json
  {
    "status": "success",
    "message": "Thêm thể loại thành công",
    "data": {
      "id": 9,
      "name": "Tài liệu",
      "slug": "tai-lieu"
    }
  }
  ```
* **Response thất bại (`400 Bad Request` / `409 Conflict`):**
  ```json
  {
    "status": "error",
    "message": "Thể loại hoặc slug này đã tồn tại",
    "data": null
  }
  ```

---

#### D.11. Sửa thông tin thể loại phim
* **Method:** `PUT`
* **Endpoint:** `/api/admin/categories/{id}`
* **Headers:**
  ```http
  Content-Type: application/json
  Accept: application/json
  Authorization: Bearer <admin_access_token>
  ```
* **Request Body:**
  ```json
  {
    "name": "Phim Tài Liệu",
    "slug": "phim-tai-lieu"
  }
  ```
* **Response thành công (`200 OK`):**
  ```json
  {
    "status": "success",
    "message": "Cập nhật thể loại thành công",
    "data": {
      "id": 9,
      "name": "Phim Tài Liệu",
      "slug": "phim-tai-lieu"
    }
  }
  ```
* **Response thất bại (`400 Bad Request` / `404 Not Found` / `409 Conflict`):**
  ```json
  {
    "status": "error",
    "message": "Không tìm thấy thể loại cần cập nhật",
    "data": null
  }
  ```

---

#### D.12. Xóa thể loại phim
* **Method:** `DELETE`
* **Endpoint:** `/api/admin/categories/{id}`
* **Headers:**
  ```http
  Accept: application/json
  Authorization: Bearer <admin_access_token>
  ```
* **Request Body:** Không có.
* **Response thành công (`200 OK`):**
  ```json
  {
    "status": "success",
    "message": "Xóa thể loại thành công",
    "data": {
      "id": 9
    }
  }
  ```
* **Response thất bại (`404 Not Found` / `409 Conflict`):**
  ```json
  {
    "status": "error",
    "message": "Không thể xóa thể loại đang có phim liên kết",
    "data": null
  }
  ```

---

#### D.13. Thêm quốc gia mới
* **Method:** `POST`
* **Endpoint:** `/api/admin/countries`
* **Headers:**
  ```http
  Content-Type: application/json
  Accept: application/json
  Authorization: Bearer <admin_access_token>
  ```
* **Request Body:**
  ```json
  {
    "name": "Đức",
    "slug": "duc"
  }
  ```
* **Response thành công (`201 Created`):**
  ```json
  {
    "status": "success",
    "message": "Thêm quốc gia thành công",
    "data": {
      "id": 9,
      "name": "Đức",
      "slug": "duc"
    }
  }
  ```
* **Response thất bại (`400 Bad Request` / `409 Conflict`):**
  ```json
  {
    "status": "error",
    "message": "Quốc gia này đã tồn tại",
    "data": null
  }
  ```

---

#### D.14. Sửa tên quốc gia
* **Method:** `PUT`
* **Endpoint:** `/api/admin/countries/{id}`
* **Headers:**
  ```http
  Content-Type: application/json
  Accept: application/json
  Authorization: Bearer <admin_access_token>
  ```
* **Request Body:**
  ```json
  {
    "name": "CHLB Đức",
    "slug": "chlb-duc"
  }
  ```
  > *Ghi chú:* Khi đổi `name`, Backend tự động cập nhật đồng bộ `movies.country` cho các phim thuộc quốc gia cũ.
* **Response thành công (`200 OK`):**
  ```json
  {
    "status": "success",
    "message": "Cập nhật quốc gia thành công",
    "data": {
      "id": 9,
      "name": "CHLB Đức",
      "slug": "chlb-duc"
    }
  }
  ```
* **Response thất bại (`400 Bad Request` / `404 Not Found` / `409 Conflict`):**
  ```json
  {
    "status": "error",
    "message": "Không tìm thấy quốc gia cần cập nhật",
    "data": null
  }
  ```

---

#### D.15. Xóa quốc gia
* **Method:** `DELETE`
* **Endpoint:** `/api/admin/countries/{id}`
* **Headers:**
  ```http
  Accept: application/json
  Authorization: Bearer <admin_access_token>
  ```
* **Request Body:** Không có.
* **Response thành công (`200 OK`):**
  ```json
  {
    "status": "success",
    "message": "Xóa quốc gia thành công",
    "data": {
      "id": 9
    }
  }
  ```
* **Response thất bại (`404 Not Found` / `409 Conflict`):**
  ```json
  {
    "status": "error",
    "message": "Không thể xóa quốc gia đang có phim liên kết",
    "data": null
  }
  ```

---

#### D.16. Lấy danh sách bình luận toàn hệ thống (Kiểm duyệt)
* **Method:** `GET`
* **Endpoint:** `/api/admin/comments`
* **Query Parameters (tùy chọn):**
  * `search` (string): Tìm theo nội dung bình luận, `username` hoặc tên phim.
  * `page` (int, mặc định `1`), `limit` (int, mặc định `20`).
* **Headers:**
  ```http
  Accept: application/json
  Authorization: Bearer <admin_access_token>
  ```
* **Request Body:** Không có.
* **Response thành công (`200 OK`):**
  ```json
  {
    "status": "success",
    "message": "Lấy danh sách bình luận thành công",
    "data": {
      "items": [
        {
          "id": 10,
          "movie_id": 1,
          "movie_title": "Đảo Hải Tặc",
          "movie_slug": "dao-hai-tac",
          "user_id": 2,
          "username": "nguyenvana",
          "avatar_url": "/uploads/avatars/user_2.jpg",
          "content": "Phim hay quá, tập 2 xem rất cuốn!",
          "created_at": "2026-12-13 13:05:00"
        }
      ],
      "pagination": {
        "page": 1,
        "limit": 20,
        "total_items": 2,
        "total_pages": 1
      }
    }
  }
  ```
* **Response thất bại (`403 Forbidden`):**
  ```json
  {
    "status": "error",
    "message": "Bạn không có quyền thực hiện thao tác này",
    "data": null
  }
  ```

---

#### D.17. Xóa bình luận (Kiểm duyệt spam / vi phạm)
* **Method:** `DELETE`
* **Endpoint:** `/api/admin/comments/{id}`
* **Headers:**
  ```http
  Accept: application/json
  Authorization: Bearer <admin_access_token>
  ```
* **Request Body:** Không có.
* **Response thành công (`200 OK`):**
  ```json
  {
    "status": "success",
    "message": "Xóa bình luận thành công",
    "data": {
      "id": 10
    }
  }
  ```
* **Response thất bại (`403 Forbidden` / `404 Not Found`):**
  ```json
  {
    "status": "error",
    "message": "Không tìm thấy bình luận để xóa",
    "data": null
  }
  ```
