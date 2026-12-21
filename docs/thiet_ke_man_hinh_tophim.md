# 📐 Tài Liệu Thiết Kế Danh Sách Màn Hình — Website `tophim.rest`

* **Nguồn khảo sát thực tế:** `https://tophim.rest/` (cả chế độ Khách chưa đăng nhập và Thành viên đã đăng nhập)
* **Ngày khảo sát:** `21/12/2026`
* **Mục đích:** Đặc tả kiến trúc thông tin, sơ đồ điều hướng (Sitemap) và danh sách đầy đủ toàn bộ các màn hình, bố cục (layout), thành phần giao diện (UI components) và tương tác chính của hệ thống `TOPHIM - Tô Phim`.

---

## 1. Sơ Đồ Kiến Trúc Điều Hướng (Sitemap)

```mermaid
flowchart TD
    HOME["SCR-01: Trang chủ (/)"]

    HOME --> CAT["Nhóm Danh mục & Tìm kiếm"]
    CAT --> C1["SCR-02: Danh mục Phim (/phim-le, /phim-bo, /tv-shows, /the-loai, /quoc-gia)"]
    CAT --> C2["SCR-03: Tìm kiếm & Live Dropdown (/filter?search=...)"]
    CAT --> C3["SCR-06: Chủ đề phim (/chu-de)"]
    CAT --> C4["SCR-07: Gợi ý theo tâm trạng (/goi-y)"]
    CAT --> C5["SCR-08: Diễn viên (/dien-vien & /dien-vien/:slug)"]
    CAT --> C6["SCR-09: Lịch chiếu (/lich-chieu)"]

    C1 --> DET["SCR-04: Chi tiết phim (/phim/:slug)"]
    C2 --> DET
    HOME --> DET
    DET --> WATCH["SCR-05: Trình phát xem phim (/phim/:slug/:ep)"]

    HOME --> COMM["Nhóm Cộng đồng & Tiện ích"]
    COMM --> CM1["SCR-10: Bài viết & Review (/bai-viet)"]
    COMM --> CM2["SCR-11: Xem Chung (/xem-chung)"]
    COMM --> CM3["SCR-12: Yêu cầu phim (/yeu-cau)"]
    COMM --> CM4["SCR-13: Góp ý & Báo lỗi (/gop-y) [Member]"]
    COMM --> CM5["SCR-14: Lấy OTP TNVN (/lay-otp-tnvn)"]
    COMM --> CM6["SCR-15: Trang thông tin & Chính sách (/hoi-dap, /gioi-thieu, /lien-he, /donate...)"]

    HOME --> AUTH["Nhóm Xác thực (/auth/*)"]
    AUTH --> A1["SCR-16: Đăng nhập (/auth/login)"]
    AUTH --> A2["SCR-17: Đăng ký (/auth/register)"]
    AUTH --> A3["SCR-18: Quên mật khẩu (/auth/forgot-password)"]

    HOME --> LIB["SCR-19: Thư viện cá nhân (/thu-vien) [Member]"]
    HOME --> PROF["Nhóm Quản lý tài khoản (/auth/profile/*) [Member]"]
    PROF --> P1["SCR-20..30: Tài khoản, Tùy chỉnh, Gift Code, Thẻ cào XC, Túi đồ, Smart TV, Thông báo, Thống kê, Bài viết, Nhật ký, Bảo mật 2FA"]
```

---

## 2. Thành Phần Giao Diện Dùng Chung (Global Chrome)

### 2.1. Thanh Điều Hướng Desktop (`>= 1401px`)
* **Bên trái:**
  * Logo `TOPHIM` (trỏ về `/`).
  * Ô tìm kiếm bo tròn (`Tìm kiếm phim, diễn viên`) có **Live Search Dropdown** khi nhập từ `2` ký tự trở lên (chia 2 nhóm `PHIM` và `DIỄN VIÊN`).
