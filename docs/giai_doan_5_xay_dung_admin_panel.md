# 🛡️ GIAI ĐOẠN 5: XÂY DỰNG GIAO DIỆN QUẢN TRỊ — ADMIN PANEL (NGÀY 7)

> **Mục tiêu Ngày 7:** Xây dựng hoàn chỉnh trang quản trị `/frontend/admin/` phong cách **Dark Mode hiện đại**, bảo mật 2 lớp (Frontend kiểm tra `role === 'admin'` + Backend `AuthMiddleware::requireAdmin()`), cho phép Admin quản lý toàn bộ **Phim** (CRUD kèm `poster_url`, `backdrop_url`, `country`), **Tập phim** (CRUD kèm dán link Google Drive tự tách `gdrive_id` & tự lấy thời lượng qua Google Drive API v3), **Người dùng** (phân quyền, xóa tài khoản), **Thể loại / Quốc gia** (CRUD danh mục) và **Kiểm duyệt Bình luận** (xem & xóa bình luận spam/vi phạm) ngay trên trình duyệt mà không cần mở phpMyAdmin.
> **Thời gian dự kiến:** 2 – 3 giờ làm việc cùng AI Antigravity.

---

## 1. Sơ đồ luồng công việc Giai đoạn 5

Chia thành **6 bước cuốn chiếu** để code gọn, dễ kiểm thử ngay sau mỗi bước:

```mermaid
flowchart TD
    A[Bắt đầu Ngày 7] --> B[Bước 1: Dựng khung Admin Panel, Sidebar, Guard quyền Admin & Dashboard thống kê]
    B --> C[Bước 2: Code CRUD Phim — Danh sách, Tìm kiếm/Lọc, Modal Thêm/Sửa + Preview Poster & Backdrop, Xóa]
    C --> D[Bước 3: Code Modal Quản lý Tập phim — Danh sách tập, Thêm/Sửa/Xóa, Dán link Drive tự tách ID & lấy thời lượng]
    D --> E[Bước 4: Bổ sung API & Giao diện Quản lý Người dùng — Danh sách, Tìm kiếm, Đổi quyền Admin/User, Xóa]
    E --> F[Bước 5: Bổ sung bảng countries, API & Giao diện CRUD Thể loại và Quốc gia]
    F --> G[Bước 6: Bổ sung API & Giao diện Kiểm duyệt Bình luận — Danh sách, Tìm kiếm, Xóa spam]
    G --> H[Kiểm thử phân quyền User vs Admin & Toàn bộ luồng CRUD]
    H --> I{Mọi tính năng hoạt động trơn tru?}
    I -- Có lỗi --> C
    I -- Thành công --> J[Hoàn thành Giai đoạn 5 ✅]
```

---

## 2. Cấu trúc thư mục `/frontend/admin/` chuẩn

Tái sử dụng trực tiếp file lõi `../assets/js/api.js` và bảng màu Dark Mode từ `../assets/css/style.css` để đồng bộ thiết kế và không lặp code:

```text
c:\xampp\htdocs\film_online\frontend\
├── assets\
│   ├── css\style.css          # Giao diện Dark Mode dùng chung
│   └── js\api.js              # Hàm apiRequest() tự gắn Bearer Token (tái sử dụng)
└── admin\
    ├── index.html             # Trang quản trị chính (Sidebar + Dashboard + Bảng Phim + Modal Phim & Tập phim)
    └── assets\
        ├── css\admin.css      # Style riêng cho Sidebar, Thẻ thống kê, Bảng quản trị & Modal Dark Mode
        └── js\admin.js        # Logic kiểm tra quyền Admin, Dashboard, CRUD Phim & CRUD Tập phim
```

---

## 3. Sơ đồ bảo mật & Luồng xử lý thông minh

### 3.1. Cơ chế bảo vệ 2 lớp (Frontend Guard + Backend JWT)

