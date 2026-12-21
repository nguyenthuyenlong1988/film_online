# 🔍 Báo Cáo Đối Chiếu Layout Trang Chủ (`SCR-01`) — `localhost/film_online` vs `tophim.rest`

* **Đối tượng so sánh:**
  * **Local (Site A):** `http://localhost/film_online/frontend/index.html`
  * **Mẫu chuẩn (Site B):** `https://tophim.rest/`
* **Môi trường kiểm tra:** Trực tiếp trên trình duyệt ở cả **Desktop (`1280×800`)** và **Mobile (`390×844`)**
* **Ngày kiểm tra:** `21/12/2026`

---

## 1. Bảng Tóm Tắt Nhanh Các Điểm Khác Biệt Theo Mức Độ

| Mức độ | Số lượng | Nhóm vấn đề chính |
| :---: | :---: | :--- |
| 🔴 **P0 — Lệch bố cục rõ rệt** | **6** | Thanh cuộn native Windows có mũi tên `◄ ►` dưới mọi kệ phim; 3 kệ Quốc gia thiếu khung thẻ tối bọc ngoài; khối `Top 10` bị lệch badge/thiếu khoảng cách; khối `Thế giới Anime` bị lỗi hiển thị/lệch vùng spotlight; `Phim Song Ngữ` sai bố cục tiêu đề 2 dòng & căn lề trái; Mobile Header thiếu chuông/kính lúp/avatar. |
| 🟠 **P1 — Khác cấu trúc / thành phần UI** | **8** | Header thiếu `TV Shows`, `Thêm ▾` & icon logo; Mobile Hero nút `ⓘ Thông tin` chưa phải nền trắng; Mobile Dock dùng emoji màu thay vì SVG đơn sắc; `Bạn đang quan tâm gì?` thiếu chiều cao (`112px` vs `138px`) & sai vị trí nút `Tất cả chủ đề`; `Bình Luận Mới` thiếu bộ đếm tương tác & 3 cột BXH thiếu thumbnail + pill thể loại; Footer thiếu hàng 8 icon mạng xã hội. |
| 🟡 **P2 — Khác chi tiết nhỏ / dữ liệu** | **4** | Hero Desktop còn phủ chấm halftone & 9 thumbnail (Tophim 7 thumbnail); Hero Desktop thiếu tên tiếng Anh chuẩn ở dòng phụ; một số phụ đề tiếng Anh đang dùng tiếng Việt không dấu; nhãn FYP đang dùng `Top Rating` thay vì `IMDb 8.0+`. |

---

## 2. Chi Tiết Các Điểm Khác Nhau Theo Từng Khu Vực (12 Phần)

### Phần 1 — Header / Navbar (Desktop & Mobile)
| Thành phần | `tophim.rest` (Mẫu chuẩn) | `localhost/film_online` (Hiện tại) | Mức độ |
| :--- | :--- | :--- | :---: |
| **Logo** | Icon tam giác Play màu vàng + chữ `TOPHIM` trắng đậm | Chỉ có chữ đỏ `FILM ONLINE`, không có icon | 🟠 P1 |
| **Ô tìm kiếm** | Pill bo tròn kính tối (`340×42px`), không viền cứng | Hình chữ nhật bo nhẹ có viền mảnh | 🟡 P2 |
| **Menu điều hướng (Desktop)** | 6 mục: `Phim Lẻ`, `Phim Bộ`, **`TV Shows`**, `Thể Loại ▾`, `Quốc Gia ▾`, **`Thêm ▾`** (viết hoa chữ cái đầu) | 4 mục: `Phim lẻ`, `Phim bộ`, `Thể loại ▾`, `Quốc gia ▾` (thiếu `TV Shows`, `Thêm ▾`) | 🟠 P1 |
| **Cụm nút góc phải (Desktop)** | Nút pill **`Thành viên`** (chưa đăng nhập) hoặc Chuông + Avatar `Long ▾` (đã đăng nhập) | Nút đỏ **`Đăng nhập`** khi chưa đăng nhập | 🟡 P2 |
| **Mobile Top Bar (`390px`)** | Thanh `57px`: Trái `[☰ + Logo]`, Phải **`[🔔 Chuông + 🔍 Kính lúp + 🙂 Avatar]`** | Chỉ có chữ `FILM ONLINE` bên trái và nút `[☰]` bên phải (thiếu hẳn chuông, kính lúp tìm kiếm nhanh và avatar) | 🔴 P0 |