* **Ở giữa:**
  * `Phim Lẻ` (`/phim-le`), `Phim Bộ` (`/phim-bo`), `TV Shows` (`/tv-shows`).
  * Dropdown **`Thể Loại ▾`** (`21` thể loại: Hành Động, Tình Cảm, Hài Hước, Cổ Trang, Tâm Lý, Hình Sự, Chiến Tranh, Thể Thao, Võ Thuật, Viễn Tưởng, Phiêu Lưu, Khoa Học, Tài Liệu, Kinh Dị, Chính Kịch, Bí Ẩn, Hoạt Hình, Gia Đình, Âm Nhạc, Học Đường, Lãng Mạn).
  * Dropdown **`Quốc Gia ▾`** (`23` quốc gia: Trung Quốc, Hàn Quốc, Nhật Bản, Thái Lan, Âu Mỹ, Đài Loan, Hồng Kông, Ấn Độ, Anh, Pháp, Canada, Việt Nam, Nga, Philippines, Úc, Đức, Tây Ban Nha, Ý, Thổ Nhĩ Kỳ, Indonesia, Malaysia, Brazil, Hà Lan).
  * Dropdown **`Thêm ▾`** (`7` mục): `Bài Viết`, `Xem Chung`, `Diễn viên`, `Lịch chiếu`, `Yêu cầu phim`, `Góp ý / Báo lỗi`, `Lấy OTP Thanh Niên` *(badge `Mới`)*.
* **Bên phải:**
  * **Chưa đăng nhập:** Nút pill `Thành viên` (`/auth/login`).
  * **Đã đăng nhập:**
    * Biểu tượng **Chuông Thông báo** (mở popover xem nhanh thông báo mới + link `Xem tất cả thông báo`).
    * Nút **Avatar + Khung + Tên hiển thị** mở Dropdown tài khoản:
      * Thẻ tóm tắt: Avatar, Tên, huy hiệu hạng (`FREE MEMBER`), ví xu (`SỐ DƯ VÍ: ... XC`).
      * 7 lối tắt: `Tùy chỉnh trang`, `Đăng nhập TV`, `Yêu thích`, `Danh sách`, `Xem tiếp`, `Thông báo`, `Tài khoản` + nút `Đăng xuất`.

### 2.2. Điều Hướng Di Động (`390×844`)
* **Header trên:** Nút menu Hamburger, Chuông thông báo, Kính lúp tìm kiếm.
* **Thanh pill lọc nhanh (Trang chủ):** `Đề xuất`, `Phim Bộ`, `Phim Lẻ`.
* **Hero Slider Mobile:** Dạng Coverflow poster dọc 3D có 2 nút `Xem phim` và `Thông tin`.
* **Bottom Floating Tab Bar (cố định đáy):** `Trang chủ`, `Khám Phá`, `Thư Viện`, `Tài Khoản`.

### 2.3. Footer & Overlays Toàn Cục
* **Welcome Modal:** Popup chào mừng khi truy cập trang chủ lần đầu (có nút đóng).
* **Sticky Bottom Ad Bar:** Thanh quảng cáo nổi cố định dưới cùng (3 slot banner + nút `Ẩn QC ×`).
* **Footer:** Khẩu hiệu chủ quyền, bộ đếm tổng kho phim (`Tổng số phim: 31.336`), nhóm link tiện ích (`Hỏi-Đáp`, `Chính sách bảo mật`, `Điều khoản sử dụng`, `Giới thiệu`, `Liên hệ`, `Donate`, `Lấy OTP TNVN`), mô tả hệ thống và bản quyền `© 2026 TOPHIM - Tô Phim`.

---

## 3. Bảng Tổng Hợp Danh Mục Màn Hình (30 Nhóm Màn Hình)