```mermaid
sequenceDiagram
    participant U as Trình duyệt (User / Admin)
    participant FE as admin/index.html (admin.js)
    participant BE as Backend API (AuthMiddleware)
    participant DB as MySQL (film_online_db)

    U->>FE: Mở /frontend/admin/index.html
    FE->>FE: Kiểm tra access_token & user.role trong localStorage
    alt Chưa đăng nhập hoặc role !== "admin"
        FE-->>U: Thông báo "Không có quyền Admin" & chuyển về ../index.html
    else Là Admin
        FE->>BE: Gửi Request kèm Authorization: Bearer <admin_token>
        BE->>BE: AuthMiddleware::requireAdmin() xác thực chữ ký JWT & role === "admin"
        alt Token giả mạo / User thường gọi trực tiếp API
            BE-->>FE: Trả về 403 Forbidden (JSON)
        else Hợp lệ
            BE->>DB: Thực thi thêm / sửa / xóa phim hoặc tập phim
            DB-->>BE: Kết quả thành công
            BE-->>FE: Trả về 200 / 201 JSON chuẩn
        end
    end
```

### 3.2. Luồng thêm tập phim thông minh (Dán link Google Drive → Tự tách ID & lấy thời lượng)

```mermaid
flowchart LR
    A[Admin mở Modal Tập phim của 'Đảo Hải Tặc'] --> B[Dán nguyên link Drive vào ô Link Video]
    B --> C[Bấm 'Lưu tập phim' -> POST /api/admin/episodes]
    C --> D[Backend Regex tự tách gdrive_id & backup_gdrive_id]
    D --> E[Backend gọi Google Drive API v3 lấy duration_seconds]
    E --> F[Lưu vào bảng episodes & trả JSON về Frontend]
    F --> G[Hiện ngay dòng tập mới kèm thời lượng 24:15 & nút Xem thử]
```

---

## 4. Thiết kế giao diện & Chức năng chi tiết

### 4.1. Bố cục trang quản trị (`admin/index.html`)

```text
+-------------------+-------------------------------------------------------------------+
|  🛡️ FILM ADMIN    |  Xin chào, admin   [ 🌐 Xem trang web ]  [ 🚪 Đăng xuất ]          |
+-------------------+-------------------------------------------------------------------+
|                   |  [🎬 Tổng phim: 104] [📺 Phim bộ: 44] [🎞️ Phim lẻ: 60] [👥 Thành viên] |
|  📊 Tổng quan     +-------------------------------------------------------------------+
|  🎬 Quản lý phim  |  Quản lý danh sách phim                       [ + Thêm phim mới ] |
|  🏷️ Thể loại/QG   |  [🔍 Tìm theo tên...] [Thể loại v] [Quốc gia v] [Loại phim v]     |
|  👥 Người dùng    |  ──────────────────────────────────────────────────────────────── |
|  💬 Bình luận     | Poster | Tên phim / Slug     | Thể loại  | Quốc gia | Loại | Thao tác
|  ───────────────  +-------------------------------------------------------------------+
|  🌐 Về trang chủ  | [ảnh]  | Đảo Hải Tặc         | Hoạt hình | Nhật Bản | Bộ   | [Tập][Sửa][Xóa]
|  🚪 Đăng xuất     | [ảnh]  | Biệt Đội Siêu Anh.. | Hành động | Mỹ       | Lẻ   | [Tập][Sửa][Xóa]
|                   +-------------------------------------------------------------------+
|                   |                       ( ‹ ) [ Trang [ 1 ] / 5 ] ( › )              |
+-------------------+-------------------------------------------------------------------+
```

### 4.2. Chi tiết 7 khối tính năng bắt buộc

