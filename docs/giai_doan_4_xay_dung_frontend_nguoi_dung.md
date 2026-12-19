# 🎨 GIAI ĐOẠN 4: XÂY DỰNG FRONTEND NGƯỜI DÙNG (NGÀY 5 - 6)

> **Mục tiêu Ngày 5 - 6:** Xây dựng hoàn chỉnh "phòng khách" Frontend với giao diện **Dark Mode hiện đại giống Netflix** (HTML5, Bootstrap 5 / Tailwind CSS, JavaScript/jQuery), kết nối mượt mà với toàn bộ Backend API đã làm ở Giai đoạn 3.
> **Thời gian dự kiến:** 2 ngày (mỗi ngày 2 – 3 giờ điều phối AI Antigravity và kiểm thử trên trình duyệt).

---

## 1. Sơ đồ luồng công việc Giai đoạn 4

Chia làm 2 ngày để giao việc cho AI Antigravity từng phần gọn gàng, tránh chồng chéo file:

```mermaid
flowchart TD
    subgraph NGAY5 [📅 NGÀY 5: Khung UI, Trang chủ & Trang xem phim]
        A1[Prompt 4.1: Tạo api.js dùng chung + Header/Footer Dark Mode] --> A2[Prompt 4.2: Code Trang chủ index.html & Trang xem phim watch.html]
        A2 --> A3[Kiểm thử: Tìm kiếm, lọc thể loại, xem phim, chuyển tập không reload]
        A3 --> A4{Hiển thị & phát video tốt?}
        A4 -- Lỗi --> A2
    end

    subgraph NGAY6 [📅 NGÀY 6: Đăng nhập, Hồ sơ cá nhân, Yêu thích & Xem tiếp]
        B1[Prompt 4.3: Code Đăng nhập/Đăng ký & Lưu JWT Token] --> B2[Prompt 4.4: Code Trang cá nhân profile.html: Avatar, Đổi MK, Yêu thích, Lịch sử]
        B2 --> B3[Kiểm thử luồng: Bấm phim đã xem -> Nhảy đúng tập & nhắc mốc thời gian]
        B3 --> B4{Mọi tính năng User chạy mượt?}
        B4 -- Lỗi --> B1
        B4 -- Thành công --> C[Hoàn thành Giai đoạn 4 ✅]
    end

    A4 -- Đúng --> B1
```

---

## 2. Cấu trúc thư mục `/frontend` chuẩn

```text
C:\laragon\www\film_online\frontend\
├── assets\
│   ├── css\
│   │   └── style.css          # Giao diện Dark Mode (nền đen #141414, nhấn đỏ #E50914)
│   ├── js\
│   │   ├── api.js             # File lõi: Chứa API_BASE_URL, hàm fetch kèm JWT Token
│   │   ├── auth.js            # Xử lý đăng nhập, đăng ký, đăng xuất, hiển thị Avatar trên Header
│   │   ├── home.js            # Logic Trang chủ (tải phim, tìm kiếm, lọc thể loại, tiếp tục xem)
│   │   ├── watch.js           # Logic Trang xem phim (iframe, đổi tập, yêu thích, bình luận, lưu tiến độ)
│   │   └── profile.js         # Logic Trang cá nhân (upload avatar, đổi mật khẩu, yêu thích, lịch sử)
│   └── images\
│       └── default-avatar.png # Ảnh đại diện mặc định khi user chưa upload
├── index.html                 # Trang chủ danh sách phim
├── watch.html                 # Trang xem phim (Iframe Google Drive + Tập phim + Bình luận)
├── login.html                 # Trang đăng nhập / đăng ký
└── profile.html               # Trang hồ sơ cá nhân (4 tab: Hồ sơ, Đổi MK, Yêu thích, Đã xem)
```

---

## 3. Sơ đồ luồng hoạt động quan trọng trên Frontend

### 3.1. Luồng Xác thực bằng JWT Token (`localStorage`)

```mermaid
sequenceDiagram
    participant U as Người dùng
    participant FE as Frontend (api.js)
    participant LS as Trình duyệt (localStorage)
    participant BE as Backend API

    U->>FE: Nhập Email & Mật khẩu bấm Đăng nhập
    FE->>BE: POST /api/auth/login
    BE-->>FE: Trả về access_token & thông tin user
    FE->>LS: Lưu access_token & user vào localStorage
    FE->>U: Đổi nút "Đăng nhập" thành Avatar User trên Header

    Note over FE,BE: Khi user bấm Yêu thích / Đổi mật khẩu / Xem lịch sử:
    FE->>LS: Đọc access_token
    FE->>BE: Gửi Request kèm Header "Authorization: Bearer <token>"
    BE-->>FE: Trả về dữ liệu JSON cá nhân
```