| Mã | Tên màn hình | Đường dẫn (URL) | Phân quyền | Nhóm chức năng |
| :--- | :--- | :--- | :---: | :--- |
| `SCR-01` | Trang chủ | `/` | Public + Member | Khám phá |
| `SCR-02` | Danh mục phim & Bộ lọc | `/phim-le`, `/phim-bo`, `/tv-shows`, `/the-loai/:slug`, `/quoc-gia/:slug` | Public | Khám phá |
| `SCR-03` | Kết quả tìm kiếm & Live Search | `/filter?search=:q` | Public | Khám phá |
| `SCR-04` | Chi tiết phim | `/phim/:slug` | Public | Xem phim |
| `SCR-05` | Trình phát xem phim (Player) | `/phim/:slug/:episode-slug` | Public | Xem phim |
| `SCR-06` | Danh sách Chủ đề phim | `/chu-de` | Public | Khám phá |
| `SCR-07` | Gợi ý phim theo tâm trạng | `/goi-y` | Public | Khám phá |
| `SCR-08` | Danh bạ & Chi tiết Diễn viên | `/dien-vien`, `/dien-vien/:slug` | Public | Khám phá |
| `SCR-09` | Lịch chiếu phim | `/lich-chieu` | Public | Khám phá |
| `SCR-10` | Bài viết & Review phim | `/bai-viet` | Public | Cộng đồng |
| `SCR-11` | Xem Chung (Watch Party) | `/xem-chung` | Public + Member | Cộng đồng |
| `SCR-12` | Yêu cầu phim | `/yeu-cau` | Public (Xem) / Member (Gửi) | Cộng đồng |
| `SCR-13` | Góp ý & Báo lỗi hệ thống | `/gop-y` | Member | Hỗ trợ |
| `SCR-14` | Lấy mã OTP App TNVN | `/lay-otp-tnvn` | Public | Tiện ích |
| `SCR-15` | Hỏi-Đáp, Giới thiệu, Liên hệ, Donate, Pháp lý | `/hoi-dap`, `/gioi-thieu`, `/lien-he`, `/donate`, `/chinh-sach-bao-mat`, `/dieu-khoan-su-dung` | Public | Thông tin |
| `SCR-16` | Đăng nhập | `/auth/login` | Guest | Xác thực |
| `SCR-17` | Đăng ký tài khoản | `/auth/register` | Guest | Xác thực |
| `SCR-18` | Quên mật khẩu | `/auth/forgot-password` | Guest | Xác thực |
| `SCR-19` | Thư viện cá nhân (5 Tab) | `/thu-vien`, `/yeu-thich`, `/xem-sau` | Member | Thư viện |
| `SCR-20` | Thông tin tài khoản & Đổi mật khẩu | `/auth/profile/info` | Member | Hồ sơ |
| `SCR-21` | Tùy chỉnh trang (Emoji & Khung Avatar) | `/auth/profile/tuy-chinh-trang` | Member | Cá nhân hóa |
| `SCR-22` | Nhập Gift Code | `/auth/profile/giftcode` | Member | Khuyến mãi |
| `SCR-23` | Thẻ cào bí ẩn (XC Coin) | `/auth/profile/scratchcard` | Member | Gamification |
| `SCR-24` | Túi đồ của tôi (Inventory) | `/auth/profile/inventory` | Member | Gamification |
| `SCR-25` | Đăng nhập Smart TV | `/auth/profile/tv_sync` | Member | Thiết bị |
| `SCR-26` | Trung tâm Thông báo | `/auth/profile/notifications` | Member | Thông báo |
| `SCR-27` | Thống kê giờ xem | `/auth/profile/stats` | Member | Thống kê |
| `SCR-28` | Quản lý bài viết & Trình soạn thảo | `/auth/profile/articles` | Member | Cộng đồng |
| `SCR-29` | Nhật ký hoạt động (Activity Logs) | `/auth/profile/logs` | Member | Bảo mật |
| `SCR-30` | Bảo mật 2FA & Liên kết Telegram Bot | `/auth/profile/security` | Member | Bảo mật |

---

## 4. Đặc Tả Chi Tiết Từng Màn Hình

### Nhóm A — Khám Phá, Danh Mục & Xem Phim (Công Khai)

#### `SCR-01`: Trang chủ (`/`)
* **Mục đích:** Cổng khám phá nội dung chính gồm phim nổi bật, chủ đề, bảng xếp hạng Top 10, kệ phim theo khu vực/ngôn ngữ và khu vực Xem tiếp (khi đã đăng nhập).
* **Bố cục từ trên xuống:**
  1. **Hero Banner Slider:** Ảnh nền tràn màn hình, badge chất lượng/năm/trạng thái/điểm TMDb (`FHD`, `2026`, `Hoàn thành`, `TMDb 7.5`), mô tả ngắn, nút `Xem phim` / `Thông tin` và thanh thumbnail chuyển slide.
  2. **`Bạn đang quan tâm gì?`:** Dãy thẻ màu nổi bật dẫn đến các bộ sưu tập chủ đề (`K-Drama Hàn Quốc`, `Phim Hàn Chữa Lành`, `Cổ Trang Trung Quốc`, `Thanh Xuân Vườn Trường`, `Anime Mới`...).
  3. **`Xem Tiếp` *(chỉ hiện khi đã đăng nhập)*:** Thanh trượt ngang có nút cuộn trái/phải; mỗi thẻ hiển thị poster, tiến độ xem (`Tập 01 • 13m / 1h 15m`), tên tiếng Việt/tiếng Anh, link tiếp tục kèm `?t=<giây>` và nút `Xóa khỏi danh sách`.
  4. **Kệ phim theo khu vực:** `Phim Hàn Quốc mới`, `Phim Trung Quốc mới`, `Phim Âu Mỹ mới`.
  5. **Bảng cộng đồng (`Bình Luận Mới`):** Widget nhiều cột hiển thị `Sôi Nổi Nhất`, `Yêu Thích Nhất`, `Thể Loại Hot` và luồng bình luận gần đây.
  6. **Các kệ tuyển chọn & BXH:** `Phim Song Ngữ`, `Phim Mới Cập Nhật`, `Top 10 phim bộ hôm nay` (đánh số `1`–`10`), **Banner Spotlight nổi bật**, `Phim Bộ`, `Phim Điện Ảnh Mới Coóng`, `Top 10 phim lẻ hôm nay`, `Thế giới Anime`.
  7. **Khối CTA gợi ý:** `Bạn Chưa Biết Xem Gì Hôm Nay?` dẫn sang `/goi-y`.

