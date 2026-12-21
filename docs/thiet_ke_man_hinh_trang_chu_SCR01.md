# 🎬 Tài Liệu Thiết Kế Chi Tiết Màn Hình: Trang Chủ (`SCR-01`)

* **Hệ thống tham chiếu:** `https://tophim.rest/` *(TOPHIM — Tô Phim)*
* **Mã màn hình:** `SCR-01`
* **Đường dẫn:** `/`
* **Góc độ mô tả:** Đặc tả Nghiệp vụ & Trải nghiệm Người dùng (Business & Functional Specification)
* **Ngày khảo sát thực tế:** `21/12/2026`

---

## 1. Tổng Quan Nghiệp Vụ (Business Overview)

### 1.1. Mục tiêu nghiệp vụ của màn hình Trang chủ
Màn hình **Trang chủ (`SCR-01`)** là cửa ngõ tiếp đón chính của toàn hệ thống xem phim trực tuyến, được thiết kế xoay quanh **4 mục tiêu nghiệp vụ cốt lõi**:
1. **Tối ưu tốc độ vào xem phim (Time-to-Play):** Đưa ngay các bộ phim mới/hot nhất lên màn hình đầu tiên (Hero Slider) và giữ người dùng cũ quay lại xem tiếp chỉ với **1 cú chạm** (khối `Xem Tiếp`).
2. **Dẫn dắt khám phá đa chiều (Multi-entry Discovery):** Không ép người xem phải nhớ tên phim; cung cấp nhiều "lối vào" tự nhiên theo **Chủ đề tâm trạng**, **Quốc gia**, **Ngôn ngữ (Song ngữ)**, **Bảng xếp hạng Top 10** và **Thế giới Anime**.
3. **Tăng độ gắn kết cộng đồng (Social Proof & Retention):** Hiển thị luồng **Bình luận mới**, bảng **Sôi nổi nhất / Yêu thích nhất / Thể loại Hot** ngay trên trang chủ để tạo cảm giác nền tảng sống động, kích thích người dùng đăng nhập và tương tác.
4. **Thích ứng hoàn hảo giữa Máy tính & Điện thoại:** Duy trì trải nghiệm điện ảnh toàn màn hình trên Desktop, đồng thời chuyển sang thao tác một tay (Coverflow 3D + vuốt ngang + thanh Dock đáy) trên Mobile.

### 1.2. Ma trận hiển thị theo vai trò người dùng

| Thành phần / Khối nghiệp vụ | Khách vãng lai (Guest) | Thành viên đã đăng nhập (Member) |
| :--- | :---: | :---: |
| Thanh điều hướng & Tìm kiếm trực tiếp (Live Search) | ✅ Hiển thị | ✅ Hiển thị |
| Nút góc phải Header | Nút **`Thành viên`** (`/auth/login`) | **Chuông thông báo** + **Avatar (Khung, Tên, Ví XC, Menu 7 mục)** |
| Hero Banner Slider (Desktop / Mobile Coverflow) | ✅ Hiển thị (nút Yêu thích nhắc đăng nhập) | ✅ Hiển thị (lưu Yêu thích trực tiếp) |
| Khối **`Xem Tiếp`** (Continue Watching) | ❌ **Ẩn hoàn toàn** | ✅ **Hiển thị** (khi có lịch sử xem dở) |
| Các kệ phim Quốc gia, Top 10, Song ngữ, Anime, Cộng đồng | ✅ Hiển thị | ✅ Hiển thị |
| Popup chào mừng (`Welcome Modal`) & Thanh quảng cáo đáy | ✅ Hiển thị (cho phép đóng) | ✅ Hiển thị (cho phép đóng) |

---

## 2. Sơ Đồ Nghiệp Vụ & Luồng Tương Tác (Business Flows)

### 2.1. Sơ đồ luồng tải Trang chủ & Cá nhân hóa (Page Load Flow)

```mermaid
flowchart TD
    START(["Người dùng truy cập /"]) --> CHK_DEV{"Kiểm tra thiết bị"}
    CHK_DEV -->|"Desktop >= 1024px"| UI_PC["Nạp Header đầy đủ + Hero 100vh + Kệ 2 cột"]
    CHK_DEV -->|"Mobile < 768px"| UI_MB["Nạp Header gọn + Pill lọc nhanh + Hero Coverflow 3D + Dock đáy"]

    UI_PC --> CHK_AUTH{"Đã đăng nhập?"}
    UI_MB --> CHK_AUTH

    CHK_AUTH -->|"Chưa (Guest)"| GUEST["Header hiện nút 'Thành viên'\nẨn khối 'Xem Tiếp'"]
    CHK_AUTH -->|"Rồi (Member)"| MEMBER["Header hiện Chuông Thông báo + Avatar + Ví XC\nGọi dữ liệu lịch sử xem dở"]

    MEMBER --> HAS_HIS{"Có phim đang xem dở?"}
    HAS_HIS -->|"Có (>= 1 phim)"| SHOW_CW["Hiển thị khối 'Xem Tiếp' ngay dưới 'Bạn đang quan tâm gì?'"]
    HAS_HIS -->|"Không"| HIDE_CW["Ẩn khối 'Xem Tiếp'"]

    GUEST --> LOAD_ALL["Nạp song song 14 khối nội dung công khai\n(Hero, Chủ đề, Quốc gia, Cộng đồng, Song ngữ, Top 10, Anime, Gợi ý FYP)"]
    SHOW_CW --> LOAD_ALL
    HIDE_CW --> LOAD_ALL
    LOAD_ALL --> READY(["Trang chủ sẵn sàng tương tác"])
```

### 2.2. Sơ đồ luồng Tìm kiếm trực tiếp trên Header (Live Search Flow)

```mermaid
sequenceDiagram
    actor U as Người dùng
    participant SB as Ô Tìm kiếm (Header)
    participant API as Hệ thống Tìm kiếm
    participant RES as Trang Kết quả (/filter)

    U->>SB: Gõ 1 ký tự (VD: "a")
    SB-->>U: Không mở dropdown (chờ >= 2 ký tự)

    U->>SB: Gõ ký tự thứ 2+ (VD: "av")
    SB->>API: Truy vấn gợi ý nhanh (debounce)
    API-->>SB: Trả về danh sách PHIM + DIỄN VIÊN
    SB-->>U: Mở Popover chia 2 nhóm: PHIM & DIỄN VIÊN

    alt Chọn 1 bộ phim trong Popover
        U->>SB: Click thẻ phim (VD: Avengers: Doomsday)
        SB-->>U: Điều hướng thẳng sang Chi tiết phim (/phim/:slug)
    else Chọn 1 diễn viên trong Popover
        U->>SB: Click tên diễn viên (VD: Angela Benavides)
        SB-->>U: Điều hướng sang Hồ sơ diễn viên (/dien-vien/:slug)
    else Nhấn Enter để xem toàn bộ kết quả
        U->>SB: Nhấn Enter
        SB->>RES: Điều hướng tới /filter?search=av
    end
```