---

### Phần 2 — Hero Slider (Desktop & Mobile)
* **Trên Desktop (`1280×800`):**
  1. **Lớp phủ ảnh nền:** `tophim.rest` dùng vignette điện ảnh mịn hòa vào nền tối; `film_online` vẫn còn phủ **lưới chấm đen li ti (halftone)**.
  2. **Tiêu đề & phụ đề:** `tophim.rest` hiển thị tên tiếng Anh màu vàng ở dòng phụ (VD: `Signal 2`); `film_online` ở một số slide hiện tên thể loại (`Hành động`).
  3. **Nhãn (Badges):** `tophim.rest` dùng các pill viền mảnh trong suốt (`FHD`, `2026`, `Tập 5`) + tách riêng pill xanh `TMDb` và ô điểm `8.1`; `film_online` dùng `FHD` nền vàng đặc + pill xanh lá `Phim bộ` + gộp `TMDb 8.1`.
  4. **Số lượng thumbnail góc phải dưới:** `tophim.rest` hiển thị **7** thumbnail nhỏ gọn (`~66.5×37.4px`); `film_online` hiển thị **9** thumbnail.
* **Trên Mobile (`390×844`):**
  1. **Nút `ⓘ Thông tin`:** `tophim.rest` dùng **nút nền trắng đặc, chữ đen** cân xứng với nút vàng `▶ Xem phim`; `film_online` đang dùng nút kính tối chữ trắng.
  2. **Khối metadata & mô tả:** `tophim.rest` tách rõ 3 ô pill viền mảnh căn giữa (`2026` | `FHD` | `Tập 5`) nằm riêng trên đoạn mô tả; trên `film_online` cần căn rõ khung pill hơn để không dính vào mô tả.
  3. **3 pill đầu trang (`Đề xuất / Phim Bộ / Phim Lẻ`):** Cần tăng độ tương phản sắc nét cho pill đang chọn giống mẫu.

---

### Phần 3 — Khối `Bạn đang quan tâm gì?` (`BLK-02`)
* **Chiều cao thẻ chủ đề (Desktop):** `tophim.rest` là **`138px`** (`233.6×138px`); `film_online` đang là **`112px`** (thấp hơn `26px` khiến thẻ hơi dẹt).
* **Vị trí nút `Tất cả chủ đề >` (Desktop):** `tophim.rest` đặt một **nút lớn (`260×60px`) nằm riêng bên dưới lưới 5 thẻ**; `film_online` đang đặt thành link chữ nhỏ ở góc trên bên phải tiêu đề.

---

### Phần 4 — Khối `Xem Tiếp` (`BLK-03`)
* Khối này hoạt động theo đúng quy tắc nghiệp vụ (chỉ hiện khi đã đăng nhập và có lịch sử xem). Khi kiểm tra ở trạng thái chưa đăng nhập, `film_online` ẩn khối này nên trang nhảy thẳng sang `Phim Hàn Quốc mới` (nếu muốn kiểm tra trực quan cần đăng nhập trước).

---

### Phần 5 — 3 Kệ Quốc Gia (`Phim Hàn Quốc mới`, `Phim Trung Quốc mới`, `Phim Âu Mỹ mới`)
1. 🔴 **Thiếu khung thẻ tối bọc chung cả 3 kệ:** `tophim.rest` gom cả 3 kệ Quốc gia vào **1 khối container bo góc nền tối (`#1b1d24`) duy nhất**; `film_online` đang để 3 kệ nằm rời trực tiếp trên nền trang `#141414`.
2. 🔴 **Thanh cuộn ngang native của trình duyệt:** Trên Windows, `film_online` đang hiện **thanh cuộn mặc định màu xám có 2 mũi tên `◄ ►`** rất thô dưới mỗi kệ; `tophim.rest` dùng thanh cuộn custom mảnh tối tinh tế (không có mũi tên native).
3. 🟡 **Dòng phụ đề thẻ phim:** Dữ liệu mẫu của `film_online` đang dùng tiếng Việt bỏ dấu (`Su Im Lang Dang So`, `Ban Do Co Dai`) thay vì tên tiếng Anh thật.

