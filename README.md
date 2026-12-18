# FindBack — Hệ thống tìm kiếm và hoàn trả đồ thất lạc

Ứng dụng Web tiếng Việt hỗ trợ đăng ký/đăng nhập, phân quyền, đăng tin mất/nhặt đồ, tìm kiếm theo khu vực và bản đồ, đối chiếu hình ảnh bằng AI on-device, gửi yêu cầu nhận đồ (`claim`), trao đổi trực tiếp, bàn giao hai phía, thông báo, báo cáo vi phạm, tranh chấp và trang quản trị.

> **Chi tiết cài đặt nâng cao & triển khai cloud:** xem [docs/SETUP.md](docs/SETUP.md). **Kiến trúc & API:** xem [docs/architecture.md](docs/architecture.md) và [docs/API.md](docs/API.md).

---

## 1. Chạy nhanh trên máy cá nhân (Local mặc định — không cần `.env`)

Yêu cầu: **Node.js `>= 22.13.0`** (khuyên dùng 22 LTS). Không cần cài PostgreSQL, Docker hay cấu hình API key bên ngoài để chạy thử.

```powershell
npm ci
npm start
```

Mở trình duyệt tại **http://localhost:3000** (không dùng `127.0.0.1` nếu chưa đổi `FRONTEND_ORIGIN`).

### Cơ chế dữ liệu mẫu cục bộ (`data/sample/`)

- Khi khởi chạy mà không có `.env` (hoặc không đặt `DATABASE_URL`), ứng dụng tự động dùng **SQLite cục bộ** tại `.local/findback.sqlite` và lưu ảnh tại `.local/images/`.
- Ở **lần chạy đầu tiên** (khi chưa có `.local/findback.sqlite`), máy chủ tự sao chép bộ dữ liệu mẫu cố định từ `data/sample/` sang `.local/`:
  - **4 tài khoản mẫu** (1 Admin + 3 User).
  - **8 bản tin `OPEN`** đầy đủ nội dung, tọa độ bản đồ và ảnh minh họa, chia đều cho 3 tài khoản người dùng.
- Mọi thao tác tạo mới/chỉnh sửa trong quá trình dùng thử được lưu ngay trên máy bạn trong `.local/`. Muốn đưa dữ liệu về trạng thái mẫu ban đầu, hãy **tắt server rồi xóa thư mục `.local/`** và chạy lại `npm start`.
- Các tích hợp cần khóa ngoài (gửi Email/OTP, đăng nhập Google OAuth) nếu chưa cấu hình trong `.env` sẽ thông báo rõ trạng thái chưa khả dụng/chưa kích hoạt và không ảnh hưởng tới việc dùng thử các tính năng cốt lõi với 4 tài khoản mẫu.

---

## 2. Tài khoản mẫu có sẵn

Mật khẩu chung cho cả 4 tài khoản mẫu: **`FindBack123!`** (có thể đăng nhập bằng **Email** hoặc **Tên đăng nhập**).

| Vai trò | Email | Tên đăng nhập | Họ tên |
|---|---|---|---|
| **Quản trị viên (Admin)** | `admin@findback.test` | `admin` | Quản trị viên |
| **Người dùng 1** | `an@findback.test` | `minhan` | Nguyễn Minh An |
| **Người dùng 2** | `binh@findback.test` | `thanhbinh` | Trần Thanh Bình |
| **Người dùng 3** | `chi@findback.test` | `linhchi` | Lê Linh Chi |

> **Mẹo test nhiều vai trò cùng lúc:** Dùng cửa sổ trình duyệt thường và cửa sổ ẩn danh (hoặc các Profile Chrome khác nhau) để không bị dùng chung cookie phiên đăng nhập `fb_refresh`.

---

## 3. Cấu hình tùy chọn qua `.env`

Nếu muốn kết nối PostgreSQL / Supabase, gửi email OTP thật (Resend hoặc Gmail App Password), bật đăng nhập Google OAuth, Cloudflare Turnstile hoặc Web Push:

1. Sao chép `.env.example` thành `.env`.
2. Đọc hướng dẫn từng mục trong `.env.example` và điền các khóa API của riêng bạn.
3. Chạy lại `npm start`.

---

## 4. Mô hình AI On-Device (Tùy chọn)

FindBack hỗ trợ trích xuất vector đặc trưng ảnh ngay trên trình duyệt bằng **MediaPipe MobileNet-V3 Small** (`frontend/public/models/mobilenet_v3_small.tflite`, ~4,12 MB).

```powershell
Invoke-WebRequest -Uri "https://storage.googleapis.com/mediapipe-models/image_embedder/mobilenet_v3_small/float32/1/mobilenet_v3_small.tflite" -OutFile "frontend/public/models/mobilenet_v3_small.tflite"
npm run model:audit
```

Kiểm tra suy luận thực tế tại `http://localhost:3000/ai-check.html`. Nếu chưa tải tệp mô hình, tính năng đăng tin và tìm kiếm theo từ khóa/danh mục/khu vực vẫn hoạt động bình thường.

---

## 5. Các lệnh hữu ích khác

| Lệnh | Mục đích |
|---|---|
| `npm run check` | Kiểm tra cú pháp JavaScript toàn dự án |
| `npm test` | Chạy bộ kiểm thử tích hợp (dùng SQLite tạm trong `os.tmpdir()`) |
| `npm run db:check` | Kiểm tra kết nối DB, số lượng bản ghi và cấu hình Storage |
| `npm run build` | Đóng gói giao diện tĩnh sang `dist/` (Cloudflare Pages) |
| `npm run check:layout` | Kiểm tra đường dẫn và tài nguyên tĩnh trong `dist/` |
| `npm run jobs:once` | Chạy một lượt tác vụ nền (email queue, push, dọn ảnh) |

---

## 6. Cấu trúc thư mục chính

```text
backend/src/       Máy chủ Node HTTP, định tuyến, nghiệp vụ, DB SQLite/PostgreSQL
frontend/src/      Giao diện SPA Vanilla ES Modules
frontend/public/   HTML, tài nguyên tĩnh, PWA và mô hình AI
data/sample/       Dữ liệu SQLite và ảnh mẫu nạp tự động ở lần chạy local đầu tiên
shared/            Cấu hình đường dẫn dùng chung
scripts/           Các script kiểm tra, migrate, build
functions/         Chuyển tiếp API cho Cloudflare Pages
tests/integration/ Kiểm thử tích hợp Node
docs/              Tài liệu cài đặt, kiến trúc, CSDL và API
```