### 2.3. Sơ đồ luồng Điều hướng từ các khối nội dung (Discovery-to-Watch Flow)

```mermaid
flowchart LR
    H["Trang chủ (SCR-01)"]

    H -->|"Bấm nút Play (Hero / Anime)"| W["Trình phát xem phim\n(/phim/:slug/:ep)"]
    H -->|"Bấm thẻ trong 'Xem Tiếp'"| W_RES["Trình phát tiếp tục đúng giây\n(/phim/:slug/:ep?t=123)"]
    H -->|"Bấm Poster / Nút Thông tin"| D["Trang Chi tiết phim\n(/phim/:slug)"]
    H -->|"Bấm 'Xem toàn bộ >'"| CAT["Danh mục / Bộ lọc\n(/quoc-gia/..., /the-loai/..., /filter)"]
    H -->|"Bấm thẻ Chủ đề"| TOP["Bộ sưu tập Chủ đề\n(/chu-de/:slug)"]
    H -->|"Bấm thẻ Bình luận mới"| D_CMT["Chi tiết phim cuộn tới bình luận\n(/phim/:slug#comment-:id)"]
    H -->|"Bấm 'Khám Phá Gợi Ý Ngay'"| FYP["Gợi ý theo tâm trạng\n(/goi-y)"]
```

---

## 3. Bố Cục Tổng Thể (Wireframe Minh Họa)

### 3.1. Bố cục Desktop (`1280px+`)

```text
+-----------------------------------------------------------------------------------+
| [TOPHIM] [ 🔍 Tìm kiếm phim, diễn viên... ]  Phim Lẻ | Phim Bộ | TV Shows |       |
|          Thể Loại ▾ | Quốc Gia ▾ | Thêm ▾               [🔔] [🙂 Long ▾ (46 XC)] |
+-----------------------------------------------------------------------------------+
|                        BLK-01: HERO BANNER SLIDER (9 Slides)                      |
|   [NĂNG KHIẾU] (Gift)                                                             |
|   [FHD] [2026] [Tập 6] [TMDb 7.0]                                                 |
|   Mô tả ngắn 2-3 dòng...                                                          |
|   ( ▶ )  [ ♡ | ⓘ ]                         [thumb1][thumb2][thumb3]...[thumb9]    |
+-----------------------------------------------------------------------------------+
|  BLK-02: Bạn đang quan tâm gì?                                                    |
|  [K-Drama HQ] [Chữa Lành] [Cổ Trang TQ] [Thanh Xuân] [Anime Mới]  (Tất cả chủ đề>)|
+-----------------------------------------------------------------------------------+
|  BLK-03: Xem Tiếp (Chỉ Member)                                                    |
|  [Poster 2:3 + Thanh tiến độ + Tập 11 • 0m/46m + Nút ×]  [Poster]  [Poster]  ...  |
+-----------------------------------------------------------------------------------+
|  BLK-04..06: Kệ Quốc Gia (Hàn Quốc / Trung Quốc / Âu Mỹ) — Bố cục 2 cột           |
|  +------------------+  +--------------------------------------------------------+ |
|  | Phim Hàn Quốc mới|  | [Ảnh ngang 16:9 + PĐ. Full] [Ảnh 16:9] [Ảnh 16:9] ... | |
|  | Xem toàn bộ >    |  | ======== thanh cuộn ngang ========                     | |
|  +------------------+  +--------------------------------------------------------+ |
+-----------------------------------------------------------------------------------+
|  BLK-07: BÌNH LUẬN MỚI (< >)  [Card Bình luận 1] [Card Bình luận 2] [Card 3] ...  |
|  +-----------------------+ +-----------------------+ +--------------------------+ |
|  | 🔥 Sôi Nổi Nhất (1-5) | | ❤️ Yêu Thích Nhất(1-5)| | 🏷️ Thể Loại Hot (1-8)    | |
|  +-----------------------+ +-----------------------+ +--------------------------+ |
+-----------------------------------------------------------------------------------+
|  BLK-08: Phim Song Ngữ — luyện nghe mượt hơn                    [Xem tất cả >]    |
|  [Poster + Badge Song Ngữ + PĐ. Full] [Poster] [Poster] [Poster] ...              |
+-----------------------------------------------------------------------------------+
|  BLK-09: Phim Mới Cập Nhật                                         Xem tất cả     |
|  BLK-10: Top 10 phim bộ hôm nay (Poster vát góc xen kẽ + Số 1..10 vàng nghiêng)   |
|  BLK-11: Kệ chủ đề tuyển chọn ("Tôi Sợ Con Người Em Rồi Đó...")    Xem tất cả     |
|  BLK-12: Phim Bộ                                                   Xem tất cả     |
|  BLK-13: Phim Điện Ảnh Mới Coóng                                   Xem tất cả     |
|  BLK-14: Top 10 phim lẻ hôm nay (Poster vát góc xen kẽ + Số 1..10 vàng nghiêng)   |
|  BLK-15: Thế giới Anime > (Mini-Spotlight + Nút ▶ + 13 thumbnail chọn bên dưới)   |
|  BLK-16: Banner FYP "Bạn Chưa Biết Xem Gì Hôm Nay?"     [Khám Phá Gợi Ý Ngay >]   |
+-----------------------------------------------------------------------------------+
|  FOOTER: [★ Hoàng Sa & Trường Sa...] [● Tổng số phim: 31.336]  Social & Links     |
+-----------------------------------------------------------------------------------+
```

### 3.2. Bố cục Mobile (`390×844`)

```text
+---------------------------------------+
| [☰] [TOPHIM]          [🔔] [🔍] [🙂]  |  <- Header gọn (bấm 🔍 xổ ô tìm kiếm ngang)
+---------------------------------------+
|  ( Đề xuất )  ( Phim Bộ )  ( Phim Lẻ )|  <- 3 pill chuyển nhanh chế độ xem
+---------------------------------------+
|     [Card Trái] [POSTER 2:3] [Phải]   |  <- Hero Coverflow 3D vuốt ngang
|           Bác Sĩ X : Mafia Áo Trắng   |
|         [ ▶ Xem phim ] [ ⓘ Thông tin ]|
|            [2026] [FHD] [Tập 5]       |
|         Mô tả ngắn 3 dòng căn giữa    |
|             • • • ━━━ • • •           |  <- 9 chấm chỉ báo
+---------------------------------------+
|  Bạn đang quan tâm gì? (Lưới 2 cột)   |
|  [K-Drama HQ]   [Phim Hàn Chữa Lành]  |
|  [Cổ Trang TQ]  [Thanh Xuân Vườn...]  |
|  [Anime Mới]    [+16 chủ đề Khám phá] |
+---------------------------------------+
|  Xem Tiếp / Phim Hàn Quốc mới / ...   |  <- Tiêu đề xếp trên, vuốt ngang cảm ứng
+---------------------------------------+
|  [ (🏠Trang chủ) ⊞Khám Phá 📁Thư Viện 👤Tài Khoản ]  <- Floating Bottom Dock
+---------------------------------------+
```

