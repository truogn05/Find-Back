# FindBack — Bộ tiêu chuẩn viết code, Checklist Review & Báo cáo rà soát mã nguồn

> **Ngày rà soát:** 19/12/2026
> **Phạm vi:** toàn bộ mã nguồn `backend/`, `frontend/`, `scripts/`, `shared/`, `functions/`, `tests/`, `supabase/`, `docs/` và các tệp cấu hình gốc (`package.json`, `.prettierrc.json`, `render.yaml`, `.github/workflows/check.yml`, `DESIGN.md`, `AGENTS.md`).
> **Phương pháp:** đọc trực tiếp mã nguồn backend (toàn bộ module), các module frontend trọng yếu (`services/api.js`, `app/router.js`, `app/events.js`, `app/bootstrap.js`, `layouts/header.js`, `components/*`, `features/posts/*`, `features/messenger/*`, `features/auth/*`), kiểm tra chéo tự động bằng `grep`/script Node (số route, số file, import chết, trùng lặp helper, danh sách `SHELL` của Service Worker, biến môi trường, tham chiếu tài liệu).
> **Lưu ý:** tài liệu này chỉ **đề xuất** và **không sửa mã nguồn**. Mọi trích dẫn `file:dòng` tương ứng với mã nguồn tại thời điểm rà soát.

---

## Mục lục

