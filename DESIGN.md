# FindBack V3 Design System & Frontend Architecture Standard

> **Authoritative Contract**: Mọi AI agent và lập trình viên khi tạo mới, sửa đổi hoặc rà soát giao diện, tầng dữ liệu, state hoặc routing của FindBack **bắt buộc tuân thủ nghiêm ngặt** tài liệu này. `frontend/` là nguồn chân lý SPA duy nhất (thư mục `temp/` cũ đã được gỡ bỏ).

### Quy chuẩn CSS & Tách Module Giao diện

- **Cấm tuyệt đối `style="..."` tĩnh trong `frontend/src/**/*.js`**: Toàn bộ style tĩnh phải đặt trong class CSS ngữ nghĩa thuộc 6 stylesheet hiện có (`base.css`, `account.css`, `home.css`, `workspace.css`, `community.css`, `admin.css`). Ngoại lệ duy nhất là giá trị động tính toán lúc chạy (như độ rộng thanh điểm `%` hoặc tọa độ popover qua CSS custom property / `el.style`).
- **Tách renderer thuần**: Mỗi `<section>` / thẻ / hộp thoại là hàm con thuần `20–45` dòng, dùng `if (!cond) return ''`, rút điều kiện thành biến `canXxx` trước khi render, tối đa **1 tầng** template-literal lồng nhau, và file `<= 250` dòng.

---

## 1. Design Tokens & Visual Language

### 1.1. Bảng màu chuẩn (`frontend/src/styles/base.css` & `workspace.css` & `home.css`)

- **CSS Custom Properties (`:root`)**:
    - `--ink`: `#172b2a` (văn bản chính)
    - `--muted`: `#62716f` (văn bản phụ / ghi chú)
    - `--green`: `#14564f` (xanh ngọc cơ sở)
    - `--green2`: `#e7f2ed` (nền nhạt xanh ngọc)
    - `--bg`: `#f5f7f5` (nền trang tổng thể)
    - `--line`: `#dfe5e1` (viền input, nút phụ, phân cách)
    - `--white`: `#ffffff` (nền thẻ / bề mặt chính)
    - `--red`: `#9c3b3b` (cảnh báo / lỗi)
- **Màu thương hiệu & CTA nâng cấp**:
    - Brand Emerald Primary: `#0d5c4d` (hover `#094439`, tint `#edf8f2`, active pill `#dcf2e6`, border tint `#b7e2cc` / `#cfe7dc`)
    - Primary Heading Dark: `#0f2924`
    - Slate Text Scale: `#1e293b`, `#334155`, `#475569`, `#64748b`, `#94a3b8`
    - Card Surface Border: `#e5ece9`, Divider subtle: `#f1f5f9` / `#edf1ef`
    - Action Orange CTA: `#f97316` (nút đăng tin `.cta-orange`, `.home-btn-outline-orange`)
- **Màu ngữ nghĩa (LOST / FOUND / Danger)**:
    - **Đồ thất lạc (`LOST`)**: nền `#fef2f2`, chữ `#dc2626` / `#b91c1c`
    - **Nhặt được (`FOUND`)**: nền `#ecfdf5` / `#edf8f2`, chữ `#0d5c4d` / `#059669`

### 1.2. Typography, Bo góc & Bóng đổ

- **Font stack**: `system-ui, -apple-system, 'Segoe UI', Arial, sans-serif`, `15px`, `line-height: 1.6`.
- **Hệ bo góc**:
    - Nút / Nav pill / Input nhỏ: `10px` – `12px`
    - Upload dropzone / Pill nhỏ: `12px` – `14px`
    - Card / Panel / Filter Sidebar (`.explore-sidebar`, `.account-panel`, `.listing-card`): `18px`
- **Elevation Shadows**:
    - Panel/Sidebar nhẹ: `0 2px 10px rgba(15, 41, 36, 0.03)`
    - Dropdown / Popover: `0 18px 38px rgba(15, 41, 36, 0.14)`

### 1.3. Chuẩn Icon Outline SVG (`frontend/src/components/icons.js`)

- **Tuyệt đối chỉ dùng Outline SVG**: `fill="none"`, `stroke="currentColor"`, `stroke-width="1.75"`–`"2"`, `stroke-linecap="round"`, `stroke-linejoin="round"`, `viewBox="0 0 24 24"`, `aria-hidden="true"`.
- **Không dùng emoji** (`🔔`, `✓`, `🎁`, ...) hoặc icon tô đặc cho UI chrome.
- Kích thước chuẩn qua class: `.ico-2xs` (`12px`), `.ico-xs` (`14px`), `.ico-sm` (`16px`), `.ico` (`18px`), `.ico-md` (`20px`), `.ico-lg` (`30px`).
- Gọi icon qua helper `icon(name, className, strokeWidth)` hoặc `categoryIcon(categoryName, className)` trong `components/icons.js`.