1. **Khối bảo vệ quyền truy cập (`requireAdminAuth`):**
   * Kiểm tra `isLoggedIn()` và `getCurrentUser()?.role === 'admin'`.
   * Gọi thêm `GET /api/user/profile` khi vừa mở trang để xác nhận token còn hạn và `role === 'admin'` thật từ server (tránh sửa tay `localStorage`).
   * Nếu không phải Admin → hiện thông báo và chuyển về `../index.html` (hoặc `../login.html` nếu chưa đăng nhập).

2. **Khối Dashboard thống kê nhanh:**
   * Hiển thị 4 thẻ số liệu trực quan: **Tổng số phim**, **Số phim bộ**, **Số phim lẻ**, **Tổng lượt xem** (tính từ API `GET /api/movies`).

3. **Khối Quản lý Phim (CRUD Movies):**
   * **Bảng danh sách phim** có tìm kiếm (debounce 400ms), lọc theo Thể loại (`GET /api/categories`), Quốc gia (`GET /api/countries`), Loại phim (`single`/`series`) và phân trang dạng pill (`‹ Trang [1] / N ›`).
   * **Modal Thêm / Sửa Phim** gọi `POST /api/admin/movies` và `PUT /api/admin/movies/{id}` với đầy đủ trường dữ liệu thực tế:
     * `title` (Tên phim — bắt buộc)
     * `slug` (Tùy chọn — bỏ trống Backend tự tạo slug tiếng Việt)
     * `category_id` (Dropdown nạp từ `GET /api/categories`)
     * `country` (Dropdown / nhập tự do: Việt Nam, Hàn Quốc, Mỹ, Nhật Bản, Trung Quốc, Thái Lan, Anh, Pháp...)
     * `type` (`single` — Phim lẻ / `series` — Phim bộ)
     * `release_year` (Năm phát hành)
     * `poster_url` (**kèm khung xem trước ảnh dọc `2:3` ngay khi dán link**)
     * `backdrop_url` (**kèm khung xem trước ảnh ngang `16:9` cho Hero Slider ngay khi dán link**)
     * `description` (Mô tả phim)
   * **Xóa phim (`DELETE /api/admin/movies/{id}`):** Hiện hộp thoại xác nhận rõ ràng (*"Xóa phim sẽ xóa toàn bộ tập phim, bình luận và lịch sử liên quan"*) trước khi gọi API.

4. **Khối Modal Quản lý Tập phim (CRUD Episodes):**
   * Bấm nút **🎞️ Tập phim** trên bất kỳ dòng phim nào → gọi `GET /api/movies/{slug}` để nạp danh sách tập hiện tại của bộ phim đó.
   * **Bảng danh sách tập:** Hiển thị Số tập, Tên tập, `gdrive_id`, `backup_gdrive_id`, **Thời lượng (`MM:SS`)**, và 3 nút:
     * **▶ Xem thử:** Mở nhanh link `watch.html?slug=...&ep=...` trong tab mới để kiểm tra video phát có lỗi không.
     * **✏️ Sửa:** Đổ dữ liệu tập lên form để cập nhật (`PUT /api/admin/episodes/{id}`).
     * **🗑️ Xóa:** Xóa tập (`DELETE /api/admin/episodes/{id}`) và cập nhật bảng ngay không cần F5.
   * **Form Thêm / Sửa Tập phim:**
     * `episode_number` (tự gợi ý số tập tiếp theo, VD: phim đã có 2 tập thì tự điền sẵn `3`!).
     * `title` (tự gợi ý `Tập 3` hoặc `Full HD Vietsub` cho phim lẻ).
     * `gdrive_url_or_id`: Admin dán nguyên link chia sẻ Google Drive (VD: `https://drive.google.com/file/d/1_PTV7zND.../view?usp=sharing`) hoặc mã ID thuần.
     * `backup_gdrive_url_or_id`: Link Drive dự phòng (tùy chọn).
     * Khi bấm **Lưu tập phim**, Backend tự tách ID và tự lấy `duration_seconds` từ Google Drive API v3.