#### `SCR-02`: Danh mục phim & Bộ lọc (`/phim-le`, `/phim-bo`, `/tv-shows`, `/the-loai/:slug`, `/quoc-gia/:slug`)
* **Mục đích:** Duyệt toàn bộ kho phim theo danh mục kết hợp bộ lọc đa tiêu chí và phân trang.
* **Thành phần chính:**
  * Tiêu đề `<h1>` + nút bật/tắt `Bộ lọc`.
  * **Khung bộ lọc mở rộng:**
    * `Quốc gia` (`Tất cả` + 23 quốc gia)
    * `Thể loại` (`Tất cả` + 21 thể loại)
    * `Ngôn ngữ` (`Tất cả`, `Phụ đề`, `Thuyết minh`, `Lồng tiếng`)
    * `Năm sản xuất` (`Tất cả`, `2026`–`2020` + ô nhập năm tùy chọn)
    * `Sắp xếp` (`Mới nhất`, `Mới cập nhật`)
    * Nút `Lọc kết quả` và `Đóng`.
  * **Lưới poster phim:** Poster dọc, badge ngôn ngữ/tập (`Sắp chiếu`, `PĐ. 1`, `TM. 10`, `Song Ngữ`), điểm sao (`★ 8.2`), tên tiếng Việt và tên gốc.
  * **Thanh phân trang:** Nút Trước / Sau + ô `<input type="number">` nhập trực tiếp số trang (`Trang [ 1 ] / N`).

#### `SCR-03`: Tìm kiếm & Live Search (`/filter?search=:query`)
* **Mục đích:** Gợi ý tức thời ngay khi gõ và hiển thị danh sách kết quả đầy đủ có bộ lọc.
* **Thành phần chính:**
  * **Live Search Dropdown (từ 2 ký tự):** 2 nhóm `PHIM` (poster nhỏ, tên Việt, tên gốc, năm/trạng thái) và `DIỄN VIÊN` (avatar tròn + tên).
  * **Trang kết quả (`/filter?search=...`):** Giống màn hình `SCR-02`, bổ sung thêm hàng lọc **`Loại phim`** (`Tất cả`, `Phim lẻ`, `Phim bộ`).

#### `SCR-04`: Chi tiết phim (`/phim/:slug`)
* **Mục đích:** Xem đầy đủ thông tin, trailer, danh sách tập, diễn viên và bình luận trước khi phát video.
* **Thành phần chính:**
  * Ảnh bìa Backdrop phía trên.
  * **Cột trái:** Poster dọc + `Nội dung phim`.
  * **Cột phải:**
    * Tên tiếng Việt, tên gốc, nhóm badge (`FHD`, `Vietsub`, `Tập 16/16`, `Song Ngữ`).
    * Bảng thuộc tính: `Trạng thái`, `Loại`, `Năm`, `Thời lượng`, `Thể loại`, `Quốc gia`, `Đạo diễn`.
    * Thanh nút hành động: `Xem Ngay` (nút chính), `Trailer`, `Yêu thích`, `Thêm vào` (thư mục/playlist), `Bình luận`.
    * **4 Tab nội dung:** `Tập phim` (chọn máy chủ + lưới nút tập), `Gallery` (Video Trailer & Ảnh Poster), `Diễn viên` (tên diễn viên + vai diễn), `Đề xuất` (phim tương tự).
    * **Khu vực Bình luận:** Tab sắp xếp (`Mới nhất`, `Nổi bật`), ghim thông báo từ Admin, trả lời theo luồng (`↳ Trả lời`), yêu cầu đăng nhập để gửi bình luận.

