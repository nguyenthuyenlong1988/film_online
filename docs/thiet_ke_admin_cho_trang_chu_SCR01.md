# 🛡️ Tài Liệu Thiết Kế Nâng Cấp Admin Panel — Quản Trị 100% Dữ Liệu Trang Chủ (`SCR-01`)

* **Mục đích:** Bổ sung đầy đủ các trường nhập liệu và màn hình quản trị mới trong `frontend/admin/` + `backend/controllers/AdminController.php` để Admin có thể tự cấu hình **100% dữ liệu hiển thị trên Trang chủ `SCR-01`** mà không cần đụng vào SQL thủ công.
* **Ngày lập:** `21/12/2026`

---

## 1. Đối Chiếu Hiện Trạng Admin Panel vs Nhu Cầu Trang Chủ `SCR-01`

| Khối trên Trang chủ (`SCR-01`) | Dữ liệu nguồn (MySQL) | Tình trạng Admin hiện tại | Cần bổ sung |
| :--- | :--- | :---: | :--- |
| `BLK-01` Hero Slider (9 phim nổi bật + `TMDb` + Tên gốc) | `movies` (`is_featured`, `original_title`, `tmdb_rating`, `status`) | ⚠️ **Thiếu trường** | Nâng cấp Form Phim + nút ghim `★ Hero` nhanh ngay trên bảng |
| `BLK-02` `Bạn đang quan tâm gì?` (5 thẻ chủ đề màu) | `topics`, `movie_topics` | ❌ **Chưa có màn hình** | Tạo màn hình **`ADM-02`: Quản lý Chủ đề** + gán Chủ đề trong Form Phim |
| `BLK-04..06` Kệ Quốc gia (Hàn Quốc / Trung Quốc / Âu Mỹ) | `movies.country`, `countries` | ✅ **Đã có đủ** | Giữ nguyên (đã có CRUD Quốc gia & pulldown tìm kiếm) |
| `BLK-07` Cộng đồng (`BÌNH LUẬN MỚI` + 3 BXH) | `comments`, `favorites`, `movies`, `categories` | ✅ **Đã có đủ** | Giữ nguyên (đã có màn hình Kiểm duyệt Bình luận & Thể loại) |
| `BLK-08` `Phim Song Ngữ` & nhãn `PĐ. / TM. / LT.` | `movies.language_type` | ⚠️ **Thiếu trường** | Thêm pulldown **Ngôn ngữ / Phụ đề** trong Form Phim |
| `BLK-09` `Phim Mới Cập Nhật` (`Sắp chiếu` / `Đang phát` / `Hoàn tất`) | `movies.status`, `movies.updated_at` | ⚠️ **Thiếu trường** | Thêm pulldown **Trạng thái phát hành** trong Form Phim |
| `BLK-10..14` Top 10, Kinh Dị, Phim Bộ, Điện Ảnh | `movies` (`type`, `views`, `imdb_rating`) | ⚠️ **Thiếu `imdb_rating`** | Thêm ô nhập điểm **IMDb** & **TMDb** trong Form Phim |
| `BLK-15` `Thế giới Anime` (Spotlight + 13 thumbnail) | `movies` (`category = hoat-hinh`, `imdb_rating`, `tmdb_rating`) | ⚠️ **Thiếu điểm rating** | Giải quyết tự động khi bổ sung `imdb_rating` & `tmdb_rating` |
| `BLK-00` **Live Search Diễn viên** | `actors`, `movie_actors` | ❌ **Chưa có màn hình** | Tạo màn hình **`ADM-03`: Quản lý Diễn viên** + gán Diễn viên trong Form Phim |

---

## 2. Sơ Đồ Luồng Quản Trị → Hiển Thị Trang Chủ (Admin-to-Home Flow)

