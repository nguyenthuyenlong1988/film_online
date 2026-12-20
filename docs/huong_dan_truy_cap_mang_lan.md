# 📶 Hướng dẫn truy cập Website từ điện thoại & thiết bị khác trong cùng mạng Wi-Fi (LAN)

Tài liệu này hướng dẫn chi tiết cách để **điện thoại, máy tính bảng, Smart TV hoặc laptop khác trong cùng mạng Wi-Fi** có thể mở và xem phim trực tiếp từ máy tính đang chạy **XAMPP** mà không cần đưa lên Hosting.

---

## 1. Sơ đồ kết nối mạng nội bộ (LAN)

```mermaid
flowchart LR
    P1[📱 Điện thoại / iPad] -->|Cùng Wi-Fi| R[📡 Router Wi-Fi]
    P2[💻 Laptop khác] -->|Cùng Wi-Fi| R
    R -->|HTTP Port 80| FW[🛡️ Windows Firewall - Đã mở Port 80]
    FW --> PC[🖥️ Máy chạy XAMPP - VD: 192.168.1.5]
    PC --> FE[frontend/index.html + js/config.js]
    FE -->|Tự gọi http://192.168.1.5/film_online/backend/api| BE[Backend PHP 8 + MySQL]
```

> 💡 **Lưu ý:** Dự án đã gom cấu hình API tại `frontend/js/config.js` dùng `window.location.origin` (không ghi cứng `localhost`) và bật `Access-Control-Allow-Origin: *` trong `backend/config/cors.php`, nên bạn **không cần sửa code** khi đổi sang IP LAN.

---

## 2. Các bước thực hiện (Chỉ cần làm 1 lần)

### Bước 1: Bật Apache & MySQL trên XAMPP
1. Mở **XAMPP Control Panel**.
2. Đảm bảo cả **Apache** và **MySQL** đều đang ở trạng thái **Running** (nền xanh lá).
3. Kiểm tra nhanh trên chính máy tính: http://localhost/film_online/frontend/index.html chạy bình thường.

---

### Bước 2: Lấy địa chỉ IPv4 LAN của máy chủ
1. Nhấn `Win + R` → gõ `cmd` → nhấn **Enter**.
2. Gõ lệnh:
   ```cmd
   ipconfig
   ```
3. Tìm mục **Wireless LAN adapter Wi-Fi** (nếu dùng Wi-Fi) hoặc **Ethernet adapter** (nếu cắm dây mạng) → xem dòng **IPv4 Address**:
   ```text
   IPv4 Address. . . . . . . . . . . : 192.168.1.5
   ```
   *(Số IP thực tế trên máy bạn có thể là `192.168.0.x`, `192.168.1.x` hoặc `10.0.0.x`.)*

---

### Bước 3: Kiểm tra Apache cho phép kết nối từ mạng ngoài
1. Mở **XAMPP Control Panel** → dòng **Apache** bấm **Config** → chọn **`Apache (httpd.conf)`**.
2. Nhấn `Ctrl + F` tìm dòng `Listen`:
   * Đảm bảo đang là:
     ```apache
     Listen 80
     ```
     *(Nếu thấy `Listen 127.0.0.1:80` thì sửa lại thành `Listen 80`, lưu file và **Restart Apache**.)*
   * Nếu bạn đang chạy Apache ở cổng khác (VD: `8080`) thì ở Bước 5 nhớ thêm `:8080` vào sau địa chỉ IP.

---

### Bước 4: Mở cổng 80 trên Windows Defender Firewall

Chọn **1 trong 2 cách** dưới đây:

#### Cách A — Nhanh nhất bằng PowerShell (1 dòng)
1. Nhấn Start → gõ **PowerShell** → chuột phải chọn **Run as administrator**.
2. Dán lệnh sau và nhấn **Enter**:
   ```powershell
   New-NetFirewallRule -DisplayName "XAMPP Apache LAN (Port 80)" -Direction Inbound -Protocol TCP -LocalPort 80 -Action Allow
   ```

#### Cách B — Thao tác bằng giao diện Windows
1. Nhấn Start → gõ **Windows Defender Firewall with Advanced Security** và mở lên.
2. Ở cột trái chọn **Inbound Rules** → ở cột phải chọn **New Rule...**
3. Chọn **Port** → **Next** → chọn **TCP**, mục *Specific local ports* nhập `80` → **Next**.
4. Chọn **Allow the connection** → **Next** → tích chọn **Private** (và **Domain** nếu cần) → **Next**.
5. Đặt tên `XAMPP Apache LAN (Port 80)` → bấm **Finish**.

> ⚠️ **Mẹo quan trọng:** Vào **Windows Settings → Network & internet → Wi-Fi → [Tên Wi-Fi của bạn]** và đặt **Network profile type** là **Private network** (mạng riêng tư) để Windows không tự chặn kết nối từ điện thoại trong cùng Wi-Fi.

---

### Bước 5: Truy cập từ điện thoại / máy tính bảng
1. Đảm bảo điện thoại đang kết nối **cùng mạng Wi-Fi** với máy tính chạy XAMPP (tắt 4G/5G tạm thời nếu cần).
2. Mở trình duyệt (**Chrome / Safari**) trên điện thoại và nhập đúng địa chỉ (thay `192.168.1.5` bằng IPv4 ở Bước 2):
   * **Trang xem phim:** `http://192.168.1.5/film_online/frontend/index.html`
   * **Trang quản trị Admin:** `http://192.168.1.5/film_online/frontend/admin/index.html`
   * **Kiểm tra nhanh Backend API:** `http://192.168.1.5/film_online/backend/api/health`

---

## 3. Xử lý các lỗi thường gặp

| Triệu chứng trên điện thoại | Nguyên nhân phổ biến | Cách khắc phục |
| :--- | :--- | :--- |
| Quay mãi rồi báo **This site can't be reached / Timed out** | Windows Firewall đang chặn Port 80 hoặc mạng đang để chế độ *Public* | Thực hiện lại **Bước 4**, chuyển Wi-Fi sang **Private network** và kiểm tra Apache đang chạy |
| Mở được trang nhưng **chỉ thấy Header & Footer, không có phim** | Trình duyệt điện thoại giữ cache file `config.js`/`api.js` cũ hoặc API bị lỗi CORS | Tải lại cứng (xóa cache tab hoặc mở tab ẩn danh), kiểm tra `http://<IP>/film_online/backend/api/health` trả về JSON `"status": "success"` |
| Máy tính ở Wi-Fi nhà mở không vào được dù đã tắt Firewall | Router bật tính năng **AP Isolation / Client Isolation** (cách ly các thiết bị Wi-Fi) hoặc dùng Wi-Fi Khách (*Guest Wi-Fi*) | Kết nối cả 2 thiết bị vào Wi-Fi chính (không dùng mạng Guest), hoặc tắt *AP Isolation* trong trang cấu hình Router |
| Hôm nay vào được, **hôm sau lại không vào được** | Router cấp lại IP LAN mới sau khi máy tính tắt/mở lại | Chạy lại `ipconfig` xem IP mới, hoặc vào cài đặt Router gắn **DHCP Reservation (IP tĩnh)** cho máy chủ |
| Vào trang `http://<IP>/film_online/frontend/index.html` bị đổi sang `https://` rồi báo lỗi | Trình duyệt tự ép HTTPS (chế độ *HTTPS-Only Mode*) | Nhập rõ tiền tố `http://` ở đầu địa chỉ và chọn **Continue to site** |