### 3.2. Luồng "Xem tiếp đúng tập & đoạn phim đang dở"

```mermaid
flowchart LR
    A[User vào profile.html -> Tab Phim đã xem] --> B[Bấm vào phim 'Đảo Hải Tặc' - Tập 2 - 20:50]
    B --> C[Chuyển hướng: watch.html?slug=dao-hai-tac&ep=2&t=1250]
    C --> D[watch.js đọc slug, ep=2, t=1250 từ URL]
    D --> E[Gọi GET /api/movies/dao-hai-tac]
    E --> F[Tự động chọn Tập 2 & nạp Iframe Google Drive của Tập 2]
    F --> G[Hiện thông báo: 'Lần trước bạn xem tới 20:50' + Nút lưu mốc mới]
```

---

## 4. Kế hoạch chi tiết Ngày 5: Giao diện lõi, Trang chủ & Trang xem phim

### Bước 1: Tạo file lõi `assets/js/api.js` (Cực kỳ quan trọng)
Thay vì lặp lại đường dẫn `http://localhost/film_online/backend/api` ở khắp nơi, ta gom tất cả vào `api.js`:
* Khai báo hằng số `API_BASE_URL = "http://localhost/film_online/backend/api"`.
* Viết 1 hàm dùng chung `apiRequest(endpoint, method, body, isFormData)` tự động:
  * Đọc `access_token` từ `localStorage` và gắn vào Header `Authorization`.
  * Nếu Backend trả về lỗi `401 Unauthorized` (token hết hạn), tự động xóa token và chuyển về trang `login.html`.

### Bước 2: Trang chủ (`index.html`)
* **Thanh điều hướng (Navbar):** Logo **FILM ONLINE** (bấm về trang chủ), khung **Tìm kiếm kính tối** nổi bật đặt ngay cạnh logo (icon kính lúp + *Debounce 400ms*), các mục **Phim lẻ | Phim bộ | Thể loại ▾ | Quốc gia ▾** (nạp từ `/api/categories` và `/api/countries`), và cụm **Đăng nhập / Avatar User**. Khi ở đầu trang `index.html`, Navbar trong suốt phủ liền mạch lên Hero Slider (không đường kẻ chân menu) và chuyển nền tối mờ khi cuộn chuột xuống.
* **Hero Banner Slider điện ảnh `100vh` (phong cách Tophim / Netflix):** Chiếm trọn chiều cao màn hình đầu tiên, dùng ảnh ngang `16:9` (`backdrop_url`) sắc nét kèm hiệu ứng **chấm đen li ti (`3px × 3px`)**, cụm thông tin góc dưới bên trái (nút Play tròn phát sáng + nút Yêu thích nhanh & Chi tiết dạng kính mờ), và **thanh thumbnail chọn slide** ở góc dưới bên phải.
* **Bố cục các vùng phim dạng Slide ngang (có nút mũi tên `‹` / `›` hiện khi hover):**
  * **Xem Tiếp (chỉ hiện khi đã đăng nhập, tối đa 12 phim):** Thẻ poster dọc `2:3`, cặp Badge `FHD` + `Phim bộ`/`Phim lẻ`, thanh tiến độ mảnh và mốc thời gian (ẩn chữ `Tập` đối với phim lẻ).
  * **Top 10 phim bộ & Top 10 phim lẻ được xem nhiều nhất (`?sort=views&limit=10`):** Poster mép trên vát nghiêng xen kẽ trái/phải, số thứ hạng vàng in nghiêng khổ lớn (`1`–`10`) và cặp Badge `FHD`.
  * **Các vùng phim chia 2 cột theo Quốc gia & Loại phim** (*Hàn Quốc, Trung Quốc, Âu Mỹ, Nhật Bản, Việt Nam, Phim Bộ, Phim Lẻ*): Cột trái gồm tiêu đề chuyển sắc + link **Xem toàn bộ ›**; cột phải hiển thị tối đa **7 phim/vùng** dạng thẻ ngang `16:9`.
