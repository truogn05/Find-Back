# Hướng Dẫn Cài Đặt, Chạy Dự Án & Tài Khoản Test

## 1. Yêu Cầu Hệ Thống

- **Node.js:** `>= 22.13.0` (22 LTS).
- **npm:** đi kèm Node.js (`npm ci` để cài đúng phiên bản theo `package-lock.json`).
- **Supabase Project (Online):**
  - Tên project: **`findBack`**
  - Project Ref: **`zjuxdwwoisoovzirtfdh`**
  - Region: **`ap-southeast-1`** (Singapore)
  - Lưu trữ ảnh: Supabase Storage Private Bucket **`findback-images`** (hoặc Cloudflare R2).

---

## 2. Cấu Hình Biến Môi Trường (`.env`)

Tạo tệp `.env` ở thư mục gốc (không commit lên Git).

### Biến bắt buộc để chạy Supabase Online

| Biến | Giá trị / Mô tả |
|---|---|
| `PORT` | `3000` |
| `FRONTEND_ORIGIN` | `http://localhost:3000` (local dev) hoặc domain Cloudflare Pages trên production |
| `DATABASE_URL` | `postgresql://postgres.zjuxdwwoisoovzirtfdh:<MAT_KHAU>@aws-1-ap-southeast-1.pooler.supabase.com:5432/postgres` *(dùng Session Pooler cổng `5432` để hỗ trợ IPv4 và `pg_advisory_xact_lock`; URL-encode ký tự đặc biệt trong mật khẩu)* |
| `STORAGE_DRIVER` | `supabase` *(production yêu cầu `supabase` hoặc `r2`)* |
| `SUPABASE_URL` | `https://zjuxdwwoisoovzirtfdh.supabase.co` |
| `SUPABASE_PUBLISHABLE_KEY` | Khóa công khai `sb_publishable_...` |
| `SUPABASE_SECRET_KEY` | Khóa bí mật `sb_secret_...` *(hoặc `SUPABASE_SERVICE_ROLE_KEY`)* |
| `SUPABASE_STORAGE_BUCKET` | `findback-images` |
| `JWT_SECRET` | Chuỗi ngẫu nhiên tối thiểu 32 ký tự |
| `MFA_ENCRYPTION_KEY` | Chuỗi/khóa mã hóa TOTP tối thiểu 32 ký tự |

### Biến tùy chọn (Tính năng mở rộng & Production)

| Biến | Mục đích |
|---|---|
| `NODE_ENV` | `development` hoặc `production` *(production tắt `Server-Timing` và bật kiểm tra nghiêm ngặt secret/driver)* |
| `PG_POOL_MAX` | Số kết nối tối đa PG Pool (mặc định `10`) |
| `PG_IDLE_TIMEOUT_MS` | Thời gian giữ kết nối nhàn rỗi (mặc định `300000` ms = 5 phút) |
| `IMAGE_CACHE_MAX_MB` | Dung lượng LRU RAM cache ảnh trên server (mặc định `50` MB) |
| `PROXY_SECRET` | Bí mật xác thực giữa Cloudflare Pages Proxy và Render Backend |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Dùng khi chạy `npm run seed:admin` |
| `GOOGLE_CLIENT_ID`, `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` | Đăng nhập Google OAuth & Cloudflare Turnstile |
| `RESEND_API_KEY` / `GMAIL_USER`, `GMAIL_APP_PASSWORD` | Gửi email OTP, xác minh, khôi phục mật khẩu |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | Web Push notification |
| `ENABLE_AI_ALERTS` | Đặt `1` để bật thông báo tự động khi có cặp đối ứng AI đạt ngưỡng cao |

---

## 3. Tải Mô Hình AI On-Device (Tùy Chọn Nhưng Khuyên Dùng)

FindBack trích xuất đặc trưng ảnh ngay trên trình duyệt bằng **MediaPipe MobileNet-V3 Small** (`4,12 MB`, vector 1024 chiều).

Đặt tệp mô hình tại `frontend/public/models/mobilenet_v3_small.tflite`:

```powershell
Invoke-WebRequest -Uri "https://storage.googleapis.com/mediapipe-models/image_embedder/mobilenet_v3_small/float32/1/mobilenet_v3_small.tflite" -OutFile "frontend/public/models/mobilenet_v3_small.tflite"
npm run model:audit
```