---

## 4. Đặc Tả Nghiệp Vụ Chi Tiết Từng Khối (`BLK-00` → `BLK-16`)

### `BLK-00`: Thanh Điều Hướng Đầu Trang (Sticky Navbar)
* **Mục đích nghiệp vụ:** Cho phép truy cập tức thì mọi danh mục, tìm kiếm phim/diễn viên và quản lý tài khoản dù đang cuộn ở bất kỳ vị trí nào trên trang.
* **Quy tắc hoạt động:**
  * Nền trong suốt khi ở đỉnh trang (đè lên Hero Slider), tự chuyển nền tối đậm khi cuộn xuống để đảm bảo độ tương phản chữ.
  * **Tìm kiếm:** Chỉ kích hoạt Live Dropdown khi `độ dài từ khóa >= 2 ký tự`. Nhấn nút `×` xóa nhanh từ khóa; nhấn `Enter` mở trang `/filter?search=<từ_khóa>`.
  * **Menu đa cấp:**
    * Link trực tiếp: `Phim Lẻ`, `Phim Bộ`, `TV Shows`.
    * Dropdown `Thể Loại` (21 thể loại), `Quốc Gia` (23 quốc gia), `Thêm` (7 tiện ích: *Bài Viết, Xem Chung, Diễn viên, Lịch chiếu, Yêu cầu phim, Góp ý / Báo lỗi, Lấy OTP Thanh Niên*).
  * **Khu vực Thành viên (Member):**
    * Bấm **Chuông** → mở Popover xem danh sách thông báo gần nhất + nút `Xem tất cả thông báo`.
    * Bấm **Avatar** → mở Menu hiển thị hạng thành viên (`FREE MEMBER`), **Số dư ví XC** (VD: `46 XC`), 7 đường dẫn nhanh và nút `Đăng xuất`.

---

### `BLK-01`: Hero Banner Slider (Phim Nổi Bật)
* **Mục đích nghiệp vụ:** Tạo điểm nhấn thị giác ngay giây đầu tiên, đẩy lượt xem cho 9 tựa phim chiến lược/mới ra mắt nhất.
* **Dữ liệu hiển thị trên mỗi slide:**
  * Ảnh nền khổ rộng (Desktop) / Poster dọc 2:3 (Mobile).
  * Tên phim tiếng Việt (logo chữ lớn) + Tên gốc tiếng Anh.
  * Nhóm nhãn thông số: Chất lượng (`FHD`), Năm (`2026`), Tiến độ tập (`Tập 6` hoặc `Hoàn thành`), Điểm đánh giá (`TMDb 7.0`).
  * Mô tả ngắn (tối đa 2–3 dòng).
* **Tương tác:**
  * Nút **Play tròn màu vàng (`▶`)**: Vào thẳng trang phát phim.
  * Nút **Trái tim (`♡`)**: Thêm/bỏ Yêu thích (nếu chưa đăng nhập → chuyển hướng/nhắc đăng nhập).
  * Nút **Thông tin (`ⓘ`)**: Mở trang Chi tiết phim (`/phim/:slug`).
  * **Chuyển slide:** Tự động chuyển định kỳ; Desktop chọn qua dải **9 thumbnail góc phải dưới**; Mobile **vuốt ngang trên Coverflow 3D** hoặc chạm poster hai bên / 9 chấm chỉ báo.
* **Ví dụ thực tế:** *Năng khiếu (Gift)* — `FHD` • `2026` • `Tập 6` • `TMDb 7.0`; *Dấu Vết 2*; *Clayface*; *100 Ngày Lừa Dối*; *Bác Sĩ X : Mafia Áo Trắng*.

---

### `BLK-02`: Khối Chủ Đề Nhanh (`Bạn đang quan tâm gì?`)
* **Mục đích nghiệp vụ:** Phân nhóm người dùng theo gu xem phim ngay sau khi cuộn qua Hero Slider.
* **Quy tắc hiển thị:**
  * **Desktop:** Hàng ngang 5 thẻ màu nổi bật + nút `Tất cả chủ đề >` (`/chu-de`) phía dưới.
  * **Mobile:** Lưới 2 cột gồm 5 thẻ chủ đề + ô thứ 6 màu tối **`+ 16 chủ đề / Khám phá`** dẫn tới `/chu-de`.
* **Ví dụ thực tế:** `K-Drama Hàn Quốc` (hồng tím), `Phim Hàn Chữa Lành` (xanh ngọc), `Cổ Trang Trung Quốc` (cam), `Thanh Xuân Vườn Trường` (đỏ san hô), `Anime Mới` (xanh lá).

---

### `BLK-03`: Khối `Xem Tiếp` (Continue Watching — *Dành riêng cho Thành viên*)
* **Mục đích nghiệp vụ:** Tăng tỷ lệ quay lại hoàn thành bộ phim đang xem dở (Retention).
* **Điều kiện hiển thị:** Chỉ hiển thị khi người dùng **đã đăng nhập** VÀ có ít nhất `1` phim trong lịch sử xem dở (tối đa ~12 phim gần nhất, sắp xếp theo thời gian xem gần nhất giảm dần).
* **Dữ liệu mỗi thẻ (Poster dọc 2:3):**
  * Thanh tiến độ xem dưới poster + chữ hiển thị tập & mốc thời gian (`Tập 11 • 0m / 46m`, `Tập 01 • 13m / 1h 15m`).
  * Tên phim tiếng Việt + tên tiếng Anh.
  * Nút **`×` (`Xóa khỏi danh sách`)** ở góc thẻ để người dùng dọn phim không muốn xem tiếp nữa.
* **Hành vi khi bấm:** Mở thẳng trang phát phim kèm tham số giây đang xem dở (VD: `/phim/tam-quoc/tap-11-4?t=3`).

---

### `BLK-04` → `BLK-06`: Nhóm Kệ Phim Theo Quốc Gia (`Phim Hàn Quốc mới`, `Phim Trung Quốc mới`, `Phim Âu Mỹ mới`)
* **Mục đích nghiệp vụ:** Phục vụ nhóm khán giả trung thành với từng thị trường phim lớn (K-Drama, Hoa ngữ, Âu Mỹ).
* **Bố cục:**
  * **Desktop:** Chia 2 cột — Cột trái cố định hẹp chứa Tiêu đề màu nổi bật + link **`Xem toàn bộ >`** (`/quoc-gia/han-quoc`, `/quoc-gia/trung-quoc`, `/quoc-gia/au-my`); Cột phải là thanh trượt ngang các **thẻ ảnh ngang 16:9** kèm thanh cuộn mảnh bên dưới.
  * **Mobile:** Đưa tiêu đề và link `Xem toàn bộ >` lên trên, bên dưới vuốt ngang tự nhiên.