* **Trang Xem toàn bộ / Lọc / Tìm kiếm:** Tự ẩn Hero Slider và các vùng slide ngang, hiển thị **lưới poster 8 cột tối giản** (24 phim/trang, responsive 2→8 cột), nút thu gọn/mở rộng **Bộ lọc** (Loại phim, Quốc gia, Thể loại, Đặt lại), cặp Badge đồng nhất (`FHD` nền tối + `Phim bộ` xanh lá / `Phim lẻ` vàng) và **phân trang dạng pill** (`‹ Trang [1] / N ›` cho phép nhập trực tiếp số trang).

### Bước 3: Trang xem phim (`watch.html`)
* **Khung phát video Google Drive:** Đặt `<iframe>` trong thẻ bọc tỷ lệ chuẩn `16:9` (`ratio ratio-16x9`), đặt **`min-height: 300px`** và tràn mép ngang trên điện thoại (`< 768px`) để không bị cắt mất thanh nút nổi (Âm lượng, Cài đặt độ phân giải/tốc độ, Fullscreen) của Google Drive; bổ sung nút **⛶ Toàn màn hình**, **↗ Mở trên Drive** và nút **Đổi server dự phòng** nếu tập phim có `backup_gdrive_id`.
* **Chuyển tập không tải lại trang & Tự ẩn với Phim lẻ:** Khi bấm chuyển tập, JS đổi `src` của `<iframe>` và lưu lịch sử; với **Phim lẻ (`type === 'single'`)**, vùng **Danh sách tập phim** tự động ẩn đi cho gọn.
* **Tự động lưu lịch sử & Thời lượng thật từ Google Drive API v3:** Ngay khi mở phim (nếu đã đăng nhập), hệ thống tự động lưu vào `watch_history` (giữ nguyên mốc cũ nếu có). Thanh lưu mốc chỉ còn **1 ô nhập duy nhất** (*Mốc đang xem*), bên cạnh tự động hiển thị `⏱ Tổng thời lượng tập` lấy qua Google Drive API v3.
* **Tương tác:** Nút **❤️ Yêu thích** (`POST`/`DELETE /api/user/favorites/{id}`), tự động gọi `POST /api/movies/{id}/view`, hiển thị `🌍 Quốc gia` và **Khung Bình luận** bên dưới.

#### 💡 Ví dụ minh họa bố cục Trang xem phim (`watch.html`):
```text
+-------------------------------------------------------------------+
| [LOGO]   Trang chủ   Thể loại v   [🔍 Tìm kiếm phim...]   [Avatar] |
+-------------------------------------------------------------------+
|                                                                   |
|           [ KHUNG PHÁT VIDEO IFRAME GOOGLE DRIVE 16:9 ]           |
|                                                                   |
+-------------------------------------------------------------------+
| 🎬 Đảo Hải Tặc - Tập 2      [❤️ Yêu thích]  [💾 Lưu mốc: 20:50 ]  |
| 💡 Lần trước bạn đang xem dở Tập 2 ở mốc 20:50                    |
+-------------------------------------------------------------------+
| Danh sách tập:  [ Tập 1 ]  [▶ Tập 2 ]  [ Tập 3 ]  [ Tập 4 ]       |
+-------------------------------------------------------------------+
| 💬 Bình luận (2)                                                  |
| [ Viết bình luận của bạn... ]                        [ Gửi ]      |
+-------------------------------------------------------------------+
```

---

## 5. Kế hoạch chi tiết Ngày 6: Đăng nhập & Trang Hồ sơ cá nhân (`profile.html`)

### Bước 4: Trang Đăng nhập & Đăng ký (`login.html`)
* Thiết kế 2 tab gọn gàng trên cùng 1 trang: **Đăng nhập** và **Đăng ký**.
* Hiển thị thông báo lỗi rõ ràng từ JSON của Backend (ví dụ: *"Email đã tồn tại"* hoặc *"Sai mật khẩu"*).
* Khi đăng nhập thành công: Lưu `access_token` và `user` vào `localStorage`, sau đó chuyển về `index.html`.

### Bước 5: Trang Hồ sơ cá nhân (`profile.html`)
Chỉ cho phép truy cập khi đã có `access_token` trong `localStorage` (nếu chưa, tự chuyển về `login.html`). Gồm **4 Tab chức năng**:
1. **Tab 1 - Thông tin & Avatar:**
   * Hiển thị `username`, `email` và ảnh đại diện hiện tại (gọi `GET /api/user/profile`).
   * Nút chọn file ảnh mới → **Xem trước ảnh (Image Preview)** ngay trên trình duyệt trước khi bấm **Cập nhật Avatar** (`POST /api/user/avatar` dạng `FormData`).