5. **Khối Quản lý Người dùng (User Management):**
   * **Bổ sung 3 API Backend trong `AdminController.php` & `index.php`:**
     * `GET /api/admin/users`: Lấy danh sách tài khoản (hỗ trợ `?search=` theo username/email, `?role=admin|user`, phân trang `?page=&limit=`), **tuyệt đối không trả `password_hash`**.
     * `PUT /api/admin/users/{id}/role`: Cập nhật vai trò (`admin` ↔ `user`). **Quy tắc an toàn:** Chặn Admin tự hạ quyền chính tài khoản đang đăng nhập (`400 Bad Request`).
     * `DELETE /api/admin/users/{id}`: Xóa tài khoản người dùng (tự cascade xóa bình luận, yêu thích, lịch sử). **Quy tắc an toàn:** Chặn Admin tự xóa chính mình (`400 Bad Request`).
   * **Giao diện tab `👥 Người dùng` trên Sidebar:**
     * Thanh tìm kiếm theo tên/email + lọc vai trò (`Tất cả / Admin / User`).
     * Bảng hiển thị: Avatar, Username, Email, Badge vai trò (`Admin` đỏ / `User` xám), Ngày tham gia, và cụm nút **Đổi quyền** / **Xóa** (tự ẩn hoặc vô hiệu hóa với dòng của chính Admin đang đăng nhập).

6. **Khối Quản lý Thể loại & Quốc gia (Categories & Countries):**
   * **Cập nhật Database (thêm bảng danh mục `countries`):**
     * Bảng `countries (id, name UNIQUE, slug UNIQUE)` lưu danh mục quốc gia chuẩn (giữ nguyên cột `movies.country` để không phá vỡ dữ liệu & Frontend hiện tại).
   * **Bổ sung 6 API Backend trong `AdminController.php` & `index.php`:**
     * **Thể loại:** `POST /api/admin/categories` (tự sinh `slug` tiếng Việt), `PUT /api/admin/categories/{id}`, `DELETE /api/admin/categories/{id}` *(chặn xóa `409` nếu đang có phim thuộc thể loại đó)*.
     * **Quốc gia:** `POST /api/admin/countries`, `PUT /api/admin/countries/{id}` *(tự đồng bộ `UPDATE movies SET country = :new_name WHERE country = :old_name`)*, `DELETE /api/admin/countries/{id}` *(chặn xóa `409` nếu đang có phim thuộc quốc gia đó)*.
   * **Giao diện mục `🏷️ Thể loại & Quốc gia` trên Sidebar:**
     * Gồm 2 tab con: **Thể loại** và **Quốc gia**.
     * Mỗi bảng hiển thị Tên, Slug, nút **Sửa** / **Xóa** kèm form thêm/sửa nhanh ngay phía trên; sau khi thêm/sửa/xóa tự động làm mới luôn dropdown Thể loại & Quốc gia trong Modal Phim.

7. **Khối Kiểm duyệt Bình luận (Comment Moderation):**
   * **Bổ sung 2 API Backend trong `AdminController.php` & `index.php`:**
     * `GET /api/admin/comments`: Lấy danh sách bình luận mới nhất trên toàn hệ thống (JOIN `users` & `movies` để lấy `username`, `avatar_url`, `movie_title`, `movie_slug`), hỗ trợ `?search=` (theo nội dung, tên phim hoặc username) và phân trang `?page=&limit=`.
     * `DELETE /api/admin/comments/{id}`: Xóa bình luận spam/vi phạm.
   * **Giao diện mục `💬 Bình luận` trên Sidebar:**
     * Ô tìm kiếm bình luận + bảng hiển thị: Người bình luận (Avatar + Username), Bộ phim (bấm mở nhanh `watch.html?slug=...`), Nội dung bình luận, Thời gian và nút **🗑️ Xóa** có xác nhận.

---

## 5. Bộ 6 Prompt giao việc chuẩn cho AI Antigravity (Ngày 7)

