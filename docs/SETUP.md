# Hướng Dẫn Cài Đặt, Chạy Dự Án & Tài Khoản Mẫu

## 1. Yêu Cầu Hệ Thống

- **Node.js:** `>= 22.13.0` (22 LTS).
- **npm:** đi kèm Node.js (`npm ci` để cài đúng phiên bản theo `package-lock.json`).
- **Chế độ Local mặc định:** Không cần PostgreSQL, Docker hay `.env`. Dữ liệu được lưu trực tiếp trên máy chạy server.

---

## 2. Chạy Nhanh Chế Độ Local (Khuyên Dùng Để Test Nhanh)

```powershell
# 1. Cài dependencies
npm ci

# 2. Khởi động máy chủ (mặc định http://localhost:3000)
npm start
```

### Cơ chế hoạt động khi chưa có `.env`

1. Khi không đặt `DATABASE_URL`, backend tự sử dụng **SQLite cục bộ** (`node:sqlite`) tại `.local/findback.sqlite` và lưu ảnh tại `.local/images/`.
2. Ở lần chạy đầu tiên (khi chưa có `.local/findback.sqlite`), máy chủ tự tạo thư mục `.local/` và **sao chép dữ liệu mẫu từ `data/sample/`** sang `.local/` (4 tài khoản + 8 bản tin `OPEN` kèm ảnh và tọa độ bản đồ).
3. Mọi thay đổi phát sinh trong quá trình sử dụng chỉ lưu tại `.local/` trên máy của bạn, không đồng bộ ra ngoài. Để reset dữ liệu về trạng thái mẫu ban đầu, tắt server và xóa thư mục `.local/`, sau đó chạy lại `npm start`.
4. Nếu chưa cấu hình các khóa bên thứ ba trong `.env`:
   - **Email / OTP** (chưa có `RESEND_API_KEY` hoặc `GMAIL_USER` + `GMAIL_APP_PASSWORD`): các thao tác gửi mã OTP đăng ký, quên mật khẩu qua email, thêm email khôi phục sẽ trả thông báo *"Dịch vụ gửi email chưa khả dụng (chưa cấu hình trong .env)"*.
   - **Google OAuth** (chưa có `GOOGLE_CLIENT_ID`): nút đăng nhập Google báo chưa kích hoạt.
   - **Cloudflare Turnstile** (chưa có `TURNSTILE_SECRET_KEY`): bỏ qua bước kiểm tra chống bot ở local.

---

## 3. Tài Khoản Mẫu Có Sẵn

Bộ dữ liệu mẫu trong `data/sample/` đã tạo sẵn **4 tài khoản** (mật khẩu chung: **`FindBack123!`**) và **8 bản tin `OPEN`** chia đều cho 3 tài khoản người dùng:

| Vai trò | Email | Tên đăng nhập | Mật khẩu | Mục đích test |
|---|---|---|---|---|
| **Admin** | `admin@findback.test` | `admin` | `FindBack123!` | Quản trị người dùng, xử lý báo cáo/tranh chấp, xem `Admin Insights` & `Audit Logs` |
| **User 1** | `an@findback.test` | `minhan` | `FindBack123!` | Có sẵn 3 tin (2 `LOST`, 1 `FOUND`) tại Hà Nội |
| **User 2** | `binh@findback.test` | `thanhbinh` | `FindBack123!` | Có sẵn 3 tin (2 `FOUND`, 1 `LOST`) tại Hà Nội |
| **User 3** | `chi@findback.test` | `linhchi` | `FindBack123!` | Có sẵn 2 tin (1 `LOST`, 1 `FOUND`) tại TP.HCM |

> **Lưu ý khi test nhiều tài khoản cùng lúc:** Dùng cửa sổ thường + cửa sổ ẩn danh (hoặc các Chrome Profile tách biệt) để tránh dùng chung cookie `fb_refresh` trên cùng một trình duyệt.

---

## 4. Cấu Hình Nâng Cao Qua `.env` (Tùy Chọn)

Nếu muốn chuyển sang **Supabase / PostgreSQL**, bật gửi **Email OTP thật**, **Google Login**, **Turnstile** hoặc **Web Push**, sao chép tệp [`.env.example`](../.env.example) thành `.env` ở thư mục gốc (không commit `.env` lên Git) và điền các biến cần thiết:

### Biến kết nối Supabase / PostgreSQL (tùy chọn thay cho SQLite)

| Biến | Giá trị mẫu / Mô tả |
|---|---|
| `PORT` | `3000` |
| `FRONTEND_ORIGIN` | `http://localhost:3000` (local) hoặc domain frontend trên production |
| `DATABASE_URL` | `postgresql://postgres.YOUR_PROJECT_REF:[YOUR_DB_PASSWORD]@aws-1-ap-southeast-1.pooler.supabase.com:5432/postgres` *(nên dùng Session Pooler cổng `5432` để hỗ trợ IPv4 và `pg_advisory_xact_lock`; URL-encode ký tự đặc biệt trong mật khẩu)* |
| `STORAGE_DRIVER` | `local` (mặc định), `supabase` hoặc `r2` *(production yêu cầu `supabase` hoặc `r2`)* |
| `SUPABASE_URL` | `https://YOUR_PROJECT_REF.supabase.co` |
| `SUPABASE_PUBLISHABLE_KEY` | Khóa công khai `sb_publishable_...` |
| `SUPABASE_SECRET_KEY` | Khóa bí mật `sb_secret_...` *(hoặc `SUPABASE_SERVICE_ROLE_KEY`)* |
| `SUPABASE_STORAGE_BUCKET` | `findback-images` |
| `JWT_SECRET` | Chuỗi ngẫu nhiên tối thiểu 32 ký tự |
| `MFA_ENCRYPTION_KEY` | Chuỗi/khóa mã hóa TOTP tối thiểu 32 ký tự |