2. **Tab 2 - Đổi mật khẩu:**
   * Form gồm 3 ô: Mật khẩu hiện tại, Mật khẩu mới, Nhập lại mật khẩu mới.
   * Kiểm tra 2 ô mật khẩu mới khớp nhau rồi gọi `PUT /api/user/change-password`.
3. **Tab 3 - Phim yêu thích (`#favorites`):**
   * Gọi `GET /api/user/favorites` hiển thị đồng bộ theo **lưới poster 8 cột tối giản** (24 phim/trang), cặp Badge `FHD` + `Phim bộ`/`Phim lẻ`, nút xóa `×` ở góc phải trên ảnh (`DELETE /api/user/favorites/{movie_id}`) và phân trang dạng pill (`‹ Trang [1] / N ›`).
4. **Tab 4 - Lịch sử đã xem (`#history`):**
   * Gọi `GET /api/user/history`, hiển thị đồng bộ theo **lưới poster 8 cột tối giản** (24 phim/trang) với cặp Badge `FHD`, thanh tiến độ mảnh, mốc thời gian (ẩn chữ `Tập` với phim lẻ), nút xóa `×` ở góc ảnh (`DELETE /api/user/history/{movie_id}`) và phân trang dạng pill.
   * Khi bấm vào phim: Mở đúng `watch.html?slug={slug}&ep={episode_number}&t={progress_seconds}`.
   * **Responsive đa thiết bị:** Trên điện thoại/tablet, 4 tab tự chuyển sang lưới **2×2** dễ bấm không bị khuất.

---

## 6. Bộ 4 Prompt giao việc chuẩn cho AI Antigravity

Mở thư mục `C:\laragon\www\film_online` trong **AI Antigravity** và chạy lần lượt từng Prompt:

### 📌 Prompt 4.1: Khởi tạo file lõi `api.js` & Giao diện Dark Mode chung
> *"Hãy đọc `docs/api-spec.md`. Bước 1 của Giai đoạn 4: Hãy xây dựng nền tảng cho thư mục `/frontend` dùng HTML5, Bootstrap 5 (CDN) và JavaScript thuần (Fetch API):
> 1. `assets/css/style.css`: Thiết kế phong cách Dark Mode giống Netflix (nền `#141414`, thẻ phim bo góc có hiệu ứng hover phóng nhẹ, màu nhấn đỏ `#E50914`, thanh tiến độ màu đỏ).
> 2. `assets/js/api.js`: Khai báo `API_BASE_URL = 'http://localhost/film_online/backend/api'` và hàm `apiRequest()` tự động đính kèm `Authorization: Bearer <token>` từ `localStorage`, hỗ trợ cả JSON và `FormData` (để upload ảnh), tự động chuyển về `login.html` nếu gặp lỗi 401.
> 3. `assets/js/auth.js`: Hàm render thanh Navbar dùng chung (hiển thị nút Đăng nhập nếu chưa login, hoặc hiển thị Avatar + menu thả xuống dẫn tới `profile.html` và nút Đăng xuất nếu đã login)."*

### 📌 Prompt 4.2: Xây dựng Trang chủ (`index.html`) & Trang xem phim (`watch.html`)
> *"Bước 2 của Giai đoạn 4: Dựa theo `docs/api-spec.md` và `api.js`, hãy code:
> 1. `index.html` & `assets/js/home.js`: Thanh tìm kiếm có debounce 400ms, lọc theo thể loại (`GET /api/categories`), khu vực 'Tiếp tục xem' (chỉ hiện khi đã đăng nhập, gọi `GET /api/user/history` có thanh tiến độ đỏ), và lưới danh sách phim có phân trang (`GET /api/movies`).
> 2. `watch.html` & `assets/js/watch.js`: Đọc `slug`, `ep`, `t` từ URL. Gọi `GET /api/movies/{slug}` để hiển thị khung Iframe Google Drive (`ratio-16x9`), danh sách tập phim (chuyển tập bằng cách đổi `src` iframe không reload trang). Nếu có `ep` và `t` trên URL thì tự động mở đúng tập đó và hiện thông báo nhắc mốc thời gian đang xem dở. Tích hợp thêm: ô lưu mốc thời gian (`POST /api/user/history`), nút Yêu thích, tăng view và khung Bình luận."*