---

## 2. Cấu trúc Thư mục & Quy ước Đặt tên

```text
frontend/
├── public/                  # Static shell, manifest, Service Worker, entry CSS
│   ├── index.html           # Shell SPA (<header id="header">, <main id="app">, <div id="toast">, <dialog id="dialog">)
│   ├── style.css            # Import base.css -> account.css -> home.css -> workspace.css
│   ├── sw.js                # Offline shell cache (tăng CACHE mỗi khi đổi file trong SHELL)
│   ├── _headers             # CSP header (phải khớp 100% với backend/src/app.mjs)
│   └── features/v2.css      # Import community.css
└── src/
    ├── app/                 # bootstrap.js (khởi tạo session), router.js (điều hướng), events.js (uỷ quyền form/click)
    ├── components/          # UI tái sử dụng thuần DOM/HTML: icons.js, listing-card.js, account-shell.js, post-card.js, ui.js, dialog.js, toast.js, panel-events.js
    ├── features/            # Module theo nghiệp vụ: auth/, posts/, users/, map/, matching/, messenger/, claims/, handover/, watches/, centers/, admin/, notifications/
    ├── layouts/             # header.js
    ├── pages/               # home.js
    ├── services/            # api.js (tầng HTTP client duy nhất)
    ├── stores/              # view-state.js (trạng thái vòng đời trang)
    ├── styles/              # base.css, account.css, home.css, workspace.css, community.css
    └── utils/               # dom.js ($, $$)
```

- **Quy ước CSS class**: kebab-case theo prefix vùng (`home-*`, `nav-*`, `explore-*`, `account-*`, `profile-*`, `watch-*`, `center-*`, `publish-*`, `v2-*`, `map-*`).
- **Chống XSS**: Mọi chuỗi dữ liệu người dùng khi nội suy vào HTML template **bắt buộc** đi qua `esc(...)`.
- **Cấm native prompt**: Không bao giờ gọi `window.prompt()` hay `window.alert()`; dùng `<dialog id="dialog">`, form nội tuyến hoặc `toast(...)`.

---

## 3. Quy chuẩn Layout & Component Dùng chung

### 3.1. Header 1 tầng (`frontend/src/layouts/header.js`)

- Sticky top bar trắng mờ (`rgba(255, 255, 255, 0.96)`, `backdrop-filter: blur(8px)`, `z-index: 40`).
- Bên trái: Brand logo + các `.nav-pill` (`/posts`, `/map`; thêm `/messenger`, `/me/posts`, `/me/claims` khi đã đăng nhập).
- Bên phải (`.navend`):
    - **Chỉ hiển thị chuông thông báo (`#header-bell-wrap`) khi `user` đã đăng nhập** (`user ? bellDropdownMarkup() : ''`). Khi chưa đăng nhập tuyệt đối không render ô chuông.
    - Đã đăng nhập: nút cam `+ Đăng tin` + dropdown tài khoản (`#header-user-wrap`).
    - Chưa đăng nhập: `Đăng nhập` + nút cam `+ Đăng tin thất lạc`.

### 3.2. Chuẩn Bố cục Bộ lọc Bên trái cho Trang Danh sách / Tìm kiếm (trừ `/map`)

> **BẮT BUỘC**: Tất cả các trang có phần lọc/tìm kiếm dữ liệu (`/posts`, `/me/posts`, `/admin/posts`, và mọi trang danh sách có lọc thêm mới sau này — **ngoại trừ duy nhất `/map`**) **phải dùng chung cấu trúc cột bộ lọc bên trái** từ hệ class `.explore-*` trong `workspace.css`. Toàn bộ thanh cuộn (scrollbar) được ẩn toàn cục trong `base.css`, trong khi sidebar vẫn cuộn độc lập mượt mà:

1. **Header trang (`.explore-head`)**: `<h1>` tiêu đề (`28px`, `800`, `#0f2924`) + `<p>` tóm tắt số lượng kết quả + cụm sắp xếp bên phải (`.explore-sort`, nếu có).
2. **Lưới 2 cột (`.explore-layout`)**:
    - `grid-template-columns: 280px minmax(0, 1fr); gap: 26px; align-items: start;` (tự động gập thành 1 cột ở `<= 900px`).
    - **Cột trái — Khung lọc chuẩn (`<aside class="explore-sidebar">`)**:
        - Sticky `top: 84px`, `max-height: calc(100vh - 104px); overflow-y: auto; overscroll-behavior: contain;`, nền `#ffffff`, viền `1px solid #e5ece9`, bo góc `18px`, padding `20px`.
        - Đầu khung lọc (`.explore-sidebar-head`): tiêu đề kèm icon bộ lọc (`.explore-sidebar-title`) bên trái và nút reset (`.explore-reset-btn` — `Xóa lọc`) bên phải.
        - Các nhóm tiêu chí cách nhau bằng `.explore-filter-group` (`border-top: 1px solid #f1f5f9`, riêng nhóm đầu thêm `.explore-filter-group--first`), nhãn `.explore-filter-label`.
        - Ô nhập từ khóa đặt trong `.explore-search-input-wrap` kèm `icon('search', 'ico-sm')`.
3. **Ngoại lệ duy nhất — Trang Bản đồ (`/map`)**:
    - Dùng không gian chia đôi toàn màn hình `.map-workspace` (`height: calc(100vh - 65px)`, `body.is-map-page` ẩn footer):
        - Cột trái (`.map-panel`): tìm kiếm từ khóa + nút mở rộng bộ lọc nâng cao (Tỉnh/TP, Phường/Xã, Danh mục, Ngày) + quick filter chips dùng Outline SVG (`Tất cả`, `Mất đồ`, `Nhặt được`, `Có hậu tạ`) + danh sách thẻ `.map-post-card` cuộn độc lập.
        - Cột phải (`.map-stage`): bản đồ OpenStreetMap duy nhất (mặc định zoom vào địa chỉ tài khoản nếu có, ngược lại tâm ĐH Bách Khoa `[21.006, 105.843]`), HUD thống kê bằng Outline SVG + `"Tìm trong vùng này"` + `"Vị trí của tôi"` (không có nút đổi lớp bản đồ hay nút chuyển thành phố), pin giọt nước tùy biến và thẻ xem nhanh nổi dưới đáy.
4. **Hero Map Pin Cards (`home-map-pin-card`)**:
    - 3 thẻ trên bản đồ Hero ở `/` là **thẻ trưng bày mẫu cố định** (`HERO_SAMPLE_PINS`, không phụ thuộc DB, không gắn link):
        1. `Ví da` · `Thất lạc · TP. Hà Nội`
        2. `Tai nghe AirPods` · `Thất lạc · TP. HCM`
        3. `Túi Balenciaga` · `Nhặt được · TP. Hà Nội`

### 3.3. Không gian Tài khoản & Đăng tin

- **Tài khoản (`/profile`, `/account`, `/watches`, `/centers`)**: dùng `accountShell(activeTab, user, innerHtml)` tạo lưới `.account-workspace` (`310px minmax(0, 1fr)`) với sidebar điều hướng bên trái và `.account-panel` bên phải.
- **Thẻ tin lưới (`components/listing-card.js`)**: `renderListingCard(p, cats, options)` hiển thị ảnh tỷ lệ chuẩn, badge `Mất đồ`/`Nhặt được`, vị trí, thời gian, hậu tạ (nếu có).

---

## 4. Tầng Dữ liệu & API Client Tập trung (`frontend/src/services/api.js`)

Mọi request HTTP của SPA bắt buộc đi qua `frontend/src/services/api.js` (cấm tự ý gọi `fetch('/api/v1/...')` rải rác trong feature modules):

- **Base URL tập trung**: `API_BASE = '/api/v1'`. Mọi đường dẫn truyền vào chỉ dùng path tương đối (VD: `'/posts'`, `'/me'`).
- **Xử lý Timeout tập trung**: `DEFAULT_TIMEOUT_MS = 15000` (15 giây) qua `fetchWithTimeout(path, options, timeoutMs)` dùng `AbortController`. Hết thời gian chờ ném `Error` với `error.code = 'REQUEST_TIMEOUT'` và `error.status = 408`.
- **Quản lý Token & Single-Flight Refresh**:
    - Tự động gắn `Authorization: Bearer <token>` khi có `token`.
    - Khi gặp `401` (trừ `/auth/*`) và có `token`, gọi `refresh()` dùng chung một promise `refreshing` để xoay vòng refresh token cookie rồi retry đúng 1 lần (`retry = false`).