### Biến tính năng mở rộng & Production (tùy chọn)

| Biến | Mục đích |
|---|---|
| `NODE_ENV` | `development` hoặc `production` *(production tắt `Server-Timing` và bật kiểm tra nghiêm ngặt secret/driver)* |
| `PG_POOL_MAX` | Số kết nối tối đa PG Pool (mặc định `10`) |
| `PG_IDLE_TIMEOUT_MS` | Thời gian giữ kết nối nhàn rỗi (mặc định `30000` ms) |
| `IMAGE_CACHE_MAX_MB` | Dung lượng LRU RAM cache ảnh trên server (mặc định `50` MB) |
| `PROXY_SECRET` | Bí mật xác thực giữa Cloudflare Pages Proxy và Render Backend |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Dùng khi chạy `npm run seed:admin` trên DB mới/cloud |
| `GOOGLE_CLIENT_ID`, `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` | Đăng nhập Google OAuth & Cloudflare Turnstile |
| `RESEND_API_KEY` / `GMAIL_USER`, `GMAIL_APP_PASSWORD` | Gửi email OTP, xác minh, khôi phục mật khẩu |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | Web Push notification |
| `ENABLE_AI_ALERTS` | Đặt `1` để bật thông báo tự động khi có cặp đối ứng AI đạt ngưỡng cao |

Khi cấu hình `DATABASE_URL` trỏ tới PostgreSQL/Supabase, chạy thêm:

```powershell
# Chạy migration schema lên PostgreSQL/Supabase
npm run db:migrate

# Kiểm tra kết nối DB & Storage
npm run db:check

# Tạo tài khoản Admin theo ADMIN_EMAIL & ADMIN_PASSWORD trong .env
npm run seed:admin
```

Khi chạy với `DATABASE_URL` (Supabase/PostgreSQL), hệ thống sẽ **không tạo thư mục `.local/`** và không dùng dữ liệu mẫu `data/sample/`.

---

## 5. Tải Mô Hình AI On-Device (Tùy Chọn)

FindBack trích xuất đặc trưng ảnh ngay trên trình duyệt bằng **MediaPipe MobileNet-V3 Small** (`4,12 MB`, vector 1024 chiều).

Đặt tệp mô hình tại `frontend/public/models/mobilenet_v3_small.tflite`:

```powershell
Invoke-WebRequest -Uri "https://storage.googleapis.com/mediapipe-models/image_embedder/mobilenet_v3_small/float32/1/mobilenet_v3_small.tflite" -OutFile "frontend/public/models/mobilenet_v3_small.tflite"
npm run model:audit
```

Kiểm tra suy luận thực tế trên trình duyệt tại `http://localhost:3000/ai-check.html`. Nếu thiếu file mô hình, chức năng đăng tin và tìm kiếm văn bản/vị trí vẫn hoạt động bình thường.

---

## 6. Các Lệnh Kiểm Tra & Build

| Lệnh | Mục đích |
|---|---|
| `npm run check` | Kiểm tra cú pháp toàn bộ JavaScript (`backend/`, `frontend/`, `scripts/`) |
| `npm test` | Chạy integration tests (`tests/integration/*.test.mjs`, tự tạo DB SQLite tạm trong `os.tmpdir()` và tự xóa sau khi xong) |
| `npm run build` | Đóng gói giao diện tĩnh sang `dist/` cho Cloudflare Pages |
| `npm run check:layout` | Kiểm tra đường dẫn và tài nguyên tĩnh sau `npm run build` |
| `npm run jobs:once` | Chạy một lượt job nền (gửi email hàng đợi, push, dọn ảnh cũ, match watch) |
| `npx supabase db push --remote` | Đẩy migration trong `supabase/migrations/` lên Supabase hosted |

---

## 7. Triển Khai Production (Render + Cloudflare Pages)

- **Backend (Render Web Service):** Cấu hình qua [../render.yaml](../render.yaml), đặt `NODE_ENV=production`, `DATABASE_URL` (Supabase Session Pooler cổng `5432`), `STORAGE_DRIVER=supabase`, `SUPABASE_*`, `FRONTEND_ORIGIN`, `PROXY_SECRET`, `JWT_SECRET`, `MFA_ENCRYPTION_KEY`.
- **Frontend (Cloudflare Pages):** Chạy `npm run build` để xuất `dist/` (bao gồm `frontend/public/_headers` giữ nguyên `Content-Security-Policy` và `functions/` proxy API sang Render).