* **Dữ liệu mỗi thẻ:** Ảnh backdrop 16:9, badge trạng thái phụ đề/tập ở góc dưới trái (`PĐ. Full`, `PĐ. 2`, `PĐ. 4`), tên Việt, tên Anh.
* **Ví dụ thực tế:**
  * *Hàn Quốc:* `BTS: Ngày Trở Lại` (`PĐ. Full`), `Vấn Đề Gia Đình (Phần 2)` (`PĐ. 2`).
  * *Trung Quốc:* `Đại Tiểu Thư Của Tôi` (`PĐ. Full`), `Tuyết Trung Hãn Đao Hành 3D` (`PĐ. 4`).
  * *Âu Mỹ:* `Wildwood: Lời Tiên Tri Của Khu Rừng` (`PĐ. Full`), `Vụ Sát Hại JonBenét Ramsey` (`PĐ. Full`).

---

### `BLK-07`: Bảng Hoạt Động Cộng Đồng & Bảng Xếp Hạng Nhanh
* **Mục đích nghiệp vụ:** Tạo hiệu ứng "đám đông" (Social Proof) — cho người mới thấy cộng đồng đang bàn luận phim gì sôi nổi nhất để chọn xem theo.
* **Bố cục 2 tầng nằm trong 1 khung bo góc:**
  * **Tầng trên — `BÌNH LUẬN MỚI`:** Thanh trượt ngang có nút `<` `>`, mỗi thẻ gồm ảnh nền mờ của phim, avatar tròn người bình luận, poster nhỏ góc trên phải, tên tài khoản (kèm icon giới tính hoặc nhãn `ADMIN`), nội dung trích đoạn bình luận và 3 bộ đếm tương tác (`Thích · Phản hồi · ...`). Bấm vào thẻ → nhảy thẳng tới đúng vị trí bình luận (`/phim/:slug#comment-:id`).
  * **Tầng dưới — 3 cột Bảng xếp hạng song song (mỗi cột có link `Xem thêm`):**
    1. **`Sôi Nổi Nhất` (Top 5):** Phim có lượng tương tác/xem cao nhất (VD: *1. Hoàn Châu Cách Cách (Phần 2)*, *2. Avengers: Ngày Tận Thế*, *3. 100 Ngày Lừa Dối*).
    2. **`Yêu Thích Nhất` (Top 5):** Phim được bấm tim nhiều nhất (VD: *1. 100 Ngày Lừa Dối*, *2. Dấu Vết 2*, *3. Bác Sĩ X : Mafia Áo Trắng*).
    3. **`Thể Loại Hot` (Top 8):** Các thể loại được xem nhiều nhất (*1. Hành Động*, *2. Trẻ Em*, *3. Lịch Sử*, *4. Cổ Trang*...).

---

### `BLK-08`: Khối Nổi Bật `Phim Song Ngữ — luyện nghe mượt hơn`
* **Mục đích nghiệp vụ:** Nhấn mạnh tính năng khác biệt (giải trí kết hợp học ngoại ngữ) nhằm giữ chân nhóm học sinh/sinh viên.
* **Đặc điểm giao diện:** Nằm trong khung viền riêng có tiêu đề phụ màu vàng, dòng mô tả lợi ích và nút pill trắng **`Xem tất cả >`** (`/phim-song-ngu`).
* **Dữ liệu thẻ:** Poster dọc 2:3 gắn thêm nhãn trắng **`Song Ngữ`** ở góc trên phải + nhãn tập (`PĐ. Full`, `PĐ. 10/10`) ở cạnh dưới.
* **Ví dụ thực tế:** `Người Nhện: Khởi Đầu Mới` (*Song Ngữ* + `PĐ. Full`), `Dâu Tây Ngọt Ngào` (*Song Ngữ* + `PĐ. 10/10`), `Kiều Sở` (*Song Ngữ* + `PĐ. Full`).

---

### `BLK-09`, `BLK-11`, `BLK-12`, `BLK-13`: Các Kệ Phim Poster Dọc Tuyển Chọn
Dùng chung mẫu thanh trượt ngang **Poster dọc 2:3** + link `Xem tất cả` bên phải tiêu đề:

| Khối | Tiêu đề hiển thị | Đích của `Xem tất cả` | Ý nghĩa nghiệp vụ & Ví dụ |
| :--- | :--- | :--- | :--- |
| `BLK-09` | **Phim Mới Cập Nhật** | `/filter?sort=updated_at` | Phim vừa lên tập mới hoặc sắp chiếu (`Sắp chiếu`: *Untitled Mummy Sequel*, *Rồng*; mới lên: *500 Dặm* `PĐ. Full`). |
| `BLK-11` | **Tôi Sợ Con Người Em Rồi Đó, Nhưng Không Bằng Sợ Ma** | `/the-loai/kinh-di` | Kệ chủ đề theo biên tập (Editorial Shelf) dùng tiêu đề bắt trend để kéo click vào thể loại Kinh dị (*Hộp Khóa Bí Mật*, *Hội Chợ Máu*). |
| `BLK-12` | **Phim Bộ** | `/filter?type=phimbo` | Tập trung các series dài tập đang phát/hoàn tất (*Thời Kế Quán* `PĐ. Full`, *Đuổi Theo Cái Bóng* `PĐ. 7/7`). |
| `BLK-13` | **Phim Điện Ảnh Mới Coóng** | `/chu-de/phim-chieu-rap` | Phim chiếu rạp chất lượng cao (*Avengers: Hồi Kết - Phiên Bản Đặc Biệt*, *Star Trek: Chìm Vào Bóng Tối*). |

---

### `BLK-10` & `BLK-14`: Bảng Xếp Hạng `Top 10 phim bộ hôm nay` & `Top 10 phim lẻ hôm nay`
* **Mục đích nghiệp vụ:** Tạo hiệu ứng FOMO ("mọi người hôm nay đang xem gì"), giúp người dùng mới quyết định nhanh trong 5 giây.
* **Quy tắc giao diện đặc trưng:**
  * Đúng **10 thẻ** đánh số từ **`1` đến `10`** bằng chữ số màu vàng in nghiêng lớn đặt góc dưới trái.
  * Mép trên poster **vát nghiêng xen kẽ trái/phải** giữa vị trí lẻ và chẵn để tách biệt hoàn toàn với các kệ phim thông thường.
  * Dòng phụ hiển thị rõ chất lượng + trạng thái: `FHD • Hoàn tất`, `FHD • Đang phát`, `CAM • Hoàn tất`.
