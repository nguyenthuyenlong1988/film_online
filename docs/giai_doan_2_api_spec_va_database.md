# 🗄️ GIAI ĐOẠN 2: CHỐT `api-spec.md` & XÂY DỰNG DATABASE (NGÀY 2)

> **Mục tiêu Ngày 2:** Hoàn thiện "bản hợp đồng" giao tiếp `docs/api-spec.md` giữa Backend và Frontend (bao gồm đầy đủ các tính năng cá nhân hóa cho User), đồng thời dựng xong cơ sở dữ liệu MySQL (**7 bảng**) kèm dữ liệu mẫu trên Laragon.
> **Thời gian dự kiến:** 2 – 2.5 giờ.

## 1. Sơ đồ luồng công việc Ngày 2

```mermaid
flowchart TD
    A[Bắt đầu Ngày 2] --> B[Bước 1: Giao AI tạo file docs/api-spec.md]
    B --> C[Bạn: Rà soát API Công khai, User Profile, Yêu thích, Lịch sử & Admin]
    C --> D{Đã đủ tính năng chưa?}
    D -- Chưa --> B
    D -- Đã đủ --> E[Bước 2: Giao AI viết file backend/database.sql gồm 7 bảng]
    E --> F[Bước 3: Tạo DB film_online_db trên HeidiSQL / phpMyAdmin]
    F --> G[Import file database.sql & Cập nhật gdrive_id thật từ Ngày 1]
    G --> H{Kiểm tra 7 bảng có dữ liệu mẫu chưa?}
    H -- Có lỗi SQL --> I[Copy lỗi SQL gửi lại AI Antigravity sửa] --> E
    H -- Thành công --> J[Hoàn thành Ngày 2 ✅]
```

## 2. Bước 1: Chốt "Bản hợp đồng" `docs/api-spec.md`

Trong kiến trúc tách riêng, file `api-spec.md` giúp AI Antigravity luôn nhớ chính xác tên đường dẫn và tên biến giữa Backend và Frontend.

### 2.1. Quy chuẩn phản hồi JSON chung

* **Khi thành công (HTTP 200 / 201):**
```json
{
  "status": "success",
  "message": "Thao tác thành công",
  "data": { ... }
}
```

* **Khi có lỗi (HTTP 400 / 401 / 404 / 500):**
```json
{
  "status": "error",
  "message": "Mật khẩu hiện tại không chính xác",
  "data": null
}
```

### 2.2. Danh sách API đầy đủ cần có trong `api-spec.md`

#### A. Nhóm API Công khai (Người xem phim)
| Method | Endpoint | Mục đích | Quyền truy cập |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/categories` | Lấy danh sách thể loại phim | Công khai |
| `GET` | `/api/countries` | Lấy danh sách quốc gia phim | Công khai |
| `GET` | `/api/movies` | Lấy danh sách phim (lọc `?category=`, `?country=`, `?type=`, `?search=`, `?sort=views`, `?page=`) | Công khai |
| `GET` | `/api/movies/{slug}` | Lấy chi tiết 1 phim kèm danh sách tập (`episodes`, `duration_seconds`) | Công khai |
| `POST` | `/api/movies/{id}/view` | Tăng lượt xem phim lên +1 | Công khai |
| `GET` | `/api/movies/{id}/comments` | Lấy danh sách bình luận của phim | Công khai |

#### B. Nhóm API Xác thực & Hồ sơ cá nhân (User Profile)
| Method | Endpoint | Mục đích | Quyền truy cập |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Đăng ký tài khoản mới | Công khai |
| `POST` | `/api/auth/login` | Đăng nhập, trả về `access_token` | Công khai |
| `GET` | `/api/user/profile` | Lấy thông tin user hiện tại (`username`, `email`, `avatar_url`) | Cần Token User |
| `PUT` | `/api/user/change-password` | Đổi mật khẩu (gửi `current_password`, `new_password`) | Cần Token User |
| `POST` | `/api/user/avatar` | Upload ảnh đại diện mới (multipart/form-data) hoặc cập nhật URL | Cần Token User |
| `POST` | `/api/movies/{id}/comments` | Gửi bình luận mới | Cần Token User |

#### C. Nhóm API Phim yêu thích & Lịch sử xem (Cá nhân hóa)
| Method | Endpoint | Mục đích | Quyền truy cập |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/user/favorites` | Lấy danh sách các phim đã yêu thích | Cần Token User |
| `POST` | `/api/user/favorites/{movie_id}` | Thêm phim vào danh sách yêu thích | Cần Token User |
| `DELETE` | `/api/user/favorites/{movie_id}` | Bỏ phim khỏi danh sách yêu thích | Cần Token User |
| `GET` | `/api/user/history` | Lấy danh sách phim đã xem (kèm tập & số giây đang xem dở) | Cần Token User |
| `POST` | `/api/user/history` | Lưu/cập nhật tiến độ xem (`movie_id`, `episode_id`, `progress_seconds`, `duration_seconds`) | Cần Token User |
| `DELETE` | `/api/user/history/{movie_id}` | Xóa 1 phim khỏi lịch sử đã xem | Cần Token User |

