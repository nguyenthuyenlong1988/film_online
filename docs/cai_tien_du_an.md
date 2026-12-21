# 🚀 Nhật ký Cải tiến Dự án (`film_online`)

Tài liệu này ghi nhận toàn bộ các cải tiến kỹ thuật và trải nghiệm người dùng (UX) được bổ sung trong quá trình phát triển từ Giai đoạn 1 đến hiện tại.

---

## 1. Giai đoạn 1 — Khởi tạo dự án & Kiểm tra môi trường
* **Tổ chức kiến trúc tách biệt rõ ràng:** Chia `/backend` theo từng vai trò (`config/`, `middleware/`, `controllers/`, `utils/`, `uploads/avatars/`) và `/frontend` theo tài nguyên (`assets/css/`, `assets/js/`, `assets/images/`).
* **Tối ưu cặp file kiểm tra môi trường:** `backend/test-api.php` hỗ trợ sẵn preflight `OPTIONS` và `JSON_UNESCAPED_UNICODE`; `frontend/test.html` có xử lý trạng thái tải và hiển thị lỗi rõ ràng.

---

## 2. Giai đoạn 2 — API Specification & Cơ sở dữ liệu
* **Hoàn thiện đầy đủ CRUD tập phim trong `docs/api-spec.md`:** Bổ sung thêm `PUT /api/admin/episodes/{id}` và `DELETE /api/admin/episodes/{id}` (bên cạnh `POST`) để Admin quản lý trọn vòng đời tập phim.
* **Ràng buộc dữ liệu chặt chẽ hơn trong `backend/database.sql`:**
  * Bổ sung `UNIQUE (movie_id, episode_number)` trên bảng `episodes` để tránh trùng số tập trong cùng một bộ phim.
  * Tạo hash mật khẩu `bcrypt ($2y$10$)` đã xác thực tương thích `password_verify()` cho tài khoản mẫu `admin@gmail.com` và `user@gmail.com`.
  * Tích hợp sẵn 3 mã `gdrive_id` thật vào dữ liệu mẫu để test phát video ngay.
  * Bổ sung cột `duration_seconds` vào bảng `episodes` để lưu tổng thời lượng thực tế của từng tập phim.
  * Bổ sung file `backend/seed_100_movies.sql` tạo nhanh 100 phim mẫu (8 thể loại, 184 tập phim phân bổ ngẫu nhiên 3 `gdrive_id` thật và ảnh `poster_url`/`backdrop_url` tồn tại 100% từ Picsum/Unsplash) phục vụ test phân trang, tìm kiếm và lọc thể loại.

---

## 3. Giai đoạn 3 — Backend API (PHP 8 thuần)
* **Router & Xử lý lỗi đồng nhất (`backend/index.php`, `backend/.htaccess`):**
  * Thêm Global Exception Handler để mọi lỗi hệ thống đều trả về JSON chuẩn `{status, message, data}` thay vì HTML lỗi PHP.
  * Tự động phân biệt lỗi `404 Not Found` và `405 Method Not Allowed`.
  * Thêm endpoint `GET /api/health` để kiểm tra nhanh kết nối MySQL và phiên bản PHP.
  * Cấu hình chuyển tiếp header `Authorization` trong `.htaccess` giúp `Bearer Token` hoạt động ổn định trên Apache/XAMPP.
* **Xác thực tùy chọn (`AuthMiddleware::optionalAuthenticate`):** Cho phép `GET /api/movies/{slug}` tự trả kèm `is_favorite` và `watch_progress` trong cùng 1 lần gọi API nếu người dùng đã đăng nhập.
* **Upload Avatar an toàn & gọn đĩa (`UserController.php`):**
  * Kiểm tra định dạng MIME thực của file ảnh bằng `finfo` (`image/jpeg`, `image/png`, `image/webp`) kết hợp giới hạn `2MB`.
  * Tự động xóa file avatar cũ trong `/backend/uploads/avatars/` khi người dùng tải lên ảnh mới.
  * Hỗ trợ song song cả upload file (`multipart/form-data`) lẫn cập nhật URL JSON.