---

### Phần 6 — Bảng Cộng Đồng (`Bình Luận Mới` + 3 Cột BXH)
1. 🔴 **Thanh cuộn native:** Luồng thẻ `BÌNH LUẬN MỚI` bị hiện thanh cuộn ngang mặc định của Windows.
2. 🟠 **Thẻ Bình luận thiếu bộ đếm tương tác:** `tophim.rest` có dãy bộ đếm (`0 · 0 · 0`) ở đáy thẻ bình luận; `film_online` chưa có.
3. 🟠 **3 cột BXH bên dưới (`Sôi Nổi Nhất`, `Yêu Thích Nhất`, `Thể Loại Hot`):**
   * `film_online` đang đặt emoji (`🔥`, `❤️`, `🏷️`) trước tiêu đề thay vì icon vector đơn sắc.
   * `Sôi Nổi Nhất` & `Yêu Thích Nhất` trên `film_online` mới là danh sách chữ đánh số `1.`–`5.`, **thiếu ảnh poster thu nhỏ và mũi tên tăng/giảm hạng**.
   * `Thể Loại Hot` trên `film_online` đang là danh sách chữ 2 cột, trong khi `tophim.rest` hiển thị dạng **các thẻ pill bo tròn** đẹp mắt.
   * Link `Xem thêm` trên `tophim.rest` đặt ở **dưới cùng** mỗi cột thay vì góc trên phải.

---

### Phần 7 — Khối `Phim Song Ngữ` (`BLK-08`)
1. 🔴 **Tiêu đề sai bố cục 2 dòng & màu nhấn:** `tophim.rest` tách **`Phim Song Ngữ`** (trắng) ở dòng 1 và **`luyện nghe mượt hơn`** (vàng gold) ở **dòng 2**; `film_online` đang nối trên 1 dòng với dấu `—`.
2. 🟠 **Nhãn `Song Ngữ`:** `tophim.rest` dùng pill màu tím pastel nhạt kèm icon vector `文A`; `film_online` dùng pill trắng kèm emoji quả địa cầu xanh `🌐`.
3. 🔴 **Căn lề tên phim & Thanh cuộn:** `tophim.rest` **căn trái** tên phim & phụ đề; `film_online` đang **căn giữa** và vẫn bị lộ thanh cuộn native có mũi tên.

---

### Phần 8 — Các Kệ Poster Dọc (`Phim Mới Cập Nhật`, Kinh Dị, `Phim Bộ`, `Phim Điện Ảnh Mới Coóng`)
* 🔴 Đều bị dính **thanh cuộn ngang native của trình duyệt** bên dưới kệ phim.
* 🟠 Tên phim & phụ đề đang **căn giữa** thay vì **căn trái** gọn gàng như một số kệ của `tophim.rest`.
* 🟡 Dữ liệu phụ đề tiếng Anh nhiều phim vẫn là chuỗi tiếng Việt bỏ dấu.

---

### Phần 9 — `Top 10 phim bộ hôm nay` & `Top 10 phim lẻ hôm nay`
1. 🔴 **Mất góc vát / khoảng cách & rơi badge:** Ở viewport Desktop kiểm tra, một số thẻ Top 10 bị sát nhau/thiếu độ vát rõ ràng và có trường hợp badge `PĐ. 2` bị lệch xuống dưới phần chữ thay vì ghim gọn trong mép dưới ảnh poster.
2. 🟠 **Độ nổi bật của số thứ hạng (`1`–`10`):** Cần tăng kích thước và gradient vàng đậm nét hơn để khớp hoàn toàn với `tophim.rest`.