#### D. Nhóm API Quản trị (Admin Panel)
| Method | Endpoint | Mục đích | Quyền truy cập |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/admin/movies` | Thêm phim mới | Cần Token Admin |
| `PUT` | `/api/admin/movies/{id}` | Sửa thông tin phim | Cần Token Admin |
| `DELETE` | `/api/admin/movies/{id}` | Xóa phim | Cần Token Admin |
| `POST` | `/api/admin/episodes` | Thêm tập phim (tự tách `gdrive_id` & tự lấy `duration_seconds` qua Drive API v3) | Cần Token Admin |
| `PUT` | `/api/admin/episodes/{id}` | Sửa thông tin tập phim | Cần Token Admin |
| `DELETE` | `/api/admin/episodes/{id}` | Xóa tập phim | Cần Token Admin |

### 💡 Ví dụ JSON trả về từ `GET /api/user/history` (Tính năng xem tiếp)

```json
{
  "status": "success",
  "data": [
    {
      "movie_id": 1,
      "title": "Đảo Hải Tặc",
      "slug": "dao-hai-tac",
      "poster_url": "https://example.com/posters/one-piece.jpg",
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

Khi người dùng bấm vào phim này trong mục **Phim đã xem**, Frontend sẽ tự động điều hướng tới đúng đường dẫn kèm tham số tập và số giây:
```text
watch.html?slug=dao-hai-tac&ep=2&t=1250
```

> ⚠️ **Lưu ý kỹ thuật quan trọng về "Xem tiếp đúng đoạn đang dở" với Google Drive:**
> * **Nếu dùng Google Drive Iframe (`/preview`):** Do chính sách bảo mật trình duyệt (Cross-Origin), JavaScript bên ngoài **không thể tự động đọc số giây đang phát** bên trong iframe Google Drive và không thể tự động tua iframe đến giây `t=1250`.
> * **2 giải pháp để bạn chọn:**
>   1. **Giữ nguyên Google Drive Iframe:** Database & API vẫn lưu `episode_id` và `progress_seconds`. Khi bấm vào lịch sử, web mở đúng **phim + tập đang xem**, kèm dòng thông báo *"Lần trước bạn xem tới phút 20:50"* (có nút để user tự bấm lưu mốc thời gian trước khi thoát).
>   2. **Tự động lưu & tua chính xác từng giây (Giống Netflix):** Ở giai đoạn nâng cấp, chuyển trình phát từ Iframe sang thẻ `<video>` HTML5 (dùng thư viện **Plyr** hoặc **Video.js** phát link video trực tiếp/HLS). Khi đó Database & API thiết kế hôm nay đã **sẵn sàng 100%** không cần sửa lại.

## 3. Bước 2: Thiết kế Cơ sở dữ liệu MySQL (7 Bảng)

### 3.1. Sơ đồ quan hệ thực thể (ERD)

```mermaid
erDiagram
    categories ||--o{ movies : "1 thể loại có nhiều phim"
    movies ||--o{ episodes : "1 phim có nhiều tập"
    movies ||--o{ comments : "1 phim có nhiều bình luận"
    users ||--o{ comments : "1 user viết nhiều bình luận"
    users ||--o{ favorites : "1 user thích nhiều phim"
    movies ||--o{ favorites : "1 phim được nhiều user thích"
    users ||--o{ watch_history : "1 user có lịch sử xem"
    movies ||--o{ watch_history : "lịch sử gắn với phim"
    episodes ||--o{ watch_history : "lịch sử gắn với tập đang xem"

    categories {
        int id PK
        varchar name
        varchar slug UK
    }

    movies {
        int id PK
        int category_id FK
        varchar title
        varchar slug UK
        text description
        varchar poster_url
        varchar backdrop_url "Ảnh ngang 16:9 cho Hero Slider"
        varchar country "Quốc gia sản xuất"
        int release_year
        enum type "single / series"
        int views
        timestamp created_at
    }

    episodes {
        int id PK
        int movie_id FK
        int episode_number
        varchar title
        varchar gdrive_id
        varchar backup_gdrive_id
        int duration_seconds "Tổng thời lượng (Drive API v3)"
    }

    users {
        int id PK
        varchar username UK
        varchar email UK
        varchar password_hash
        varchar avatar_url "Ảnh đại diện (mới)"
        enum role "admin / user"
        timestamp created_at
    }

    comments {
        int id PK
        int movie_id FK
        int user_id FK
        text content
        timestamp created_at
    }

    favorites {
        int id PK
        int user_id FK
        int movie_id FK
        timestamp created_at
    }

    watch_history {
        int id PK
        int user_id FK
        int movie_id FK
        int episode_id FK
        int progress_seconds "Số giây đang xem dở"
        int duration_seconds "Tổng thời lượng tập phim"
        timestamp updated_at
    }
```

### 3.2. Giải thích các bảng & cột mới bổ sung

* **`movies.backdrop_url` & `movies.country`:** Lưu ảnh ngang `16:9` độ phân giải cao cho Hero Banner Slider / thẻ ngang và quốc gia sản xuất để lọc theo Quốc gia.
* **`episodes.duration_seconds`:** Lưu tổng thời lượng thực tế của tập phim (tự động lấy qua Google Drive API v3) kèm `UNIQUE (movie_id, episode_number)`.
* **`users.avatar_url`:** Lưu đường dẫn ảnh đại diện (ví dụ: `/uploads/avatars/user_1.jpg`). Nếu người dùng chưa tải ảnh lên, Frontend sẽ hiển thị ảnh mặc định.
* **File dữ liệu mở rộng `backend/seed_100_movies.sql`:** Sinh thêm 100 bộ phim (8 thể loại, 8 quốc gia, 184 tập phim phân bổ ngẫu nhiên 3 `gdrive_id` thật và ảnh từ Picsum/Unsplash) để kiểm thử phân trang, tìm kiếm và Top 10.
* **Bảng `favorites` (Phim yêu thích):** Đặt ràng buộc `UNIQUE (user_id, movie_id)` để 1 người dùng không thể lưu trùng cùng 1 bộ phim 2 lần.
* **Bảng `watch_history` (Lịch sử xem & Xem tiếp):**
  * Đặt ràng buộc `UNIQUE (user_id, movie_id)`: Mỗi bộ phim chỉ chiếm **1 dòng duy nhất** trong lịch sử của mỗi người dùng. Khi user xem sang Tập 3, dòng đó sẽ tự cập nhật `episode_id` mới nhất và `progress_seconds` mới nhất, giúp danh sách "Phim đã xem" gọn gàng như Netflix.
  * Cột `progress_seconds` và `duration_seconds` giúp Frontend vẽ được **thanh tiến độ màu đỏ** bên dưới poster phim (ví dụ: đã xem 52%).

## 4. Bước 3: Bộ Prompt giao việc cho AI Antigravity (Ngày 2)

Mở thư mục `C:\laragon\www\film_online` trong **AI Antigravity** và chạy lần lượt 2 Prompt sau:

### 📌 Prompt 2.1: Tạo file quy ước `docs/api-spec.md`

> *"Hãy đọc bản kế hoạch trong `docs/ke_hoach_api.md`.
> Bước 1 của Ngày 2: Hãy tạo file `docs/api-spec.md` định nghĩa chi tiết toàn bộ RESTful API cho dự án web xem phim, bao gồm 4 nhóm:
> 1. Nhóm Công khai (categories, movies, episodes, comments, view).
> 2. Nhóm Auth & User Profile (register, login, lấy profile, đổi mật khẩu `PUT /api/user/change-password`, upload avatar `POST /api/user/avatar`).
> 3. Nhóm Cá nhân hóa (quản lý phim yêu thích `/api/user/favorites`, quản lý lịch sử xem kèm tập phim và số giây đang xem dở `/api/user/history`).
> 4. Nhóm Admin (CRUD phim và tập phim).
> Yêu cầu với mỗi API phải ghi rõ: Method, Endpoint, Headers, Request Body mẫu và Response JSON mẫu cho cả thành công lẫn thất bại."*

### 📌 Prompt 2.2: Tạo file `backend/database.sql` (7 bảng + dữ liệu mẫu)

> *"Bước 2 của Ngày 2: Hãy viết file `backend/database.sql` chuẩn MySQL (`utf8mb4_unicode_ci`) gồm đầy đủ 7 bảng: `categories`, `movies`, `episodes`, `users` (có thêm cột `avatar_url`), `comments`, `favorites` (có `UNIQUE(user_id, movie_id)`), và `watch_history` (gồm `user_id`, `movie_id`, `episode_id`, `progress_seconds`, `duration_seconds`, `updated_at` và `UNIQUE(user_id, movie_id)`).
> Yêu cầu:
> 1. Thiết lập đầy đủ khóa chính, khóa ngoại và `ON DELETE CASCADE`.
> 2. Tạo dữ liệu mẫu (Seed data): 3 thể loại, 4 bộ phim, mỗi phim có 1-2 tập dùng tạm các mã `gdrive_id` sau: `[Dán 2-3 gdrive_id từ Ngày 1 vào đây]`.
> 3. Tạo sẵn 1 tài khoản Admin (`admin@gmail.com` / `123456`) và 1 tài khoản User (`user@gmail.com` / `123456`) đã mã hóa bcrypt, kèm sẵn 1-2 dòng dữ liệu mẫu trong bảng `favorites` và `watch_history` để test."*

## 5. Bước 4: Import Database vào MySQL trên Laragon

1. Mở **Laragon**, đảm bảo **MySQL** đang chạy (màu xanh).
2. Bấm nút **Database** để mở **HeidiSQL** → bấm **Open**.
3. Tạo database mới tên `film_online_db` (Collation: `utf8mb4_unicode_ci`).
4. Chọn `film_online_db` → vào menu **File** → **Run SQL file...** → chọn `C:\laragon\www\film_online\backend\database.sql` → bấm **Open**.
5. Nhấn `F5` để kiểm tra đủ **7 bảng** đã hiện ra cùng dữ liệu mẫu.

## 6. Checklist nghiệm thu cuối Ngày 2

* [x] Đã có file `docs/api-spec.md` bao gồm đủ API công khai (có `/api/countries`, `?sort=views`), đổi mật khẩu, avatar, phim yêu thích, lịch sử xem tiếp và CRUD Admin đầy đủ.
* [x] Đã có file `backend/database.sql` hỗ trợ tiếng Việt (`utf8mb4`) với đủ 7 bảng (kèm `backdrop_url`, `country`, `duration_seconds`) và file `backend/seed_100_movies.sql`.
* [x] Đã import thành công 7 bảng vào `film_online_db` không báo lỗi.
* [x] Bảng `users` đã có cột `avatar_url`; bảng `favorites` và `watch_history` đã có dữ liệu mẫu để sẵn sàng test ở Giai đoạn 3.