* **Tiện ích thông minh cho Admin (`AdminController.php`):**
  * Tự động sinh `slug` tiếng Việt không dấu từ `title` nếu Admin bỏ trống trường `slug`.
  * Hàm `extractGdriveId()` nhận diện nhiều định dạng link Google Drive (`/file/d/{ID}/view`, `/preview`, `?id={ID}`) hoặc ID thuần cho cả nguồn chính lẫn nguồn dự phòng (`backup_gdrive_id`).

---

## 4. Giai đoạn 4 — Frontend Người dùng & Trải nghiệm xem phim
* **Trang chủ (`index.html`, `home.js`, `auth.js`, `style.css`, `PublicController.php`):**
  * **Triển khai hoàn chỉnh 100% Màn hình Trang chủ `SCR-01` theo tài liệu thiết kế `thiet_ke_man_hinh_trang_chu_SCR01.md`:**
    * **Database:** Bổ sung 7 cột cho `movies` (`original_title`, `status`, `language_type`, `imdb_rating`, `tmdb_rating`, `is_featured`, `updated_at`) và 4 bảng mới (`topics`, `movie_topics`, `actors`, `movie_actors`) kèm dữ liệu 21 chủ đề & 16 diễn viên.
    * **Backend API:** Bổ sung endpoint tổng hợp **`GET /api/home`** (gom toàn bộ 16 khối trang chủ trong 1 request duy nhất, tự kèm `continue_watching` và `is_favorited` khi có JWT), **`GET /api/search/suggest?q=`** (Live Search Phim + Diễn viên), **`GET /api/topics`** và mở rộng lọc `?language=`, `?topic=`, `?sort=updated_at` trên `GET /api/movies`.
    * **Frontend Desktop & Mobile:** Live Search Dropdown (`>= 2` ký tự, debounce `300ms`), Chuông thông báo Popover, Hero Slider 9 slide kèm điểm `TMDb` (Desktop `100vh` / Mobile Coverflow 3D + 3 pill `Đề xuất / Phim Bộ / Phim Lẻ`), khối **Bạn đang quan tâm gì?** (5 thẻ gradient + ô `+16 chủ đề` trên mobile), **Xem Tiếp** có nút `×` xóa nhanh, 3 kệ Quốc gia 2 cột `16:9`, **Bảng Cộng đồng (`BÌNH LUẬN MỚI` + 3 cột `Sôi Nổi Nhất / Yêu Thích Nhất / Thể Loại Hot`)**, **Phim Song Ngữ**, **Phim Mới Cập Nhật** (`Sắp chiếu` / `PĐ.`), **Top 10 Phim bộ / Phim lẻ hôm nay**, **Kệ Kinh Dị**, **Phim Bộ**, **Phim Điện Ảnh Mới Coóng**, **Mini-Spotlight Thế giới Anime (13 thumbnail chuyển tức thì)**, **Banner FYP `Bạn Chưa Biết Xem Gì Hôm Nay?`**, Footer hiển thị tổng kho phim và **Floating Bottom Dock 4 tab** cố định đáy trên di động.
  * **Hero Banner Slider điện ảnh toàn màn hình `100vh` (phong cách Tophim / Netflix):** Bổ sung cột `backdrop_url` (ảnh ngang 16:9 độ phân giải `w1280` từ TMDB) vào bảng `movies`, Slider chiếm trọn chiều cao màn hình đầu tiên với Navbar trong suốt không viền chân phủ trên (tự chuyển nền tối khi cuộn chuột xuống), hiển thị ảnh nền sắc nét kèm lớp phủ **chấm đen li ti (`3px × 3px`)**, cụm thông tin góc dưới bên trái (nút Play tròn phát sáng + Yêu thích/Chi tiết kính mờ) và thanh **thumbnail chọn slide ở góc dưới bên phải**; tự ẩn khi đang tìm kiếm hoặc lọc phim.
  * **Vùng Top 10 Phim bộ & Top 10 Phim lẻ xem nhiều nhất (`index.html`, `home.js`, `style.css`, `PublicController.php`):** Bổ sung tham số `?sort=views` trên `GET /api/movies`, hiển thị 2 thanh trượt Top 10 với poster mép trên vát nghiêng xen kẽ trái/phải, số thứ hạng vàng in nghiêng nổi bật (`1`–`10`) và nút mũi tên lướt ngang khi hover.
  * **Bố cục vùng phim dạng Slide ngang & Trang xem toàn bộ 8 cột (phong cách Tophim / Rophim):** Bên dưới Hero Slider là khu vực **Xem Tiếp** (tối đa 12 phim, ẩn chữ `Tập` với phim lẻ) và các vùng phim chia 2 cột (*Phim Hàn Quốc mới*, *Phim Trung Quốc mới*, *Phim Âu Mỹ mới*, *Phim Nhật Bản mới*, *Phim Việt Nam mới*, *Phim Bộ mới*, *Phim Lẻ mới*) dạng thẻ ngang `16:9` (tối đa 7 phim/vùng), có nút mũi tên trái/phải hiện khi hover và link **Xem toàn bộ ›** mở giao diện lưới poster 8 cột tối giản kèm nút mở rộng **Bộ lọc** và phân trang dạng pill (`‹ Trang [1] / N ›`).
  * **Đồng bộ Badge & Thanh tìm kiếm nổi bật (`auth.js`, `home.js`, `style.css`):** Tách đồng bộ thành cặp **2 Badge (`FHD` nền tối + `Phim bộ` xanh lá / `Phim lẻ` vàng)** cho mọi vùng phim (bỏ badge năm ở góc trên ảnh); đặt khung **Tìm kiếm kính tối nổi bật** có icon kính lúp ngay cạnh logo **FILM ONLINE** (bỏ mục Trang chủ thừa).
  * **Menu điều hướng mở rộng & Lọc theo Quốc gia (`auth.js`, `home.js`, `PublicController.php`):** Bổ sung cột `country` vào bảng `movies`, thêm endpoint `GET /api/countries` và tham số lọc `?country=` trên `GET /api/movies`; bổ sung các mục **Phim lẻ**, **Phim bộ** và dropdown **Quốc gia** ngay trên thanh Navbar bên cạnh **Thể loại**, đồng thời hiển thị quốc gia phim trên trang `watch.html`.
  * Tìm kiếm phim bằng kỹ thuật **Debounce 400ms** giúp giảm tải request và không bị giật giao diện.
  * Kết hợp lọc theo **Thể loại**, **Loại phim (Phim lẻ / Phim bộ)** và tự động đồng bộ tham số lên URL (`history.replaceState`).