### 📌 Prompt 4.3: Xây dựng Trang Đăng nhập & Đăng ký (`login.html`)
> *"Bước 3 của Giai đoạn 4: Hãy tạo `login.html` giao diện Dark Mode gọn đẹp với 2 tab Đăng nhập và Đăng ký. Gọi API `POST /api/auth/login` và `POST /api/auth/register`. Khi đăng nhập thành công thì lưu `access_token` và thông tin `user` vào `localStorage` rồi chuyển hướng về `index.html`. Hiển thị thông báo lỗi rõ ràng nếu đăng nhập/đăng ký thất bại."*

### 📌 Prompt 4.4: Xây dựng Trang Hồ sơ cá nhân (`profile.html`)
> *"Bước 4 của Giai đoạn 4: Hãy tạo `profile.html` và `assets/js/profile.js` (bắt buộc có token mới vào được) gồm 4 Tab:
> 1. Thông tin & Avatar: Hiển thị profile từ `GET /api/user/profile`, cho chọn file ảnh mới, xem trước ảnh (preview) và upload qua `POST /api/user/avatar` (FormData), cập nhật lại Avatar trên Header ngay lập tức.
> 2. Đổi mật khẩu: Form gọi `PUT /api/user/change-password`.
> 3. Phim yêu thích: Gọi `GET /api/user/favorites`, có nút Bỏ thích (`DELETE`) xóa ngay khỏi giao diện.
> 4. Lịch sử đã xem: Gọi `GET /api/user/history`, hiển thị tên phim, tập đang xem, thanh tiến độ đỏ, nút Xóa lịch sử, và khi bấm vào phim sẽ chuyển tới `watch.html?slug=...&ep=...&t=...`."*

---

## 7. Mẹo tự kiểm tra lỗi bằng F12 (DevTools)

Khi test trên trình duyệt (`http://localhost/film_online/frontend/index.html`), nếu thấy trang trắng hoặc nút bấm không phản hồi:
1. Nhấn **F12** → mở tab **Console** (xem lỗi chữ đỏ của JavaScript).
2. Mở tab **Network** → chọn mục **Fetch/XHR** → bấm lại nút bị lỗi để xem API trả về mã `401`, `404` hay `500`.
3. Copy nguyên dòng lỗi gửi cho AI Antigravity kèm câu lệnh: *"Trang `watch.html` đang gặp lỗi này ở F12 Console/Network, hãy kiểm tra và sửa giúp tôi"*.

---

## 8. Checklist nghiệm thu cuối Giai đoạn 4

Đánh dấu `[x]` trước khi chuyển sang **Giai đoạn 5 (Xây dựng Admin Panel)**:

- [x] Mở `index.html` hiển thị đẹp ở chế độ Dark Mode với Hero Banner Slider `100vh` (dot-grid + thumbnail), Xem Tiếp, Top 10 Phim bộ/Phim lẻ, các vùng phim ngang theo Quốc gia/Loại phim và trang Xem toàn bộ 8 cột.
- [x] Mở `watch.html` xem được video Google Drive, bấm chuyển tập không reload, tự ẩn danh sách tập với phim lẻ, tự lưu lịch sử khi mở phim và tự lấy thời lượng tập qua Drive API v3.
- [x] Đăng ký tài khoản mới và đăng nhập thành công; Avatar xuất hiện trên góc phải Header.
- [x] Vào `profile.html`: Upload ảnh đại diện mới thành công và thấy ảnh đổi ngay trên Header; đổi mật khẩu thành công.
- [x] Bấm ❤️ Yêu thích ở trang xem phim → Vào `profile.html#favorites` thấy phim trong lưới 8 cột có phân trang và bấm `×` bỏ thích được.
- [x] Lưu mốc thời gian xem dở → Vào `profile.html#history` bấm vào phim đó → Trình duyệt mở đúng tập và hiện thông báo nhắc mốc thời gian trước đó.
- [x] Kiểm tra hiển thị responsive trên điện thoại (`375px` iPhone SE) và máy tính bảng: Hero Slider, thanh thumbnail, menu hamburger, menu Avatar và lưới 2×2 của 4 tab profile đều hiển thị gọn đẹp không bị khuất/tràn mép.