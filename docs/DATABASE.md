# Thiết Kế Cơ Sở Dữ Liệu & Truy Vấn SQL

## 1. Kiến Trúc Kết Nối Dual-Driver (`connection.mjs`)

- **Môi trường vận hành chính (Online / Production):** Kết nối **Supabase PostgreSQL** qua thư viện `pg` (`Pool` tối đa `10` kết nối, `keepAlive: true`, `idleTimeoutMillis: 300000`, làm ấm 2 kết nối khi `init()`).
- **Môi trường integration test:** Nếu không đặt `DATABASE_URL`, backend tự fallback sang `node:sqlite` (`WAL` mode + `busy_timeout=5000`) trong `DATA_DIR` tạm thời.
- **Quy ước SQL tương thích kép:**
  - Mọi truy vấn viết bằng SQL chuẩn, dùng placeholder `?` (hàm `api(c)` tự chuyển `?` → `$1, $2, ...` khi chạy PostgreSQL).
  - Mọi câu `INSERT` đều liệt kê rõ tên cột.
  - Không dùng `pgvector`; vector embedding 1024 chiều lưu dưới dạng JSON text trong `post_images.embedding` và tính cosine similarity tại tầng Node.js.

---

## 2. Danh Mục Các Bảng Dữ Liệu (43 Bảng + `schema_migrations`)

Schema được khởi tạo và nâng cấp idempotent bởi [001-core.sql](../backend/src/database/migrations/001-core.sql), [002-community.sql](../backend/src/database/migrations/002-community.sql) và [index.mjs](../backend/src/database/migrations/index.mjs).

### 2.1. Tài khoản, Xác thực & Bảo mật

| Bảng | Vai trò |
|---|---|
| `users` | Tài khoản người dùng (`id`, `email`, `username`, `password_hash`, `display_name`, `role` `USER`/`ADMIN`, `status` `ACTIVE`/`LOCKED`, thông tin hồ sơ, `province_id`, `ward`, `avatar_key`) |
| `sessions` | Phiên đăng nhập & refresh token rotation (`id`, `user_id`, `family_id`, `token_hash`, `expires_at`, `revoked_at`, `replaced_by`) |
| `account_settings` | Cài đặt riêng tư, `verified_at`, `locale`, `theme`, thông tin xác thực tài khoản |
| `account_tokens` | Token một lần cho `VERIFY` email và `RESET` mật khẩu |
| `otp_codes` | Mã OTP 6 chữ số có giới hạn số lần thử (`REGISTER`, `LOGIN`, `VERIFY_PHONE`, `VERIFY_EMAIL`, `RESET_PASSWORD`) |
| `user_recovery_emails` | Danh sách email khôi phục đã xác thực của từng user |
| `google_identities` | Liên kết tài khoản Google OAuth (`subject` ↔ `user_id`) |
| `totp_settings` | Bí mật TOTP 2FA đã mã hóa (`secret_cipher`), `enabled`, `last_counter` |
| `recovery_codes` | Mã khôi phục 2FA (lưu hash) |
| `mfa_challenges` | Phiên chờ xác thực bước 2 khi đăng nhập |
| `security_events` | Nhật ký sự kiện bảo mật (`LOGIN`, đổi mật khẩu, bật MFA, ...) |
| `deletion_requests` | Yêu cầu xóa/ẩn danh tài khoản |
| `digest_preferences` | Tùy chọn nhận email tổng hợp định kỳ |

### 2.2. Tin Đăng, Vị Trí & Hình Ảnh

| Bảng | Vai trò |
|---|---|
| `categories` | Danh mục đồ vật chuẩn (`Ví & Giấy tờ`, `Điện thoại & Laptop`, `Thú cưng`, `Chìa khóa`, `Balo & Túi xách`, `Trang sức`, `Khác`) |
| `areas` | Tỉnh/Thành phố Việt Nam (`id`, `name`, `zone`, `code`, `active`) |
| `posts` | Tin mất / nhặt đồ (`type` `LOST`/`FOUND`, `status`, `title`, `description`, `ward`, `location_detail`, `has_reward`, `view_count`, `event_at`, `version` optimistic locking) |
| `post_images` | Ảnh đính kèm (`storage_key`, `bytes`, `sort_order`, `embedding`, `model_version`) |
| `post_locations` | Tọa độ bản đồ của tin (`lat`, `lng`, `precision_m`) |
| `saved_posts` | Tin đã lưu của người dùng |

### 2.3. Yêu Cầu Nhận Đồ, Bàn Giao, Trò Chuyện & Cộng Đồng