* **Trang xem phim (`watch.html`, `watch.js`):**
  * **Tối ưu trình phát Google Drive trên di động:** Cho khung phát tràn mép 100% chiều ngang kèm `min-height: 300px` trên điện thoại (`< 768px`) để không bị cắt mất thanh nút điều khiển nổi (âm lượng, cài đặt độ phân giải/tốc độ, fullscreen) của Google Drive; bổ sung thêm nút **⛶ Toàn màn hình** (tự xoay ngang `landscape` khi hỗ trợ) và nút **↗ Mở trên Drive** dự phòng cho iOS/Android.
  * **Tự động ẩn Danh sách tập với Phim lẻ:** Khi `movie.type === 'single'`, khung Danh sách tập phim tự ẩn để giao diện gọn gàng hơn.
  * **Nút đổi server dự phòng:** Tự động hiển thị khi tập phim có `backup_gdrive_id` để người dùng chuyển nguồn nhanh nếu link chính bị giới hạn lượt xem.
  * **Tự động lưu lịch sử ngay khi mở phim:** Khi người dùng đã đăng nhập mở `watch.html`, hệ thống tự động gọi `POST /api/user/history` ghi nhận phim và tập đang mở (đồng thời giữ nguyên mốc thời gian đã lưu trước đó, không ghi đè về `0`).
  * **Tự động lấy tổng thời lượng video qua Google Drive API v3 (`backend/utils/GoogleDriveHelper.php`):**
    * Tự động gọi Drive API v3 (`fields=videoMediaMetadata`) lấy chính xác `durationMillis` → quy đổi sang `duration_seconds` và lưu cache vào bảng `episodes` (cả khi Admin thêm/sửa tập phim lẫn tự động bù cho các tập cũ khi mở xem lần đầu).
    * Rút gọn thanh lưu tiến độ trên `watch.html` chỉ còn **1 ô duy nhất** (*Mốc đang xem*), kèm nhãn rõ ràng và hiển thị tự động `⏱ Tổng thời lượng tập: MM:SS`.