#### `SCR-05`: Trình phát xem phim (`/phim/:slug/:episode-slug`)
* **Mục đích:** Xem video trực tuyến đầy đủ tiện ích điều khiển, đổi server, chuyển tập và tương tác cộng đồng.
* **Thành phần chính:**
  * **Khung Player tràn chiều ngang:**
    * Thanh tiêu đề trên player (Tên phim - Tập đang xem) + nút mở ngăn kéo `Danh sách tập`.
    * Bộ nút điều khiển: Play/Pause, tua `-10s` / `+10s`, thanh timeline, Âm lượng, Tập tiếp theo, Chế độ rạp chiếu phim, Picture-in-Picture (PiP), Phụ đề, Cài đặt (tốc độ/chất lượng), Hướng dẫn, Toàn màn hình.
  * **Thanh tiện ích ngay dưới Player:** `Yêu thích`, `Thêm vào`, `Tự động chuyển tập` (`ON/OFF`), `Auto skip intro` (`OFF/ON`), `Ánh sáng xung quanh` (`CÀI ĐẶT`), `Báo lỗi`, Trợ giúp (`?`) + dải thông báo đổi server dự phòng / nhóm Telegram.
  * **Thân trang 2 cột:**
    * **Cột trái:** Tóm tắt phim + link `Thông tin phim`, dropdown `Chọn Server`, `Danh sách tập` (có nút `Ẩn ảnh` và lọc theo nhóm ngôn ngữ/server), lưới tập phim và khu vực `Bình luận`.
    * **Cột phải (Sidebar):** Lưới avatar `Diễn viên` + danh sách dọc `Đề xuất cho bạn`.

#### `SCR-06`: Chủ đề phim (`/chu-de`)
* **Mục đích:** Khám phá 21 bộ sưu tập phim theo chủ đề tuyển chọn.
* **Thành phần chính:** Lưới 21 thẻ chủ đề có màu sắc nhận diện riêng (VD: `K-Drama Hàn Quốc`, `Marvel Studios`, `Vietsub Độc Quyền`...), mỗi thẻ có tiêu đề và nút `Xem toàn bộ`.

#### `SCR-07`: Gợi ý phim theo tâm trạng (`/goi-y`)
* **Mục đích:** Gợi ý phim thông minh theo cảm xúc hiện tại của người xem.
* **Thành phần chính:**
  * **10 thẻ tâm trạng:** `Hài Hước`, `Nghẹt Thở`, `Lãng Mạn`, `Cân Não`, `Kinh Dị`, `Chữa Lành`, `Cổ Trang`, `Chiếu Rạp`, `Anime`, `IMDb Khủng (≥ 8.0)`.
  * **Chip lọc nhanh:** `Tất cả`, `Phim Lẻ`, `Phim Bộ`, `Hoạt Hình`, `Thuyết Minh / Song Ngữ`, `Phim Chiếu Rạp`, `IMDb ≥ 8.0`.
  * Nút `Đổi danh sách` (xáo trộn gợi ý mới), `Bộ lọc nâng cao` và lưới kết quả gợi ý.

#### `SCR-08`: Danh bạ Diễn viên (`/dien-vien`) & Chi tiết Diễn viên (`/dien-vien/:slug`)
* **Danh bạ (`/dien-vien`):** Ô tìm kiếm tên diễn viên + nút `Tìm kiếm`, lưới thẻ diễn viên (ảnh chân dung, tên, số phim tham gia) và thanh phân trang số.
* **Chi tiết (`/dien-vien/:slug`):** Bố cục 2 cột — Cột trái: ảnh chân dung tròn, tên, nút `Yêu thích` & `Chia sẻ`, tiểu sử (`Giới tính`, `Ngày sinh`, `Nơi sinh`, link `TMDb: Profile`); Cột phải: `Các phim đã tham gia` có nút chuyển chế độ xem `Tất cả` / `Thời gian`.

#### `SCR-09`: Lịch chiếu (`/lich-chieu`)
* **Mục đích:** Theo dõi lịch phát sóng tập mới hàng ngày của các bộ phim đang chiếu.
* **Thành phần chính:** Thanh chọn ngày ngang gồm 15 ngày (`DD/MM` + thứ, làm nổi bật `Hôm nay`) và danh sách thẻ phim phát hành trong ngày đã chọn kèm badge tập (`Tập 9`, `Tập 10`...).