- [0. Tóm tắt điều hành](#0-tóm-tắt-điều-hành)
- [Phần A — Bộ tiêu chuẩn viết code FindBack](#phần-a--bộ-tiêu-chuẩn-viết-code-findback)
  - [A.1. Kiến trúc & tổ chức mã nguồn](#a1-kiến-trúc--tổ-chức-mã-nguồn)
  - [A.2. Quy ước đặt tên](#a2-quy-ước-đặt-tên)
  - [A.3. Tổ chức hàm, file & định dạng code](#a3-tổ-chức-hàm-file--định-dạng-code)
  - [A.4. Xử lý lỗi & hợp đồng HTTP](#a4-xử-lý-lỗi--hợp-đồng-http)
  - [A.5. Bất đồng bộ, event loop & tác vụ nền](#a5-bất-đồng-bộ-event-loop--tác-vụ-nền)
  - [A.6. Cơ sở dữ liệu & SQL](#a6-cơ-sở-dữ-liệu--sql)
  - [A.7. Bảo mật](#a7-bảo-mật)
  - [A.8. Frontend (Vanilla SPA)](#a8-frontend-vanilla-spa)
  - [A.9. Kiểm thử, CI & tài liệu](#a9-kiểm-thử-ci--tài-liệu)
- [Phần B — Checklist review chi tiết](#phần-b--checklist-review-chi-tiết)
- [Phần C — Danh sách lỗi & vấn đề phát hiện được](#phần-c--danh-sách-lỗi--vấn-đề-phát-hiện-được)
  - [C.1. Bảng tổng hợp mức độ](#c1-bảng-tổng-hợp-mức-độ)
  - [C.2. Mức độ High (7)](#c2-mức-độ-high-7)
  - [C.3. Mức độ Medium (37)](#c3-mức-độ-medium-37)
  - [C.4. Mức độ Low (16)](#c4-mức-độ-low-16)
  - [C.5. Đánh giá cấu trúc dự án](#c5-đánh-giá-cấu-trúc-dự-án)
  - [C.6. Điểm mạnh đã ghi nhận](#c6-điểm-mạnh-đã-ghi-nhận)
  - [C.7. Lộ trình khắc phục đề xuất](#c7-lộ-trình-khắc-phục-đề-xuất)
- [Phụ lục A — Lệnh kiểm chứng nhanh](#phụ-lục-a--lệnh-kiểm-chứng-nhanh)
- [Phụ lục B — Bảng tra cứu Issue ↔ Rule](#phụ-lục-b--bảng-tra-cứu-issue--rule)

---

## 0. Tóm tắt điều hành

### 0.1. Quy mô mã nguồn

| Khu vực | Số tệp (mjs/js/css/html/sql) | Ghi chú |
|---|---:|---|
| `backend/src` | ~69 tệp `.mjs` | ~8.000 dòng, 123 route API (tính cả route lặp vòng lặp) |
| `frontend/src` | ~45 tệp `.js` + 7 tệp `.css` | ~23.500 dòng; 9 tệp JS > 600 dòng |
| `frontend/public` | shell HTML, SW, shims, CSS entry | ~244 dòng code |
| `tests/integration` | 2 tệp, 16 test case | Chỉ chạy trên SQLite |
| `supabase/migrations` | 6 tệp SQL | Định nghĩa lại schema song song với backend |
| `scripts/`, `shared/`, `functions/` | 12 tệp nhỏ | Build, check, migrate, proxy |

### 0.2. Thống kê phát hiện

| Mức độ | Ý nghĩa | Số lượng |
|---|---|---:|
| **Critical** | Mất dữ liệu, bypass xác thực/phân quyền, RCE | 0 |
| **High** | Lỗi bảo mật/quyền riêng tư rõ ràng, flow chức năng chết, rủi ro vận hành lớn (DB storm, block event loop), mâu thuẫn kiến trúc gốc | 7 |
| **Medium** | Lỗi hiệu năng cục bộ, sai lệch hợp đồng API, nợ kiến trúc lớn, tài liệu/kiểm thử lệch | 37 |
| **Low** | Đặt tên, định dạng, code chết nhỏ, tài liệu chi tiết | 16 |
| **Tổng** | | **60** |

### 0.3. 5 việc cần xử lý ngay (P0)

1. **H-01** — Sửa cơ chế đếm số lần nhập sai OTP đang bị rollback theo transaction (vô hiệu hoá giới hạn 5 lần).
2. **H-02** — Gỡ `addressDetail` và danh sách `reports` khỏi API hồ sơ công khai; thực thi cài đặt `showPersonalInfo`.
3. **H-03** — Xoá flow đăng ký legacy đã chết (`/auth/register/resend`, `/auth/register/verify`, `pending_registrations`) hoặc nối lại đúng route.
4. **H-05** — Tách và giảm tần suất job nền `prepare()` (hiện quét tới 500 × 1.000 cặp watch × post mỗi 30 giây, có query trong vòng lặp, trong 1 transaction).
5. **H-04 / H-06** — Loại bỏ N+1 ở danh sách hội thoại và chuyển `scryptSync` sang `scrypt` bất đồng bộ để không chặn event loop.

### 0.4. Đánh giá tổng thể

Mã nguồn thể hiện rõ nỗ lực kỹ thuật cao (transaction + advisory lock, refresh token rotation, CSP đồng bộ, ETag/304, LRU cache ảnh, cleanup lifecycle ở frontend). Tuy nhiên dự án đang tích tụ **nợ kỹ thuật hệ thống** ở 4 nhóm:

1. **Mâu thuẫn nguồn sự thật (source of truth):** schema DB tồn tại ở 2 nơi; SQLite tồn tại trong code/README nhưng bị `AGENTS.md` cấm; thư mục `temp/` là bản sao 18 MB của toàn bộ dự án và được nhiều tài liệu yêu cầu đồng bộ 1-1 dù `AGENTS.md` nói đã xoá.
2. **Hiệu năng tầng dữ liệu:** nhiều truy vấn N+1 (messenger, matching, claims, jobs), load toàn bảng vào RAM rồi lọc bằng JavaScript (admin, insights, map, SQLite search), xử lý ảnh/network bên trong transaction.
3. **Frontend monolith:** các file 700–1.181 dòng gánh nhiều trách nhiệm, polling thay `innerHTML` toàn vùng, 226 inline style, helper trùng lặp.
4. **Kỷ luật kỹ thuật chưa được tự động hoá:** không có ESLint, CI không chạy `format:check`, chỉ 16 test tích hợp cho 123 route, không test nhánh PostgreSQL, tài liệu có link gãy và tham chiếu file không tồn tại.

---

# Phần A — Bộ tiêu chuẩn viết code FindBack

Mỗi quy tắc có mã (`ARCH-01`, `SEC-03`, ...) để dùng lại trong checklist và trong phần nhận xét pull request. Mức độ tuân thủ:

- **Bắt buộc (MUST):** vi phạm phải sửa trước khi merge.
- **Nên (SHOULD):** vi phạm cần giải trình lý do trong PR.
- **Khuyến nghị (MAY):** cải thiện chất lượng khi có điều kiện.

## A.1. Kiến trúc & tổ chức mã nguồn

| Mã | Mức | Quy tắc |
|---|---|---|
| ARCH-01 | MUST | **Một nguồn sự thật duy nhất cho schema DB.** Mọi thay đổi bảng/cột/index nằm trong bộ migration tuyến tính (`backend/src/database/migrations/` hoặc `supabase/migrations/`, **chỉ chọn một**). Không định nghĩa lại bảng ở nơi thứ hai, không chạy toàn bộ schema khổng lồ mỗi lần khởi động thay cho migration. |
| ARCH-02 | MUST | **Module hoá theo domain, phụ thuộc một chiều.** `routes → controller → service → repository/database`; `integrations/*` không được import `modules/*`; `modules/*` không được import controller của module khác (chỉ import service/repository công khai). Mỗi route phải được đăng ký bởi **chính module sở hữu route đó**; file tổng hợp (`modules/index.mjs`) chỉ gọi `register(route)` của từng module. |
| ARCH-03 | MUST | **Không để code chết hoặc hai flow song song cho cùng nghiệp vụ.** Endpoint không được gọi, hàm export không được dùng, bảng không được ghi, flow đăng ký thứ hai phải bị xoá hoặc hợp nhất. |
| ARCH-04 | MUST | **Giới hạn trách nhiệm file/hàm.** File ≤ 400 dòng (mềm 500), hàm ≤ 60 dòng, một hàm làm một việc. Router không chứa logic UI nghiệp vụ (OTP, bản nháp, chọn phường/xã...). |
| ARCH-05 | MUST | **Hợp đồng HTTP rõ ràng.** Handler trả dữ liệu thuần hoặc dùng helper HTTP tường minh (`json()`, `image()`, `notModified()`); không dùng các khoá "ma thuật" (`__page`, `__error`, `__image`...) rò rỉ qua envelope `data`. Status code do handler/route khai báo, không hardcode theo danh sách đường dẫn. |
| ARCH-06 | MUST | **Không nhân bản logic.** `notice()`, `conflict()`, phân trang, validator (email/username/phone/birthDate), formatter (`relativeTime`, `sortCategories`, `groupedAreaOptions`) chỉ tồn tại một chỗ. |
| ARCH-07 | SHOULD | **Đường dẫn không phụ thuộc `process.cwd()`.** Resolve theo `import.meta.url` (hoặc `shared/paths.mjs` dùng `fileURLToPath(new URL('..', import.meta.url))`). |
| ARCH-08 | MUST | **Quản lý phụ thuộc có chính sách.** Pin chính xác phiên bản cho runtime deps; tách rõ dependency chỉ dùng lúc build/dev; xoá dependency không dùng; thư viện nặng/không bắt buộc phải `import()` động và có fallback. |
| ARCH-09 | MUST | **Tài liệu đồng hành với code.** Thêm/xoá route → cập nhật `docs/API.md`; đổi bảng/cột → `docs/DATABASE.md`; đổi cấu trúc thư mục → `docs/architecture.md`; xoá thư mục/tệp → gỡ mọi tham chiếu. |

### Cấu trúc thư mục chuẩn (đề xuất giữ nguyên khung hiện tại, chỉnh các điểm lệch)

```text
findBack/
├── backend/src/
│   ├── app.mjs, server.mjs
│   ├── config/                 # chỉ đọc env, export hằng số
│   ├── core/                   # router, body-parser, http helpers
│   ├── database/               # connection + migrations/ (NGUỒN SCHEMA DUY NHẤT)
│   ├── middlewares/            # security, auth
│   ├── integrations/           # storage, email, supabase (không import modules/)
│   ├── jobs/                   # notifications, image-cleanup (tách lịch theo tần suất)
│   ├── realtime/               # SSE
│   └── modules/<domain>/
│       ├── <domain>.routes.mjs      # đăng ký route của chính domain
│       ├── <domain>.controller.mjs  # HTTP: đọc ctx, gọi service, format response
│       ├── <domain>.service.mjs     # nghiệp vụ, state machine, transaction
│       ├── <domain>.repository.mjs  # SQL thuần (khi cần)
│       └── <domain>.validator.mjs   # validate input
├── frontend/
│   ├── public/                 # shell HTML, manifest, sw.js, _headers, tài nguyên tĩnh
│   └── src/
│       ├── app/                # bootstrap, router (mỏng), events (ủy quyền chung)
│       ├── components/         # UI thuần DOM/HTML tái sử dụng
│       ├── features/<domain>/  # page + state cục bộ + cleanup
│       ├── layouts/, pages/
│       ├── services/api.js     # HTTP client duy nhất
│       ├── stores/view-state.js
│       ├── styles/             # token + CSS theo vùng
│       └── utils/              # dom, format, validators, preferences
├── scripts/, shared/, tests/, docs/
└── (không còn temp/, .history/, .github/modernize/)
```

## A.2. Quy ước đặt tên

| Mã | Mức | Quy tắc |
|---|---|---|
| NAME-01 | MUST | **Tên tệp:** backend `kebab-case` theo vai trò (`posts.controller.mjs`, `email-queue.mjs`); frontend component/feature `kebab-case.js`; CSS theo vùng (`home.css`, `workspace.css`). Không dùng hậu tố mơ hồ (`*-misc`, `helpers2`). |
| NAME-02 | MUST | **Tên biến/hàm mô tả ý nghĩa nghiệp vụ, không viết tắt tuỳ tiện.** Cấm `x`, `y`, `a`, `b`, `d`, `u`, `p`, `q`, `r`, `s`, `z` cho biến sống > 3 dòng; dùng `post`, `user`, `db`, `query`, `params`, `body`, `row`, `claim`. Tên phải phản ánh đúng nội dung: không đặt `existed` cho biến "đã từng có phiên". |
| NAME-03 | MUST | **Quy ước kiểu:** hằng số module `UPPER_SNAKE_CASE`; hàm/biến `camelCase`; lớp `PascalCase`; boolean bắt đầu bằng `is/has/can/should`; hàm xử lý sự kiện `handleX`/`onX`; hàm async trả Promise không thêm hậu tố tuỳ tiện. |
| NAME-04 | MUST | **Tên dữ liệu:** cột/bảng DB `snake_case`; tham số URL `camelCase` (`categoryId`, `areaId`); payload JSON **`camelCase`** ở mọi endpoint. Việc map `snake_case → camelCase` thực hiện ở boundary (controller/mapper), không để frontend đọc trực tiếp tên cột. |
| NAME-05 | SHOULD | **CSS class `kebab-case` có prefix vùng** (`home-*`, `nav-*`, `explore-*`, `fb-msg-*`, `admin-*`); token CSS đặt trong `:root`, không hardcode màu mới trong file lẻ. |
| NAME-06 | SHOULD | **Tên test mô tả hành vi:** `"<mã> <hành vi> khi <điều kiện>"`; fixture dùng tiền tố rõ (`test@findback.test`). |

## A.3. Tổ chức hàm, file & định dạng code

| Mã | Mức | Quy tắc |
|---|---|---|
| FMT-01 | MUST | Tuân thủ `.prettierrc.json`: 4 space, single quote, `printWidth: 100`, `semi: true`, `trailingComma: es5`, LF; `.editorconfig` UTF-8, final newline. Chạy Prettier khi tạo/sửa file mới; không trộn định dạng trong cùng PR. |
| FMT-02 | MUST | Không để dòng code > 120 ký tự bằng cách nhồi SQL/template literal một dòng. Câu SQL dài tách thành hằng số nhiều dòng hoặc builder; HTML template lớn tách thành các hàm con. |
| FMT-03 | MUST | **Không viết inline style trong JS** (`style="..."`, `el.style.x = ...` cho layout/màu). Dùng class trong `styles/*.css` và token `var(--...)`. Ngoại lệ: giá trị động hợp lệ (progress width, transform kéo bản đồ). |
| FMT-04 | SHOULD | Comment giải thích **vì sao** (ràng buộc, lý do chọn giải pháp), không mô tả lại code. Không để comment lỗi thời mô tả hành vi đã đổi. |
| FMT-05 | MUST | Không còn import/export/biến chết; không `console.log` trong mã sản phẩm; log server qua hàm log thống nhất có `requestId`. |
| FMT-06 | SHOULD | Thứ tự import: node builtin → thư viện ngoài → module nội bộ; trong module nội bộ: database/core → integrations → modules. |
| FMT-07 | SHOULD | Template HTML trong JS: mọi biến chèn vào phải qua `esc()` (trừ số/boolean/đã kiểm soát), cấu trúc lặp dùng `.map().join('')`, không nối chuỗi `+=` dài. |

## A.4. Xử lý lỗi & hợp đồng HTTP

| Mã | Mức | Quy tắc |
|---|---|---|
| ERR-01 | MUST | Envelope thành công: `{ data }` hoặc `{ data, meta }`; lỗi: `{ error: { code, message, requestId } }`. Không trả `{ __page }` lồng trong `data`. |
| ERR-02 | MUST | Backend ném lỗi bằng `fail(status, code, message)`, `conflict()`, `notfound()`, `need()` từ `middlewares/security.mjs` / `modules/common/errors.mjs`. Controller không tự `res.statusCode = ...` trực tiếp. |
| ERR-03 | MUST | **Phân loại status đúng:** 400 (JSON/URI hỏng), 401 (chưa xác thực), 403 (không đủ quyền), 404, 409 (xung đột trạng thái), 410 (hết hạn), 413, 415, 422 (validation), 429 (rate limit), 500/503 (lỗi hệ thống). Lỗi không xác định trả **500**, không trả 503 cho mọi lỗi; lỗi 5xx log kèm stack + `requestId`. |
| ERR-04 | MUST | **Quy tắc transaction:** lỗi nghiệp vụ cần giữ lại hiệu ứng ghi (tăng `attempts`, ghi audit, cập nhật trạng thái) phải **return `{ __error }` / kết quả lỗi** để transaction commit, hoặc ghi nhận ngoài transaction; **không `fail()` (throw) sau khi đã ghi** vì `transaction()` sẽ rollback toàn bộ. Mọi chỗ dùng pattern này phải có test chứng minh dữ liệu được giữ lại. |
| ERR-05 | MUST | Frontend: lỗi API ném `Error` có `code`, `status`, `message` tiếng Việt hiển thị qua `toast()` hoặc `.account-error`; cấm `window.alert/prompt/confirm`; nút submit phải khoá khi đang xử lý và mở lại trong `finally`. |
| ERR-06 | SHOULD | Không nuốt lỗi im lặng (`catch {}`) ở đường ghi dữ liệu/thanh toán/bảo mật; nếu bỏ qua có chủ đích phải ghi comment ngắn hoặc log mức debug. |
| ERR-07 | SHOULD | Idempotency: thao tác tạo (claim, message, report, review, email) phải nhận client id/idempotency key và trả lại kết quả cũ khi trùng. |

## A.5. Bất đồng bộ, event loop & tác vụ nền

| Mã | Mức | Quy tắc |
|---|---|---|
| ASYNC-01 | MUST | **Không dùng API đồng bộ nặng trong request path:** `scryptSync`, `pbkdf2Sync`, `execFileSync`, `readFileSync`/`writeFileSync` cho dữ liệu lớn, `sharp` đồng bộ. Crypto mật khẩu dùng `crypto.scrypt` bất đồng bộ. |
| ASYNC-02 | MUST | **Không thực hiện I/O ngoài (xử lý ảnh `sharp`, upload/delete storage, gọi HTTP, gửi mail) bên trong transaction DB.** Chuẩn bị tài nguyên trước, mở transaction chỉ để ghi DB; nếu transaction rollback thì dọn tài nguyên qua `newKeys`/cleanup queue. |
| ASYNC-03 | MUST | Mọi `fetch` gọi dịch vụ ngoài có `AbortSignal.timeout(...)`; handler dài nhận `AbortSignal` của trang ở frontend; SSE/stream phải dừng khi client đóng hoặc token hết hạn (không reconnect vô hạn). |
| ASYNC-04 | MUST | **Job nền:** idempotent theo `event_key`/`ON CONFLICT DO NOTHING`; có lock chống chạy chồng (`busy` flag + advisory lock khi nhiều instance); tần suất đúng với nghiệp vụ (watch matching 5–15 phút, digest 1 lần/giờ, nhắc lịch 1–5 phút, dọn ảnh 5–10 phút — không chạy toàn bộ mỗi 30 giây); không N+1 query trong vòng lặp; mỗi job giới hạn batch và có trạng thái kết thúc (`DONE`/`FAILED`/`SKIPPED`). |
| ASYNC-05 | MUST | Frontend: mọi timer/listener/AbortController/observer gắn với trang phải được giải phóng trong `cleanup()` trả về từ `mount*` hoặc `viewState.cleanup`; listener toàn cục (`document`, `window`) phải đăng ký một lần và bỏ qua nếu đã bind, hoặc gỡ đúng trong cleanup. |
| ASYNC-06 | SHOULD | Chống race ở client bằng `viewState.epoch` hoặc `AbortSignal`; không để response cũ ghi đè DOM của trang mới. |

## A.6. Cơ sở dữ liệu & SQL

| Mã | Mức | Quy tắc |
|---|---|---|
| DB-01 | MUST | Migration tuyến tính, idempotent (`IF NOT EXISTS`, `hasColumn`), có version trong `schema_migrations`; không sửa migration đã chạy; schema khởi tạo cũng phải là một migration. |
| DB-02 | MUST | Viết SQL tương thích PostgreSQL bằng placeholder `?` (tầng `api()` đổi sang `$n`); **cấm nội suy input người dùng**; danh sách cột tường minh trong `INSERT`; tên bảng/cột động chỉ từ whitelist hằng số. |
| DB-03 | MUST | Nghiệp vụ tranh chấp trạng thái dùng `transaction()` + `lockKey` (advisory lock) và/hoặc ràng buộc unique; bắt lỗi unique violation (`23505`) để trả 409 thay vì 503. |
| DB-04 | MUST | **Phân trang thực hiện ở SQL** (`LIMIT/OFFSET` hoặc keyset cursor); cursor phải khớp **đúng toàn bộ** `ORDER BY` (ví dụ `sort=reward` cần cursor theo `(has_reward, created_at, id)`); không `findIndex` trên mảng đã nạp toàn bộ. |
| DB-05 | MUST | Truy vấn nóng phải có index tương ứng (`posts(status, created_at, id)`, `chat_messages(conversation_id, created_at DESC)`, `notifications(user_id, created_at DESC)`, `post_locations(lat, lng)`...). Tìm kiếm văn bản: tránh `LIKE '%...%'` trên bảng lớn; dùng `ILIKE` + `pg_trgm`/`tsvector` hoặc giới hạn phạm vi. |
| DB-06 | MUST | **Tránh N+1:** duyệt danh sách thì dùng `JOIN`, `IN (...)`, `GROUP BY`, `Promise.all` theo batch; cấm `await d.get(...)` bên trong `for`/`map` theo từng phần tử khi số phần tử tăng theo dữ liệu. |
| DB-07 | MUST | **Không nạp toàn bảng vào RAM để lọc/sắp xếp/đếm bằng JavaScript.** Mọi filter, sort, count, phân trang thuộc về SQL; giới hạn kết quả (LIMIT) và cột cần thiết. |
| DB-08 | MUST | Validate tham số trước khi query: UUID (`uuid()`), enum (`choice()`), ngày (`YYYY-MM-DD`), độ dài (`text()`); chuẩn hoá path param (`uuid(p.id)`) trước khi dùng trong WHERE. |

## A.7. Bảo mật

| Mã | Mức | Quy tắc |
|---|---|---|
| SEC-01 | MUST | Xác thực & phân quyền ở server, deny by default: mỗi route khai báo rõ `public/static/user/admin`; kiểm tra sở hữu tài nguyên (`owner`, `member`, `claimFor`) ở mọi thao tác đọc/ghi dữ liệu riêng tư. |
| SEC-02 | MUST | Validate mọi input ở trust boundary: kiểu, độ dài, enum, regex, UUID, file (magic bytes + kích thước), object lồng nhau. Không tin dữ liệu từ client dù UI đã kiểm tra. |
| SEC-03 | MUST | Output encoding: mọi dữ liệu người dùng chèn vào HTML phải qua `esc()` (hoặc `textContent`); CSP trong `backend/src/app.mjs` và `frontend/public/_headers` phải khớp 100% và có test tự động so sánh. |
| SEC-04 | MUST | Cookie refresh `HttpOnly; SameSite=Lax; Secure` ở production, `Path=/api/v1/auth`; mọi request ghi kiểm tra `Origin`; không lưu access token vào `localStorage`/`sessionStorage`. |
| SEC-05 | MUST | OTP/token: hash khi lưu, dùng một lần, có hạn, có cooldown gửi lại, **bộ đếm `attempts` phải được commit kể cả khi trả lỗi**, so sánh constant-time, giới hạn theo cả IP và email/user. |
| SEC-06 | MUST | Rate limit theo từng chiều: IP, user, và khoá hành động (login cần cả `login-ip` tổng và `login-ip-identifier`; OTP theo email + IP); có cơ chế dọn map định kỳ; nếu chạy nhiều instance phải dùng store chia sẻ. |
| SEC-07 | MUST | Không rò rỉ dữ liệu cá nhân: API công khai chỉ trả trường công khai; địa chỉ chi tiết, email, số điện thoại, danh sách báo cáo, thông tin người tố cáo chỉ trả cho chủ sở hữu/admin; **mọi cài đặt privacy trong `account_settings` phải được backend thực thi**, nếu chưa làm được thì gỡ khỏi UI. |
| SEC-08 | MUST | Không lưu PII không cần thiết trong `localStorage` (email, nội dung nháp, tọa độ); nháp/bản ghi tạm có TTL và bị xoá khi đăng xuất; không commit `.env`, `.local/`, secret. |
| SEC-09 | MUST | Chống dò user: luôn chạy hash mật khẩu với dummy hash khi user không tồn tại; thông báo lỗi đăng nhập không phân biệt email/tên đăng nhập. |
| SEC-10 | SHOULD | Secret/JWT/khóa mã hoá MFA đọc một lần khi khởi động, không đọc file đồng bộ trong mỗi request; mã hoá dữ liệu nhạy cảm (TOTP secret) với khoá riêng. |

## A.8. Frontend (Vanilla SPA)

| Mã | Mức | Quy tắc |
|---|---|---|
| FE-01 | MUST | Mọi request HTTP đi qua `frontend/src/services/api.js` (base `/api/v1`, timeout 15s, gắn Bearer, single-flight refresh, chuẩn hoá lỗi). Ngoại lệ duy nhất được ghi trong DESIGN.md: SSE `/messenger/events` và tải tài nguyên tĩnh (model AI, ảnh OSM). Nếu có ngoại lệ mới phải bổ sung vào DESIGN.md. |
| FE-02 | MUST | Mỗi trang/module mount trả về hàm `cleanup()` hoặc gán `viewState.cleanup`; hủy `AbortController`, timer, object URL, listener, Leaflet instance. |
| FE-03 | MUST | Không thay `innerHTML` của vùng người dùng đang tương tác theo chu kỳ (polling/SSE). Cập nhật theo diff/id, giữ focus và vị trí cuộn; hoặc chỉ thay khi nội dung thực sự đổi và vùng đó không chứa form. |
| FE-04 | MUST | Icon chỉ lấy từ `components/icons.js` (Outline SVG: `fill="none"`, `stroke="currentColor"`, `stroke-width` 1.75–2, `aria-hidden="true"`). Cấm emoji/ký tự trang trí (`✓`, `🎁`, `🔔`) làm icon UI; cấm khai báo lại SVG trong file feature. |
| FE-05 | MUST | Dùng design token/class CSS; không inline style cho màu/khoảng cách/bo góc. Layout bộ lọc bên trái dùng `.explore-*` (trừ `/map`). |
| FE-06 | MUST | Accessibility: nút có `type="button"` khi không submit; `aria-label` cho nút icon; dialog dùng `<dialog>` với nhãn; thông báo lỗi có `role="alert"`; thứ tự focus hợp lý sau khi render lại. |
| FE-07 | SHOULD | Chuỗi UI mới thêm vào `utils/preferences.js` (`t('key')`) nếu màn hình đã hỗ trợ song ngữ; không hardcode chuỗi mới trong module i18n. |
| FE-08 | MUST | Không gọi `alert/prompt/confirm`; dùng `ask()`, `choose()`, `toast()`. |
| FE-09 | SHOULD | Tham số hàm > 3 hoặc có boolean positional dùng object options (`api(path, { method, body, raw, retry, timeoutMs, signal })`). |
| FE-10 | SHOULD | Module feature không tự định nghĩa lại helper đã có trong `utils/` (`relativeTime`, `sortCategories`, `groupedAreaOptions`, `esc`). |
| FE-11 | MUST | `sw.js`: mọi file trong `SHELL` phải tồn tại; file JS/CSS mới trong `frontend/src` phải được thêm vào `SHELL` và tăng `CACHE`; không giữ shim trỏ tới module cũ; không cache `/api/*` hay phản hồi xác thực. |

## A.9. Kiểm thử, CI & tài liệu

| Mã | Mức | Quy tắc |
|---|---|---|
| TEST-01 | MUST | Logic thuần (scoring, vector, validator, pagination, body-parser, tính toán insights, geo distance) có unit test không cần DB/mạng. |
| TEST-02 | MUST | Mỗi bug sửa ở mức High/Medium có test hồi quy (đặc biệt: OTP attempts, privacy profile, cursor sort=reward, deletion). |
| TEST-03 | MUST | CI chạy: `npm run check`, `npm test`, `npm run build`, `npm run format:check`; cài bằng `npm ci`; thêm bước lint khi bổ sung ESLint. |
| TEST-04 | SHOULD | Có test tích hợp cho nhánh PostgreSQL (tối thiểu advisory lock + pagination + `ON CONFLICT`) hoặc ghi rõ giới hạn SQLite-only trong docs. |
| TEST-05 | SHOULD | Không skip test; test không phụ thuộc mạng ngoài; dữ liệu test dùng `*.test` và thư mục tạm được dọn. |
| DOC-01 | MUST | Tài liệu không có link gãy, không tham chiếu tệp/thư mục đã xoá; `docs/README.md` dùng đúng chính tả tên tệp. |
| DOC-02 | MUST | `AGENTS.md`, `DESIGN.md`, `README.md`, `docs/*` không mâu thuẫn nhau (đặc biệt về SQLite, `temp/`, CSP, quy trình sync). |
| DOC-03 | SHOULD | `graphify-out/` được tạo lại sau thay đổi cấu trúc; không commit bản báo cáo tham chiếu tài liệu đã xoá. |

---

# Phần B — Checklist review chi tiết

> Cách dùng: copy khối checklist vào mô tả PR hoặc issue review. Mục đánh dấu **⛔** là điều kiện chặn merge (blocking). Mỗi mục ghi mã quy tắc tương ứng ở Phần A.

## B.1. Kiến trúc & tổ chức mã nguồn

- [ ] ⛔ **ARCH-01** Không thêm bảng/cột/index ở nơi thứ hai ngoài bộ migration đã chọn.
- [ ] ⛔ **ARCH-02** Route mới được đăng ký trong file `*.routes.mjs` của chính domain; controller không import controller module khác.
- [ ] ⛔ **ARCH-03** Không thêm endpoint/hàm/bảng không có caller; không tạo flow song song với flow đang chạy.
- [ ] ⛔ **ARCH-04** File mới ≤ 400 dòng, hàm ≤ 60 dòng; router không chứa logic nghiệp vụ UI.
- [ ] ⛔ **ARCH-05** Handler không trả khoá ma thuật `__*`; status code do handler khai báo.
- [ ] ⛔ **ARCH-06** Không copy helper/validator/formatter đã tồn tại; tái sử dụng từ module chung.
- [ ] **ARCH-07** Không thêm đường dẫn tương đối theo `process.cwd()`.
- [ ] **ARCH-08** Dependency mới có lý do, phiên bản pin, đúng nhóm `dependencies`/`devDependencies`.
- [ ] ⛔ **ARCH-09** Tài liệu liên quan đã cập nhật (API/DATABASE/architecture/README).

## B.2. Đặt tên & định dạng

- [ ] **NAME-01** Tên tệp đúng quy ước `kebab-case` theo vai trò.
- [ ] **NAME-02** Không biến viết tắt vô nghĩa; tên phản ánh đúng nội dung.
- [ ] **NAME-03** Boolean `is/has/can`; hằng số `UPPER_SNAKE`.
- [ ] ⛔ **NAME-04** Payload API mới dùng `camelCase`, map từ row DB ở boundary.
- [ ] **NAME-05** Class CSS có prefix vùng, không thêm màu hardcode ngoài token.
- [ ] ⛔ **FMT-01** Định dạng đúng Prettier (4 space, single quote, printWidth 100, LF).
- [ ] **FMT-02** Không dòng > 120 ký tự do nhồi SQL/template literal.
- [ ] ⛔ **FMT-03** Không thêm inline style trong JS (trừ giá trị động hợp lệ).
- [ ] **FMT-04** Comment giải thích "vì sao"; không comment lỗi thời.
- [ ] ⛔ **FMT-05** Không import/biến chết, không `console.log`.
- [ ] **FMT-07** Mọi nội suy HTML từ dữ liệu người dùng đều qua `esc()`.

## B.3. Backend — xử lý lỗi & hợp đồng HTTP

- [ ] ⛔ **ERR-01** Envelope đúng `{ data }` / `{ data, meta }` / `{ error: { code, message, requestId } }`.
- [ ] ⛔ **ERR-02** Dùng `fail/conflict/notfound/need`, không tự set status trong controller.
- [ ] ⛔ **ERR-03** Status đúng ngữ nghĩa (4xx client, 500 hệ thống); không trả 503 cho mọi lỗi.
- [ ] ⛔ **ERR-04** Không `fail()` sau khi đã ghi dữ liệu cần giữ trong transaction; dùng `return { __error }` hoặc ghi ngoài transaction; **có test chứng minh**.
- [ ] **ERR-05** Frontend hiển thị lỗi qua `toast`/`.account-error`; nút submit khoá/mở đúng; không `alert/prompt/confirm`.
- [ ] **ERR-06** Không `catch {}` im lặng ở đường ghi dữ liệu/bảo mật.
- [ ] **ERR-07** Endpoint tạo có idempotency key (client id / event_key).

## B.4. Bất đồng bộ, event loop & job nền

- [ ] ⛔ **ASYNC-01** Không thêm `*Sync` crypto/file nặng trong request path.
- [ ] ⛔ **ASYNC-02** Không gọi `sharp`/storage/HTTP/mail bên trong `transaction()`.
- [ ] ⛔ **ASYNC-03** Mọi `fetch` ngoài có timeout; SSE dừng khi đóng/401; không reconnect vô hạn.
- [ ] ⛔ **ASYNC-04** Job nền idempotent, có lock, tần suất hợp lý, batch có giới hạn, không N+1, có trạng thái kết thúc.
- [ ] ⛔ **ASYNC-05** `cleanup()` gỡ đủ timer/listener/AbortController/object URL/Leaflet; listener `document/window` không bị bind lặp.
- [ ] **ASYNC-06** Response cũ không ghi đè DOM trang mới (`epoch`/`AbortSignal`).

## B.5. Database & SQL

- [ ] ⛔ **DB-01** Migration mới idempotent, không sửa migration cũ, không tạo bảng ngoài migration.
- [ ] ⛔ **DB-02** Placeholder `?`, cột `INSERT` tường minh, không nối chuỗi input.
- [ ] ⛔ **DB-03** Nghiệp vụ tranh chấp có advisory lock/unique; bắt `23505` → 409.
- [ ] ⛔ **DB-04** Pagination ở SQL; cursor khớp toàn bộ `ORDER BY`.
- [ ] **DB-05** Query mới có index phù hợp; không thêm `LIKE '%...%'` trên bảng lớn.
- [ ] ⛔ **DB-06** Không N+1 (không `await` query trong vòng lặp theo phần tử).
- [ ] ⛔ **DB-07** Không `d.all(...)` toàn bảng rồi `.filter/.sort/.slice` trong JS.
- [ ] ⛔ **DB-08** Path param/query param được validate (`uuid`, `choice`, regex ngày, độ dài) trước khi query.

## B.6. Bảo mật

- [ ] ⛔ **SEC-01** Route mới khai báo đúng mức `public/static/user/admin`; kiểm tra ownership ở mọi thao tác.
- [ ] ⛔ **SEC-02** Validate toàn bộ input (kiểu, độ dài, enum, file magic bytes, kích thước).
- [ ] ⛔ **SEC-03** Mọi output HTML qua `esc()`/`textContent`; CSP `app.mjs` == `_headers`.
- [ ] ⛔ **SEC-04** Cookie đúng cờ; Origin check cho mọi request ghi; không lưu token vào storage.
- [ ] ⛔ **SEC-05** OTP/token: hash, single-use, hạn, cooldown, attempts **được commit khi lỗi**, constant-time.
- [ ] ⛔ **SEC-06** Rate limit đủ chiều (IP + user/identifier), có dọn map; ghi chú giới hạn multi-instance.
- [ ] ⛔ **SEC-07** API công khai không trả PII/chi tiết địa chỉ/báo cáo; cài đặt privacy được backend thực thi.
- [ ] ⛔ **SEC-08** Không thêm PII vào `localStorage`; nháp có TTL/xoá khi logout; không commit secret.
- [ ] **SEC-09** Luôn chạy hash mật khẩu kể cả khi user không tồn tại.
- [ ] **SEC-10** Không đọc file secret đồng bộ mỗi request.

## B.7. Frontend

- [ ] ⛔ **FE-01** Mọi request đi qua `services/api.js` (trừ ngoại lệ đã ghi trong DESIGN.md).
- [ ] ⛔ **FE-02** Trang/mount mới trả `cleanup()` đầy đủ.
- [ ] ⛔ **FE-03** Không polling/SSE thay `innerHTML` vùng đang có form/focus.
- [ ] ⛔ **FE-04** Icon lấy từ `icons.js`, Outline SVG, không emoji/ký tự trang trí.
- [ ] ⛔ **FE-05** Không inline style mới; dùng class + token.
- [ ] **FE-06** Nút icon có `aria-label`, dialog có nhãn, lỗi có `role="alert"`.
- [ ] **FE-07** Chuỗi UI mới có bản dịch `t()` nếu màn hình đã i18n.
- [ ] ⛔ **FE-08** Không `alert/prompt/confirm`.
- [ ] **FE-09** Hàm nhiều tham số dùng object options.
- [ ] **FE-10** Không định nghĩa lại helper đã có trong `utils/`.
- [ ] ⛔ **FE-11** `sw.js`: `SHELL` đầy đủ & tồn tại, đã tăng `CACHE`, không shim chết, không cache `/api/*`.

## B.8. Kiểm thử, CI & tài liệu

- [ ] **TEST-01** Logic thuần mới có unit test.
- [ ] ⛔ **TEST-02** Bug High/Medium được sửa có test hồi quy.
- [ ] **TEST-03** CI xanh: `check`, `test`, `build`, `format:check`, cài bằng `npm ci`.
- [ ] **TEST-04** Nhánh PostgreSQL được test hoặc giới hạn được ghi rõ.
- [ ] **TEST-05** Không skip test, không phụ thuộc mạng ngoài.
- [ ] ⛔ **DOC-01** Không link gãy, không tham chiếu file/thư mục đã xoá.
- [ ] ⛔ **DOC-02** `AGENTS.md` / `DESIGN.md` / `README.md` / `docs/*` nhất quán.
- [ ] **DOC-03** `graphify-out/` được cập nhật sau thay đổi cấu trúc.

## B.9. Checklist nhanh cho reviewer (5 phút đầu)

1. [ ] Đọc diff: có file mới nào trùng trách nhiệm với file đã có? Có helper bị copy?
2. [ ] Có `d.all/get/run` nào nằm trong `for`/`map` theo dữ liệu? Có `.filter(` ngay sau `d.all(`?
3. [ ] Có `fail(` nào đứng sau `d.run('UPDATE ...')` trong cùng handler/transaction?
4. [ ] Response có trả thêm trường nào của `users`/`posts` cho route `public`?
5. [ ] Có `innerHTML =` với dữ liệu chưa `esc()`? Có `style="` mới? Có icon SVG tự viết?
6. [ ] Có timer/listener mới nào thiếu cleanup? Có `setInterval` nào chạy khi tab ẩn?
7. [ ] Test nào bảo vệ thay đổi này? Nếu chưa có, đã thêm chưa?

---

# Phần C — Danh sách lỗi & vấn đề phát hiện được

> Quy ước mức độ: **High** = phải sửa ngay trong sprint hiện tại; **Medium** = lên kế hoạch trong 1–2 sprint; **Low** = dọn dẹp khi chạm vào file liên quan.

## C.1. Bảng tổng hợp mức độ

| Nhóm | High | Medium | Low | Tổng |
|---|---:|---:|---:|---:|
| Bảo mật & quyền riêng tư (SEC) | 2 | 6 | 0 | 8 |
| Lỗi logic / chức năng (BUG) | 1 | 5 | 4 | 10 |
| Hiệu năng & event loop (PERF) | 3 | 10 | 0 | 13 |
| Kiến trúc, tổ chức, frontend, tài liệu (ARCH/FE/DOC/TEST) | 1 | 16 | 12 | 29 |
| **Tổng** | **7** | **37** | **16** | **60** |

---

## C.2. Mức độ High (7)

### H-01 · Bộ đếm số lần nhập sai OTP bị rollback — giới hạn brute-force vô hiệu

- **Mức độ:** High — Bảo mật / Logic
- **Vị trí:** `backend/src/modules/auth/account.controller.mjs:217-219` (`verifyEmailOtpRecord`), `backend/src/database/connection.mjs:185-187` (`transaction`), `backend/src/app.mjs:59-62`.
- **Nguyên nhân:** Mọi route `POST` chạy trong `transaction()`. Khi OTP sai, `verifyEmailOtpRecord` chạy `UPDATE otp_codes SET attempts=attempts+1` rồi gọi `fail(400, 'INVALID_OTP', ...)` — `fail()` ném `HttpError`, `transaction()` bắt lỗi và `ROLLBACK` toàn bộ, nên câu `UPDATE attempts` **không bao giờ được ghi**. Đối lập với `consumeRegisterOtp` (`auth.controller.mjs:161-170`) và `registration.service.verifyRegistration` (`138-152`) đã cố tình `return { __error: ... }` để giữ lại lần tăng attempts.
- **Ảnh hưởng:** `max_attempts = 5` trong DB vô tác dụng với các luồng xác thực email khôi phục (`POST /account/recovery-email/verify`) và đặt lại mật khẩu bằng OTP (`POST /account/password/recovery-otp/verify`, `POST /account/password/recovery-reset`). Kẻ tấn công chỉ còn bị chặn bởi rate limit theo IP trong RAM (20/giờ/IP), có thể vượt qua bằng nhiều IP; audit/forensics cũng không có dữ liệu attempts.
- **Hướng khắc phục:** Áp dụng thống nhất pattern `return { __error }` cho mọi nhánh thất bại cần commit, hoặc ghi attempts qua helper riêng ngoài transaction:
  ```js
  // account.controller.mjs — verifyEmailOtpRecord
  if (row.code_hash !== hash(cleanOtp)) {
      await d.run('UPDATE otp_codes SET attempts=attempts+1 WHERE id=?', row.id);
      return { __error: { status: 400, code: 'INVALID_OTP', message: 'Mã OTP không chính xác.' } };
  }
  ```
  Các caller (`verifyRecoveryEmailOtp`, `verifyRecoveryPasswordOtp`, `resetPasswordByRecoveryOtp`) cần kiểm tra `if (res?.__error) return res;`. Đồng thời thêm test hồi quy: nhập sai 5 lần → lần 6 trả `429 OTP_LOCKED` và DB có `attempts = 5`.
- **Tiêu chuẩn:** SEC-05, ERR-04, TEST-02.

### H-02 · API hồ sơ công khai rò rỉ địa chỉ chi tiết và danh sách báo cáo; cài đặt privacy bị bỏ qua

- **Mức độ:** High — Bảo mật / Quyền riêng tư
- **Vị trí:** `backend/src/modules/users/users.controller.mjs:260-484` (đặc biệt `:306`, `:329-332`, `:466-467`, `:482`), route `GET /users/:uid/profile` khai báo `public` tại `users.routes.mjs:17`; UI cài đặt tại `frontend/src/features/settings/page.js:67`.
- **Nguyên nhân:**
  1. `getPublicProfile` trả nguyên `addressDetail: target.address_detail`, `provinceId`, `ward` cho mọi khách vãng lai, không phân biệt `isOwn` hay người khác.
  2. Trả mảng `reports` gồm `reporterId`, `reporterName`, `reporterUsername`, `category`, `reason`, `status` của các `user_reports` chưa bị bác — dữ liệu tố cáo nội bộ.
  3. Query `settingsRow` chỉ lấy `verified_at` (`:306`), không đọc `show_personal_info`; cài đặt `showPersonalInfo` (`account.controller.mjs:82,112`) được lưu/đọc nhưng **không được thực thi ở bất kỳ đâu**.
- **Ảnh hưởng:** Bất kỳ ai cũng xem được số nhà/đường của người dùng và biết ai đã tố cáo ai với lý do gì → nguy cơ quấy rối, trả thù, lộ thông tin cá nhân (PII). Người dùng tưởng đã tắt chia sẻ thông tin cá nhân nhưng thực tế không có tác dụng.
- **Hướng khắc phục:**
  - Chỉ trả `addressDetail` (và `ward` nếu coi là chi tiết) khi `isOwn` hoặc `u?.role === 'ADMIN'`; hoặc tôn trọng `show_personal_info` của chủ tài khoản.
  - Bỏ `reports` khỏi payload công khai; chỉ giữ `stats.reportCount` (số lượng) hoặc chuyển sang route admin.
  - Thêm test: gọi `GET /users/:uid/profile` ẩn danh → không có `addressDetail`, không có `reports`; gọi với chủ tài khoản → có.
- **Tiêu chuẩn:** SEC-07, API-04, TEST-02.

### H-03 · Flow đăng ký legacy đã chết: `/auth/register/resend` và `/auth/register/verify` không thể thành công

- **Mức độ:** High — Lỗi chức năng / Code chết
- **Vị trí:** `backend/src/modules/auth/auth.routes.mjs:1,17-19`, `backend/src/modules/auth/registration.service.mjs:74-174`; bảng `pending_registrations` (chỉ được tham chiếu trong `registration.service.mjs`).
- **Nguyên nhân:** `POST /auth/register` được đăng ký với `auth.controller.registerUser` (flow OTP `otp_codes` + `registrationToken`), **không phải** `registration.service.registerUser`. Hai route `/auth/register/resend` và `/auth/register/verify` vẫn trỏ vào `registration.service`, nơi đọc bảng `pending_registrations` — nhưng không có bất kỳ code nào ghi vào bảng này (grep toàn `backend/src` chỉ thấy chính file đó). Vì vậy mọi yêu cầu resend/verify luôn nhận `410 REGISTRATION_EXPIRED` (hoặc 404 khi id không tồn tại), còn `registration.service.registerUser` là code chết.
- **Ảnh hưởng:** API công khai có 2 endpoint "zombie" được `docs/API.md:29-30` mô tả như đang hoạt động; tồn tại 2 hệ OTP song song (`otp_codes` vs `pending_registrations`) gây nhầm lẫn khi review bảo mật và khi bảo trì schema; tăng bề mặt tấn công không cần thiết.
- **Hướng khắc phục:** Chọn một flow duy nhất (đang dùng: `/auth/register-otp` → `/auth/register-otp/verify` → `/auth/register`). Xoá `registration.service.mjs`, hai route legacy, migration/bảng `pending_registrations` (nếu chưa có dữ liệu), gỡ khỏi `docs/API.md`; hoặc nếu muốn giữ flow challenge thì route `POST /auth/register` phải trỏ đúng `registration.service.registerUser` và frontend phải dùng nó — nhưng không được tồn tại cả hai.
- **Tiêu chuẩn:** ARCH-03, ARCH-09, DOC-01.

### H-04 · Danh sách hội thoại messenger N+1 (tới ~3.300 truy vấn/request)

- **Mức độ:** High — Hiệu năng
- **Vị trí:** `backend/src/modules/messenger/messenger.controller.mjs:46-155` (`view`), `:253-285` (`listConversations`).
- **Nguyên nhân:** `listConversations` lấy tối đa 300 hội thoại rồi gọi `Promise.all(rows.map((c) => view(d, c, u.id)))`. Mỗi lần `view()` chạy 8 truy vấn song song + 3 truy vấn tiếp theo, trong đó `blocked()` và `findConversationClaim()` là 2 truy vấn nữa → khoảng 11 truy vấn/hội thoại. Với 300 hội thoại là ~3.300 truy vấn cho một lần mở hộp thư. Frontend lại gọi endpoint này mỗi 4 giây (`messenger.js:971-973`) và mỗi chunk SSE (`messenger.js:984-988`).
- **Ảnh hưởng:** DB bão hoà, độ trễ tăng tuyến tính theo số hội thoại, ảnh hưởng toàn bộ người dùng khác; kết hợp với SSE (H-04 + M-20) tạo hệ số khuếch đại lớn.
- **Hướng khắc phục:**
  - Tách endpoint danh sách nhẹ: 1 query hội thoại + 1 query `chat_messages` lấy tin cuối theo `conversation_id` (dùng `DISTINCT ON (conversation_id)` của PostgreSQL hoặc bảng tổng hợp `conversation_summary`), 1 query `GROUP BY` đếm unread, 1 query `conversation_members`, 1 query users theo `IN`.
  - Chỉ gọi `view()` đầy đủ (handover, claim, review...) khi mở một hội thoại cụ thể (`GET /messenger/conversations/:cid`).
  - Thêm index `chat_messages(conversation_id, created_at DESC, id DESC)` và `conversation_members(conversation_id, user_id)` nếu chưa có.
- **Tiêu chuẩn:** DB-06, DB-07, PERF-01.

### H-05 · Job nền `prepare()` quét 500 × 1.000 cặp watch × post mỗi 30 giây, query trong vòng lặp, trong một transaction lớn

- **Mức độ:** High — Hiệu năng / Vận hành
- **Vị trí:** `backend/src/jobs/notifications.mjs:23-129` (vòng lặp `:96-128`, query embedding `:119-123`), `:131-178` (`runJobs`), `:231-235` (`startJobs`).
- **Nguyên nhân:**
  1. `startJobs` chạy `runJobs()` mỗi **30 giây**; `prepare()` được bọc trong một `transaction(prepare)` duy nhất (không `lockKey`) nên giữ connection và transaction suốt thời gian quét.
  2. Vòng lặp lồng `watches` (tối đa 500) × `posts` (tối đa 1.000) = 500.000 cặp mỗi lần chạy; mỗi cặp khớp còn `await d.all('SELECT embedding FROM post_images ...')` → hàng nghìn truy vấn tuần tự trong transaction.
  3. Các phần khác (digest cho tới 500 user, quét `notifications` 200 dòng, quét post quá 25 ngày không giới hạn, quét 1.000 post) cũng chạy lại mỗi 30 giây dù nghiệp vụ chỉ cần theo giờ/ngày.
- **Ảnh hưởng:** CPU/DB tăng vọt theo chu kỳ, tranh chấp connection pool với request người dùng, transaction dài gây bloat/lock; trên PostgreSQL còn có thể làm hết `idle_in_transaction`/timeout pool.
- **Hướng khắc phục:**
  - Tách lịch theo tần suất: watch matching mỗi 5–15 phút; digest 1 lần/giờ (chỉ chạy đúng thứ Hai); nhắc lịch hẹn mỗi 1–5 phút; cảnh báo hết hạn tin 1 lần/ngày.
  - Nạp trước embedding của tập post ứng viên bằng 1 query (`WHERE post_id IN (...)`), hoặc chỉ chạy nhánh AI khi watch có `embedding`.
  - Không bọc toàn bộ `prepare()` trong một transaction; mỗi batch nhỏ tự commit; dùng advisory lock riêng cho scheduler.
  - Giới hạn batch theo cursor và thêm index `watches(expires_at)`, `posts(status, created_at)`.
- **Tiêu chuẩn:** ASYNC-04, DB-06, DB-07, PERF-02.

### H-06 · `scryptSync` chặn event loop trong luồng đăng nhập/đăng ký/đổi mật khẩu

- **Mức độ:** High — Bất đồng bộ / Event loop
- **Vị trí:** `backend/src/middlewares/security.mjs:15-26` (`passwordHash`, `passwordOK`), gọi tại `auth.controller.mjs:283,325`, `account.controller.mjs:502,507,554`, `mfa.controller.mjs:112,159`, `google.controller.mjs:78,110`, `admin.controller.mjs:263`.
- **Nguyên nhân:** `scryptSync` với tham số mặc định (N=16384) tốn khoảng 50–100 ms CPU mỗi lần và **chặn toàn bộ event loop** của Node. Mỗi lần đăng nhập/đăng ký/đổi mật khẩu/tạo user đều chạy đồng bộ; kẻ tấn công có thể bắn đồng thời nhiều request login để làm treo toàn bộ server (kể cả SSE, static, các request khác).
- **Ảnh hưởng:** Tail latency tăng đột biến, mất khả năng phục vụ tạm thời dưới tải đồng thời; vi phạm trực tiếp quy tắc "Async/Event-Loop hygiene" của dự án.
- **Hướng khắc phục:** Chuyển sang `crypto.scrypt` bất đồng bộ:
  ```js
  import { scrypt as scryptCb, randomBytes, timingSafeEqual } from 'node:crypto';
  import { promisify } from 'node:util';
  const scrypt = promisify(scryptCb);
  export async function passwordHash(p) {
      const salt = randomBytes(16).toString('hex');
      const buf = await scrypt(p, salt, 64);
      return salt + ':' + buf.toString('hex');
  }
  export async function passwordOK(p, h) {
      try {
          const [salt, value] = h.split(':');
          const expected = Buffer.from(value, 'hex');
          const actual = await scrypt(p, salt, 64);
          return expected.length === actual.length && timingSafeEqual(expected, actual);
      } catch { return false; }
  }
  ```
  Cập nhật mọi caller sang `await`; có thể thêm `maxmem`/tham số scrypt tường minh và test hồi quy (đăng nhập đúng/sai, hash cũ vẫn verify được).
- **Tiêu chuẩn:** ASYNC-01.

### H-07 · Hai nguồn schema DB song song và mâu thuẫn SQLite giữa `AGENTS.md` với code/README

- **Mức độ:** High — Kiến trúc / Tài liệu
- **Vị trí:** `backend/src/database/connection.mjs:1,85-136`; `backend/src/database/migrations/001-core.sql`, `002-community.sql`; `backend/src/database/migrations/index.mjs`; `supabase/migrations/*.sql`; `AGENTS.md:10`; `README.md:20-27`; `docs/SETUP.md:23-24`.
- **Nguyên nhân:**
  1. Runtime đọc `001-core.sql` + `002-community.sql` và gọi `db.exec(schema)` / `pool.query(schema)` mỗi lần khởi động (migration ẩn), rồi `runMigrations()` lại `ALTER TABLE` thêm cột. Song song, `supabase/migrations/20261216040545_init_findback_v3_schema.sql` định nghĩa lại cùng bộ bảng với nội dung đã khác (ví dụ đã có sẵn `phone`, `has_password`, `otp_codes`...). Không có quy trình nào đảm bảo hai bên đồng bộ.
  2. `AGENTS.md` quy định "Supabase PostgreSQL only: no local SQLite", nhưng `connection.mjs` import `node:sqlite` (API thử nghiệm) và toàn bộ nhánh SQLite fallback; `README.md` và `docs/SETUP.md` lại quảng bá SQLite là chế độ mặc định khi chạy local.
- **Ảnh hưởng:** Nguy cơ schema drift giữa môi trường Supabase và runtime init; migration không tái lập được; người mới/AI agent đọc tài liệu mâu thuẫn sẽ sửa sai nhánh; nhánh SQLite khác hành vi so với PostgreSQL (ví dụ search full-scan trong JS — PERF-12, pagination, lock) nên test trên SQLite không đảm bảo đúng cho production.
- **Hướng khắc phục:**
  - Chốt một nguồn schema: khuyến nghị **chỉ dùng bộ migration PostgreSQL** làm nguồn sự thật; đưa `001-core.sql`/`002-community.sql` vào migration có version (001, 002) và bỏ `db.exec(schema)` mỗi lần boot.
  - Nếu vẫn muốn giữ SQLite cho local/test: ghi rõ ngoại lệ trong `AGENTS.md` ("SQLite chỉ cho local/test, production bắt buộc PostgreSQL"), đồng bộ `README.md`/`SETUP.md`/`DATABASE.md`, và chấp nhận ghi rõ giới hạn test.
  - Xoá/sửa migration Supabase trùng lặp hoặc thay bằng cách chạy chính bộ migration runtime.
- **Tiêu chuẩn:** ARCH-01, DB-01, DOC-02.

---

## C.3. Mức độ Medium (37)

### Bảo mật & quyền riêng tư (6)

#### M-01 · Rate limit thiếu chiều IP cho login, lưu trong RAM, dễ vượt qua
- **Vị trí:** `backend/src/middlewares/security.mjs:215-225`, `backend/src/modules/auth/auth.controller.mjs:316`, `:54-57`, `:177`.
- **Nguyên nhân:** `rate('login:' + ip + ':' + identifier, 5, 900000)` — kẻ tấn công đổi `identifier` liên tục từ cùng IP thì mỗi identifier có bucket riêng, không có giới hạn tổng theo IP. Map `limits` chỉ được dọn khi `size > 10000` (và vòng lặp dọn O(n) ngay trong request), key chứa identifier có thể làm map phình nhanh. Toàn bộ lưu trong bộ nhớ nên nhiều instance không chia sẻ.
- **Hướng khắc phục:** Thêm `rate('login-ip:' + ip, 20, 900000)` trước khi tra user; dọn map theo chu kỳ (`setInterval(...).unref()`) hoặc cấu trúc bucket có giới hạn; ghi chú giới hạn single-instance trong docs hoặc dùng store chung (DB/Redis) khi scale ngang.
- **Tiêu chuẩn:** SEC-06.

#### M-02 · Race khi đăng ký/cập nhật username/phone → trả 503 thay vì 409
- **Vị trí:** `backend/src/modules/auth/auth.controller.mjs:278-298`, `backend/src/modules/users/users.controller.mjs:226-252`, `backend/src/modules/admin/admin.controller.mjs:258-271`, `backend/src/modules/auth/registration.service.mjs:156-167`; `backend/src/core/router.mjs:23-36` (`writeLockKey` trả `null` cho các route này).
- **Nguyên nhân:** Kiểm tra trùng (`SELECT ... WHERE username=?`) rồi `INSERT/UPDATE` không có advisory lock và không bắt lỗi unique violation của PostgreSQL (`23505`). Hai request đồng thời cùng username/email/phone đều vượt bước kiểm tra, một request lỗi unique → rơi vào nhánh `catch` chung của `app.mjs` → `503 SERVICE_ERROR`.
- **Hướng khắc phục:** Bọc helper `isUniqueViolation(err)` (kiểm tra `err.code === '23505'`/`SQLITE_CONSTRAINT_UNIQUE`) và map sang `conflict('... đã được sử dụng.')`; hoặc thêm `lockKey` theo username/email; bổ sung test đồng thời.
- **Tiêu chuẩn:** DB-03, ERR-03.

#### M-03 · Dò user tồn tại qua thời gian phản hồi đăng nhập
- **Vị trí:** `backend/src/modules/auth/auth.controller.mjs:325`.
- **Nguyên nhân:** `if (!u || !passwordOK(pw, u.password_hash) ...)` — khi user không tồn tại thì short-circuit, không chạy scrypt; khi user tồn tại thì chạy scrypt (~50–100 ms). Thông báo lỗi giống nhau nhưng thời gian khác biệt rõ rệt.
- **Hướng khắc phục:** Chuẩn bị một `DUMMY_HASH` tĩnh và luôn gọi `passwordOK(pw, u?.password_hash || DUMMY_HASH)` trước khi kiểm tra `!u`.
- **Tiêu chuẩn:** SEC-09.

#### M-04 · PII lưu trong `localStorage`: email người dùng và toàn bộ bản nháp bài đăng
- **Vị trí:** `frontend/src/services/api.js:16-34` (`saveUserHint` lưu `email`), `frontend/src/app/router.js:478-503` (`findback-draft:{userId}` lưu `title`, `description`, liên hệ, tọa độ), `frontend/src/app/events.js:279-283`.
- **Nguyên nhân:** Hint được mô tả là "metadata không nhạy cảm" nhưng chứa email; bản nháp lưu nguyên payload form (gồm SĐT, vị trí) không TTL, không xoá khi đăng xuất, không xoá khi user khác đăng nhập trên cùng máy.
- **Hướng khắc phục:** Bỏ `email` khỏi hint (chỉ giữ `id`, `displayName`, `username`, `role`, `avatarDataUrl`); bản nháp chuyển sang `sessionStorage` hoặc thêm `savedAt` + TTL và xoá khi logout (`act('logout')`); ghi chú rủi ro trên máy dùng chung.
- **Tiêu chuẩn:** SEC-08.

#### M-05 · Cài đặt người dùng không được backend thực thi (`two_factor_email`, `allow_messages`, `showPersonalInfo`)
- **Vị trí:** `backend/src/modules/auth/account.controller.mjs:77-94,105-148`; `backend/src/modules/messenger/messenger.controller.mjs:210-249` (chỉ kiểm tra `allow_messages` trong nhánh `!c`, dòng `:217-227`); không có code nào dùng `two_factor_email`.
- **Nguyên nhân:** Các cột `show_personal_info` (xem H-02), `two_factor_email` được lưu nhưng chưa có luồng gửi OTP email khi đăng nhập; `allow_messages` bị bỏ qua nếu hội thoại `REQUESTED` đã tồn tại (người dùng chặn tin mới nhưng vẫn bị nhắn tiếp vào hội thoại cũ).
- **Hướng khắc phục:** Hoặc triển khai thực thi ở backend (kiểm tra `allow_messages` ở cả `sendMessage`; thêm bước gửi OTP email khi bật `two_factor_email`), hoặc tạm ẩn các toggle chưa hoạt động khỏi UI cho đến khi hoàn thiện.
- **Tiêu chuẩn:** SEC-07.

#### M-06 · Auth cache lưu nguyên row user (kể cả `password_hash`), eviction FIFO, invalidate O(n)
- **Vị trí:** `backend/src/middlewares/security.mjs:150-197`.
- **Nguyên nhân:** `authCache.set(p.sid, { user: row, ... })` giữ toàn bộ cột `users.*` trong RAM (bao gồm hash mật khẩu, email, SĐT...); khi đầy 2.000 entry thì xoá key cũ nhất theo thứ tự chèn (không phải LRU thực sự vì hit không re-insert); `invalidateAuthCache({ userId })` quét toàn bộ map mỗi lần đổi hồ sơ/khóa.
- **Hướng khắc phục:** Cache object rút gọn (các trường `publicUser` + `sid`, `familyId`) hoặc chỉ cache `userId` rồi query theo nhu cầu; dùng Map LRU (re-insert khi hit) và thêm index `userId → Set<sid>` để invalidate O(k).
- **Tiêu chuẩn:** SEC-10, PERF.

### Lỗi logic & chức năng (5)

#### M-07 · Cursor pagination sai khi `sort=reward`
- **Vị trí:** `backend/src/modules/posts/posts.service.mjs:258-261` (ORDER BY `p.has_reward DESC, p.created_at DESC, p.id ASC`) và `:341-374` (cursor chỉ so `(p.created_at<? OR (p.created_at=? AND p.id>?))`).
- **Nguyên nhân:** Điều kiện keyset bỏ qua cột `has_reward` đứng đầu ORDER BY, nên khi có tin vừa `has_reward=1` vừa `has_reward=0`, trang sau bỏ sót/lặp tin.
- **Hướng khắc phục:** Dùng cursor hỗn hợp `(has_reward, created_at, id)` khi `sortByReward` (so sánh row-value `(p.has_reward, p.created_at, p.id) < (?, ?, ?)` tương ứng thứ tự đã đảo), hoặc tắt cursor cho sort reward; thêm test phân trang 2 trang với dữ liệu trộn.
- **Tiêu chuẩn:** DB-04, TEST-02.

#### M-08 · Hai cơ chế xoá tài khoản khác nhau; tài khoản tự xoá vẫn hiện trong danh sách admin
- **Vị trí:** `backend/src/modules/auth/account.controller.mjs:552-583` (email `deleted-${u.id}@findback.invalid`, `display_name='Tài khoản đã xóa'`) so với `backend/src/modules/admin/admin.controller.mjs:347-383` (`deleted+${target.id}@deleted.local`); bộ lọc `admin.controller.mjs:194`: `WHERE email NOT LIKE 'deleted+%@deleted.local'`.
- **Nguyên nhân:** Hai hàm xoá độc lập, đặt quy ước email khác nhau; bộ lọc chỉ nhận dạng mẫu của admin nên user tự xoá (`status='LOCKED'`, email `deleted-...@findback.invalid`) vẫn lọt vào `listUsers`.
- **Hướng khắc phục:** Gom vào một service `deleteAccount({ userId, actor, requestId })`; thống nhất một tiền tố email (hoặc thêm cột `deleted_at`); lọc theo `status`/`deleted_at` thay vì LIKE chuỗi; test cả hai luồng.
- **Tiêu chuẩn:** ARCH-03, ARCH-06.

#### M-09 · Logic bàn giao bị cài đặt hai lần; claim cho tin LOST tự tham chiếu `found_post_id = lost_post_id`
- **Vị trí:** `backend/src/modules/claims/claims.controller.mjs:75-178` (`changeClaimState`) vs `backend/src/modules/messenger/messenger.controller.mjs:289-398` (`confirmConversationHandover`, đặc biệt `:338-349`).
- **Nguyên nhân:** Messenger tự tạo/chuyển trạng thái claim (ACCEPTED, RESERVED, COMPLETED, RESOLVED) thay vì gọi chung service với `claims.controller`. Khi `post.type === 'LOST'`, đoạn `:342` ghi `found_post_id = post.id` và `lost_post_id = post.id` — cùng một tin vừa là "tin nhặt được" vừa là "tin mất". Ngoài ra nhánh claims có archive hội thoại (`claims.controller.mjs:146-161`) và cho phép `dispute`, nhánh messenger không có → hành vi khác nhau tùy đường vào.
- **Ảnh hưởng:** Dữ liệu claim sai ngữ nghĩa, dễ vi phạm unique index `uq_claim_found_reserved`/`uq_claim_lost_reserved` khi có claim khác, báo cáo/insights đếm sai, khó bảo trì.
- **Hướng khắc phục:** Tách `handover.service.mjs` chứa toàn bộ transition (accept, confirm, complete, cancel, dispute, archive) dùng chung cho cả hai controller; với tin LOST tạo claim liên kết đúng `lost_post_id` của người mất và `found_post_id` của tin FOUND nếu có (hoặc `null` nếu bàn giao trực tiếp không qua claim — cần thống nhất mô hình dữ liệu); thêm test luồng bàn giao qua messenger.
- **Tiêu chuẩn:** ARCH-06, DB-03, TEST-02.

#### M-10 · `createPost` luôn tạo `OPEN` nên luồng kiểm duyệt `PENDING → APPROVE/REJECT` không thể xảy ra
- **Vị trí:** `backend/src/modules/posts/posts.controller.mjs:163` (`'OPEN'`), `:242` (`else if (x.status !== 'PENDING') conflict()`), `backend/src/modules/posts/posts.service.mjs:210` (update đặt lại `OPEN`), UI `frontend/src/features/posts/detail.js:70-91` chỉ hiện nút duyệt khi `PENDING`.
- **Nguyên nhân:** Tin mới vào thẳng `OPEN`; `moderatePost` chỉ cho APPROVE/REJECT khi `PENDING`, nên thực tế chỉ còn thao tác HIDE; trạng thái `PENDING`/`REJECTED` gần như không bao giờ xuất hiện, trong khi schema, UI lọc trạng thái và tài liệu vẫn mô tả quy trình kiểm duyệt trước.
- **Hướng khắc phục:** Quyết định rõ sản phẩm: (a) nếu duyệt trước → `createPost`/`updatePost` đặt `PENDING` khi bật cờ cấu hình kiểm duyệt; (b) nếu hậu kiểm → bỏ `PENDING` khỏi luồng nghiệp vụ/UI hoặc cho phép APPROVE/REJECT trên `OPEN`; cập nhật tài liệu state machine tương ứng.
- **Tiêu chuẩn:** ARCH-03, DOC-02.

#### M-11 · `refresh()` khi lỗi mạng không xoá token/user trong bộ nhớ
- **Vị trí:** `frontend/src/services/api.js:133-159` (đặc biệt `:153-156`).
- **Nguyên nhân:** Nhánh `.catch` chỉ gọi `saveUserHint(null)` mà không đặt `token = null; user = null;`. Khi mất mạng/timeout lúc khởi động, UI vẫn coi như đã đăng nhập (header hiện avatar, route guard cho vào trang user) nhưng mọi request sau đó thất bại 401 liên tục.
- **Hướng khắc phục:** Trong `.catch` đặt `token = null; user = null; saveUserHint(null); return false;` (hoặc phân biệt lỗi mạng để giữ trạng thái "offline" có chủ đích và hiển thị thông báo).
- **Tiêu chuẩn:** FE-01, ERR-05.

### Hiệu năng & event loop (10)

#### M-12 · `read()` dùng cho request có ghi dữ liệu; tên gây hiểu sai và không tuần tự với SQLite
- **Vị trí:** `backend/src/core/router.mjs:18-22` (`isReadOnly`), `backend/src/modules/posts/posts.controller.mjs:77-83` (`incrementPostView` UPDATE), `backend/src/modules/messenger/messenger.controller.mjs:253-265` (GET upsert `presence`), `backend/src/database/connection.mjs:165-168`.
- **Nguyên nhân:** `isReadOnly` coi `POST /posts/:pid/view` là đọc nhưng handler ghi `view_count`; `GET /messenger/conversations` ghi `presence`. Trên nhánh SQLite, `read()` dùng chung `db` không đi qua queue tuần tự của `transaction()` → có thể `SQLITE_BUSY` khi vừa đọc vừa ghi.
- **Hướng khắc phục:** Đưa các thao tác ghi này vào đường `transaction`/`write` (hoặc flush view count/presence theo batch ngoài request); đổi tên `read()` → `withoutTransaction()`/`readOnly()` và ghi rõ hợp đồng; với SQLite bọc `read` trong queue hoặc dùng chung một connection serialize.
- **Tiêu chuẩn:** DB-03, ARCH-05.

#### M-13 · Matching `searchImage` và `matches` N+1 trên toàn bộ tin OPEN
- **Vị trí:** `backend/src/modules/matching/matching.controller.mjs:45-62`; `backend/src/modules/matching/matching.service.mjs:19-32`.
- **Nguyên nhân:** `searchImage` nạp tất cả tin `OPEN` khác loại (không LIMIT), rồi với mỗi tin gọi `vectors(d, x.id)` (1 query/tin) và tính cosine 1024 chiều trong JS. `matches()` tương tự: mỗi candidate chạy 1 query `post_locations` + 1 query `post_images`. Với 5.000 tin là 10.000 query cho một lần tìm ảnh.
- **Hướng khắc phục:** Batch: `SELECT post_id, embedding FROM post_images WHERE post_id IN (...) AND model_version=?` và `post_locations WHERE post_id IN (...)`; lọc sơ bộ bằng SQL (category/area/khoảng thời gian, `LIMIT`) trước khi tính vector; cân nhắc lưu vector dạng `float[]`/`pgvector` hoặc cache; giới hạn ứng viên.
- **Tiêu chuẩn:** DB-06, DB-07, PERF-01.

#### M-14 · `listClaims` nạp toàn bộ claim + `claimView` 4 query/claim
- **Vị trí:** `backend/src/modules/claims/claims.controller.mjs:51-71`; `backend/src/modules/claims/claims.service.mjs:39-65`.
- **Nguyên nhân:** `SELECT * FROM claims WHERE claimant_id=? OR finder_id=?` không LIMIT, lọc status/role và phân trang bằng `page()` trên mảng; mỗi claim trong trang gọi `claimView` với 4 query riêng (`posts` found, `posts` lost, `users` claimant, `users` finder) → 4N+1 query.
- **Hướng khắc phục:** JOIN `posts` (found/lost) và `users` (claimant/finder) trong 1 query có WHERE/ORDER/LIMIT; hoặc batch theo `IN`; thêm index `claims(claimant_id, created_at)`, `claims(finder_id, created_at)`.
- **Tiêu chuẩn:** DB-06, DB-07.

#### M-15 · Bản đồ nạp tối đa 2.000 tin rồi lọc khoảng cách bằng JavaScript
- **Vị trí:** `backend/src/modules/geolocation/geolocation.controller.mjs:7-50`.
- **Nguyên nhân:** Query `LIMIT 2000` không điều kiện địa lý, sau đó `.filter()` theo type/category/area/ward/keyword/from/to và tính Haversine trong JS; không phân trang; tin cũ hơn 2.000 bị cắt mất.
- **Hướng khắc phục:** Lọc ở SQL (bounding box `lat BETWEEN ... AND lng BETWEEN ...` cho bán kính, các filter cột), thêm index `post_locations(lat, lng)`; nếu cần chính xác khoảng cách dùng công thức SQL hoặc lọc sơ bộ bounding box rồi tinh chỉnh trong JS trên tập nhỏ; giới hạn trả về.
- **Tiêu chuẩn:** DB-05, DB-07.

#### M-16 · `getInsights` nạp toàn bộ bảng vào RAM và tính O(C×N), O(7×N)
- **Vị trí:** `backend/src/modules/admin/insights.controller.mjs:105-136`, `:250-253` (`allCategoriesTotal` lọc lại `postsRows` cho từng category), `:341-347` (`newUsersWeek` lặp 7 ngày × filter toàn bộ users), `:162-240`.
- **Nguyên nhân:** Gom nhóm/thống kê làm bằng JavaScript trên toàn bộ `posts`, `users`, `claims`; dữ liệu càng lớn càng tốn RAM và CPU; chạy lại mỗi lần admin mở trang.
- **Hướng khắc phục:** Đẩy tổng hợp về SQL: `GROUP BY` theo ngày giờ Việt Nam (`(created_at::timestamptz AT TIME ZONE 'Asia/Ho_Chi_Minh')::date` hoặc cột đã chuẩn hoá), `COUNT(*) FILTER (WHERE ...)`, `JOIN categories GROUP BY`; cache kết quả 30–60 giây.
- **Tiêu chuẩn:** DB-07, PERF-02.

#### M-17 · Danh sách admin nạp LIMIT rồi lọc/phân trang trong JS (mất dữ liệu ngoài LIMIT)
- **Vị trí:** `backend/src/modules/admin/admin.controller.mjs:153-185` (`paginateArray`), `:187-229` (`listUsers`), `:411-439` (`listAudit` LIMIT 500 rồi filter), `:441-581` (`listAllReports` 4 query LIMIT 200 rồi merge/filter).
- **Nguyên nhân:** `listUsers` nạp toàn bộ `users` (trừ email đã xoá) + toàn bộ `user_usernames` + `GROUP BY` posts + toàn bộ claims COMPLETED; `listAudit`/`listAllReports` cắt LIMIT trước khi áp filter nên kết quả tìm kiếm/ngày tháng thiếu chính xác và không thể phân trang ổn định.
- **Hướng khắc phục:** Đưa WHERE/ORDER/LIMIT/OFFSET (hoặc cursor) xuống SQL; cho `listAllReports` dùng `UNION ALL` trong SQL hoặc ít nhất phân trang từng nguồn rồi merge có giới hạn; bỏ `paginateArray` sau khi chuyển xong.
- **Tiêu chuẩn:** DB-07, DB-04.

#### M-18 · Xử lý ảnh / gọi storage nằm trong transaction DB
- **Vị trí:** `backend/src/modules/posts/posts.service.mjs:168-188` (`addImages`: `sharp` + `save` + `INSERT` trong loop), `backend/src/modules/users/users.controller.mjs:202-208`, `backend/src/modules/messenger/messenger.controller.mjs:504-507`, `backend/src/jobs/image-cleanup.mjs:18` (`remove()` network trong transaction).
- **Nguyên nhân:** `sanitize()` (sharp, 100–500 ms/ảnh), upload R2/Supabase (mạng) và xoá file đều chạy bên trong `transaction()` đang giữ connection và có thể giữ advisory lock. 3 ảnh → transaction kéo dài 1–3 giây.
- **Hướng khắc phục:** Xử lý và upload ảnh **trước** khi mở transaction (hoặc sau khi đọc/validate), chỉ truyền `storage_key` vào transaction; nếu transaction fail thì đẩy key vào `cleanup_jobs` (đã có cơ chế `newKeys`); tương tự, job cleanup xoá storage ngoài transaction rồi mới cập nhật trạng thái job.
- **Tiêu chuẩn:** ASYNC-02.

#### M-19 · `cleanup_jobs` bị kẹt `PENDING` khi ảnh còn được tham chiếu hoặc vượt 5 lần thử
- **Vị trí:** `backend/src/jobs/image-cleanup.mjs:9-27`.
- **Nguyên nhân:** Khi `post_images` còn dùng `storage_key` thì `continue` mà không đổi trạng thái → job được quét lại mỗi phút mãi mãi. Khi `attempts` đạt 5, điều kiện `attempts<5` loại job khỏi truy vấn nhưng status vẫn `PENDING` (không có `FAILED`), không phân biệt được job lỗi thật hay job đã xong.
- **Hướng khắc phục:** Còn tham chiếu → set `status='SKIPPED'` (hoặc `DONE`); khi `attempts >= 5` → set `FAILED`; thêm index `cleanup_jobs(status, next_attempt_at)`; trả kết quả rõ trong `db:check`/admin.
- **Tiêu chuẩn:** ASYNC-04.

#### M-20 · Polling/SSE ở frontend gây khuếch đại request và làm mất focus/trạng thái cuộn
- **Vị trí:** `frontend/src/app/router.js:674-695`, `frontend/src/features/messenger/messenger.js:971-992`, `backend/src/realtime/messenger-events.mjs:41-49`.
- **Nguyên nhân:**
  1. Server SSE gửi `event: sync` mỗi 1,8 giây cho mọi kết nối dù không có thay đổi; client đọc từng chunk và gọi `update()` mỗi chunk → mỗi client bắn ~2+ request/1,8 giây (list conversations + messages + view), cộng thêm `setInterval` 4 giây.
  2. Trang `/claims/:id` thay `innerHTML` của `#chat` mỗi 6 giây khi HTML khác; trang `/notifications` thay toàn bộ `app.innerHTML` mỗi 10 giây → mất focus, mất vị trí cuộn, nháy giao diện, đang gõ dở bị reset.
  3. Vòng lặp SSE `catch {}` reconnect mỗi 3 giây kể cả khi server trả 401 (token hết hạn) — chạy vô hạn.
- **Hướng khắc phục:** Server chỉ phát sự kiện khi có thay đổi thực (version/seq theo user) hoặc heartbeat 20–25 giây; client debounce/coalesce `update()` (chỉ fetch danh sách nhẹ, fetch chi tiết khi cần), dừng reconnect khi `r.status === 401` và gọi `refresh()`; polling chỉ cập nhật phần diff (thêm tin mới) thay vì thay toàn bộ HTML, giữ nguyên form đang nhập.
- **Tiêu chuẩn:** PERF-02, API-05, FE-03, ASYNC-03.

#### M-21 · Tìm kiếm từ khóa trên SQLite nạp toàn bộ bảng vào JS
- **Vị trí:** `backend/src/modules/posts/posts.service.mjs:266-315` (nhánh `(keyword || locationQuery) && !isPg`).
- **Nguyên nhân:** Chế độ local mặc định (SQLite) chạy `selectPost` không LIMIT cho toàn bộ tin thỏa filter cột, rồi `.filter()` chuỗi và `.slice()` phân trang trong JS. Ở chế độ này tìm kiếm không có index, chậm dần theo số tin.
- **Hướng khắc phục:** Dùng `LIKE`/`instr(lower(...))` trực tiếp trong SQL (SQLite hỗ trợ `LIKE` với `COLLATE NOCASE` hoặc `instr`), vẫn giữ `LIMIT/OFFSET`; nếu chấp nhận chỉ hỗ trợ tìm kiếm đầy đủ trên PostgreSQL thì ghi rõ trong docs và trả 422/501 cho SQLite.
- **Tiêu chuẩn:** DB-07, ARCH-01.

### Kiến trúc, frontend, tài liệu & kiểm thử (16)

#### M-22 · Giao thức khoá "ma thuật" `__error/__page/__image/__notModified` xuyên tầng handler → app
- **Vị trí:** `backend/src/app.mjs:94-124`; dùng khắp nơi: `auth.controller.mjs:163-169`, `posts.service.mjs:314,363,390`, `notifications.controller.mjs:38`, `users.controller.mjs:41-45`, `messenger.controller.mjs:533`.
- **Nguyên nhân:** Handler trả object có khoá `__*` để `app.mjs` phân nhánh; không có type/contract, dễ lẫn với dữ liệu nghiệp vụ nếu sau này có field trùng tên; khó test handler độc lập.
- **Hướng khắc phục:** Định nghĩa lớp/helper tường minh `HttpReply` (`json`, `page`, `image`, `notModified`, `error`) hoặc tách trả `Response` chuẩn; handler trả `Result` thống nhất; giữ tương thích ngược trong một đợt refactor.
- **Tiêu chuẩn:** ARCH-05, ERR-01.

#### M-23 · Status code & xử lý lỗi chưa nhất quán (201 hardcode, 503 cho mọi lỗi, URI lỗi → 503, thiếu stack)
- **Vị trí:** `backend/src/app.mjs:117-123` (danh sách path trả 201), `:175-190` (nhánh catch), `:128` (`decodeURIComponent`).
- **Nguyên nhân:** `POST /appointments`, `/centers`, `/watches`, `/admin/users`... trả 200 dù tạo mới; mọi lỗi không phải `HttpError` (kể cả `URIError` do `%E0%A4%A` hỏng, lỗi lập trình) đều trả `503 SERVICE_ERROR`; log chỉ `console.error` message cắt 160 ký tự, không stack, không phân biệt mức độ.
- **Hướng khắc phục:** Cho phép handler khai báo status (hoặc suy ra từ `HttpReply.created`); phân loại `URIError`/`SyntaxError` → 400; lỗi còn lại → 500; log `{ requestId, method, path, status, stack }` (không log body/PII) qua logger chung; thêm test cho `%` hỏng.
- **Tiêu chuẩn:** ERR-03, ERR-05, ARCH-05.

#### M-24 · Hợp đồng dữ liệu trộn `snake_case` và `camelCase`
- **Vị trí:** camelCase: `posts.service.mjs:30-66`, `claims.service.mjs:46-64`, `users.controller.mjs:388-483`; snake_case thô: `messenger.controller.mjs:135-154` (`own`, `remote`, `last`, `peer`), `:468-473` (message rows), `watches.controller.mjs:7-10`, `account.controller.mjs:521-528` (sessions), `:77-94` (`...row` trộn), `notifications.controller.mjs:39`, `centers.controller.mjs:47-53`, `geolocation.controller.mjs:44-49` (`area_name`, `thumb_url`, `distance_m`).
- **Nguyên nhân:** Controller trả thẳng row DB hoặc spread row; frontend phải đọc cả hai kiểu (messenger.js 20 chỗ, map/page.js 13, admin/pages.js 12, header.js 3...).
- **Hướng khắc phục:** Chốt một quy ước (khuyến nghị camelCase theo DESIGN.md §5) và viết mapper ở boundary cho từng entity; cập nhật frontend cùng PR; hoặc nếu chọn snake_case thì cập nhật DESIGN.md và chuẩn hoá toàn bộ (không trộn).
- **Tiêu chuẩn:** NAME-04, API-03.

#### M-25 · Helper/pagination bị nhân bản nhiều biến thể
- **Vị trí:** `notice()` ở `modules/common/access.mjs:11-21` và `modules/notifications/notification.service.mjs:3-13`; `conflict()` ở `modules/common/errors.mjs:4-5` và `modules/common/access.mjs:7-8`; phân trang ở `modules/common/pagination.mjs`, `admin.controller.mjs:153-185`, `posts.service.mjs:286-312`, `notifications.controller.mjs:14-45`, `admin.controller.mjs:50-90`.
- **Nguyên nhân:** Phát triển song song nhiều đợt, mỗi module tự viết lại helper thay vì gom vào `modules/common`.
- **Hướng khắc phục:** Chỉ giữ `modules/common/errors.mjs`, `modules/common/access.mjs`, `modules/common/pagination.mjs`; xoá bản trùng; thống nhất một hàm `paginateSql(d, { table/joins, where, params, orderBy, cursor, limit })` cho cả SQL lẫn mảng nhỏ.
- **Tiêu chuẩn:** ARCH-06.

#### M-26 · Quy tắc validate bị nhân bản và không nhất quán giữa các luồng
- **Vị trí:** `auth.controller.mjs:32-51` (`EMAIL_RE`, `USERNAME_RE` cho phép `.` `_` `-`, `PHONE_RE`, `validateBirthDate`), `users.controller.mjs:15-16`, `admin.controller.mjs:150-151`, `registration.service.mjs:78-86` (`^[a-z0-9_]{3,30}$` — **không cho** `.` và `-`), frontend `events.js:84-142` và `login-page.js` tự lặp lại regex.
- **Nguyên nhân:** Copy-paste giữa các controller; `registration.service` dùng luật username cũ khác với `auth.controller`/`users.controller`.
- **Hướng khắc phục:** Tạo `backend/src/modules/common/validators.mjs` (hoặc `shared/validators.mjs`) export `EMAIL_RE`, `USERNAME_RE`, `PHONE_RE`, `parseBirthDate`, `normalizePhone`; dùng chung cho mọi controller; đồng bộ regex với frontend (có thể export từ `shared/` hoặc ghi trong DESIGN.md); thống nhất một luật username.
- **Tiêu chuẩn:** ARCH-06, SEC-02.

#### M-27 · `router.js` và `events.js` là monolith; `login-page.js` tự khai báo lại bộ icon
- **Vị trí:** `frontend/src/app/router.js:239-453` (OTP register UI), `:454-673` (bản nháp bài đăng), `:674-695` (polling); `frontend/src/app/events.js:58-342` (submit handler ~285 dòng); `frontend/src/features/auth/login-page.js:3-15` (ICONS SVG riêng) và `:25` dùng ký tự `✓`.
- **Nguyên nhân:** Logic UI gắn chặt vào router/sự kiện toàn cục thay vì tách module feature; icon được copy từ thiết kế cũ thay vì dùng `components/icons.js`.
- **Hướng khắc phục:** Tách `features/auth/register-flow.js` (OTP + turnstile + ward picker), `features/posts/draft.js` (autosave/khôi phục nháp), `features/auth/login-form.js`, `features/auth/register-complete.js`; `events.js` chỉ còn điều phối gọi handler; thay ICONS bằng `icon()` từ `icons.js`; bỏ ký tự `✓` thay bằng icon `check` hoặc text thuần.
- **Tiêu chuẩn:** ARCH-04, FE-04, FMT-02.

#### M-28 · 9 tệp frontend > 600 dòng và `admin.controller.mjs` > 600 dòng
- **Vị trí:** `frontend/src/features/admin/pages.js` (1.181), `features/messenger/messenger.js` (1.002), `features/map/page.js` (860), `features/posts/form.js` (755), `features/auth/account.js` (737), `features/posts/detail.js` (721), `app/router.js` (700), `features/users/public-profile.js` (682), `features/users/profile.js` (669), `backend/src/modules/admin/admin.controller.mjs` (615), `backend/src/modules/auth/account.controller.mjs` (593).
- **Nguyên nhân:** Gom nhiều màn hình/handler vào một file; thiếu tiêu chí tách file khi phát triển.
- **Hướng khắc phục:** Đặt ngưỡng 400–500 dòng/file trong checklist; tách theo màn hình/handler (ví dụ `admin/pages.js` → `admin/users.js`, `admin/reports.js`, `admin/audit.js`, `admin/overview.js`; `account.controller.mjs` → `settings`, `password`, `recovery`, `sessions`, `deletion`); ưu tiên tách khi sửa bug trong file.
- **Tiêu chuẩn:** ARCH-04.

#### M-29 · Đăng ký route phân tán, chủ sở hữu route không rõ ràng
- **Vị trí:** `backend/src/modules/index.mjs:1-19`, `backend/src/modules/community/community.routes.mjs:1-11`, `backend/src/modules/handover/handover.routes.mjs:1-10`, `backend/src/modules/posts/posts.routes.mjs:18,35`, `backend/src/modules/auth/auth.routes.mjs:23`, `backend/src/modules/auth/account.routes.mjs:43-44`, `backend/src/modules/messenger/messenger.routes.mjs:40-41`.
- **Nguyên nhân:** Một số file `*.routes.mjs` đăng ký route của module khác (ví dụ `account.routes` đăng ký `/admin/deletion-requests`, `/admin/email-jobs`; `messenger.routes` đăng ký `/admin/chat-reports`; `handover.routes` đăng ký reputation + appointments; `community.routes` gọi watches/push/centers/insights; `auth.routes` gọi users).
- **Hệ quả:** Không thể xác định "route X nằm ở module nào" khi đọc code; khó review quyền (`auth` level) vì route admin nằm rải rác; dễ trùng path không phát hiện (route trùng đầu tiên thắng trong `routes.find`).
- **Hướng khắc phục:** Mỗi module đăng ký toàn bộ route của mình (kể cả `/admin/...` liên quan); `modules/index.mjs` liệt kê danh sách module; thêm test kiểm tra không có route trùng `(method, path)` và log bảng route khi khởi động ở dev.
- **Tiêu chuẩn:** ARCH-02.

#### M-30 · Shims legacy, danh sách `SHELL` của Service Worker và CSS bị trùng/thiếu
- **Vị trí:** `frontend/public/ai.js`, `features/panels.js`, `features/identity.js`, `features/map.js`, `features/messenger.js` (không được code sản phẩm tham chiếu, chỉ có trong `sw.js` `SHELL`); `frontend/public/sw.js:2-70` thiếu `/src/styles/admin.css`, `/src/features/admin/charts.js`, `/src/features/matching/diagnostic.js`; `frontend/public/index.html:13,15` tải cả `community.css` và `features/v2.css` (v2.css import lại `community.css`); `frontend/public/style.css` thiếu `admin.css`.
- **Nguyên nhân:** Chuyển từ kiến trúc cũ sang V3 nhưng giữ lại entry shim để SW cache; danh sách SHELL bảo trì thủ công.
- **Hướng khắc phục:** Xoá các shim không dùng; viết script kiểm tra `SHELL` khớp danh sách file trong `frontend/src` + `public/features` (fail CI nếu thiếu/thừa); bỏ `<link>` trùng (chỉ giữ một đường tải CSS); thêm `admin.css` vào `style.css` nếu dùng entry này.
- **Tiêu chuẩn:** FE-11, ARCH-03.

#### M-31 · Thư mục `temp/` là bản sao 18 MB của toàn dự án; nhiều tài liệu yêu cầu đồng bộ với file không tồn tại
- **Vị trí:** `temp/` (chứa `.git`, `backend/`, `frontend/`, `package-lock.json`...), `AGENTS.md:15` ("old static `temp/` preview folder has been removed — do not recreate"), `DESIGN.md:3`, `docs/STYLE.md:3,59-61`, `docs/architecture.md:97-100`, `docs/README.md:11` đều tham chiếu `temp/SYNC_MAP.md` (không tồn tại).
- **Nguyên nhân:** `temp/` từng là bản preview tĩnh nhưng đã bị thay bằng bản sao toàn bộ mã nguồn; `AGENTS.md` được cập nhật nhưng `DESIGN.md`/`docs/*` chưa gỡ.
- **Ảnh hưởng:** Tốn dung lượng, gây nhiễu tìm kiếm/glob (file trùng tên), nguy cơ sửa nhầm bản, mâu thuẫn chỉ dẫn giữa các tài liệu (agent/dev không biết tin file nào).
- **Hướng khắc phục:** Xoá `temp/` khỏi working tree (đã có trong `.gitignore`/`.prettierignore`), gỡ mọi mục "đồng bộ `temp/`" khỏi `DESIGN.md`, `docs/STYLE.md`, `docs/architecture.md`, `docs/README.md`; thống nhất `frontend/` là nguồn duy nhất.
- **Tiêu chuẩn:** DOC-02, ARCH-03.

#### M-32 · Đường dẫn tương đối theo `process.cwd()`
- **Vị trí:** `shared/paths.mjs:2-4` (`PUBLIC_DIR = 'frontend/public'`, `FRONTEND_SOURCE_DIR = 'frontend/src'`), `backend/src/app.mjs:137,141` (`resolve('node_modules/@mediapipe/tasks-vision')`, `resolve('node_modules/leaflet/dist')`), `backend/src/database/connection.mjs:13` (`resolve(process.env.DATA_DIR || '.local')`).
- **Nguyên nhân:** Resolve theo thư mục làm việc hiện tại thay vì vị trí module. Nếu tiến trình được khởi chạy từ thư mục khác (systemd, PM2, `node /abs/path/backend/src/server.mjs`) thì static file và vendor trả 404, `.local` tạo sai chỗ.
- **Hướng khắc phục:** Trong `shared/paths.mjs` dùng `fileURLToPath(new URL('../frontend/public', import.meta.url))` (hoặc `process.env.APP_ROOT`); `app.mjs` resolve node_modules từ root đã tính; `DATA_DIR` mặc định resolve theo root dự án.
- **Tiêu chuẩn:** ARCH-07.

#### M-33 · 226 chỗ inline style trong JS và helper `head()` dùng inline style
- **Vị trí:** ví dụ `frontend/src/components/ui.js:59-60` (`<div style="margin-bottom:20px">`), `features/messenger/messenger.js` (nhiều khối `style="..."`), `layouts/header.js:122,128`, `features/posts/detail.js:109`... (tổng 226 lần `style="` trong `frontend/src`).
- **Nguyên nhân:** Viết nhanh theo mẫu thiết kế, chưa chuyển vào stylesheet; CSP đang cho phép `style-src 'unsafe-inline'` nên không bị chặn.
- **Hướng khắc phục:** Chuyển dần sang class trong `styles/*.css` (đặc biệt các style lặp lại như margin/padding/font-size/màu); thêm quy tắc review chặn inline style mới; sau khi dọn có thể siết CSP bỏ `'unsafe-inline'` cho `style-src`.
- **Tiêu chuẩn:** FE-05, FMT-03.

#### M-34 · Helper frontend bị nhân bản và đã lệch hành vi
- **Vị trí:** `relativeTime` ở `frontend/src/components/listing-card.js:16-27` (có "Hôm qua", xử lý `diffMs < 0` trả "Vừa xong") và `frontend/src/features/posts/detail.js:9-20` (không có "Hôm qua", `Math.max(0, ...)`); `sortCategories` ở `features/posts/list.js:21-27` và `pages/home.js:17-23`; `groupedAreaOptions` ở `features/posts/form.js:19` và `features/users/profile.js:37`.
- **Nguyên nhân:** Copy giữa các feature; không có thư mục `utils` cho format/catalog.
- **Hướng khắc phục:** Gom vào `frontend/src/utils/format.js` (`relativeTime`, `formatPhoneDisplay`, `formatDateTime`) và `utils/catalog.js` (`sortCategories`, `groupedAreaOptions`); xoá bản trùng; thống nhất hành vi thời gian tương đối.
- **Tiêu chuẩn:** ARCH-06, FE-10.

#### M-35 · `api()` nhận 7 tham số vị trí, dễ gọi sai
- **Vị trí:** `frontend/src/services/api.js:161-169` (`api(path, method, body, raw, retry, timeoutMs, signal)`), các call kiểu `api(url, 'GET', undefined, true, true, undefined, signal)` (ví dụ `components/post-card.js:20-28`, `app/events.js:443-445`).
- **Nguyên nhân:** Thiết kế ban đầu tối giản, bổ sung dần tham số ở cuối.
- **Hướng khắc phục:** Đổi sang `api(path, { method = 'GET', body, raw = false, retry = true, timeoutMs, signal } = {})`; cập nhật `get/post` và các call site; giữ alias tương thích nếu cần.
- **Tiêu chuẩn:** FE-09, FMT-05.

#### M-36 · Tài liệu lỗi thời, link gãy, `graphify-out/` lạc hậu
- **Vị trí:** `docs/README.md:9` link `./ARCHITECTURE.md` trong khi tệp là `architecture.md` (Linux phân biệt hoa/thường); `docs/architecture.md:38` nhắc `jobs/runner.mjs` (không tồn tại, thực tế là `notifications.mjs` + `image-cleanup.mjs`); `docs/API.md:29-30` mô tả 2 endpoint legacy đã chết; `graphify-out/GRAPH_REPORT.md` (16/12) tham chiếu `docs/SPEC.md`, `docs/SUPABASE_SETUP.md`, `docs/refactoring/verification.md` không còn tồn tại; `docs/README.md:11` mô tả quy tắc đồng bộ `temp/`.
- **Hướng khắc phục:** Sửa link đúng tên tệp; cập nhật mô tả `jobs/`; gỡ endpoint legacy khỏi API.md; chạy lại `graphify` sau khi dọn cấu trúc; thêm bước kiểm tra link nội bộ trong CI (script nhỏ quét `](...)`).
- **Tiêu chuẩn:** DOC-01, DOC-03.

#### M-37 · Kiểm thử mỏng và CI chưa tự động hoá kỷ luật chất lượng
- **Vị trí:** `tests/integration/integration.test.mjs` (7 test), `tests/integration/v2.test.mjs` (9 test); `.github/workflows/check.yml:1-14` (`npm install`, `npm run check`, `npm test`, `npm run build`).
- **Nguyên nhân:** 123 route nhưng chỉ 16 test tích hợp chạy trên SQLite; không có unit test cho `scoring.mjs`, `vector`, `body-parser`, `pagination`, `geolocation.service`, `insights`; không có test frontend; không có ESLint; CI không chạy `format:check`; nhánh PostgreSQL (advisory lock, `ON CONFLICT`, `LIKE`/`LOWER`, migration) chưa từng chạy trong CI.
- **Hướng khắc phục:**
  - Thêm unit test cho các hàm thuần (dùng `node --test` sẵn có, không thêm dependency).
  - Thêm regression test cho H-01, H-02, H-03, M-07, M-08.
  - Bổ sung `format:check` vào CI (format toàn repo một lần trước); thêm ESLint flat config tối thiểu (`no-unused-vars`, `no-undef`, `no-empty`).
  - Cân nhắc job CI dùng PostgreSQL service container để chạy integration trên cả hai driver.
  - Đổi `npm install` → `npm ci` và cache npm.
- **Tiêu chuẩn:** TEST-01..05, FMT-01.

---

## C.4. Mức độ Low (16)

| ID | Vấn đề | Vị trí | Nguyên nhân | Hướng khắc phục | Rule |
|---|---|---|---|---|---|
| L-01 | Tên biến viết tắt khó đọc, tên gây hiểu sai (`existed` thực chất là "đã từng có session", `fam`, `x`, `d`, `b`, `p`, `u`, `q`, `s`, `r`, `z`) | `auth.controller.mjs:328,340`, `posts.controller.mjs:151-170`, `messenger.controller.mjs:46-155`, `admin.controller.mjs:92-148` | Viết nhanh theo mẫu ngắn | Đổi sang `body`, `query`, `params`, `user`, `post`, `hadPreviousSession`; áp dụng dần khi sửa file | NAME-02 |
| L-02 | Dòng quá dài: SQL một dòng ~600 ký tự, template HTML một dòng hàng nghìn ký tự | `posts.repository.mjs:4`, `users.controller.mjs:227,330`, `admin.controller.mjs:194,448-457`, `login-page.js:67,87` | Prettier không wrap chuỗi/template | Tách hằng SQL nhiều dòng; tách template thành hàm con; bật `printWidth` check thủ công | FMT-02 |
| L-03 | Import chết | `matching.controller.mjs:1` (`id`), `:3` (`score`) | Refactor sót import | Xoá import; bật `no-unused-vars` trong CI | FMT-05 |
| L-04 | `contactPhone` chỉ kiểm tra độ dài 4–30, không kiểm tra định dạng SĐT như các nơi khác | `posts.validator.mjs:43-46` vs `users.controller.mjs:16,98` | Quy tắc validate rải rác | Dùng chung `PHONE_RE`/`normalizePhone` từ validator chung | SEC-02 |
| L-05 | Điểm uy tín mặc định 5.0 khi đã bàn giao nhưng chưa có đánh giá | `users.controller.mjs:345-349` | Quyết định sản phẩm chưa ghi rõ | Trả `null`/"Chưa có đánh giá" hoặc ghi rõ công thức trong docs | API-04 |
| L-06 | Dùng lại khoá rate limit `recovery-pw-verify:` cho cả `resetPasswordByRecoveryOtp` | `account.controller.mjs:364,394` | Copy-paste | Đặt khoá riêng `recovery-pw-reset:` | SEC-06 |
| L-07 | `refreshSession` truy cập `u.status` khi user đã bị xoá (`u` null) → TypeError → 503 | `auth.controller.mjs:369-370` | Thiếu null check | `if (!u || u.status !== 'ACTIVE') fail(401, 'SESSION_EXPIRED', ...)` | ERR-03 |
| L-08 | `JSON.parse(x.payload)` không bảo vệ khi payload hỏng → 503 cả trang thông báo | `notifications.controller.mjs:39` | Giả định payload luôn hợp lệ | Bọc try/catch, fallback `{}` | ERR-06 |
| L-09 | Service Worker `notificationclick` luôn mở `/notifications`, bỏ qua `data.url` | `frontend/public/sw.js:111-124` | Payload push chỉ đặt url cố định | Dùng `event.notification.data?.url \|\| '/notifications'`; server đẩy URL đúng theo loại thông báo | FE-11 |
| L-10 | Nhánh route chết ở router: `isV2` liệt kê `/account`, `/watches`, `/settings` nhưng `render()` đã redirect `legacyTabs` trước; `/admin/posts` luôn redirect về `/admin` nên UI `listPosts('admin')` không tới được | `frontend/src/features/index.js:8-18`, `frontend/src/app/router.js:106-131` | Chuyển route chưa dọn code cũ | Xoá nhánh chết hoặc khôi phục đúng chức năng nếu cần | ARCH-03 |
| L-11 | `leaflet-runtime.js` gọi trực tiếp `fetch('/api/v1/geo/search?...')`, bỏ qua `api.js` (không timeout, không xử lý 401/refresh, không chuẩn hoá lỗi) | `frontend/src/features/map/leaflet-runtime.js:86` | Viết trước khi có quy ước tập trung | Chuyển sang `get('/geo/search?q=...')`; nếu giữ ngoại lệ phải ghi vào DESIGN.md | FE-01 |
| L-12 | `login-page.js` tự khai báo 9 icon SVG riêng và dùng ký tự `✓` cho danh sách giá trị | `frontend/src/features/auth/login-page.js:3-15,25` | Copy từ bản thiết kế cũ | Dùng `icon()` từ `components/icons.js`; thay `✓` bằng icon `check` hoặc CSS pseudo-element | FE-04 |
| L-13 | Chính sách phiên bản dependency không thống nhất: hầu hết pin chính xác nhưng `leaflet: "^1.9.4"`, `supabase: "^3.6.0"`; `leaflet` nằm ở `dependencies` dù chỉ phục vụ asset frontend; `supabase` CLI rất nặng trong `devDependencies` | `package.json:24-45` | Bổ sung dependency theo thời điểm | Pin chính xác toàn bộ; ghi chú mục đích từng dependency nặng; cân nhắc chuyển `leaflet` sang devDependencies/build step | ARCH-08 |
| L-14 | Artifact công cụ/telemetry nằm trong `.github/modernize/.runtime/agent-hooks/` (`sendTelemetry.ps1`, `sendTelemetry.sh`, `guardModernizeDelegation.mjs`) | `.github/modernize/.runtime/` | Công cụ tự sinh khi chạy modernize | Xoá khỏi repo hoặc thêm vào `.gitignore`; `.github` chỉ chứa workflow/issue template | ARCH-03 |
| L-15 | `.env.example` thiếu 4 biến đang được code đọc: `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_JWKS_URL`, `IMAGE_MAGICK`, `FETCH_MODEL` | `.env.example`, `integrations/supabase/client.mjs:3-5`, `storage/images.mjs:263`, `scripts/build.mjs:7` | Bổ sung biến mới không cập nhật mẫu | Bổ sung kèm chú thích; thêm script so sánh `process.env.*` trong code với `.env.example` | DOC-01 |
| L-16 | Một số handler dùng path param thô (`p.aid`, `p.cid`, `p.uid`) sau khi validate ở nơi khác hoặc không validate | `appointments.controller.mjs:9-10,54`, `centers.controller.mjs:5-15`, `reputation.controller.mjs:35-40`, `notifications.controller.mjs:50` | Không nhất quán `uuid()` | Chuẩn hoá biến đã validate (`const id = uuid(p.id)`) và dùng biến đó trong mọi query | DB-08 |

---

## C.5. Đánh giá cấu trúc dự án

### C.5.1. Phân tách module (backend)

**Hiện trạng:** Có phân tầng `routes → controller → service → repository` ở một số module (`posts`, `claims`, `matching`, `auth`) nhưng không nhất quán:

- `admin.controller.mjs` (615 dòng) gom 14 handler thuộc 6 miền (reports, disputes, users, audit, stats, moderation) — nên tách theo miền.
- `auth/account.controller.mjs` (593 dòng) gom settings, OTP recovery, password, sessions, export, deletion — nên tách 3–4 module.
- `messenger.controller.mjs` gồm cả conversation, message, block, report, admin chat-report; phần handover trùng logic với `claims` (M-09).
- `modules/common` đang bị dùng như nơi chứa cả `notice()` trùng với `notifications`, `conflict()` trùng với `errors`.
- `community.routes.mjs` không phải module nghiệp vụ mà là file gom route của watches/push/centers/insights (M-29).
- `realtime/messenger-events.mjs` import `database/connection` trực tiếp và ghi `presence` trong vòng lặp SSE — nên có service `presence.service`.
- `integrations/storage/images.mjs` (trộn 3 driver + LRU cache + sanitize) 300 dòng: có thể tách `image-cache.mjs`, `image-sanitize.mjs`, `drivers/*` khi cần.

**Đề xuất thứ tự ưu tiên:** tách `handover.service` dùng chung (M-09) → gom validator chung (M-26) → chuyển route về đúng module (M-29) → tách `admin`/`account` controller khi có dịp sửa (M-28).

### C.5.2. Tổ chức thư mục

| Vấn đề | Bằng chứng | Đề xuất |
|---|---|---|
| `temp/` là bản sao 18 MB toàn dự án | `temp/backend`, `temp/frontend`, `temp/.git`, `temp/package-lock.json` | Xoá khỏi working tree; gỡ mọi tham chiếu "sync temp" khỏi DESIGN/docs |
| `.history/` tồn tại trong workspace | thư mục `.history/` | Thêm vào `.gitignore` (đã có), xoá cục bộ |
| `frontend/public` còn 5 shim legacy + `style.css` chỉ dùng cho `ai-check.html` | `public/ai.js`, `public/features/*.js` | Xoá shim; giữ `style.css` chỉ nếu `ai-check.html` còn dùng |
| `docs/` có 2 tên file architecture không khớp link | `docs/README.md:9` vs `docs/architecture.md` | Sửa link; chuẩn hoá lowercase tên file docs |
| `graphify-out/` commit báo cáo cũ | `GRAPH_REPORT.md` ngày 16/12 | Regenerate sau khi dọn; hoặc để ngoài repo nếu không cần |
| `.github/modernize/.runtime` | script telemetry | Xoá / ignore |
| `frontend/src/features/users/profile.js` và `settings/page.js` và `auth/account.js` cùng có form sửa thông tin | 3 file > 600 dòng đều chứa phần cập nhật profile | Chốt một màn hình sở hữu việc sửa thông tin (hiện `/settings?tab=info` là chính), các nơi khác chỉ hiển thị/link |

### C.5.3. Quản lý phụ thuộc

- **Runtime deps (9):** `@aws-sdk/client-s3`, `@mediapipe/tasks-vision`, `@supabase/supabase-js`, `google-auth-library`, `leaflet`, `nodemailer`, `pg`, `qrcode`, `sharp`, `web-push`.
  - `@aws-sdk/client-s3`, `@supabase/supabase-js`, `google-auth-library`, `nodemailer`, `qrcode`, `web-push` đều được `import()` động → tốt, không nặng khi khởi động.
  - `leaflet` và `@mediapipe/tasks-vision` thực chất là tài nguyên frontend phục vụ qua `/vendor/leaflet` và `/vision_bundle.mjs`; chỉ cần khi build/dev. Nên ghi rõ trong `package.json` (hoặc chuyển sang `devDependencies` nếu build tách khỏi runtime).
  - `sharp` bắt buộc cho xử lý ảnh production; có fallback ImageMagick chỉ khi `IMAGE_MAGICK=1` và không phải production.
- **Dev deps (2):** `prettier` (tốt), `supabase` CLI (`^3.6.0`, rất nặng, chỉ dùng thủ công cho migration). Cân nhắc tài liệu hoá hoặc bỏ khỏi `devDependencies` nếu không cần cài cùng `npm ci` trên CI.
- **Phiên bản:** 8/10 dependency pin chính xác; `leaflet` và `supabase` dùng `^` → không nhất quán (L-13).
- **Không có dependency thừa đáng kể**; không có ESLint (nên bổ sung), test dùng `node --test` sẵn có (tốt).
- **`node:sqlite`:** API thử nghiệm của Node, không phải dependency ngoài; nếu giữ làm fallback local/test cần ghi rõ rủi ro (API có thể thay đổi giữa các bản Node, cảnh báo `ExperimentalWarning`).

### C.5.4. Kiểm soát cấu hình & vận hành

- `render.yaml` khai báo 11 biến env; `backend/src/config/http.mjs:9-13` chặn production thiếu `DATABASE_URL`, `PROXY_SECRET`, `FRONTEND_ORIGIN`; `security.mjs:29` chặn thiếu `JWT_SECRET >= 32` — tốt.
- `functions/api/v1/[[path]].js` (Cloudflare Pages proxy) không có timeout cho `fetch` tới API origin; nên thêm `AbortSignal.timeout` và không forward cookie không cần thiết nếu API ở host khác.
- `app.mjs` dùng `req.socket.remoteAddress` làm IP rate limit; sau proxy (Render/Cloudflare) IP thực nằm ở `x-forwarded-for` — cần cấu hình tin cậy proxy và lấy IP phù hợp, nếu không mọi người dùng chung một IP proxy → rate limit chặn nhầm (Medium nên ghi nhận trong lúc sửa M-01).

---

## C.6. Điểm mạnh đã ghi nhận

- **Bảo mật nền tảng tốt:** refresh token rotation có phát hiện tái sử dụng (`refreshSession` revoke family), cookie `HttpOnly/SameSite`, kiểm tra `Origin` cho mọi request ghi, mật khẩu scrypt có salt, TOTP mã hoá AES-GCM, OTP lưu dạng hash, rate limit nhiều lớp, ẩn thông tin liên hệ khi `hideContact`.
- **Đồng bộ CSP** giữa `app.mjs` và `frontend/public/_headers` (đã đối chiếu 100% khớp tại thời điểm review).
- **Đường dẫn ảnh an toàn:** kiểm tra `visible()` trước khi trả ảnh riêng tư, ETag/304, cache-control theo trạng thái bài, LRU cache 50 MB + single-flight load, sanitize ảnh bằng magic bytes + sharp giới hạn pixel.
- **Transaction + advisory lock** cho nghiệp vụ tranh chấp (claim, handover, appointment, post, moderate) và `newKeys` cleanup khi rollback.
- **Frontend có ý thức vòng đời trang:** `viewState` (epoch, AbortController, cleanup, object URL), hầu hết module mount trả `cleanup()`, dùng `signal` cho listener, chống race bằng `epoch`.
- **XSS cơ bản được kiểm soát:** helper `esc()` dùng nhất quán ở phần lớn template; không tìm thấy chỗ chèn trực tiếp dữ liệu người dùng chưa escape trong các mẫu đã đọc.
- **Không có `alert/prompt/confirm`**, không có `console.log` trong frontend; error envelope thống nhất.
- **Tài liệu phong phú:** DESIGN.md, docs/API.md, DATABASE.md, architecture.md, STYLE.md, SETUP.md mô tả chi tiết; chỉ cần đồng bộ lại.

---

## C.7. Lộ trình khắc phục đề xuất

| Đợt | Mục tiêu | Issue | Ước lượng |
|---|---|---|---|
| **P0 — Sprint hiện tại** | Vá bảo mật & lỗi chức năng nghiêm trọng | H-01, H-02, H-03, H-06, M-01, M-02, M-03 | 2–3 ngày |
| **P0 — Sprint hiện tại** | Giảm tải DB/event loop ngay | H-04, H-05, M-18, M-19 | 3–4 ngày |
| **P1 — Sprint kế** | Chốt nguồn sự thật & dọn cấu trúc | H-07, M-31, M-30, M-32, M-36, L-10, L-12, L-14, L-15 | 2–3 ngày |
| **P1 — Sprint kế** | Sửa hợp đồng API & lỗi logic | M-07, M-08, M-09, M-10, M-11, M-12, M-22, M-23, M-24 | 3–4 ngày |
| **P1 — Sprint kế** | Giảm N+1 & xử lý in-memory | M-13, M-14, M-15, M-16, M-17, M-21 | 3–5 ngày |
| **P2 — 2 sprint tới** | Tách file monolith, gom helper/validator | M-25, M-26, M-27, M-28, M-29, M-33, M-34, M-35 | 4–6 ngày |
| **P2 — 2 sprint tới** | Tăng chất lượng kiểm thử & CI | M-37, TEST-01..05 | 2–3 ngày |
| **Dọn dẹp liên tục** | Low & còn lại | M-04, M-05, M-06, M-20, L-01..L-16 | Khi chạm file |

### Định nghĩa hoàn thành (Definition of Done) cho mỗi hạng mục sửa lỗi

1. Có test hồi quy (hoặc giải trình vì sao không test được) cho mục High/Medium.
2. `npm run check` và `npm test` xanh; nếu đổi schema → `npm run db:check` xanh trên DB đích.
3. Không phát sinh thêm vi phạm checklist Phần B.
4. Tài liệu liên quan (API/DATABASE/architecture/DESIGN) được cập nhật cùng PR.
5. Ghi chú ngắn trong PR: nguyên nhân, cách sửa, rủi ro còn lại.

---

# Phụ lục A — Lệnh kiểm chứng nhanh

```bash
# Kiểm tra cú pháp toàn bộ JS/MJS
npm run check

# Chạy 16 integration test (SQLite tạm)
npm test

# Kiểm tra kết nối DB, migrations, storage (cần .env hợp lệ)
npm run db:check

# Kiểm tra định dạng (hiện nhiều file có thể chưa format theo Prettier)
npm run format:check

# Kiểm tra asset tĩnh & dist (chỉ chạy khi được yêu cầu build)
npm run check:layout

# Liệt kê file frontend/src chưa có trong SHELL của sw.js
node -e "
const fs=require('fs');
const sw=fs.readFileSync('frontend/public/sw.js','utf8');
const shell=[...sw.matchAll(/'(\/[^']+)'/g)].map(m=>m[1]);
const walk=(d,o=[])=>{for(const e of fs.readdirSync(d,{withFileTypes:true})){const p=d+'/'+e.name;e.isDirectory()?walk(p,o):/\.(js|css)$/.test(e.name)&&o.push(p.replace('frontend',''));}return o;};
console.log(walk('frontend/src').filter(p=>!shell.includes(p)));
"
```

---

# Phụ lục B — Bảng tra cứu Issue ↔ Rule

| Rule | Issue liên quan |
|---|---|
| ARCH-01 / DB-01 | H-07 |
| ARCH-02 | M-29 |
| ARCH-03 | H-03, M-08, M-10, M-30, M-31, L-10, L-14 |
| ARCH-04 | M-27, M-28 |
| ARCH-05 | M-12, M-22, M-23 |
| ARCH-06 | M-08, M-09, M-25, M-26, M-34 |
| ARCH-07 | M-32 |
| ARCH-08 | L-13 |
| ARCH-09 / DOC-01 / DOC-02 | H-03, H-07, M-31, M-36, L-15 |
| NAME-02 / NAME-04 | L-01, M-24 |
| FMT-02 / FMT-03 / FMT-05 | L-02, L-03, M-27, M-33 |
| ERR-01 / ERR-03 | M-22, M-23, L-07 |
| ERR-04 | H-01 |
| ERR-05 / ERR-06 | M-11, L-08 |
| ASYNC-01 | H-06 |
| ASYNC-02 | M-18 |
| ASYNC-03 / ASYNC-04 | H-05, M-19, M-20 |
| ASYNC-05 | M-20 (cleanup polling) |
| DB-03 / DB-04 / DB-05 | M-02, M-07, M-09, M-12, M-15 |
| DB-06 / DB-07 | H-04, H-05, M-13, M-14, M-15, M-16, M-17, M-21 |
| DB-08 | L-16 |
| SEC-02 | M-26, L-04 |
| SEC-05 | H-01 |
| SEC-06 | M-01, L-06 |
| SEC-07 | H-02, M-05, L-05 |
| SEC-08 | M-04 |
| SEC-09 | M-03 |
| SEC-10 | M-06 |
| API-03 / API-04 / API-05 | M-24, H-02, M-20 |
| FE-01 / FE-03 / FE-04 / FE-05 | M-11, M-20, M-27, M-33, L-11, L-12 |
| FE-09 / FE-10 / FE-11 | M-30, M-34, M-35, L-09 |
| TEST-01..05 | M-37 |
| DOC-03 | M-36 |

---

*Hết báo cáo. Tài liệu được tạo ngày 19/12/2026; khi mã nguồn thay đổi, cập nhật lại các mục tương ứng và ghi chú vào lịch sử phiên bản.*
