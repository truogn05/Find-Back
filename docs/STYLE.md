# Hệ Thống Giao Diện & Quy Chuẩn Style

Tài liệu này tóm tắt hệ thống thiết kế giao diện FindBack V3. Khi triển khai chi tiết hoặc rà soát UI, luôn đối chiếu thêm bản đặc tả chuẩn tại [../DESIGN.md](../DESIGN.md) và bản đồ đồng bộ [../temp/SYNC_MAP.md](../temp/SYNC_MAP.md).

---

## 1. Bảng Màu & Chủ Đề (Design Tokens)

- **Nền & Văn bản sáng mặc định (`base.css`):**
  - `--bg`: `#f5f7f5` (nền tổng thể)
  - `--white`: `#ffffff` (nền thẻ / panel)
  - `--ink`: `#172b2a` (văn bản chính)
  - `--muted`: `#62716f` (văn bản phụ)
  - `--line`: `#dfe5e1` (viền ngăn cách / input)
- **Màu thương hiệu & CTA:**
  - Xanh ngọc chủ đạo: `#0d5c4d` (hover `#094439`, nền nhấn nhạt `#edf8f2`, `#dcf2e6`) và `--green: #14564f`
  - Cam CTA hành động: `#f97316` (`.cta-orange`, `.home-btn-outline-orange`)
- **Màu ngữ nghĩa:**
  - `LOST` (Đồ thất lạc): nền `#fef2f2`, chữ `#dc2626` / `#b91c1c`
  - `FOUND` (Nhặt được): nền `#ecfdf5` / `#edf8f2`, chữ `#0d5c4d` / `#059669`
- **Dark Theme (`:root[data-theme='dark']`):** Áp dụng tự động qua biến CSS cho header, footer, card, panel, input và skeleton `.fb-skel`.

---

## 2. Typography, Bo Góc & Bóng Đổ

- **Font stack:** `system-ui, -apple-system, 'Segoe UI', Arial, sans-serif`, cỡ chữ gốc `15px`, `line-height: 1.6`.
- **Bo góc:** Nút/input `10px–12px`; card/sidebar/panel `18px`.
- **Bóng đổ nhẹ:** `0 2px 10px rgba(15, 41, 36, 0.03)` cho panel/sidebar; `0 18px 38px rgba(15, 41, 36, 0.14)` cho dropdown/popover.

---

## 3. Quy Chuẩn Icon & Trạng Thái Tải

1. **Outline SVG bắt buộc (`frontend/src/components/icons.js`):**
   - Toàn bộ icon giao diện dùng nét viền thuần (`fill="none"`, `stroke="currentColor"`, `stroke-width="1.75"`–`"2"`, `stroke-linecap="round"`, `stroke-linejoin="round"`, `viewBox="0 0 24 24"`, `aria-hidden="true"`).
   - **Không dùng emoji** (`🔔`, `✓`, `🎁`, ...) hay icon tô đặc cho UI chrome.
2. **Skeleton Loading (`base.css`):**
   - Sử dụng hiệu ứng shimmer `.fb-skel` với các biến thể `.skel-card`, `.skel-grid`, `.skel-detail`, `.skel-profile`, tự tắt chuyển động khi bật `prefers-reduced-motion: reduce`.
3. **Chống XSS & Cấm hộp thoại mặc định:**
   - Mọi dữ liệu người dùng nội suy vào HTML đều phải qua `esc(...)`.
   - Không dùng `window.alert()` / `window.prompt()`; dùng `<dialog id="dialog">` và `toast(...)`.

---

## 4. Tổ Chức File CSS & Bố Cục Chính

### 4.1. Cấu trúc CSS tải song song (`frontend/public/index.html`)

| Tệp CSS | Phạm vi |
|---|---|
| `src/styles/base.css` | Biến màu `:root`, Dark Theme, nút bấm, header/footer, skeleton `.fb-skel`, typography gốc |
| `src/styles/account.css` | Giao diện đăng nhập, đăng ký (OTP/Turnstile/Google), onboarding |
| `src/styles/home.css` | Trang chủ (Hero, thanh tìm kiếm nhanh, lưới tin mới nhất) |
| `src/styles/workspace.css` | Bố cục 2 cột `.explore-layout` + `.explore-sidebar`, trang Khám phá, Hồ sơ, Cài đặt, Bản đồ split-screen, Đăng tin |
| `src/styles/community.css` | Chi tiết bài, Messenger, Bàn giao QR, Theo dõi, Điểm tiếp nhận, Admin Insights |
| `public/features/v2.css` | Entry import `community.css` |

### 4.2. Quy tắc đồng bộ `temp/` ↔ `frontend/`

- Mọi chỉnh sửa CSS hoặc markup UI đều phải áp dụng 1-1 cho cả `frontend/` và `temp/` dựa theo [../temp/SYNC_MAP.md](../temp/SYNC_MAP.md).
- Khi thêm tệp JS/CSS mới trong `frontend/`, cần bổ sung vào mảng `SHELL` và tăng phiên bản `CACHE` trong `frontend/public/sw.js`.
