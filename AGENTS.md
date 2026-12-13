# Quy tắc phát triển dự án `film_online`

## 1. Tự động cập nhật tài liệu dự án
Trong quá trình phát triển dự án này, mỗi khi hoàn thành một thay đổi có ý nghĩa, agent **phải tự động cập nhật** các file tài liệu tương ứng trong thư mục `docs/` (không cần người dùng nhắc lại):

* **Ghi nhận lưu ý vào `docs/luu_y_phat_trien.md`:**
  * Khi phát sinh bất kỳ lưu ý nào về **bảo mật** (API key, JWT, phân quyền, mật khẩu, CORS, `.gitignore`, upload file).
  * Khi có lưu ý về **cấu hình môi trường** (XAMPP/Laragon, `.htaccess`, PHP extensions, MySQL migration / `ALTER TABLE`).
  * Khi phát hiện **giới hạn kỹ thuật** hoặc lỗi thường gặp cần tránh trong quá trình triển khai/production.

* **Ghi nhận cải tiến vào `docs/cai_tien_du_an.md`:**
  * Khi bổ sung **tính năng mới**, **tối ưu hiệu năng**, **nâng cấp UX/UI**, hoặc **cải tiến kiến trúc/API/Database** vượt ngoài hoặc cập nhật so với bản kế hoạch ban đầu.
  * Ghi ngắn gọn theo đúng Giai đoạn/nhóm chức năng, nêu rõ file liên quan và giá trị mang lại.

## 2. Nguyên tắc viết tài liệu
* Viết bằng tiếng Việt rõ ràng, súc tích, tránh ghi trùng lặp ý đã có trong file.
* Khi chỉnh sửa cấu trúc API hoặc trường dữ liệu JSON mới, đồng bộ lại cả `docs/api-spec.md` nếu cần.