---

### Nhóm B — Cộng Đồng, Tiện Ích & Trang Thông Tin

#### `SCR-10`: Bài viết & Review phim (`/bai-viet`)
* **Thành phần chính:** Ô `Tìm bài viết...`, nút `+ Viết bài mới`, thanh chip lọc danh mục (`Tất cả`, `Thông tin`, `Review`, `Tin tức`, `Bình luận`) và lưới thẻ bài viết (ảnh bìa, nhãn chuyên mục, tiêu đề, trích đoạn, tác giả, ngày đăng, lượt xem).

#### `SCR-11`: Xem Chung (`/xem-chung`)
* **Thành phần chính:** Banner minh họa rạp chiếu kèm 2 nút `Quản lý` và `+ Tạo mới`, khu vực `Công Chiếu`, khu vực `Xem Chung` (lọc `Mới nhất` / `Phổ biến`, trạng thái trống kèm nút `Khởi chiếu ngay`).

#### `SCR-12`: Yêu cầu phim (`/yeu-cau`)
* **Thành phần chính:**
  * **Khối trên 2 cột:**
    * Cột trái: Form yêu cầu phim (`Tên phim (Tiếng Việt) *`, `Tên gốc`, `Link TMDB hoặc IMDB`, `Link tham khảo`, `Nội dung yêu cầu *`) — khi chưa đăng nhập hiện nút `Đăng nhập để gửi yêu cầu`, khi đã đăng nhập mở nút `Gửi yêu cầu`.
    * Cột phải: Bảng `HƯỚNG DẪN` 4 bước.
  * **Khối dưới (`Danh sách yêu cầu`):** Tab trạng thái (`Đang chờ`, `Hoàn thành`) + lưới 2 cột hiển thị từng yêu cầu của thành viên.

#### `SCR-13`: Góp ý & Báo lỗi hệ thống (`/gop-y`) — *Yêu cầu đăng nhập*
* **Chế độ Khách:** Màn hình khóa `Yêu Cầu Đăng Nhập` + nút `Đăng nhập ngay`.
* **Chế độ Thành viên:** Hiển thị huy hiệu thành viên và **2 Tab chức năng**:
  1. **`Góp Ý Phát Triển`:** Tên người gửi (điền sẵn), Email (điền sẵn), Chủ đề góp ý (`Giao diện website`, `Đóng góp tính năng / Ý tưởng mới`, `Khác`), Nội dung chi tiết, nút `Gửi ý kiến góp ý`.
  2. **`Báo Lỗi Hệ Thống`:** Thông tin người gửi, Loại sự cố (`Lỗi chức năng`, `Tốc độ tải phim chậm / Không tải được`, `Lỗi nạp tiền / Đăng ký VIP`, `Sự cố khác`), Nội dung chi tiết, nút `Gửi báo cáo lỗi`.

#### `SCR-14`: Lấy mã OTP App Thanh Niên Việt Nam (`/lay-otp-tnvn`)
* **Thành phần chính:** Ô nhập Email, nút `Lấy mã OTP ngay` và bảng hướng dẫn 3 bước.

#### `SCR-15`: Nhóm trang Thông tin & Chính sách
* **Hỏi - Đáp (`/hoi-dap`):** Danh sách câu hỏi thường gặp (miễn phí, phụ đề song ngữ, khắc phục lag, báo lỗi).
* **Giới thiệu (`/gioi-thieu`):** Câu chuyện thương hiệu và sứ mệnh.
* **Liên hệ (`/lien-he`):** Kênh email (`tophimsp@gmail.com`), Telegram, Discord, Facebook.
* **Ủng hộ / Donate (`/donate`):** Thẻ phương thức quyên góp duy trì hệ thống.
* **Chính sách bảo mật (`/chinh-sach-bao-mat`) & Điều khoản sử dụng (`/dieu-khoan-su-dung`):** Văn bản pháp lý & DMCA.

---

### Nhóm C — Xác Thực Tài Khoản (`/auth/*`)