```mermaid
flowchart LR
    subgraph ADMIN["🛡️ Admin Panel (/frontend/admin/)"]
        A1["ADM-01: Quản lý Phim\n(Tên gốc, Trạng thái, Ngôn ngữ,\nIMDb/TMDb, ★ Hero, Chủ đề, Diễn viên)"]
        A2["ADM-02: Quản lý Chủ đề\n(Tên, Màu Gradient + Preview,\nThứ tự 1..5, Bật/Tắt)"]
        A3["ADM-03: Quản lý Diễn viên\n(Tên, Slug, Avatar + Preview)"]
    end

    subgraph API["⚙️ Backend Admin API (/api/admin/*)"]
        E1["POST/PUT /api/admin/movies\nPUT /api/admin/movies/:id/featured"]
        E2["GET/POST/PUT/DELETE /api/admin/topics"]
        E3["GET/POST/PUT/DELETE /api/admin/actors"]
    end

    subgraph DB["🗄️ MySQL (film_online_db)"]
        D1[("movies +\nmovie_topics +\nmovie_actors")]
        D2[("topics")]
        D3[("actors")]
    end

    subgraph HOME["🎬 Trang chủ SCR-01 (/frontend/index.html)"]
        H1["GET /api/home\nHero, Chủ đề, Song Ngữ,\nSắp chiếu, Anime, Top 10"]
        H2["GET /api/search/suggest\nLive Search Phim + Diễn viên"]
    end

    A1 --> E1 --> D1
    A2 --> E2 --> D2
    A3 --> E3 --> D3
    D1 --> H1
    D2 --> H1
    D1 --> H2
    D3 --> H2
```

---

## 3. Đặc Tả Chi Tiết 3 Màn Hình / Khối Nâng Cấp

### 3.1. `ADM-01`: Nâng Cấp Màn Hình Quản Lý Phim (`Quản lý phim`)

#### A. Nâng cấp Bảng Danh Sách Phim & Bộ Lọc
* **Bộ lọc bổ sung:** Thêm 2 dropdown lọc nhanh trên thanh toolbar:
  * **Trạng thái:** `Tất cả`, `Sắp chiếu`, `Đang phát`, `Hoàn tất`.
  * **Ngôn ngữ:** `Tất cả`, `Phụ đề (PĐ)`, `Thuyết minh (TM)`, `Lồng tiếng (LT)`, `Song Ngữ`.
  * **Ghim Hero:** Checkbox / nút lọc `Chỉ hiện phim trên Hero Slider`.
* **Cột bảng bổ sung:**
  * Nút sao **`★` (Ghim Hero)** bấm trực tiếp 1 chạm (gọi `PUT /api/admin/movies/{id}/featured`) chuyển vàng/xám mà không cần mở modal sửa.
  * Hiển thị badge nhỏ **Ngôn ngữ** (`Song Ngữ`, `PĐ.`, `TM.`) và **Trạng thái** (`Sắp chiếu`, `Đang phát`, `Hoàn tất`) ngay cạnh tên phim.

#### B. Wireframe Modal Thêm / Sửa Phim (Nâng cấp)
```text
+-------------------------------------------------------------------------+
|  Thêm / Chỉnh sửa phim                                              [×] |
+-------------------------------------------------------------------------+
|  Tên phim (Tiếng Việt) *             |  Tên gốc / Tiếng Anh             |
|  [ Bác Sĩ X: Mafia Áo Trắng        ] |  [ Doctor X: Mafia in White    ] |
|                                                                         |
|  Thể loại * (Pulldown search)        |  Quốc gia * (Pulldown search)    |
|  [ Hành động                     ▾ ] |  [ Hàn Quốc                  ▾ ] |
|                                                                         |
|  Loại phim *   | Trạng thái *        | Ngôn ngữ / Phụ đề *              |
|  [ Phim bộ ▾ ] | [ Đang phát     ▾ ] | [ Song Ngữ                   ▾ ] |
|                                                                         |
|  Năm phát hành | Điểm IMDb (0-10)    | Điểm TMDb (0-10) | [✓] Ghim Hero |
|  [ 2026      ] | [ 8.4             ] | [ 8.1          ] | (Hiện slider) |
|                                                                         |
|  Gắn Chủ đề (Chọn nhiều — hiển thị ở "Bạn đang quan tâm gì?")           |
|  [ [× K-Drama Hàn Quốc] [× Phim Hàn Chữa Lành]  + Chọn chủ đề...      ] |
|                                                                         |
|  Gắn Diễn viên (Chọn nhiều — hiển thị ở Live Search)                    |
|  [ [× Song Joong-ki] [× Kim Soo-hyun]           + Chọn diễn viên...   ] |
|                                                                         |
|  Link Poster (2:3) + Preview         |  Link Backdrop (16:9) + Preview  |
|  Mô tả nội dung phim...                                                 |
|                                                    [ Hủy ] [ Lưu phim ] |
+-------------------------------------------------------------------------+
```

#### C. Quy tắc nghiệp vụ (`ADM-01`)
* `imdb_rating`, `tmdb_rating`: Không bắt buộc; nếu nhập phải nằm trong khoảng `0.0` → `10.0`.
* `topic_ids` (`int[]`) và `actor_ids` (`int[]`): Backend xử lý đồng bộ trong **transaction** (`DELETE` liên kết cũ → `INSERT` liên kết mới vào `movie_topics` và `movie_actors`).
* `is_featured`: `1` = Ghim lên Hero Slider (tối đa 9 phim mới nhất có `is_featured = 1` sẽ hiển thị ở `BLK-01`).