* **Trang hồ sơ cá nhân (`profile.html`, `profile.js`, `UserController.php`):**
  * Bổ sung API `PUT /api/user/profile` cho phép người dùng tự chỉnh sửa **Tên đăng nhập** & **Email** (kiểm tra trùng `409`, đồng bộ ngay lên Navbar) và tự động ẩn trường **Vai trò** đối với tài khoản `user` thường.
  * Hỗ trợ điều hướng trực tiếp vào từng tab qua URL hash (`#info`, `#password`, `#favorites`, `#history`) từ menu thả xuống trên Navbar.
  * Xem trước ảnh đại diện (Image Preview) ngay trên trình duyệt trước khi upload và cập nhật Avatar trên Header ngay lập tức không cần tải lại trang.
  * Đồng bộ layout 2 tab **Phim yêu thích (`#favorites`)** và **Lịch sử đã xem (`#history`)** theo chuẩn lưới poster 8 cột tối giản (24 phim/trang), cặp Badge `FHD` + `Phim bộ`/`Phim lẻ`, nút xóa `×` gọn ở góc ảnh và phân trang dạng pill (`‹ Trang [1] / N ›`) thống nhất với trang danh mục.
* **Tối ưu Responsive đa thiết bị (`index.html`, `home.js`, `style.css`, `auth.js`):**
  * **Hero Slider Coverflow 3D riêng cho di động (`< 768px`, phong cách Tophim):** Tách riêng `#heroMobileSlider` (`d-block d-md-none`) dùng hiệu ứng Coverflow 3D hiển thị poster dọc `2:3` ở giữa và 2 poster kế cận hai bên trên nền ảnh mờ đồng bộ, hỗ trợ vuốt ngang cảm ứng (touch swipe), chạm thẻ hai bên để trượt, cụm nút pill `▶ Xem phim` + `ⓘ Thông tin` căn giữa và thanh chấm chỉ báo vàng; giữ nguyên 100% Hero Slider `100vh` trên máy tính (`>= 768px`).
  * **Sửa cuộn ngang thanh phim & điều hướng mobile:** Khắc phục lỗi không vuốt ngang được các vùng phim Quốc gia/Loại phim trên di động (`.shelf-split` đặt `align-items: stretch` và `.shelf-slider-box` rộng `100%`), thêm nền tối kính mờ cho menu hamburger, chuyển menu Avatar xổ gọn bên trong panel mobile (`dropdown-menu-lg-end` + `position: static`) và sắp xếp 4 tab `profile.html` thành **lưới 2×2**.

---

