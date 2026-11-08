# Kiến trúc mã nguồn FindBack 2.0

Dự án giữ nguyên Node.js HTTP, JavaScript mô-đun, SQLite/PostgreSQL và giao diện HTML/CSS/JavaScript. Không chuyển sang React, TypeScript hoặc Express; không phát triển thêm nghiệp vụ trong đợt này.

## Cấu trúc

```text
FindBack/
├── frontend/
│   ├── public/            HTML, biểu tượng, mô hình, cấu hình Cloudflare, PWA
│   └── src/
│       ├── app/           khởi tạo, định tuyến, điều phối sự kiện
│       ├── components/    thành phần giao diện dùng chung
│       ├── layouts/       bố cục và thanh điều hướng
│       ├── pages/         trang chủ
│       ├── features/      giao diện theo miền nghiệp vụ
│       ├── services/      giao tiếp API và phiên đăng nhập
│       ├── stores/        trạng thái và tài nguyên của trang
│       ├── styles/        CSS chung và mở rộng
│       └── utils/         thao tác DOM dùng chung
├── backend/src/
│   ├── config/            cấu hình HTTP
│   ├── core/              định tuyến và phân tích thân yêu cầu
│   ├── middlewares/       xác thực, phân quyền, kiểm tra dữ liệu
│   ├── modules/           các miền nghiệp vụ
│   ├── database/          kết nối SQLite/PostgreSQL và lược đồ SQL
│   ├── integrations/      gửi thư và lưu trữ hình ảnh
│   ├── jobs/              hàng đợi thông báo và dọn ảnh
│   ├── realtime/          sự kiện SSE của Messenger
│   ├── app.mjs            tạo máy chủ HTTP, không mở cổng
│   └── server.mjs         khởi động máy chủ và tác vụ định kỳ
├── shared/                đường dẫn tài nguyên dùng chung
├── scripts/               xây dựng, kiểm tra, seed, migration, model audit
├── functions/             chuyển tiếp API Cloudflare Pages
├── seed/                  ảnh minh họa
├── tests/integration/     kiểm thử hồi quy HTTP
└── docs/                  đặc tả, hướng dẫn và báo cáo kiểm tra
```

## Các miền nghiệp vụ

| Mô-đun                 | Trách nhiệm                                                      |
| ---------------------- | ---------------------------------------------------------------- |
| auth, users            | Tài khoản, phiên, hồ sơ, xác thực Google và hai bước             |
| posts                  | Tin đăng, ảnh, kiểm duyệt, kiểm tra đầu vào                      |
| matching               | Đặc trưng ảnh, điểm tương đồng, xếp hạng, API tìm kiếm           |
| claims                 | Yêu cầu nhận đồ, hội thoại cũ theo yêu cầu, chuyển trạng thái    |
| messenger              | Hội thoại độc lập, tin nhắn và báo cáo                           |
| geolocation            | Bản đồ, tìm địa điểm, tọa độ, khoảng cách                        |
| appointments, handover | Lịch hẹn và mã xác nhận bàn giao                                 |
| reputation             | Đánh giá và uy tín                                               |
| watches                | Theo dõi đồ thất lạc                                             |
| centers                | Điểm tiếp nhận và kho                                            |
| notifications          | Thông báo, hàng đợi email, đăng ký Web Push                      |
| admin                  | Kiểm duyệt quản trị, thống kê và nhật ký                         |
| common, community      | Tiện ích truy cập/kiểm tra và nhóm đăng ký các đường dẫn mở rộng |

## Cách phân tầng

`*.routes.mjs` chỉ đăng ký phương thức, đường dẫn, quyền và hàm xử lý. `*.controller.mjs` nhận ngữ cảnh yêu cầu HTTP và trả kết quả. Các dịch vụ dùng chung (`*.service.mjs`), kho truy vấn (`*.repository.mjs`) và bộ kiểm tra (`*.validator.mjs`) được tách tại những miền có logic tương ứng. Một số bộ xử lý vẫn có SQL và nghiệp vụ riêng của đường dẫn: ưu tiên bảo toàn giao dịch và hành vi thay vì tạo các lớp trung gian rỗng. Không có cam kết rằng tất cả controller đã được tách tuyệt đối theo kiến trúc nhiều tầng.

Máy chủ định tuyến giữ nguyên danh sách 103 đăng ký API (phương thức, đường dẫn, quyền và thứ tự), cộng với đường dẫn SSE xử lý riêng. Cơ chế transaction và khóa PostgreSQL giữ nguyên trong `database/connection.mjs`. Tệp SQL gốc được di chuyển mà không sửa nội dung.

## Luồng phục vụ giao diện

- `frontend/public/index.html` vẫn tải `/app.js`; tệp đó chuyển tiếp đến `/src/app/bootstrap.js`.
- `frontend/public/style.css` và `/features/v2.css` nạp CSS nguồn đúng thứ tự cũ. Các tệp JavaScript chuyển tiếp ở `public/` giữ các URL tài nguyên cũ; không chứa bản sao nghiệp vụ.
- `app/router.js` điều phối trang; `services/api.js` quản lý phiên và truy cập API; `stores/view-state.js` giữ vòng đời của bộ định thời và URL ảnh tạm.
- Bản đồ tách bộ nạp Leaflet, bộ chọn vị trí và trang bản đồ. Các thay đổi bản đồ từ bản Git mới nhất được giữ nguyên.
- Suy luận ảnh nằm tại `features/matching/embedder.js`; mô hình giữ nguyên URL `/models/mobilenet_v3_small.tflite`.
- `npm run build` sao chép `frontend/public/` và `frontend/src/` vào `dist/` và `dist/src/`, kèm runtime nếu đã cài. Cloudflare Pages vẫn dùng `dist`; `functions/` giữ ở gốc.
- Service Worker cập nhật tên bộ nhớ đệm và danh sách tệp nguồn. Không lưu đệm API và ảnh riêng tư.

## Vận hành

Chạy từ thư mục gốc bằng `npm ci`, `npm start`. Các lệnh cũ (`seed:demo`, `db:migrate`, `model:audit`, `jobs:once`, `check`, `test`, `build`, `format`) vẫn tồn tại. `check:layout` là kiểm tra bổ sung, chạy sau `build`.

Dữ liệu vẫn nằm ở `.local/` hoặc `DATA_DIR`. Không sao chép dữ liệu thật lên Git. `package-lock.json` và các phiên bản thư viện không đổi. Xem [báo cáo kiểm tra](refactoring/verification.md) để biết giới hạn nghiệm thu.