Mở dự án `film_online` trong **AI Antigravity** và chạy lần lượt 6 Prompt sau:

### 📌 Prompt 5.1: Dựng khung Admin Panel, Kiểm tra quyền Admin & Dashboard
> *"Hãy đọc `docs/api-spec.md` và `docs/giai_doan_5_xay_dung_admin_panel.md`.
> Bước 1 của Giai đoạn 5: Hãy tạo bộ khung cho `/frontend/admin/` tái sử dụng `../assets/css/style.css` và `../assets/js/api.js`:
> 1. `frontend/admin/assets/css/admin.css`: Giao diện Dark Mode quản trị gồm Sidebar trái (responsive thành Offcanvas/Menu trên điện thoại), Topbar, 4 thẻ Dashboard thống kê, bảng danh sách phim dark-table và Modal dark-mode.
> 2. `frontend/admin/index.html` & `frontend/admin/assets/js/admin.js`:
>    - Hàm kiểm tra quyền Admin (kiểm tra token + gọi `GET /api/user/profile` xác nhận `role === 'admin'`, nếu không phải thì đẩy về `../index.html`).
>    - Hiển thị 4 thẻ thống kê (Tổng phim, Phim bộ, Phim lẻ, Tổng lượt xem) và bảng danh sách phim có tìm kiếm debounce 400ms, lọc Thể loại/Quốc gia/Loại phim và phân trang dạng pill."*

### 📌 Prompt 5.2: Hoàn thiện CRUD Phim (Thêm / Sửa / Xóa + Preview ảnh)
> *"Bước 2 của Giai đoạn 5: Hãy bổ sung vào `frontend/admin/index.html` và `frontend/admin/assets/js/admin.js` chức năng CRUD Phim đầy đủ:
> 1. Modal Thêm / Sửa Phim gọi `POST /api/admin/movies` và `PUT /api/admin/movies/{id}` với đầy đủ trường: `title`, `slug` (tùy chọn), `category_id`, `country`, `type`, `release_year`, `poster_url` (có ảnh preview 2:3), `backdrop_url` (có ảnh preview 16:9), `description`.
> 2. Nút Sửa trên mỗi dòng phim tự đổ dữ liệu hiện tại vào Modal.
> 3. Nút Xóa gọi `DELETE /api/admin/movies/{id}` có xác nhận trước khi xóa và cập nhật lại bảng + số liệu thống kê ngay lập tức."*

### 📌 Prompt 5.3: Hoàn thiện Modal Quản lý Tập phim (CRUD Episodes + Tự tách Link Drive)
> *"Bước 3 của Giai đoạn 5: Hãy bổ sung vào `frontend/admin/index.html` và `frontend/admin/assets/js/admin.js` Modal Quản lý Tập phim cho từng bộ phim:
> 1. Khi bấm nút 'Tập phim' ở một dòng phim, gọi `GET /api/movies/{slug}` để hiển thị danh sách tập (Số tập, Tên tập, `gdrive_id`, thời lượng `duration_seconds` dạng `MM:SS`, nút Xem thử, Sửa, Xóa).
> 2. Form Thêm / Sửa tập phim (gọi `POST /api/admin/episodes` và `PUT /api/admin/episodes/{id}`) cho phép dán trực tiếp link Google Drive đầy đủ (`gdrive_url_or_id`, `backup_gdrive_url_or_id`), tự gợi ý số tập tiếp theo, hiển thị trạng thái đang lấy thời lượng từ Google Drive API v3 khi lưu.
> 3. Nút Xóa tập gọi `DELETE /api/admin/episodes/{id}` có xác nhận và cập nhật ngay danh sách tập trong Modal."*