---

### Phần 10 — Khối `Thế giới Anime` (`BLK-15`)
1. 🔴 **Lỗi hiển thị vùng Spotlight trên Desktop:** Khung Spotlight bị trống/cụt phần nền bên phải và thiếu khoảng trống hiển thị đồng bộ 13 thumbnail nằm gối lên cạnh dưới khung giống `tophim.rest`.
2. 🟠 **Thiếu cụm nút `♡ | ⓘ` kính mờ:** `tophim.rest` đặt nút Play vàng kèm viên thuốc kính mờ `♡ | ⓘ` giống Hero Slider; `film_online` đang đặt nút `ⓘ Chi tiết` riêng lẻ.
3. 🔴 **Mobile (`390px`):** Dải thumbnail bên dưới bị lộ thanh cuộn ngang native và cắt góc nhẹ ở cạnh dưới.

---

### Phần 11 — Banner FYP (`Bạn Chưa Biết Xem Gì Hôm Nay?`)
* 🟠 **Ánh sáng nền (Glow):** Vùng chuyển màu vàng cam góc dưới phải trên `film_online` hơi gắt so với ánh sáng dịu nhẹ của `tophim.rest`.
* 🟡 **Nhãn chip:** Chip thứ 5 đang ghi `⭐ Top Rating` thay vì `⭐ IMDb 8.0+`; trên Mobile 5 chip xuống thành 3 hàng hơi lệch so với nút CTA.

---

### Phần 12 — Footer & Thanh Dock Di Động (Mobile Bottom Dock)
* **Footer (Desktop):**
  * 🟠 `film_online` thiếu **hàng 8 icon mạng xã hội tròn** (Telegram, Discord, X, Facebook, TikTok, YouTube, Threads, Instagram) ở bên phải logo.
  * 🟠 Thiếu đầy đủ hàng link thông tin (`Hỏi-Đáp`, `Chính sách bảo mật`, `Điều khoản sử dụng`, `Giới thiệu`, `Liên hệ`, `Donate`) và đoạn mô tả SEO đầy đủ.
* **Mobile Floating Bottom Dock (`390px`):**
  * 🟠 `film_online` đang dùng **emoji có màu của hệ điều hành** (`🏠`, `📁`, `👤`) gây lệch tông rạp phim tối; `tophim.rest` dùng **icon SVG đơn sắc tinh tế** (đổi màu đen khi nằm trong viên thuốc vàng active, màu xám nhạt khi không active).

---

## 3. Đề Xuất Lộ Trình Chỉnh Sửa Để Đạt 100% Giống Mẫu
Nếu bạn muốn mình sửa dứt điểm cho giống `tophim.rest` gần như 100%, chỉ cần thực hiện gọn trong **1 đợt tinh chỉnh CSS + JS**:
1. **Xử lý triệt để P0:** Ẩn/custom thanh cuộn mảnh không mũi tên cho mọi `.shelf-track` & `.community-comments-track`; bọc 3 kệ Quốc gia trong 1 khung card tối chung; sửa lỗi layout khung `Thế giới Anime` (gối 13 thumbnail lên mép dưới); sửa lỗi lệch badge ở `Top 10`; tách tiêu đề 2 dòng + căn trái thẻ cho `Phim Song Ngữ`; nâng cấp **Mobile Top Bar** có đủ `[☰ Logo | 🔔 🔍 🙂]`.
2. **Xử lý triệt để P1:** Thay toàn bộ emoji trên Mobile Bottom Dock, Community & `Song Ngữ` bằng **SVG vector chuẩn**; đổi nút `ⓘ Thông tin` trên Mobile Hero sang nền trắng chữ đen; nâng chiều cao thẻ chủ đề lên `138px` + đưa nút `Tất cả chủ đề >` xuống dưới lưới; bổ sung poster nhỏ vào `Sôi Nổi Nhất / Yêu Thích Nhất`, chuyển `Thể Loại Hot` thành pill badges; thêm 8 icon mạng xã hội vào Footer và thêm logo icon Play vàng cho Navbar.