* **Ví dụ thực tế:**
  * *Top 10 phim bộ:* `#1 Hoàn Châu Cách Cách (Phần 2)` (`FHD • Hoàn tất`), `#2 Tantara: Chậm Mà Mãnh Liệt`, `#3 100 Ngày Lừa Dối`, `#4 Dấu Vết 2` (`FHD • Đang phát`).
  * *Top 10 phim lẻ:* `#1 Avengers: Ngày Tận Thế` (`CAM • Hoàn tất`), `#2 Người Nhện: Khởi Đầu Mới` (`FHD • Hoàn tất`), `#3 Hành Tinh Cát` (`HD • Hoàn tất`).

---

### `BLK-15`: Mini-Spotlight `Thế giới Anime >`
* **Mục đích nghiệp vụ:** Tạo khu vực trải nghiệm riêng cho cộng đồng fan Anime với trình diễn hình ảnh sinh động ngay giữa trang chủ.
* **Bố cục & Tương tác:**
  * Tiêu đề bấm được dẫn sang `/hoat-hinh`.
  * Khung Spotlight tối: bên trái là thông tin chi tiết (`Tên Việt/Anh`, badge vàng `IMDb 8.3`, badge xanh `TMDb 8.1`, năm `2026`, trạng thái, chip thể loại, tóm tắt + nút Play tròn vàng `▶`); bên phải là ảnh nền nhân vật.
  * Cạnh dưới chồng lên **13 poster nhỏ dạng thumbnail**: bấm vào poster nào sẽ đổi ngay nội dung khung Spotlight mà không cần tải lại trang.
* **Ví dụ thực tế:** *Tadeo Jones và Cây Đèn Thần* (`IMDb 8.3` • `TMDb 8.1` • `2026` • `Hành Động`, `Phiêu Lưu`).

---

### `BLK-16`: Banner Kêu Gọi Hành Động (`Bạn Chưa Biết Xem Gì Hôm Nay?` — FYP)
* **Mục đích nghiệp vụ:** "Cứu" những người dùng đã cuộn tới cuối trang chủ mà vẫn chưa chọn được phim — chuyển họ sang công cụ gợi ý cá nhân hóa theo tâm trạng (`/goi-y`).
* **Thành phần:** Nhãn `✨ Thuật toán gợi ý cá nhân hóa TopPhim FYP`, tiêu đề + mô tả ngắn, 5 chip cảm xúc minh họa (`😂 Hài hước`, `🔥 Nghẹt thở`, `💕 Lãng mạn`, `🧠 Cân não`, `⭐ IMDb 8.0+`) và nút vàng **`Khám Phá Gợi Ý Ngay >`**.

---

### `BLK-17`: Chân Trang (Footer) & Lớp Phủ Toàn Cục
* **Chân trang:** Thể hiện quy mô kho nội dung (`Tổng số phim: 31.336`) để tăng độ tin cậy, 8 kênh cộng đồng (Telegram, Discord, X, Facebook, TikTok, YouTube, Threads, Instagram) và 7 đường dẫn hỗ trợ/chính sách.
* **Lớp phủ (Overlays):**
  * `Welcome Modal`: Thông báo tin quan trọng/tên miền mới khi vào trang lần đầu trong phiên.
  * `Sticky Bottom Ad Bar`: Khối doanh thu quảng cáo cố định đáy, luôn cung cấp nút **`Ẩn QC ×`** để không gây khó chịu lâu dài cho người xem.

---

## 5. Bảng Quy Tắc Nghiệp Vụ Cốt Lõi (Business Rules)

| Mã quy tắc | Tên quy tắc | Mô tả chi tiết |
| :--- | :--- | :--- |
| `BR-01` | **Ngưỡng kích hoạt Live Search** | Ô tìm kiếm chỉ gọi API gợi ý khi người dùng nhập từ **`2` ký tự trở lên** (nhập 1 ký tự không mở dropdown để tránh truy vấn rác và kết quả loãng). |
| `BR-02` | **Quy ước nhãn ngôn ngữ & tiến độ** | Phim hiển thị badge chuẩn hóa: `PĐ. Full` / `PĐ. X` (Phụ đề), `TM. X` (Thuyết minh), `LT. X` (Lồng tiếng), `Song Ngữ` (phụ đề kép), `Sắp chiếu` (chưa phát hành). |
| `BR-03` | **Hiển thị có điều kiện khối Xem Tiếp** | Khối `Xem Tiếp` chỉ xuất hiện khi `isLoggedIn === true` và `watchHistory.length > 0`. Khi người dùng bấm `×` xóa hết phim cuối cùng, toàn bộ khối tự ẩn mượt mà. |
| `BR-04` | **Tiếp tục đúng mốc thời gian** | Mọi liên kết từ khối `Xem Tiếp` bắt buộc đính kèm `?t=<progress_seconds>` để Trình phát tự tua tới đúng giây đang xem dở. |
| `BR-05` | **Giới hạn số lượng hiển thị trên kệ** | Các kệ phim ngang trên Trang chủ chỉ tải một tập con giới hạn (`10` phim cho Top 10, `12–15` phim cho các kệ khác) nhằm giữ tốc độ tải trang nhanh; muốn xem toàn bộ phải bấm `Xem tất cả` / `Xem toàn bộ >`. |
| `BR-06` | **Bảo vệ hành động cần xác thực** | Bấm nút Yêu thích (`♡`) trên Hero Slider khi chưa đăng nhập phải chuyển hướng sang `/auth/login` (hoặc hiển thị thông báo yêu cầu đăng nhập), không báo lỗi hệ thống. |
| `BR-07` | **Tách biệt trải nghiệm Desktop & Mobile** | Trên Mobile (`< 768px`): ẩn thanh menu ngang, chuyển sang **Hamburger Drawer (`Khám Phá`)**, **3 pill lọc nhanh (`Đề xuất / Phim Bộ / Phim Lẻ`)**, **Hero Coverflow 3D**, lưới chủ đề 2 cột kèm ô `+16 chủ đề` và **Floating Bottom Dock 4 tab**. |
| `BR-08` | **Cập nhật tức thì Mini-Spotlight Anime** | Chuyển chọn giữa 13 thumbnail trong khối `Thế giới Anime` phải cập nhật tức thì ở phía Client (không reload trang). |

---

## 6. Xử Lý Trạng Thái Đặc Biệt & Ngoại Lệ (Edge Cases)