---

### 3.2. `ADM-02`: Màn Hình Mới — Quản Lý Chủ Đề (`Chủ đề`)
* **Vị trí trên Sidebar Admin:** Nằm ngay dưới `Thể loại & Quốc gia` (`🎨 Chủ đề`).
* **Mục đích:** Quản lý danh sách chủ đề hiển thị ở khối **`Bạn đang quan tâm gì?` (`BLK-02`)** — 5 chủ đề đang bật (`is_active = 1`) có `sort_order` nhỏ nhất sẽ tự động lên 5 thẻ đầu tiên trên Trang chủ.

#### A. Wireframe Màn Hình & Modal Tạo/Sửa Chủ Đề
```text
+-------------------------------------------------------------------------+
|  🎨 Quản lý Chủ đề (21 chủ đề)                        [ + Thêm chủ đề ] |
+-------------------------------------------------------------------------+
|  Thứ tự | Xem trước thẻ          | Slug                | Số phim | Trạng thái | Thao tác |
|  #1     | [ K-Drama Hàn Quốc   ] | k-drama-han-quoc    | 14 phim | ● Bật      | [Sửa][Xóa]|
|  #2     | [ Phim Hàn Chữa Lành ] | phim-han-chua-lanh  |  7 phim | ● Bật      | [Sửa][Xóa]|
|  #3     | [ Cổ Trang Trung Quốc] | co-trang-trung-quoc | 12 phim | ● Bật      | [Sửa][Xóa]|
+-------------------------------------------------------------------------+

   [ Modal Thêm / Sửa Chủ Đề ]
   +-------------------------------------------------------+
   | Tên chủ đề * : [ K-Drama Hàn Quốc                   ] |
   | Slug (tự tạo): [ k-drama-han-quoc                   ] |
   | Thứ tự ưu tiên: [ 1 ]   (1–5 sẽ hiện ngay trang chủ)  |
   |                                                       |
   | Chọn nhanh bảng màu Tophim:                           |
   | (● Hồng rượu) (● Xanh ngọc) (● Cam đất) (● Hồng đất)  |
   | (● Xanh lá)   (● Xanh dương) (● Tím đậm)              |
   | Hoặc mã CSS Gradient: [ linear-gradient(150deg,...) ] |
   |                                                       |
   | Xem trước trực tiếp (bo góc chéo 14px 44px):          |
   |   +-----------------------+                           |
   |   |  K-Drama Hàn Quốc     |                           |
   |   |  Xem chủ đề >         |                           |
   |   +-----------------------+                           |
   | [✓] Hiển thị trên website           [ Hủy ] [ Lưu ]   |
   +-------------------------------------------------------+
```

#### B. Ví dụ dữ liệu thực tế
* `name`: `"Cổ Trang Trung Quốc"`
* `slug`: `"co-trang-trung-quoc"` *(tự sinh từ `name` nếu để trống, kiểm tra trùng `409`)*
* `bg_gradient`: `"linear-gradient(150deg, #c66e3f 0%, #a9592f 100%)"`
* `sort_order`: `3`
* `is_active`: `1`

---

### 3.3. `ADM-03`: Màn Hình Mới — Quản Lý Diễn Viên (`Diễn viên`)
* **Vị trí trên Sidebar Admin:** Nằm dưới `Chủ đề` (`🎭 Diễn viên`).
* **Mục đích:** Quản lý danh bạ diễn viên phục vụ **Live Search (`GET /api/search/suggest`)** và gắn vào từng bộ phim.

#### A. Wireframe Màn Hình Quản Lý Diễn Viên
```text
+-------------------------------------------------------------------------+
|  🎭 Quản lý Diễn viên (16 diễn viên)                [ + Thêm diễn viên ] |
|  [ 🔍 Tìm tên diễn viên... ]                                            |
+-------------------------------------------------------------------------+
|  Avatar | Tên diễn viên       | Slug               | Số phim | Thao tác |
|  (img)  | Andy Whitfield      | andy-whitfield     |  1 phim | [Sửa][Xóa]|
|  (img)  | Song Joong-ki       | song-joong-ki      |  3 phim | [Sửa][Xóa]|
|  (img)  | Robert Downey Jr.   | robert-downey-jr   |  2 phim | [Sửa][Xóa]|
+-------------------------------------------------------------------------+
```
* **Modal Thêm / Sửa Diễn viên:**
  * `Tên diễn viên *` (bắt buộc)
  * `Slug` (tự sinh nếu bỏ trống, kiểm tra trùng `409`)
  * `Link ảnh đại diện (Avatar URL)` — hỗ trợ tự động chuyển link ảnh chia sẻ Google Drive giống Poster phim + **xem trước ảnh tròn `72×72px`** ngay trong modal.