| Bảng | Vai trò |
|---|---|
| `claims` | Yêu cầu nhận đồ / liên kết tin mất-nhặt (`found_post_id`, `lost_post_id`, `claimant_id`, `finder_id`, `evidence`, `status`, xác nhận 2 phía & đề nghị hủy 2 phía) |
| `messages` | Tin nhắn trao đổi gắn trực tiếp với từng `claim_id` (chống trùng bằng `client_msg_id`) |
| `appointments` | Lịch hẹn gặp bàn giao gắn với `claim_id` |
| `handover_codes` | Mã xác nhận QR bàn giao hai phía |
| `reviews` | Đánh giá uy tín sau khi claim `COMPLETED` |
| `conversations`, `conversation_members`, `chat_messages` | Hộp thư Messenger giữa 2 người dùng (tin nhắn văn bản/ảnh, thu hồi, trạng thái đọc/gõ) |
| `blocks`, `chat_reports` | Chặn người dùng và báo cáo tin nhắn chat |
| `presence` | Thời điểm online gần nhất (`user_id`, `seen_at`) |
| `watches` | Từ khóa/khu vực/danh mục theo dõi tin mới |
| `centers`, `center_members`, `center_items` | Điểm tiếp nhận đồ thất lạc và quản lý kệ lưu đồ |

### 2.4. Thông Báo, Kiểm Duyệt & Hệ Thống

| Bảng | Vai trò |
|---|---|
| `notifications` | Thông báo người dùng (chống trùng bằng `UNIQUE(user_id, event_key)`) |
| `push_subscriptions`, `push_deliveries` | Đăng ký Web Push và trạng thái gửi thông báo đẩy |
| `email_jobs` | Hàng đợi gửi email bất đồng bộ |
| `reports`, `disputes`, `user_reports` | Báo cáo tin/tin nhắn, tranh chấp bàn giao và báo cáo hành vi người dùng |
| `audit_logs` | Nhật ký hành động quản trị & kiểm duyệt |
| `cleanup_jobs` | Hàng đợi dọn ảnh mồ côi trên Storage |
| `schema_migrations` | Theo dõi phiên bản migration đã áp dụng |

---

## 3. Máy Trạng Thái Nghiệp Vụ (State Machines)

### 3.1. Vòng đời Tin đăng (`posts.status`)

```mermaid
stateDiagram-v2
    [*] --> PENDING: Đăng tin mới
    PENDING --> OPEN: Admin APPROVE
    PENDING --> REJECTED: Admin REJECT
    REJECTED --> PENDING: Tác giả sửa tin
    OPEN --> RESERVED: Chấp nhận 1 Claim
    RESERVED --> RESOLVED: Claim COMPLETED
    RESERVED --> OPEN: Claim hủy / mở lại
    OPEN --> CLOSED: Tác giả đóng tin
    OPEN --> HIDDEN: Admin ẩn do báo cáo
```

### 3.2. Vòng đời Yêu cầu nhận đồ (`claims.status`)

```mermaid
stateDiagram-v2
    [*] --> SUBMITTED: Người mất gửi evidence
    SUBMITTED --> ACCEPTED: Người nhặt chấp nhận (hủy các claim khác)
    SUBMITTED --> REJECTED: Người nhặt từ chối
    SUBMITTED --> CANCELLED: Người gửi rút yêu cầu
    ACCEPTED --> COMPLETED: Cả 2 phía xác nhận bàn giao
    ACCEPTED --> CANCELLED: Cả 2 phía xác nhận hủy
    ACCEPTED --> DISPUTED: Một phía mở tranh chấp
    DISPUTED --> COMPLETED: Admin phân xử hoàn tất
    DISPUTED --> CANCELLED: Admin phân xử hủy (mở lại tin)
```

---

## 4. Các Mẫu Truy Vấn SQL & Tối Ưu Trọng Tâm

1. **Phân trang Cursor ổn định (`listPosts`):**
   - Dùng `(p.created_at < ? OR (p.created_at = ? AND p.id > ?))` kết hợp index `idx_posts_status_created(status, created_at DESC, id ASC)` thay vì `OFFSET`, tránh trượt trang và quét dư thừa.
   - Chạy song song `SELECT COUNT(*)` với truy vấn lấy dòng dữ liệu.
2. **Loại bỏ N+1 bằng Batch `IN (...)` (`postViews` & `getPublicProfile`):**
   - Danh sách bài viết chỉ tốn **2 câu query phụ** cho tối đa 50 bài (`WHERE post_id IN (?,…)` trên `post_images` và `post_locations`).
   - Trang hồ sơ cá nhân gom các thống kê độc lập vào `Promise.all()`, sau đó batch 3 truy vấn cho ảnh đầu bài viết, peer và review.
3. **1-Query kiểm tra quyền tải ảnh (`getPostImage`):**
   - Dùng `SELECT p.status, p.author_id, i.storage_key FROM posts p JOIN post_images i ON i.post_id=p.id WHERE p.id=? AND i.id=?` thay cho việc join 5 bảng `getPost` rồi query thêm `post_images`.
4. **Batch Presence `UPSERT`:**
   - Sự kiện SSE gom trạng thái online trong RAM và flush mỗi 20 giây bằng một câu duy nhất:
     `INSERT INTO presence(user_id,seen_at) VALUES (?,?),... ON CONFLICT(user_id) DO UPDATE SET seen_at=excluded.seen_at`.
5. **Khóa giao dịch theo đối tượng (`writeLockKey`):**
   - Thay vì khóa toàn cục cho mọi lệnh ghi, PostgreSQL sử dụng `pg_advisory_xact_lock(hashtext(lockKey))` theo từng `post:<id>`, `claim:<id>` hoặc `appointment:<id>`, giúp các yêu cầu khác nhau chạy song song hoàn toàn.