| Tình huống | Cách hệ thống xử lý |
| :--- | :--- |
| **Ảnh Poster / Backdrop bị lỗi tải** | Hiển thị ảnh dự phòng (placeholder nền tối) giữ nguyên tỷ lệ khung `2:3` hoặc `16:9`, không làm vỡ lưới hoặc xô lệch hàng. |
| **Tên phim quá dài** | Cắt gọn tối đa 1–2 dòng kèm dấu `...` (`text-overflow: ellipsis`) để mọi thẻ trên cùng một kệ có chiều cao đồng đều. |
| **Người dùng mới chưa có lịch sử xem** | Ẩn hoàn toàn khối `Xem Tiếp` thay vì hiển thị một khung trống gây lãng phí diện tích đầu trang. |
| **Đang tải dữ liệu API (Slow network)** | Hiển thị khung chờ (skeleton/spinner) cho từng kệ độc lập; lỗi ở 1 kệ phụ (VD: Bình luận mới) không được làm sập toàn bộ Trang chủ. |
| **Phim chưa phát hành (`Sắp chiếu`)** | Vẫn hiển thị trên kệ `Phim Mới Cập Nhật` với nhãn trắng `Sắp chiếu`, bấm vào dẫn tới trang Chi tiết phim để xem Trailer và lưu Yêu thích chờ ngày chiếu. |


---

## 7. Phụ Lục Kỹ Thuật — Sẵn Sàng Triển Khai (Technical Appendix)

Phụ lục này chuẩn hóa toàn bộ **phạm vi áp dụng**, **cấu trúc Database (MySQL)**, **công thức tính toán**, **hợp đồng API (JSON)** và **Design Tokens (CSS)** để có thể triển khai trực tiếp vào hệ thống `film_online` (PHP 8 RESTful API + MySQL + Bootstrap 5 / Vanilla JS) mà không cần suy đoán thêm.

---

### 7.1. Quyết Định Phạm Vi Áp Dụng (Scope Decision Matrix)

| Nhóm tính năng | Quyết định | Lý do / Ghi chú triển khai |
| :--- | :---: | :--- |
| `BLK-00` Header, Live Search (`>= 2` ký tự), Menu Quốc gia/Thể loại | **Giữ & Nâng cấp** | Bổ sung Live Search Dropdown (Phim + Diễn viên) và Chuông Thông báo. |
| `BLK-01` Hero Slider (Desktop `100vh` + Mobile Coverflow 3D) | **Giữ nguyên** | Đã có sẵn trên `film_online`, bổ sung thêm `original_title`, `tmdb_rating`, `status`. |
| `BLK-02` Khối Chủ đề (`Bạn đang quan tâm gì?`) | **Triển khai mới** | Tạo bảng `topics` + `movie_topics` (hiển thị 5 thẻ màu nổi bật). |
| `BLK-03` Khối `Xem Tiếp` (Member-only) | **Giữ & Nâng cấp** | Đã có sẵn tối đa 12 phim; bổ sung thêm nút `×` xóa nhanh ngay trên thẻ. |
| `BLK-04..06` Kệ Quốc gia (Hàn Quốc, Trung Quốc, Âu Mỹ) | **Giữ nguyên** | Đã có bố cục 2 cột `16:9` + trượt ngang mượt trên cả PC và Mobile. |
| `BLK-07` Bảng `Bình Luận Mới` + 3 cột BXH (`Sôi Nổi`, `Yêu Thích`, `Thể Loại Hot`) | **Triển khai mới** | Tận dụng ngay bảng `comments`, `favorites`, `movies`, `categories` đang có. |
| `BLK-08` Khối `Phim Song Ngữ` | **Triển khai mới** | Lọc theo cột `movies.language_type = 'bilingual'`. |
| `BLK-09..14` Phim Mới Cập Nhật, Top 10 Phim bộ / Phim lẻ, Phim Bộ, Điện Ảnh | **Giữ & Nâng cấp** | Đã có Top 10 vát góc; bổ sung nhãn `Sắp chiếu`, `PĐ. Full`, `Hoàn tất / Đang phát`. |
| `BLK-15` Mini-Spotlight `Thế giới Anime` (13 thumbnail) | **Triển khai mới** | Lọc thể loại `hoat-hinh`, chuyển đổi client-side không reload trang. |
| `BLK-16` Banner FYP `Bạn Chưa Biết Xem Gì Hôm Nay?` | **Triển khai mới** | Banner chuyển hướng sang màn hình gợi ý theo tâm trạng (`/goi-y` hoặc bộ lọc nhanh). |
| Thanh quảng cáo đáy (`Sticky Ad Bar`), `Welcome Modal`, `Ví XC Coin`, `Lấy OTP TNVN` | **Lược bỏ** | Loại bỏ khỏi phạm vi để giữ giao diện sạch, không gây phiền và tập trung vào trải nghiệm xem phim. |

---

### 7.2. Ánh Xạ Dữ Liệu & Migration Database (`Data Mapping`)

#### A. Bổ sung cột cho bảng `movies` hiện có
```sql
ALTER TABLE `movies`
  ADD COLUMN `original_title` VARCHAR(255) NULL AFTER `title`,
  ADD COLUMN `status` ENUM('upcoming', 'ongoing', 'completed') NOT NULL DEFAULT 'completed' AFTER `type`,
  ADD COLUMN `language_type` ENUM('vietsub', 'thuyetminh', 'longtieng', 'bilingual') NOT NULL DEFAULT 'vietsub' AFTER `status`,
  ADD COLUMN `imdb_rating` DECIMAL(3,1) NULL DEFAULT NULL AFTER `language_type`,
  ADD COLUMN `tmdb_rating` DECIMAL(3,1) NULL DEFAULT NULL AFTER `imdb_rating`,
  ADD COLUMN `is_featured` TINYINT(1) NOT NULL DEFAULT 0 AFTER `tmdb_rating`,
  ADD COLUMN `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP AFTER `created_at`,
  ADD KEY `idx_movies_featured` (`is_featured`),
  ADD KEY `idx_movies_language` (`language_type`),
  ADD KEY `idx_movies_status` (`status`),
  ADD KEY `idx_movies_updated_at` (`updated_at`);
```

#### B. Bổ sung bảng mới (Chủ đề & Diễn viên)
```sql
-- 1. Bảng chủ đề (phục vụ BLK-02 "Bạn đang quan tâm gì?")
CREATE TABLE IF NOT EXISTS `topics` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(120) NOT NULL,
  `slug` VARCHAR(140) NOT NULL,
  `bg_gradient` VARCHAR(120) NOT NULL DEFAULT 'linear-gradient(135deg, #ec4899, #8b5cf6)',
  `sort_order` TINYINT UNSIGNED NOT NULL DEFAULT 0,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_topics_slug` (`slug`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `movie_topics` (
  `movie_id` INT UNSIGNED NOT NULL,
  `topic_id` INT UNSIGNED NOT NULL,
  PRIMARY KEY (`movie_id`, `topic_id`),
  CONSTRAINT `fk_mt_movie` FOREIGN KEY (`movie_id`) REFERENCES `movies` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_mt_topic` FOREIGN KEY (`topic_id`) REFERENCES `topics` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Bảng diễn viên (phục vụ Live Search tìm cả Diễn viên)
