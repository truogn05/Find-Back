# Kiến Trúc Hệ Thống FindBack

FindBack được thiết kế theo mô hình **Monolith mô-đun hóa không framework nặng**: Backend thuần Node.js ESM (`node:http`) và Frontend thuần Vanilla ES Modules (không cần Webpack/Vite/React), kết nối cơ sở dữ liệu & lưu trữ tệp trực tuyến trên **Supabase**.

```mermaid
flowchart LR
    B["Browser SPA + Service Worker"] -->|"HTML / JS / CSS + /api/v1/*"| P["Cloudflare Pages / Node Static"]
    P -->|"/api/v1/* + SSE /messenger/events"| S["Node.js HTTP Server (node:http)"]
    S -->|"pg Pool (port 5432)"| DB[("Supabase PostgreSQL")]
    S -->|"REST + Service Key"| ST[("Supabase Storage: findback-images")]
    B -.->|"On-device TFLite (1024-d)"| AI["MediaPipe MobileNet-V3 Small"]
```

---

## 1. Kiến Trúc Backend (`backend/src/`)

### 1.1. Cấu trúc thư mục

```text
backend/src/
├── server.mjs               # Điểm vào khởi động HTTP server & dọn dẹp tài nguyên khi tắt
├── app.mjs                  # HTTP handler trung tâm: Security headers, CSP, Server-Timing, API dispatch, Static + ETag
├── config/                  # http.mjs (PORT, origin, đường dẫn web/source), paths
├── core/
│   ├── body-parser.mjs      # Đọc JSON & multipart/form-data (upload ảnh tối đa 3 ảnh/tin)
│   └── router.mjs           # Đăng ký route, kiểm tra quyền (static/public/user/admin), isReadOnly & writeLockKey
├── database/
│   ├── connection.mjs       # Pool PostgreSQL + SQLite fallback (test), read(), transaction({ lockKey }), AsyncLocalStorage metrics
│   ├── vn-admin.mjs         # Danh mục 63/34 tỉnh thành và xã/phường Việt Nam
│   └── migrations/          # 001-core.sql, 002-community.sql, index.mjs (idempotent migrations)
├── middlewares/
│   └── security.mjs         # scrypt password hash, HMAC-JWT, cookie HttpOnly, rate limit, authenticate() + auth cache 20s
├── integrations/
│   ├── email/               # send-email.mjs (SMTP/Resend), template OTP & thông báo
│   ├── storage/images.mjs   # Sanitize ảnh (sharp), save/load/loadThumb/remove (Supabase Storage / R2 / local), LRU 50MB
│   └── supabase/client.mjs  # @supabase/supabase-js admin client & health check
├── jobs/                    # runner.mjs: gửi email hàng đợi, web-push, dọn ảnh cleanup_jobs, watch matching
├── realtime/
│   └── messenger-events.mjs # SSE /api/v1/messenger/events (25s stream, batch presence flush mỗi 20s)
└── modules/                 # Chia theo nghiệp vụ: auth, users, posts, claims, matching, messenger, appointments,
                             # handover, geolocation, notifications, reputation, watches, centers, admin, common
```

### 1.2. Vòng đời xử lý API Request

1. **Bảo mật đầu vào ([app.mjs](../backend/src/app.mjs)):**
   - Gắn header `X-Request-Id`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `X-Frame-Options: DENY`.
   - Kiểm tra `x-proxy-secret` (nếu cấu hình `PROXY_SECRET`) và kiểm tra `Origin === FRONTEND_ORIGIN` cho mọi request ghi (`POST`/`PATCH`/`PUT`/`DELETE`).
   - Nhánh đặc biệt `GET /api/v1/messenger/events` đi thẳng vào SSE stream ([messenger-events.mjs](../backend/src/realtime/messenger-events.mjs)).
2. **Định tuyến & Phân tầng DB ([router.mjs](../backend/src/core/router.mjs)):**
   - `isReadOnly(method, path)`: tất cả `GET`/`HEAD` và `POST /posts/:pid/view` chạy qua `read()` (trực tiếp trên `pg` Pool, không mở transaction).
   - Các route ghi chạy qua `transaction(fn, { lockKey: writeLockKey(method, path) })`: PostgreSQL chạy song song trên pool và chỉ lấy `pg_advisory_xact_lock(hashtext(lockKey))` ở các nghiệp vụ tranh chấp trạng thái (`claims`, `handover`, `appointments`, `posts`, `moderate`).
3. **Xác thực & Cache ([security.mjs](../backend/src/middlewares/security.mjs)):**
   - Route mức `static` (`/categories`, `/areas`, `/areas/:aid/wards`) bỏ qua `authenticate()`.
   - Các route còn lại xác thực Bearer JWT kết hợp cache RAM theo `sid` (TTL `20s`, tối đa `2.000` phiên). Mọi thao tác đăng xuất, đổi mật khẩu, khóa tài khoản, thu hồi phiên hoặc cập nhật hồ sơ đều gọi `invalidateAuthCache()` ngay lập tức.