### 📌 Prompt 5.4: Bổ sung API & Giao diện Quản lý Người dùng (User Management)
> *"Bước 4 của Giai đoạn 5: Dựa theo `docs/api-spec.md` và `docs/giai_doan_5_xay_dung_admin_panel.md`, hãy hoàn thiện khối Quản lý Người dùng:
> 1. Backend (`AdminController.php` & `index.php`): Code 3 API có gắn `AuthMiddleware::requireAdmin()`:
>    - `GET /api/admin/users` (hỗ trợ `?search=`, `?role=`, phân trang; không trả `password_hash`).
>    - `PUT /api/admin/users/{id}/role` (đổi quyền `admin`/`user`, chặn Admin tự hạ quyền chính mình).
>    - `DELETE /api/admin/users/{id}` (xóa user, chặn Admin tự xóa chính mình).
> 2. Frontend (`frontend/admin/index.html` & `admin.js`): Thêm mục **👥 Người dùng** trên Sidebar, hiển thị thẻ tổng thành viên trên Dashboard, bảng quản lý người dùng (Avatar, Username, Email, Badge vai trò, Ngày tạo, nút Đổi quyền & Xóa, vô hiệu hóa thao tác với chính tài khoản đang đăng nhập)."*

### 📌 Prompt 5.5: Bổ sung Quản lý Thể loại & Quốc gia (Categories & Countries)
> *"Bước 5 của Giai đoạn 5: Dựa theo `docs/api-spec.md` và `docs/giai_doan_5_xay_dung_admin_panel.md`, hãy hoàn thiện khối Quản lý Thể loại & Quốc gia:
> 1. Database & Backend: Thêm bảng `countries (id, name, slug)` vào `backend/database.sql` (kèm lệnh SQL migration cho DB đang chạy); cập nhật `GET /api/countries` đọc từ bảng `countries` (fallback từ `movies` nếu chưa có bảng); code 6 API Admin có `AuthMiddleware::requireAdmin()` gồm `POST/PUT/DELETE /api/admin/categories` và `POST/PUT/DELETE /api/admin/countries` (chặn xóa nếu đang có phim liên kết; khi đổi tên quốc gia thì tự cập nhật đồng bộ `movies.country`).
> 2. Frontend (`frontend/admin/index.html` & `admin.js`): Thêm mục **🏷️ Thể loại & Quốc gia** trên Sidebar gồm 2 tab con (Thể loại / Quốc gia) với form thêm/sửa nhanh, nút xóa có xác nhận và tự đồng bộ lại dropdown lọc/thêm phim."*

### 📌 Prompt 5.6: Bổ sung Kiểm duyệt Bình luận (Comment Moderation)
> *"Bước 6 của Giai đoạn 5: Dựa theo `docs/api-spec.md` và `docs/giai_doan_5_xay_dung_admin_panel.md`, hãy hoàn thiện khối Kiểm duyệt Bình luận:
> 1. Backend (`AdminController.php` & `index.php`): Code 2 API có `AuthMiddleware::requireAdmin()`:
>    - `GET /api/admin/comments` (JOIN `users` & `movies`, hỗ trợ `?search=`, phân trang `?page=&limit=`, sắp xếp mới nhất lên đầu).
>    - `DELETE /api/admin/comments/{id}` (xóa bình luận spam/vi phạm).
> 2. Frontend (`frontend/admin/index.html` & `admin.js`): Thêm mục **💬 Bình luận** trên Sidebar với ô tìm kiếm, bảng hiển thị Người dùng, Bộ phim (link mở nhanh `watch.html`), Nội dung, Thời gian, phân trang pill và nút Xóa bình luận có xác nhận."*

---

## 6. Kịch bản kiểm thử thực tế (Admin Panel)