CREATE TABLE IF NOT EXISTS `actors` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(150) NOT NULL,
  `slug` VARCHAR(170) NOT NULL,
  `avatar_url` VARCHAR(500) NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_actors_slug` (`slug`),
  KEY `idx_actors_name` (`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `movie_actors` (
  `movie_id` INT UNSIGNED NOT NULL,
  `actor_id` INT UNSIGNED NOT NULL,
  `character_name` VARCHAR(150) NULL,
  PRIMARY KEY (`movie_id`, `actor_id`),
  CONSTRAINT `fk_ma_movie` FOREIGN KEY (`movie_id`) REFERENCES `movies` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_ma_actor` FOREIGN KEY (`actor_id`) REFERENCES `actors` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

#### C. Bảng ánh xạ Khối giao diện ↔ Nguồn dữ liệu
| Khối | Bảng nguồn chính | Trường hiển thị bắt buộc | Số lượng tải |
| :--- | :--- | :--- | :---: |
| `BLK-01` Hero Slider | `movies`, `episodes` | `id, title, original_title, slug, backdrop_url, poster_url, release_year, type, status, tmdb_rating, description, latest_episode` | `6–9` |
| `BLK-02` Chủ đề | `topics` | `id, name, slug, bg_gradient` | `5` (+ tổng số chủ đề) |
| `BLK-03` Xem Tiếp | `watch_history`, `movies`, `episodes` | `movie_id, title, original_title, slug, poster_url, type, episode_number, progress_seconds, duration_seconds` | `12` |
| `BLK-04..06` Kệ Quốc gia | `movies`, `episodes` | `id, title, original_title, slug, backdrop_url, language_type, status, latest_episode` | `7–10` / kệ |
| `BLK-07` Cộng đồng & BXH | `comments`, `users`, `favorites`, `movies`, `categories` | Comment: `id, content, created_at, username, avatar_url, role, movie_title, movie_slug, movie_poster` | `10` cmt, Top `5` / `5` / `8` |
| `BLK-08` Phim Song Ngữ | `movies` | `id, title, original_title, slug, poster_url, language_type, status, latest_episode` | `12` |
| `BLK-09..14` Kệ dọc & Top 10 | `movies` | `id, title, original_title, slug, poster_url, type, status, language_type, views` | `10` (Top 10) / `12–15` |
| `BLK-15` Thế giới Anime | `movies`, `categories` | `id, title, original_title, slug, backdrop_url, poster_url, imdb_rating, tmdb_rating, release_year, status, description` | `13` |

---

### 7.3. Công Thức Tính Toán & Sắp Xếp (Ranking & Query Logic)

| Danh sách / Bảng xếp hạng | Điều kiện lọc (`WHERE`) | Quy tắc sắp xếp (`ORDER BY`) |
| :--- | :--- | :--- |
| **Hero Slider (`BLK-01`)** | Ưu tiên `is_featured = 1`; nếu `< 6` phim thì bù thêm phim mới nhất | `is_featured DESC, created_at DESC LIMIT 9` |
| **Xem Tiếp (`BLK-03`)** | `watch_history.user_id = :current_user_id` | `watch_history.updated_at DESC LIMIT 12` |
| **Phim Mới Cập Nhật (`BLK-09`)** | Mọi phim (`upcoming`, `ongoing`, `completed`) | `updated_at DESC, id DESC LIMIT 15` |
| **Top 10 Phim Bộ (`BLK-10`)** | `type = 'series'` | `views DESC, updated_at DESC LIMIT 10` |
| **Top 10 Phim Lẻ (`BLK-14`)** | `type = 'single'` | `views DESC, updated_at DESC LIMIT 10` |
| **Sôi Nổi Nhất (`BLK-07`)** | Tổng hợp độ nóng: `(m.views * 0.01) + (COUNT(c.id) * 5)` | `hot_score DESC LIMIT 5` |
| **Yêu Thích Nhất (`BLK-07`)** | Đếm `COUNT(favorites.id)` theo `movie_id` | `fav_count DESC, m.views DESC LIMIT 5` |
| **Thể Loại Hot (`BLK-07`)** | Tổng `SUM(movies.views)` gom nhóm theo `category_id` | `total_views DESC LIMIT 8` |
| **Phim Song Ngữ (`BLK-08`)** | `language_type = 'bilingual'` | `updated_at DESC LIMIT 12` |
| **Thế giới Anime (`BLK-15`)** | `categories.slug = 'hoat-hinh'` | `views DESC, created_at DESC LIMIT 13` |

---

### 7.4. Hợp Đồng API (`API Contract`)

> **Tối ưu hiệu năng cho Hosting (InfinityFree):** Thay vì gọi rời rạc 12–15 request khi mở Trang chủ, gom toàn bộ dữ liệu công khai vào **1 endpoint tổng hợp `GET /api/home`**, kết hợp 2 endpoint bổ trợ cho Live Search và xóa Xem Tiếp.

#### 1. `GET /api/home` — Nạp toàn bộ dữ liệu Trang chủ (Public, Optional Auth)
* **Headers:** `Authorization: Bearer <token>` *(không bắt buộc; nếu có token hợp lệ, trả thêm mảng `continue_watching` và cờ `is_favorited` trên Hero)*.
* **Response `200 OK`:**
```json
{
  "status": "success",
  "message": "Lấy dữ liệu trang chủ thành công",
  "data": {
    "total_movies": 105,
    "hero": [
      {
        "id": 101,
        "title": "Năng Khiếu",
        "original_title": "Gift",
        "slug": "nang-khieu",
        "backdrop_url": "https://...",
        "poster_url": "https://...",
        "release_year": 2026,
        "type": "series",
        "status": "ongoing",
        "language_type": "vietsub",
        "latest_episode": 6,
        "tmdb_rating": 7.0,
        "views": 18420,
        "description": "Mô tả ngắn bộ phim...",
        "is_favorited": false
      }
    ],
    "topics": {
      "total": 21,
      "items": [
        { "id": 1, "name": "K-Drama Hàn Quốc", "slug": "k-drama-han-quoc", "bg_gradient": "linear-gradient(135deg,#ec4899,#a855f7)" }
      ]
    },
    "continue_watching": [
      {
        "movie_id": 102,
        "title": "Tam Quốc Diễn Nghĩa 2010",
        "original_title": "Three Kingdoms",
        "slug": "tam-quoc-dien-nghia-2010",
        "poster_url": "https://...",
        "type": "series",
        "episode_number": 5,
        "progress_seconds": 780,
        "duration_seconds": 2795
      }
    ],
    "regional_shelves": [
      { "key": "kr", "title": "Phim Hàn Quốc mới", "country": "Hàn Quốc", "items": [] },
      { "key": "cn", "title": "Phim Trung Quốc mới", "country": "Trung Quốc", "items": [] },
      { "key": "us", "title": "Phim Âu Mỹ mới", "country": "Mỹ", "items": [] }
    ],
    "community": {
      "recent_comments": [
        {
          "id": 55,
          "content": "Phim quá cuốn!",
          "created_at": "2026-12-21 20:15:00",
          "user": { "username": "nguyenvana", "avatar_url": null, "role": "user" },
          "movie": { "title": "100 Ngày Lừa Dối", "slug": "100-ngay-lua-doi", "poster_url": "https://..." }
        }
      ],
      "trending_movies": [],
      "top_favorited_movies": [],
      "hot_categories": []
    },
    "bilingual_movies": [],
    "recently_updated": [],
    "top10_series": [],
    "top10_single": [],
    "editorial_horror": [],
    "latest_series": [],
    "cinema_movies": [],
    "anime_spotlight": []
  }
}
```

#### 2. `GET /api/search/suggest?q=<keyword>` — Gợi ý tìm kiếm trực tiếp (`Live Search`)
* **Điều kiện gọi:** Frontend chỉ gọi khi `q.trim().length >= 2`, debounce `300ms`.
* **Response `200 OK`:**
```json
{
  "status": "success",
  "data": {
    "movies": [
      {
        "id": 2,
        "title": "Biệt Đội Siêu Anh Hùng",
        "original_title": "The Avengers",
        "slug": "biet-doi-sieu-anh-hung",
        "poster_url": "https://...",
        "release_year": 2012,
        "badge_text": "Full"
      }
    ],
    "actors": [
      { "id": 12, "name": "Robert Downey Jr.", "slug": "robert-downey-jr", "avatar_url": "https://..." }
    ]
  }
}
```

#### 3. `DELETE /api/user/history/{movie_id}` — Xóa nhanh 1 phim khỏi khối `Xem Tiếp`
* **Headers:** `Authorization: Bearer <token>` *(bắt buộc)*.
* **Response `200 OK`:** `{ "status": "success", "message": "Đã xóa khỏi danh sách Xem tiếp" }` *(đã có sẵn trên `LibraryController.php` của `film_online`)*.

---

### 7.5. Hệ Thống Design Tokens & Thông Số Responsive (UI Specs)

#### A. Bảng màu chuẩn (`CSS Custom Properties`)
```css
:root {
  /* Nền & Bề mặt */
  --bg-primary: #141414;          /* Nền chính toàn trang */
  --bg-surface: #1b1d24;          /* Nền thẻ / khung Cộng đồng / Song Ngữ */
  --bg-elevated: #232631;         /* Nền dropdown / popover / ô tìm kiếm */
  --border-subtle: rgba(255, 255, 255, 0.10);

  /* Màu chữ */
  --text-primary: #ffffff;
  --text-secondary: #a1a7b3;
  --text-muted: #6c7280;

  /* Màu nhấn thương hiệu & CTA */
  --accent-gold: #facc15;         /* Nút Play, số Top 10, dot active, link Xem tất cả */
  --accent-gold-grad: linear-gradient(135deg, #fde047, #f59e0b);
  --accent-red: #e50914;          /* Thương hiệu / cảnh báo */

  /* Màu 5 thẻ Chủ đề (BLK-02) */
  --topic-1: linear-gradient(135deg, #db2777, #9333ea); /* K-Drama Hàn Quốc */
  --topic-2: linear-gradient(135deg, #0d9488, #10b981); /* Phim Hàn Chữa Lành */
  --topic-3: linear-gradient(135deg, #ea580c, #f59e0b); /* Cổ Trang Trung Quốc */
  --topic-4: linear-gradient(135deg, #e11d48, #fb7185); /* Thanh Xuân Vườn Trường */
  --topic-5: linear-gradient(135deg, #15803d, #22c55e); /* Anime Mới */
}
```

#### B. Quy chuẩn Badge hiển thị trên thẻ phim
| Loại nhãn | Màu nền | Màu chữ | Vị trí đặt |
| :--- | :--- | :--- | :--- |
| `FHD` / `HD` | `#181a20` (viền `rgba(255,255,255,0.2)`) | `#ffffff` | Cạnh dưới poster / Hero |
| `PĐ. Full` / `PĐ. X` | `rgba(20, 22, 28, 0.88)` | `#ffffff` | Góc dưới trái (`16:9`) / Dưới giữa (`2:3`) |
| `Phim bộ` | `#16a34a` (Xanh lá) | `#ffffff` | Cạnh dưới poster |
| `Phim lẻ` | `#f59e0b` (Vàng cam) | `#111827` | Cạnh dưới poster |
| `Song Ngữ` | `#ffffff` | `#111827` | Góc trên phải poster (`BLK-08`) |
| `Sắp chiếu` | `#ffffff` | `#111827` | Dưới giữa poster (`BLK-09`) |
| `IMDb 8.3` | `#f5c518` | `#111111` | Hero / Anime Spotlight |
| `TMDb 7.0` | `#01b4e4` | `#ffffff` | Hero / Anime Spotlight |

#### C. Thông số Lưới & Breakpoints Responsive
| Thành phần | Desktop (`>= 1200px`) | Tablet (`768px – 1199px`) | Mobile (`< 768px`) |
| :--- | :--- | :--- | :--- |
| **Hero Slider** | `100vh` ảnh ngang + 9 thumbnail góc phải dưới | `75vh` ảnh ngang + thumbnail thu gọn | **Coverflow 3D** poster dọc `198×296px` (`rotateY(±28deg)`) + 9 chấm |
| **Chủ đề (`BLK-02`)** | 5 cột ngang (`grid-template-columns: repeat(5, 1fr)`) | 3 cột ngang | 2 cột + ô thứ 6 `+16 chủ đề` |
| **Kệ Quốc gia (`16:9`)** | Chia 2 cột (Sidebar `210px` + Track card rộng `320px`) | Xếp dọc (Tiêu đề trên + Track card `260px`) | Xếp dọc + Vuốt ngang cảm ứng (`240px` / thẻ) |
| **Kệ Poster dọc (`2:3`)** | Card rộng `185px`, `gap: 16px`, mũi tên khi hover | Card `160px`, vuốt ngang | Card `142px` (~2.3 thẻ/màn hình), ẩn mũi tên |
| **Top 10 vát góc** | Card `240px`, số thứ hạng `2.6rem` | Card `210px` | Card `170px`, số thứ hạng `2rem` |
| **Cộng đồng (`BLK-07`)** | Tầng dưới 3 cột ngang (`repeat(3, 1fr)`) | 3 cột thu gọn | Xếp dọc 1 cột (hoặc tab chuyển 3 BXH) |
| **Thanh điều hướng đáy** | Ẩn | Ẩn | **Floating Bottom Dock 4 tab** (`height: 60px`, `bottom: 12px`) |