4. **Đo lường & Phân phối Ảnh:**
   - Khi `NODE_ENV !== 'production'`, `runWithDbMetrics()` dùng `AsyncLocalStorage` gắn header `Server-Timing` (`db;dur=...;desc="queries=..."`, `total;dur=...`).
   - `getPostImage()` gộp kiểm tra quyền + lấy `storage_key` trong **1 query JOIN**, hỗ trợ `?size=thumb` (480px bằng `sharp`), `ETag` / `304 Not Modified`, `Cache-Control` (`public, max-age=31536000, immutable` cho bài công khai; `private, max-age=600` cho bài riêng tư) và LRU RAM cache `50 MB`.

---

## 2. Kiến Trúc Frontend (`frontend/`)

### 2.1. Cấu trúc SPA không Bundler

```text
frontend/
├── public/
│   ├── index.html           # Shell HTML: nạp song song 6 file CSS & modulepreload các module lõi
│   ├── app.js               # Nạp bootstrap.js
│   ├── sw.js                # Service Worker (offline app shell & web push)
│   └── _headers             # CSP & HTTP headers cho Cloudflare Pages (khớp 100% app.mjs)
└── src/
    ├── app/
    │   ├── bootstrap.js     # Áp theme/ngôn ngữ, vẽ ngay header + shell lạc quan trước await refresh()
    │   ├── router.js        # Lịch sử pushState, AbortController, Instant Shell, hover/focus prefetch, non-blocking hydrate()
    │   └── events.js        # Ủy quyền sự kiện form/nút toàn cục
    ├── services/api.js      # HTTP client duy nhất: JWT + refresh lock, timeout 15s, AbortSignal, SWR cache, user hint cache
    ├── stores/view-state.js # Quản lý epoch, timer, object URLs, cleanup, AbortController của trang hiện tại
    ├── layouts/header.js    # Header bền vững (không dựng lại DOM nếu user/ngôn ngữ không đổi; throttle chuông 60s)
    ├── components/          # ui.js, icons.js (Outline SVG), listing-card.js, post-card.js (hydrate tối đa 3 luồng), toast.js, dialog.js
    ├── pages/home.js        # Trang chủ + homeShell()
    └── features/            # index.js (lazy-load module V2 qua import()) + từng thư mục nghiệp vụ
```

### 2.2. Chiến lược tối ưu trải nghiệm chuyển trang (Instant Shell & SWR)

1. **Khởi động lạc quan:** `bootstrap.js` đọc metadata giao diện không nhạy cảm (`findback-user-hint:v1` — tuyệt đối không chứa token) để vẽ ngay header và khung trang `/` hoặc `/posts` trước khi `await refresh()` hoàn tất.
2. **Instant Shell + Skeleton:** Khi chuyển tab trong `router.js`, giao diện vẽ ngay tiêu đề, sidebar bộ lọc (từ `catalogs()` cache `localStorage` TTL 24 giờ) và skeleton shimmer (`.fb-skel`) hoặc dữ liệu SWR sẵn có thay vì xóa trắng màn hình.
3. **Chống nghẽn mạng & Đổi tab nhanh:**
   - `viewState.controller` (`AbortController`) hủy toàn bộ request API và ảnh private còn treo khi người dùng bấm sang trang khác.
   - `hydrate()` chạy bất đồng bộ sau khi mount trang và giới hạn tối đa **3 kết nối song song** cho ảnh private.
   - Rê chuột (`pointerenter`) hoặc `focusin` lên thẻ `a[data-nav]` sẽ gọi `prefetchApi()` tải trước dữ liệu trang đích vào SWR cache (`30s` fresh / `300s` stale).
4. **Lazy-load module nặng:** Các màn hình V2 (`/map` với Leaflet, `/messenger`, `/settings`, `/admin/insights`, `/watches`, `/centers`, `/handover`) chỉ được `import()` động khi truy cập.

### 2.3. Quy tắc đồng bộ `temp/` ↔ `frontend/`

- Thư mục `temp/` giữ bản xem trước giao diện tĩnh; mọi thay đổi UI/CSS/component phải đồng bộ 1-1 theo bảng tra cứu trong [../temp/SYNC_MAP.md](../temp/SYNC_MAP.md).
- Không chép đè các adapter kết nối mạng/auth của `frontend/` (`api.js`, `bootstrap.js`, `login-page.js` OTP/Google/Turnstile, `embedder.js`, `messenger.js` SSE) bằng bản mock của `temp/`.

---

## 3. Thuật Toán AI Matching (`matching/scoring.mjs` & `embedder.js`)

1. **Trích xuất vector (Client-side):** Khi người dùng chọn ảnh đăng tin hoặc tìm kiếm bằng ảnh, trình duyệt chạy **MediaPipe MobileNet-V3 Small** tạo vector chuẩn hóa L2 **1024 chiều**, gửi kèm payload khi `POST /posts` hoặc `PUT /posts/:pid/images/:iid/embedding`.
2. **Xếp hạng ứng viên (Backend):** Đối chiếu tin `LOST` với `FOUND` (hoặc ngược lại) trong cửa sổ thời gian ±30 ngày bằng tổ hợp có trọng số:

$$S = 0.60 \cdot V + 0.15 \cdot C + 0.15 \cdot L + 0.10 \cdot T$$

Trong đó: $V$ là độ tương đồng cosine hình ảnh, $C$ là khớp danh mục, $L$ là khoảng cách/khu vực, $T$ là độ gần thời gian sự việc.