| STT | Kịch bản test | Thao tác thực hiện | Kết quả mong đợi |
| :--- | :--- | :--- | :--- |
| 1 | Chặn User thường | Đăng nhập bằng `user@gmail.com` → mở `/frontend/admin/index.html` | Hiện thông báo không có quyền Admin và tự đẩy về `../index.html` |
| 2 | Đăng nhập Admin | Đăng nhập `admin@gmail.com` / `123456` → bấm menu Avatar → **⚙️ Quản trị Admin** | Vào được Dashboard, thấy đủ 4 thẻ thống kê & bảng danh sách phim |
| 3 | Thêm phim mới | Bấm **+ Thêm phim mới**, nhập tên phim (bỏ trống slug), dán link Poster & Backdrop | Thấy ảnh preview ngay trong Modal, bấm Lưu → phim mới xuất hiện trên đầu bảng & ngoài Trang chủ |
| 4 | Sửa thông tin phim | Bấm **Sửa** 1 bộ phim, đổi quốc gia hoặc mô tả → Lưu | Cập nhật thành công ngay trên bảng không cần F5 |
| 5 | Thêm tập bằng link Drive | Bấm **Tập phim** → dán nguyên link `https://drive.google.com/file/d/.../view` → Lưu | Tự tách đúng `gdrive_id`, tự hiển thị thời lượng `MM:SS` và bấm **Xem thử** phát được video |
| 6 | Xóa tập & Xóa phim | Xóa tập vừa tạo, sau đó xóa phim test vừa tạo | Xóa sạch trong giao diện lẫn MySQL, không lỗi console |
| 7 | Quản lý người dùng | Mở tab **👥 Người dùng**, tìm kiếm `user@gmail.com`, thử đổi quyền & xóa tài khoản test | Đổi quyền/xóa thành công; nút đổi quyền/xóa trên chính dòng `admin@gmail.com` bị khóa để chống tự xóa |
| 8 | Quản lý Thể loại & Quốc gia | Thêm thể loại *Tài liệu* và quốc gia *Đức*, sửa tên rồi xóa; thử xóa thể loại *Hành động* đang có phim | Thêm/sửa/xóa mục rỗng thành công; mục đang có phim bị chặn xóa với thông báo rõ ràng (`409`) |
| 9 | Kiểm duyệt bình luận | Mở tab **💬 Bình luận**, tìm kiếm 1 bình luận và bấm **Xóa** | Bình luận biến mất ngay trên bảng quản trị lẫn trên trang `watch.html` tương ứng |

---

## 7. Checklist nghiệm thu cuối Giai đoạn 5

- [x] Người dùng chưa đăng nhập hoặc tài khoản `user` thường không thể vào `/frontend/admin/index.html`.
- [x] Tài khoản `admin@gmail.com` truy cập được từ menu thả xuống trên Navbar (`⚙️ Quản trị Admin`).
- [x] Thêm, sửa, xóa phim hoạt động đầy đủ (bao gồm `poster_url`, `backdrop_url`, `country`, tự sinh `slug`).
- [x] Thêm, sửa, xóa tập phim hoạt động mượt: dán link Google Drive tự tách `gdrive_id` và tự lấy `duration_seconds` từ Google Drive API v3.
- [x] Quản lý người dùng hoạt động đầy đủ: xem danh sách, tìm kiếm/lọc theo vai trò, đổi quyền `admin`/`user`, xóa tài khoản (có chặn tự hạ quyền/tự xóa chính mình).
- [x] Quản lý Thể loại & Quốc gia hoạt động đầy đủ (thêm/sửa/xóa, chặn xóa khi còn phim, đổi tên quốc gia tự đồng bộ bảng `movies` và hiển thị ngay trên menu Trang chủ).
- [x] Kiểm duyệt bình luận hoạt động đầy đủ: xem/tìm kiếm bình luận toàn trang và xóa bình luận spam/vi phạm thành công.
- [x] Phim mới thêm từ Admin hiển thị ngay ngoài Trang chủ (`index.html`), Hero Slider / Vùng Quốc gia và xem được trên `watch.html`.
- [x] Giao diện Admin hiển thị gọn đẹp ở chế độ Dark Mode trên cả máy tính lẫn màn hình nhỏ.