- **Chuẩn hóa Lỗi**:
    - Tự phân tích JSON lỗi `{ error: { code, message } }`, gán `error.code` và `error.status` lên đối tượng `Error` ném ra để caller hiển thị nhất quán qua `toast(err.message)` hoặc `.account-error`.
- **Helper xuất khẩu**: `get(path)` (trả về `res.data`), `post(path, body)` (trả về `res?.data`), `api(path, method, body, raw, retry, timeoutMs)` (trả về toàn bộ payload hoặc `Blob` khi `raw = true` hoặc `null` khi `204`).

---

## 5. Chuẩn Format Response & Dữ liệu (Types Contract)

### 5.1. Envelope Response thống nhất từ Backend (`backend/src/app.mjs`)

```ts
type ApiSuccess<T> = { data: T };
type ApiPaginated<T> = { data: T[]; meta: { page: number; limit: number; total: number } };
type ApiError = { error: { code: string; message: string } };
```

### 5.2. Cấu trúc Entity chính

- **User (`publicUser`)**:
    ```ts
    {
        id: string;
        email: string;
        displayName: string;
        username: string | null;
        phone: string | null;
        gender: 'MALE' | 'FEMALE' | 'OTHER' | null;
        address: string | null;
        avatarDataUrl: string;
        profileCompleted: boolean;
        role: 'USER' | 'ADMIN';
        status: string;
    }
    ```
- **Post (List / Detail)**:
    ```ts
    {
      id: string;
      type: 'LOST' | 'FOUND';
      status: 'PENDING' | 'OPEN' | 'REJECTED' | 'RESERVED' | 'RESOLVED' | 'CLOSED' | 'HIDDEN';
      title: string;
      description: string;
      categoryId: string;
      categoryName?: string;
      areaId: string;
      areaName?: string;
      ward?: string | null;
      locationDetail?: string | null;
      hasReward: boolean;
      eventAt: string;       // ISO-8601
      createdAt?: string;
      images?: Array<{ id: string; url: string; thumbUrl?: string }>;
    }
    ```
- **MapPost (`/api/v1/map/posts`)**: `{ id, type, title, lat, lng, area_name, category_name, event_at, thumb_url, distance_m }`.

---

## 6. Quản lý State & Bảng Định tuyến (Routing)

### 6.1. Global State vs. Local State

- **Global State (tồn tại xuyên suốt phiên SPA)**:
    - `user`, `token`, `refreshing` trong `frontend/src/services/api.js` (cập nhật qua `setSession`, `setUser`, `refresh`).
    - `viewState = { epoch, urls, timer, cleanup }` trong `frontend/src/stores/view-state.js` — dùng để hủy các render/fetch cũ (`e !== viewState.epoch`), xóa timer, thu hồi blob URLs (`URL.revokeObjectURL`) và chạy hàm dọn dẹp (`viewState.cleanup`) trước mỗi lần chuyển route.
- **Local State (gắn với từng màn hình)**:
    - Toàn bộ filter state (`exploreState`, `cachedRows`, `map`, `searchCircle`), DOM event listeners, `AbortController` nội bộ, và Leaflet instance **phải là state cục bộ** bên trong module trang đó và bắt buộc trả về hàm `cleanup()` để gán vào `viewState.cleanup`.

### 6.2. Bảng Phân quyền Route (`frontend/src/app/router.js` & `frontend/src/features/index.js`)

| Nhóm quyền                       | Routes                                                                                                                                                                                                                              | Cơ chế bảo vệ                                                              |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| **Public (Không cần đăng nhập)** | `/`, `/posts`, `/posts/:id`, `/map`, `/centers`, `/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email`                                                                                                      | Truy cập tự do; với `/centers` chỉ hiện thao tác quản lý kho nếu có `user` |
| **User (`requireUser()`)**       | `/onboarding`, `/new`, `/posts/:id/edit`, `/image-search`, `/me/posts`, `/me/posts/:id/matches`, `/me/claims`, `/claims/:id`, `/profile`, `/notifications`, `/account`, `/watches`, `/messenger`, `/messenger/:id`, `/handover/:id` | Chưa đăng nhập tự động điều hướng về `/login?next=<path>`                  |
| **Admin (`requireUser(true)`)**  | `/admin`, `/admin/posts`, `/admin/reports`, `/admin/disputes`, `/admin/users`, `/admin/audit`, `/admin/reports/:id`, `/admin/disputes/:id`, `/admin/insights`                                                                       | Yêu cầu `user.role === 'ADMIN'`, sai quyền hiển thị thông báo từ chối      |
