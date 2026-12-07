# Hướng Dẫn Kết Nối Supabase (`findBack`) Cho FindBack

Với cấu hình này, **toàn bộ dữ liệu** (tài khoản, tin mất/nhặt, vị trí bản đồ, yêu cầu nhận đồ, tin nhắn, thông báo, nhật ký) được lưu trên **Supabase PostgreSQL**, và **toàn bộ ảnh** được lưu trên **Supabase Storage (Private Bucket)**. Mã nguồn cũng đã tích hợp sẵn **Supabase CLI (`supabase/`)**, **`@supabase/supabase-js`**, và **Edge Function `findback-health`**.

---

## 1. Trạng thái hiện tại của dự án `findBack`

Dự án đã được liên kết sẵn trong `.env` với project ref **`zjuxdwwoisoovzirtfdh`**:

- `SUPABASE_URL`: `https://zjuxdwwoisoovzirtfdh.supabase.co`
- `SUPABASE_PUBLISHABLE_KEY` (`sb_publishable_...`): dùng an toàn ở frontend (`GET /api/v1/supabase/config`).
- `SUPABASE_SECRET_KEY` (`sb_secret_...`): dùng ở backend (`backend/src/integrations/storage/images.mjs`, `backend/src/integrations/supabase/client.mjs`).
- `SUPABASE_STORAGE_BUCKET`: `findback-images` (chế độ **Private** để bảo vệ ảnh chờ duyệt/ẩn/chat).
- Edge Function: `https://zjuxdwwoisoovzirtfdh.supabase.co/functions/v1/findback-health`

---

## 2. Điền Mật Khẩu Database (`DATABASE_URL`) Để Lưu Toàn Bộ Bảng Trên Supabase

Để máy chủ Node kết nối trực tiếp vào PostgreSQL trên Supabase (thay vì SQLite cục bộ `.local/findback.sqlite`):

1. Mở trang cài đặt Database của project:
   [https://supabase.com/dashboard/project/zjuxdwwoisoovzirtfdh/database/settings](https://supabase.com/dashboard/project/zjuxdwwoisoovzirtfdh/database/settings)
2. Lấy mật khẩu Database (hoặc bấm **Reset database password** nếu bạn quên).
    - _Lưu ý:_ Nếu mật khẩu có ký tự đặc biệt, hãy URL-encode (`@` → `%40`, `#` → `%23`, `$` → `%24`, `%` → `%25`, `&` → `%26`, `/` → `%2F`).
3. Mở tệp `.env` ở thư mục gốc dự án, bỏ dấu `#` ở dòng `DATABASE_URL` và thay `[YOUR-DATABASE-PASSWORD]` bằng mật khẩu của bạn:
    ```dotenv
    DATABASE_URL=postgresql://postgres.zjuxdwwoisoovzirtfdh:MAT_KHAU_CUA_BAN@aws-1-ap-southeast-1.pooler.supabase.com:5432/postgres
    ```
    _(Dùng **Session pooler cổng `5432`** để hỗ trợ IPv4 trên Windows/Render và transaction lock.)_

---

## 3. Kiểm Tra & Nạp Dữ Liệu Mẫu / Admin

Sau khi lưu `.env`, chạy lần lượt:

```powershell
# 1. Kiểm tra đồng bộ migration
npm run db:migrate

# 2. Kiểm tra kết nối PostgreSQL, Storage bucket & Supabase API
npm run db:check

# 3a. Nếu muốn nạp tài khoản & 5 tin mẫu có tọa độ bản đồ để test:
npm run seed:demo

# 3b. Hoặc nếu chỉ tạo tài khoản Admin thật (nhớ điền ADMIN_EMAIL & ADMIN_PASSWORD trong .env):
npm run seed:admin

# 4. Chạy ứng dụng
npm start
```

Khi chạy `npm start`, terminal sẽ hiện:
`FindBack: http://localhost:3000 | DB: postgresql (Supabase) | Storage: supabase`

---

## 4. Đồng Bộ Thay Đổi Schema Với Supabase CLI

- Các migration Supabase được lưu tại `supabase/migrations/` và cấu hình tại `supabase/config.toml`.
- Tạo migration mới: `npx supabase migration new <ten_migration>`
- Xem trước rồi đẩy lên project hosted:
    ```powershell
    npx supabase db push --dry-run --remote
    npx supabase db push --yes --remote
    ```

---

## 5. Khi Đưa Lên Production (Render + Cloudflare Pages)

Trên **Render Web Service → Environment**, đặt các biến:

- `NODE_ENV=production`
- `FRONTEND_ORIGIN=https://<ten-project>.pages.dev`
- `PROXY_SECRET=<chuoi-bi-mat-khop-voi-cloudflare-pages>`
- `DATABASE_URL=postgresql://postgres.zjuxdwwoisoovzirtfdh:<MAT_KHAU>@aws-1-ap-southeast-1.pooler.supabase.com:5432/postgres`
- `STORAGE_DRIVER=supabase`
- `SUPABASE_URL=https://zjuxdwwoisoovzirtfdh.supabase.co`
- `SUPABASE_PUBLISHABLE_KEY=...`
- `SUPABASE_SECRET_KEY=...`
- `SUPABASE_JWKS_URL=https://zjuxdwwoisoovzirtfdh.supabase.co/auth/v1/.well-known/jwks.json`
- `SUPABASE_STORAGE_BUCKET=findback-images`
- `JWT_SECRET=...` (ít nhất 32 ký tự)
- `MFA_ENCRYPTION_KEY=...` (ít nhất 32 ký tự)