* **Khung giao diện chung:** Nền poster phim làm mờ tối, góc trái Logo `TOPHIM`, góc phải nút `← Trang chủ`, thẻ form căn giữa.
* **`SCR-16` — Đăng nhập (`/auth/login`):** Tab chuyển `Đăng nhập | Đăng ký`, trường `Địa chỉ Email`, `Mật khẩu` (có nút mắt ẩn/hiện), link `Quên mật khẩu?`, nút `Đăng nhập`, nút đăng nhập nhanh `Tiếp tục bằng Google` (OAuth).
* **`SCR-17` — Đăng ký (`/auth/register`):** Trường `Họ và tên`, `Địa chỉ Email`, `Mật khẩu`, `Xác nhận mật khẩu`, nút `Đăng ký tài khoản`, nút `Tiếp tục bằng Google`.
* **`SCR-18` — Quên mật khẩu (`/auth/forgot-password`):** Chuyển đổi 2 phương thức `Qua Email | Qua Telegram`, ô nhập `Địa chỉ email đã đăng ký`, nút `Gửi link qua Email` và link `Quay lại đăng nhập`.

---

### Nhóm D — Thư Viện Cá Nhân (`/thu-vien`) — *Yêu cầu đăng nhập*

#### `SCR-19`: Trung tâm Thư viện (`Thư viện của bạn`)
* **Đường dẫn:** `/thu-vien` (mặc định tab `Lịch sử`), `/yeu-thich` (chuyển hướng sang `?tab=favorite`), `/xem-sau` (chuyển hướng sang `?tab=watch_later`).
* **5 Tab quản lý:**
  1. **`Lịch sử` (`/thu-vien`):** Lưới phim đã xem kèm tập, thời lượng đã xem và thời điểm xem (`HH:mm DD/MM/YYYY`).
  2. **`Xem tiếp` (`/thu-vien?tab=watch_later`):** Lưới phim đang xem dở kèm phần trăm tiến độ (`Đã xem 19%`, `Đã xem 83%`...).
  3. **`Yêu thích` (`/thu-vien?tab=favorite`):** Danh sách phim đã thả tim kèm ngày thêm.
  4. **`Thư mục` (`/thu-vien?tab=folder`):** Nút `Tạo thư mục mới` và danh sách Playlist cá nhân (tên thư mục, số lượng phim, ngày tạo, trạng thái `Công khai`/`Riêng tư`, các nút `Chi tiết`, `Chia sẻ`, `Xóa`).
  5. **`Diễn viên` (`/thu-vien?tab=actor`):** Danh sách diễn viên đã yêu thích.

---

### Nhóm E — Trung Tâm Quản Lý Tài Khoản (`/auth/profile/*`) — *Yêu cầu đăng nhập*

Toàn bộ các màn hình từ `SCR-20` đến `SCR-30` dùng chung **bố cục 2 cột**:
* **Sidebar trái (`Quản lý tài khoản`):** 14 mục điều hướng + chân trang hiển thị Avatar, Tên, Email, `Số dư XC` và nút `Thoát`.
* **Khung phải:** Nội dung chi tiết của từng màn hình:

| Mã | Màn hình & URL | Thành phần giao diện & Tương tác chính |
| :--- | :--- | :--- |
| `SCR-20` | **Tài khoản** (`/auth/profile/info`) | Form cập nhật thông tin (`Email` bị khóa + badge `Chưa xác minh` + nút `Gửi mã xác minh email`, `Tên hiển thị`, radio `Giới tính`, nút `Cập nhật`); Bộ chọn `Ảnh có sẵn` cho Avatar; Form `Đổi mật khẩu` (`Mật khẩu cũ`, `Mật khẩu mới`); Thẻ liên kết `Telegram` nhận thông báo. |
| `SCR-21` | **Tùy chỉnh trang** (`/auth/profile/tuy-chinh-trang`) | Chọn `Emoji cạnh tên` (8 bộ chủ đề: Pepe, Fire, Minecraft, Blink, Ribbons, Butterflies, Pixel Hearts, Wings); Chọn `Khung avatar` (45 khung miễn phí); Khung `Xem trước hiển thị` trực tiếp, nút `× Gỡ khung` và lưu thay đổi. |
| `SCR-22` | **Nhập Gift Code** (`/auth/profile/giftcode`) | Ô nhập mã quà tặng (`VIP365`, `TOPHIM2026`...), ghi chú mỗi mã chỉ dùng 1 lần, nút `Áp dụng`. |
| `SCR-23` | **Thẻ cào bí ẩn** (`/auth/profile/scratchcard`) | Cột trái: hiển thị số dư XC + 4 hạng thẻ (`Thẻ Tân Binh` miễn phí hằng ngày, `Thẻ Đồng` 200 XC, `Thẻ Bạc` 500 XC, `Thẻ Vàng` 1.200 XC) + nút nhận/mua thẻ; Cột phải: khung canvas cào thẻ tương tác + thanh `Bảo hiểm rủi ro (%)`; Bảng `Lịch sử thẻ gần đây` (Thời gian, Loại thẻ, Mã thẻ, Giá mua, Nhận được). |
| `SCR-24` | **Túi đồ của tôi** (`/auth/profile/inventory`) | Lưới thẻ vật phẩm đang sở hữu (`Voucher VIP 7 ngày`, `Hộp quà Bí Ẩn`, `Vé Xem Phim Premium`...) kèm số lượng, mô tả và nút `Sử dụng`. |
| `SCR-25` | **Đăng nhập Smart TV** (`/auth/profile/tv_sync`) | Khung sinh mã ghép nối 6 chữ số (hiệu lực 5 phút) + nút `Tạo mã liên kết` và bảng hướng dẫn kết nối 3 bước trên TV. |
| `SCR-26` | **Thông báo** (`/auth/profile/notifications`) | Bộ đếm thông báo + 8 tab lọc (`Tất cả`, `Chưa đọc`, `Hệ thống`, `Lượt thích`, `Phản hồi`, `Tập mới`, `Premium`, `Gia đình`) + danh sách thẻ thông báo có nhãn nguồn và thời gian tương đối. |
| `SCR-27` | **Thống kê giờ xem** (`/auth/profile/stats`) | Biểu đồ cột xu hướng xem 7 ngày gần nhất (`T3`–`T2`) + 4 thẻ chỉ số: `Tổng thời gian`, `Trung bình ngày`, `Kỷ lục tuần`, `Hạng server`. |
| `SCR-28` | **Quản lý bài viết** (`/auth/profile/articles`) | Danh sách bài đã đăng + nút `+ Viết bài mới` mở trình soạn thảo inline gồm: `Tiêu đề *`, `Danh mục *` (Thông tin / Review phim / Tin tức / Hậu trường), `Ảnh đại diện (Link)`, `Mô tả ngắn`, khung soạn thảo giàu định dạng **TinyMCE** và nút `Gửi bài viết` (chờ Admin duyệt). |
| `SCR-29` | **Nhật ký hoạt động** (`/auth/profile/logs`) | Nút `Tải lại` và bảng lịch sử bảo mật gồm 4 cột: `Thời gian`, `Hành động`, `Chi tiết`, `Địa chỉ IP` (IPv4/IPv6). |
| `SCR-30` | **Bảo mật 2FA** (`/auth/profile/security`) | Thẻ bật/tắt xác thực 2 lớp TOTP (Google/Microsoft Authenticator) với trạng thái hiện tại + nút `Kích hoạt ngay`; Thẻ liên kết `Telegram Bot` (nút `Liên kết Telegram ngay` & `Kiểm tra trạng thái`). |

---

## 5. Đối Chiếu Nhanh Với Dự Án `film_online`

* **Đã triển khai tương đương trên `film_online`:** Trang chủ (Hero Slider PC 100vh + Coverflow Mobile 3D, Xem Tiếp, Top 10 Phim bộ/Phim lẻ, kệ phim theo Quốc gia), Danh mục 8 cột + Bộ lọc + Phân trang pill, Tìm kiếm, Trang xem phim + Đổi server + Bình luận, Đăng nhập/Đăng ký, Hồ sơ cá nhân + Yêu thích + Lịch sử xem.
* **Các màn hình hay của `tophim.rest` có thể tham khảo mở rộng sau này:**
  1. **Màn hình Chi tiết phim tách riêng (`/phim/:slug`)** có tab Trailer/Gallery/Diễn viên trước khi vào Player.
  2. **Live Search Dropdown** hiển thị kết quả gợi ý ngay dưới ô tìm kiếm.
  3. **Gợi ý phim theo tâm trạng (`/goi-y`)** và **Lịch chiếu (`/lich-chieu`)**.
  4. **Thư mục / Playlist cá nhân** (tự tạo danh sách phát như *Xem sau*, *Phim cuối tuần*).
  5. **Yêu cầu phim (`/yeu-cau`)** và **Báo lỗi tập phim (`/gop-y`)** giúp người xem tương tác trực tiếp với Admin.
