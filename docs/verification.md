# Kiểm kê thực tế

Môi trường: Node.js 22.16.0, Linux, SQLite tích hợp, ImageMagick để giải mã ảnh trong kiểm thử, 12/12/2026. Không có mạng npm (EAI_AGAIN), không có tệp mô hình. Tập dữ liệu kiểm thử là giả lập, không phải ảnh thực tế.

- PASS: `node --check` các tệp JavaScript; `npm run seed:demo`; HTTP health; `npm test` với IMAGE_MAGICK=1 (5 nhóm, xem test-results.txt).
- T01: kiểm tra đăng ký, email trùng, đăng nhập, refresh, thu hồi token, logout, vai trò, Origin.
- T02/T03: tin không ảnh, tin nhặt thiếu ảnh, sửa trái quyền, duyệt, ảnh riêng tư, multipart, loại ảnh giả.
- T04/T05: kiểm tra kích thước vector, công thức, xếp hạng và tìm ảnh bằng vector tổng hợp. **Không phải chạy mô hình thật.**
- T06/T07/T08: yêu cầu cạnh tranh, accept đồng thời, chat riêng, chống lặp tin nhắn, xác nhận hai bên, replay.
- T09/T10/T17: ý định hủy, tranh chấp, admin hủy, báo cáo, thông báo, audit, khóa tài khoản.
- T11: kiểm tra Origin, quyền ảnh và MIME giả một phần; chưa audit toàn diện, chưa kiểm tra EXIF và giới hạn pixel bằng sharp.
- T12/T13/T14/T15/T16: chưa chạy đầy đủ. Chromium trong môi trường từ chối truy cập localhost (`ERR_BLOCKED_BY_ADMINISTRATOR`), do đó chưa có kết quả kiểm thử giao diện end-to-end. Chưa chạy PostgreSQL, R2, Pages/Render. Chưa có đo p95, chất lượng mô hình hoặc tập ảnh đánh giá độc lập.

Chạy lại sau npm install: `npm test`, `npm run check`, `npm run build`, mở trang `/ai-check.html` và chạy hai ảnh. Đăng nhập các tài khoản mẫu ở các cửa sổ trình duyệt độc lập để kiểm tra đầy đủ UI.