---

## 4. Hợp Đồng Backend Admin API (`API Contract`)

Tất cả endpoint dưới đây đều đi qua `AuthMiddleware::requireAdmin()`.

### 4.1. Nâng cấp API Phim
* **`POST /api/admin/movies`** & **`PUT /api/admin/movies/{id}`** — Bổ sung các trường mới trong JSON body:
```json
{
  "title": "Bác Sĩ X: Mafia Áo Trắng",
  "original_title": "Doctor X: Mafia in White",
  "category_id": 1,
  "country": "Hàn Quốc",
  "type": "series",
  "status": "ongoing",
  "language_type": "bilingual",
  "release_year": 2026,
  "imdb_rating": 8.4,
  "tmdb_rating": 8.1,
  "is_featured": 1,
  "poster_url": "https://...",
  "backdrop_url": "https://...",
  "description": "...",
  "topic_ids": [1, 2],
  "actor_ids": [8, 9]
}
```
* **`PUT /api/admin/movies/{id}/featured`** — Bật/tắt ghim Hero Slider 1 chạm:
  * Body: `{ "is_featured": 1 }` (hoặc `0`)
  * Response `200 OK`: `{ "status": "success", "message": "Đã ghim phim lên Hero Slider", "data": { "id": 106, "is_featured": 1 } }`

### 4.2. API Quản lý Chủ đề (`topics`)
| Method | Endpoint | Mô tả |
| :--- | :--- | :--- |
| `GET` | `/api/admin/topics` | Lấy toàn bộ chủ đề kèm `movie_count` (sắp theo `sort_order ASC`) |
| `POST` | `/api/admin/topics` | Tạo chủ đề mới (`name`, `slug?`, `bg_gradient`, `sort_order`, `is_active`) |
| `PUT` | `/api/admin/topics/{id}` | Cập nhật chủ đề |
| `DELETE` | `/api/admin/topics/{id}` | Xóa chủ đề (tự xóa liên kết trong `movie_topics` qua `ON DELETE CASCADE`) |

### 4.3. API Quản lý Diễn viên (`actors`)
| Method | Endpoint | Mô tả |
| :--- | :--- | :--- |
| `GET` | `/api/admin/actors?search=&page=&limit=` | Lấy danh sách diễn viên kèm `movie_count` & phân trang |
| `POST` | `/api/admin/actors` | Thêm diễn viên (`name`, `slug?`, `avatar_url?` — tự chuẩn hóa link ảnh Drive) |
| `PUT` | `/api/admin/actors/{id}` | Cập nhật diễn viên |
| `DELETE` | `/api/admin/actors/{id}` | Xóa diễn viên (`movie_actors` tự dọn theo `ON DELETE CASCADE`) |

---

## 5. Lộ Trình Triển Khai (3 Bước Gọn)

1. **Bước 1 — Backend (`backend/index.php` + `AdminController.php`):**
   * Bổ sung 9 route mới (`featured`, `topics` CRUD, `actors` CRUD).
   * Nâng cấp `createMovie()` / `updateMovie()` nhận thêm 6 cột mới + đồng bộ `movie_topics` & `movie_actors` trong transaction, đồng thời trả thêm `topic_ids` & `actor_ids` khi Admin mở form sửa phim.
2. **Bước 2 — Frontend Admin UI (`frontend/admin/index.html` + `admin.css`):**
   * Nâng cấp Modal Phim + thêm cột/nút `★ Hero`, bộ lọc Trạng thái & Ngôn ngữ.
   * Thêm 2 tab trên Sidebar (`🎨 Chủ đề`, `🎭 Diễn viên`) cùng 2 bảng danh sách & 2 Modal (kèm bảng chọn màu gradient & preview thẻ chủ đề bo góc chéo trực tiếp).
3. **Bước 3 — Logic & Kiểm thử (`frontend/admin/assets/js/admin.js`):**
   * Kết nối đầy đủ API, test thêm/sửa phim gắn `Song Ngữ` + `★ Hero` + Chủ đề + Diễn viên, rồi mở ngay `frontend/index.html` xác nhận dữ liệu thay đổi tức thì trên Trang chủ `SCR-01`.