Kiểm tra suy luận thực tế trên trình duyệt tại `http://localhost:3000/ai-check.html`. Nếu thiếu file mô hình, chức năng đăng tin và tìm kiếm văn bản/vị trí vẫn hoạt động bình thường.

---

## 4. Cài Đặt, Đồng Bộ DB & Chạy Dự Án

```powershell
# 1. Cài dependencies
npm ci

# 2. Chạy migration schema lên Supabase PostgreSQL
npm run db:migrate

# 3. Kiểm tra kết nối PostgreSQL, Storage bucket & Supabase API
npm run db:check

# 4. Tạo tài khoản Admin (đọc ADMIN_EMAIL & ADMIN_PASSWORD từ .env)
npm run seed:admin

# 5. Khởi động máy chủ (http://localhost:3000)
npm start
```

Khi chạy thành công với Supabase, hệ thống sẽ không tạo thư mục `.local/` trên máy.

### Các lệnh kiểm tra & build

| Lệnh | Mục đích |
|---|---|
| `npm run check` | Kiểm tra cú pháp toàn bộ JavaScript (`backend/`, `frontend/`, `scripts/`) |
| `npm test` | Chạy integration tests (`tests/integration/*.test.mjs`, tự tạo DB SQLite tạm trong `os.tmpdir()` và tự xóa sau khi xong) |
| `npm run build` | Đóng gói giao diện tĩnh sang `dist/` cho Cloudflare Pages |
| `npm run check:layout` | Kiểm tra đường dẫn và tài nguyên tĩnh sau `npm run build` |
| `npm run jobs:once` | Chạy một lượt job nền (gửi email hàng đợi, push, dọn ảnh cũ, match watch) |
| `npx supabase db push --remote` | Đẩy migration trong `supabase/migrations/` lên Supabase hosted |

---

## 5. Tài Khoản Test

Trên môi trường mới hoặc Supabase trực tuyến, tạo tài khoản quản trị bằng `npm run seed:admin` (cấu hình qua `ADMIN_EMAIL` / `ADMIN_PASSWORD` trong `.env`), và tạo tài khoản người dùng thường trực tiếp tại trang `/register` (kèm xác thực OTP email).

Bảng tài khoản test chuẩn dùng cho kiểm thử nghiệp vụ nhiều vai trò:

| Vai trò | Email | Mật khẩu mặc định (test) | Mục đích kiểm thử |
|---|---|---|---|
| **Admin** | `admin@findback.test` *(hoặc `ADMIN_EMAIL`)* | `FindBack123!` *(tùy chỉnh trong `.env`)* | Duyệt/từ chối tin `PENDING`, xử lý báo cáo/tranh chấp, khóa tài khoản, xem `Admin Insights` & `Audit Logs` |
| **Người mất đồ (User 1)** | `an@findback.test` | `FindBack123!` | Đăng tin `LOST`, gửi yêu cầu nhận đồ (`claim`), trò chuyện, xác nhận đã nhận lại đồ |
| **Người nhặt được (User 2)** | `binh@findback.test` | `FindBack123!` | Đăng tin `FOUND` kèm ảnh, duyệt/từ chối claim đến, tạo lịch hẹn & mã QR bàn giao |
| **Người tham gia khác (User 3)** | `chi@findback.test` | `FindBack123!` | Gửi claim cạnh tranh, kiểm tra tự động hủy khi claim khác được chấp nhận, thử mở tranh chấp / báo cáo |

> **Lưu ý khi test nhiều tài khoản cùng lúc:** Dùng cửa sổ thường + cửa sổ ẩn danh (hoặc các Chrome Profile tách biệt) để tránh dùng chung cookie `fb_refresh` trên cùng một trình duyệt.

---

## 6. Triển Khai Production (Render + Cloudflare Pages)

- **Backend (Render Web Service):** Cấu hình qua [../render.yaml](../render.yaml), đặt `NODE_ENV=production`, `DATABASE_URL` (Supabase Session Pooler cổng `5432`), `STORAGE_DRIVER=supabase`, `SUPABASE_*`, `FRONTEND_ORIGIN`, `PROXY_SECRET`, `JWT_SECRET`, `MFA_ENCRYPTION_KEY`.
- **Frontend (Cloudflare Pages):** Chạy `npm run build` để xuất `dist/` (bao gồm `frontend/public/_headers` giữ nguyên `Content-Security-Policy` và `functions/` proxy API sang Render).
