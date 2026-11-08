# Báo cáo đối chiếu tái cấu trúc

## Cơ sở

Nguồn: `findback-main.zip`, mã commit ghi trong ZIP Git: `0c3d1d30822f3b1fa16a367b03e776c3192d6c3c`. Dự án là v2.0.0 và có sẵn package-lock.json, mô hình TFLite và các chỉnh sửa bản đồ mới. Không sử dụng bản v2 cũ để thay thế. Phiên bản và các phụ thuộc không đổi.

## Kết quả thực tế

Môi trường kiểm tra: Linux, Node.js 22.16.0, SQLite, dữ liệu tạm. Không dùng cơ sở dữ liệu hoặc tài khoản thật.

| Kiểm tra                        | Trước                     | Sau                                          |
| ------------------------------- | ------------------------- | -------------------------------------------- |
| `npm run check`                 | Đạt                       | Đạt                                          |
| `IMAGE_MAGICK=1 npm test`       | 10/11                     | 10/11                                        |
| `npm run build`                 | Đạt, thiếu runtime cục bộ | Đạt, thiếu runtime cục bộ                    |
| Danh sách đăng ký API           | 103                       | 103, khớp phương thức/đường dẫn/quyền/thứ tự |
| Mô hình                         | 4.117.670 byte            | Giữ nguyên từng byte                         |
| Hai lược đồ SQL                 | Gốc                       | Khớp từng byte                               |
| Hai tệp CSS và HTML trang chính | Gốc                       | Khớp từng byte ở vị trí mới                  |
| Dữ liệu tạo bằng bản gốc        | 4 tài khoản, 5 tin, 5 ảnh | Đọc được, giữ nguyên ID và khóa lưu ảnh      |
| Tài nguyên HTTP/đóng gói        | —                         | 61 tài nguyên và 7 đường dẫn trang đạt       |

Bài V2-01 dừng ở kiểm tra GET `/vendor/leaflet/leaflet.js`: HTTP 404 thay vì 200 vì thiếu gói npm Leaflet. Lỗi giống hệt trước và sau; không bỏ điều kiện kiểm thử, không tạo tài nguyên giả. Các kiểm thử HTTP v1/v2 chỉ cập nhật đường dẫn script khởi động, không sửa các điều kiện xác nhận. ImageMagick là chế độ xử lý ảnh thay thế đã có sẵn từ bản gốc. Chưa kiểm chứng toàn bộ V2-01 sau vị trí thất bại; đã kiểm tra độc lập API `/map/posts` trả các tin và URL ảnh từ dữ liệu gốc.

SHA-256 của mô hình trước và sau: `bbbb4c51a55a53905af1daec995ca1aae355046f8839bb8c9f5ce9271394bc40`.

## Các quyết định và giới hạn

- Giữ nguyên JavaScript, Node HTTP, SQLite/PostgreSQL, SSE và phụ thuộc. Không thêm React/Express/TypeScript/ESLint, không thay đổi nghiệp vụ.
- Bộ xử lý HTTP đã tách khỏi đăng ký đường dẫn. Một số controller vẫn chứa truy vấn trực tiếp; không tạo tầng giả cho đủ tên tệp.
- Cấu hình Prettier hiện có được giữ; các tệp đã di chuyển và tách được trình bày theo quy ước bốn dấu cách. `npm ci` không hoàn tất trong môi trường kiểm tra, vì vậy không tuyên bố đã chạy Prettier hay `format:check`. Trên máy phát triển chạy `npm ci`, `npm run format`.
- Chromium trả `ERR_BLOCKED_BY_ADMINISTRATOR` khi mở localhost. Chưa kiểm chứng giao diện thực tế bằng trình duyệt, suy luận MediaPipe, dữ liệu bản đồ trực tuyến, Google, gửi email/push, PostgreSQL/R2 và triển khai thật.
- Kiểm tra tĩnh mã nguồn giao diện không phát hiện tham chiếu tên bị mất do tách tệp; kiểu `BarcodeDetector` chưa có trong bộ định nghĩa DOM của công cụ kiểm tra (API đã có từ trước, có nhánh kiểm tra hỗ trợ). Không coi đây là kiểm tra TypeScript hoàn chỉnh.
- Không sửa báo cáo học thuật hoặc đặc tả nghiệp vụ lịch sử. README và tài liệu hướng dẫn hiện hành đã cập nhật đường dẫn mới.

## Lệnh nghiệm thu trên máy có mạng

```powershell
npm ci
npm run format
npm run format:check
npm run check
npm test
npm run build
npm run check:layout
npm run model:audit
npm start
```

Thử mở trang chủ, đăng nhập, đăng tin, bản đồ, Messenger và `/ai-check.html`. Khi chuyển từ thư mục cũ, dừng máy chủ, sao lưu rồi giữ nguyên `.env` và `.local/` hoặc `DATA_DIR`; không chạy seed demo trên dữ liệu thật.