## 5. Giai đoạn 5 — Giao diện Quản trị (Admin Panel)
* **Hệ thống Admin Panel hoàn chỉnh (`/frontend/admin/`, `AdminController.php`, `backend/index.php`):**
  * **Bảo mật 2 lớp:** Kiểm tra `access_token` và xác nhận `role === 'admin'` qua `GET /api/user/profile` ở Frontend kết hợp `AuthMiddleware::requireAdmin()` ở Backend.
  * **Dashboard & CRUD Phim:** 4 thẻ thống kê nhanh (Tổng phim, Phim bộ, Phim lẻ, Thành viên), lọc đa tiêu chí (Thể loại, Quốc gia, Loại phim, **Trạng thái**, **Ngôn ngữ**, **★ Hero**), nút **★ ghim Hero Slider 1 chạm** ngay trên bảng, Modal Thêm/Sửa phim hỗ trợ đầy đủ trường Trang chủ `SCR-01` (`original_title`, `status`, `language_type`, `imdb_rating`, `tmdb_rating`, `is_featured`, gắn nhiều **Chủ đề** & **Diễn viên**), **Pulldown tích hợp tìm kiếm không dấu** cho Thể loại & Quốc gia kèm **xem trước trực tiếp ảnh Poster (`2:3`) và Backdrop (`16:9`)** (tự động chuyển đổi link chia sẻ ảnh Google Drive sang `drive.google.com/thumbnail?id=...`), xóa phim có hộp thoại cảnh báo cascade.
  * **Quản lý Chủ đề (`ADM-02` — `/api/admin/topics`) & Diễn viên (`ADM-03` — `/api/admin/actors`):** Bổ sung 2 màn hình quản trị mới trên Sidebar Admin — CRUD Chủ đề kèm bảng chọn nhanh 7 màu gradient chuẩn Tophim & **xem trước trực tiếp thẻ bo góc chéo** cho khối `Bạn đang quan tâm gì?`; CRUD Diễn viên kèm tìm kiếm nhanh và hỗ trợ link ảnh đại diện Google Drive phục vụ Live Search.
  * **Modal CRUD Tập phim thông minh:** Tự gợi ý số tập tiếp theo, dán nguyên link Google Drive tự tách `gdrive_id`/`backup_gdrive_id`, tự lấy `duration_seconds` qua Google Drive API v3 và nút **▶ Thử** mở ngay `watch.html` ở tab mới.
  * **Quản lý Người dùng (`GET/PUT/DELETE /api/admin/users`):** Tìm kiếm/lọc theo vai trò, nâng/hạ quyền `admin` ↔ `user`, xóa tài khoản (có khóa chống tự đổi quyền/tự xóa chính mình).
  * **Quản lý Thể loại & Quốc gia (`categories` & bảng danh mục mới `countries`):** CRUD đầy đủ kèm đếm số phim liên kết (`movie_count`), chặn xóa `409` khi còn phim và tự đồng bộ `movies.country` trong transaction khi đổi tên quốc gia.
  * **Kiểm duyệt Bình luận (`GET/DELETE /api/admin/comments`):** Xem, tìm kiếm bình luận toàn hệ thống kèm link mở nhanh bộ phim và xóa bình luận spam/vi phạm.

---

## 6. Giai đoạn 6 — Bảo mật & Chuẩn bị Production
* **Gia cố bảo mật trước khi Deploy:**
  * Tạo `.gitignore` chặn đẩy `backend/config/google.php`, `.env` và ảnh upload người dùng lên Git công khai; bổ sung file mẫu `backend/config/google.example.php` và `backend/uploads/avatars/.gitkeep`.
  * Tạo `backend/uploads/.htaccess` chặn thực thi mọi file `.php`/script bên trong thư mục upload (chống lỗ hổng webshell).
  * Cập nhật `backend/index.php` hỗ trợ `APP_ENV=production` (tắt `display_errors`, ẩn chi tiết lỗi SQL khỏi JSON trả về và ghi log nội bộ qua `error_log()`) và dọn 2 file test Ngày 1 (`backend/test-api.php`, `frontend/test.html`).
  * Tự động hóa cấu hình Dev/Production: `database.php` và `cors.php` hỗ trợ đọc biến môi trường (`DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASS`, `CORS_ALLOWED_ORIGIN` hỗ trợ nhiều tên miền) kèm fallback local XAMPP; gom duy nhất `BACKEND_ORIGIN` & `API_BASE_URL` về `frontend/js/config.js` dùng `window.location.origin` (không ghi cứng `http://` hay `localhost`), tự tương thích HTTP trên XAMPP/LAN và HTTPS trên Hosting.
