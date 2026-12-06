# FindBack: vì sao chuyển tab chậm và kế hoạch tối ưu (bản 2, đã đo thực tế)

> [!NOTE]
> **Đính chính so với bản 1.** Bản trước lấy nhầm project `findBack-Web` (`muqkdclxbqmrxhzjnghz`, `eu-west-1`) theo ref ghi trong `.agents/skills/findback-workflow/SKILL.md` và `docs/SUPABASE_SETUP.md`. Project đang chạy thật là **`findBack` (`zjuxdwwoisoovzirtfdh`, `ap-southeast-1` Singapore)**: có 115 bài và phiên đăng nhập vừa tạo lúc 23:11 hôm nay. Bỏ đề xuất chuyển region. Hai file tài liệu trên đang ghi ref cũ, nên sửa lại.

## Số liệu đo trên `localhost:3000` (DB ở Singapore)

| Request | Thời gian | Ghi chú |
|---|---|---|
| `/api/v1/health` (không chạm DB) | 8 ms | Bản thân server nhanh |
| `/categories`, `/areas` (1 query, kết nối sẵn) | **52–67 ms** | ≈ **1 RTT tới DB ≈ 50–60 ms** |
| `/categories` khi kết nối nguội | **454 ms** | Mở kết nối mới (TLS + pooler) |
| `/posts?limit=12` | 289 ms | N+1: 2 + 24 query |
| `/posts?limit=50` | **770–860 ms** | N+1: 2 + 100 query (một query thật chỉ ≈ 55 ms) |
| `/posts/:id` | 272 ms | |
| `/users/:id/profile` | **1.577 ms** | Khoảng 10 query tuần tự cộng N+1 trong vòng `for` |
| 1 ảnh `/posts/:id/images/:iid` | **400 ms** (nguội **1.910 ms**) | `Cache-Control: no-store` |
| 47 ảnh trang Khám phá, 6 luồng như trình duyệt | **5,85 s** (trung bình 676 ms/ảnh) | Không bao giờ được cache |
| File tĩnh (`router.js`, CSS) | 1–2 ms | Không phải nguyên nhân khi chạy local |

Các số trên đo khi **chưa đăng nhập**. Đã đăng nhập thì mỗi request cộng thêm 1 query `authenticate` (khoảng 55 ms).

---

## Đánh giá lại nguyên nhân (theo mức ảnh hưởng)

### 1. Router vẽ kiểu "tất cả hoặc không gì cả", request nối đuôi nhau (ảnh hưởng cảm nhận lớn nhất)
- [router.js#L71-L75](file:///d:/Truong/Code/project_20261/findBack/frontend/src/app/router.js#L71-L75): mỗi lần chuyển tab sẽ dựng lại `header()` và xóa `#app` thành "Đang tải dữ liệu…". [router.js#L97-L145](file:///d:/Truong/Code/project_20261/findBack/frontend/src/app/router.js#L97-L145): mỗi trang `await` dữ liệu rồi trả về **một chuỗi HTML hoàn chỉnh**, nên sidebar, tiêu đề và bộ lọc không thể hiện trước.
- [list.js#L31-L92](file:///d:/Truong/Code/project_20261/findBack/frontend/src/features/posts/list.js#L31-L92): `await catalogs()` xong **mới** `await /posts?limit=50`. Khi đã đăng nhập, thời gian chờ là khoảng (55 + 55) + (55 + 800) ≈ **1 giây màn hình trắng**, chưa kể ảnh.
- [catalogs.js](file:///d:/Truong/Code/project_20261/findBack/frontend/src/features/posts/catalogs.js) không cache. Danh mục và khu vực (gần như tĩnh) bị gọi lại mỗi lần vào trang, kể cả `/new`, `/map`, `/settings`.
- [header.js#L181-L205](file:///d:/Truong/Code/project_20261/findBack/frontend/src/layouts/header.js#L181-L205): mỗi lần chuyển tab dựng lại toàn bộ header và gọi thêm `/notifications?limit=4`.
- [router.js#L145](file:///d:/Truong/Code/project_20261/findBack/frontend/src/app/router.js#L145) cùng [post-card.js#L9-L23](file:///d:/Truong/Code/project_20261/findBack/frontend/src/components/post-card.js#L9-L23): `await hydrate()` tải **từng ảnh private tuần tự** (400–700 ms mỗi ảnh) **trước khi** mount trang. "Tin của tôi" có 5 tin PENDING sẽ bị chặn thêm khoảng 2–3 giây.
- Một số trang khác cũng có `await` nối đuôi không cần thiết: [detail.js#L42-L49](file:///d:/Truong/Code/project_20261/findBack/frontend/src/features/posts/detail.js#L42-L49), [public-profile.js#L179-L182](file:///d:/Truong/Code/project_20261/findBack/frontend/src/features/users/public-profile.js#L179-L182).
- [bootstrap.js#L14](file:///d:/Truong/Code/project_20261/findBack/frontend/src/app/bootstrap.js#L14): `await refresh()` chạy trước khi vẽ cả header, đó là màn "Đang kết nối FindBack…" (ảnh 3).

### 2. Ảnh: đi qua proxy, `no-store`, bản 1280px, tranh kết nối với API
- [app.mjs#L43](file:///d:/Truong/Code/project_20261/findBack/backend/src/app.mjs#L43) đặt `no-store` cho mọi `/api/v1/*`, và [getPostImage](file:///d:/Truong/Code/project_20261/findBack/backend/src/modules/posts/posts.controller.mjs#L92-L103) không ghi đè. Vì vậy **mỗi lần quay lại trang, trình duyệt tải lại toàn bộ ảnh**.
- Mỗi ảnh tốn: auth, `getPost` (join 5 bảng), `post_images`, rồi tải từ Supabase Storage về server. Tổng **400–700 ms** mỗi ảnh. Thẻ hiển thị khoảng 260px nhưng ảnh trả về là JPEG 1280px.
- **Tranh kết nối HTTP/1.1:** trình duyệt chỉ mở **6 kết nối mỗi origin**. Ảnh của trang cũ (khoảng 6 giây cho 47 ảnh) giữ cả 6 kết nối, nên khi bấm sang tab mới, request API của trang mới **phải xếp hàng sau ảnh cũ**. Không có cơ chế hủy request khi chuyển trang.

### 3. Backend N+1 query
- [postView](file:///d:/Truong/Code/project_20261/findBack/backend/src/modules/posts/posts.service.mjs#L27-L32): mỗi bài chạy thêm 2 query. `/posts?limit=50` cần 103 query, trong khi pool `max=10` (ít nhất 10 lượt × 55 ms), đo được **khoảng 800 ms**. Gộp lại thì có thể còn khoảng 4–5 query, **ước khoảng 200–250 ms**.
- [getPublicProfile](file:///d:/Truong/Code/project_20261/findBack/backend/src/modules/users/users.controller.mjs#L253-L397): khoảng 9 query độc lập nhưng chạy **tuần tự**, thêm vòng `for` chạy 1 query mỗi bài và 2 query mỗi lần bàn giao. Đo được **1,6 s**. Có thể còn khoảng 300 ms.
- [authenticate](file:///d:/Truong/Code/project_20261/findBack/backend/src/middlewares/security.mjs#L118-L127): mọi request có token (kể cả ảnh) đều tốn thêm 1 query.

### 4. Kết nối DB bị nguội sau 30 giây
- [connection.mjs#L32-L34](file:///d:/Truong/Code/project_20261/findBack/backend/src/database/connection.mjs#L30-L42): `idleTimeoutMillis: 30000`, không bật `keepAlive`. Người dùng đọc một trang quá 30 giây rồi bấm tab khác thì pool đã đóng hết kết nối, phải bắt tay TLS lại. Đo được: **454 ms so với 52 ms** cho query đầu tiên, **1,9 s so với 0,4 s** cho ảnh đầu tiên.

### 5. Khóa ghi toàn cục và presence heartbeat
- [transaction()](file:///d:/Truong/Code/project_20261/findBack/backend/src/database/connection.mjs#L120-L142): mọi lệnh ghi xếp vào **một hàng đợi trong process**, cộng thêm `pg_advisory_xact_lock` toàn cục. Mỗi transaction khoảng 4 RTT ≈ 200 ms.
- [messenger-events.mjs#L19-L31](file:///d:/Truong/Code/project_20261/findBack/backend/src/realtime/messenger-events.mjs#L19-L31): cứ 1,8 giây lại có một transaction cho **mỗi** người đang mở Messenger. Ví dụ 3 người mở thì hàng đợi bận khoảng 33% thời gian. `/auth/refresh` (lúc F5), tăng lượt xem, và các GET xếp vào nhóm ghi (`/messenger/conversations`, `/account/settings`, xem [isReadOnly](file:///d:/Truong/Code/project_20261/findBack/backend/src/core/router.mjs#L18-L24)) đều phải chờ.

### 6. Tài nguyên tĩnh: không phải vấn đề khi chạy local
- Đo được 1–2 ms. Chỉ đáng làm cho môi trường production (Cloudflare Pages / Render): bỏ chuỗi `@import` trong `style.css`, `modulepreload`, tải lười module nặng. **Ưu tiên thấp.**

### Dòng thời gian hiện tại khi bấm "Khám phá" (đã đăng nhập)

```mermaid
sequenceDiagram
    participant B as Browser (6 kết nối)
    participant S as Node localhost
    participant DB as Supabase Singapore
    Note over B: Xóa #app, hiện "Đang tải dữ liệu…"
    B->>S: /notifications (header)
    B->>S: /categories + /areas
    S->>DB: auth + query (~110ms, nguội ~500ms)
    S-->>B: catalogs
    B->>S: /posts?limit=50
    S->>DB: auth + count + list + 100 query postView
    S-->>B: ~850ms
    Note over B: Lúc này mới vẽ header-trang + sidebar + lưới
    B->>S: ảnh (no-store, ~680ms/ảnh, chiếm 6 kết nối)
    Note over B: Bấm tab khác, API mới xếp hàng sau ảnh
```

---

## Kế hoạch tối ưu (cập nhật)

### Giai đoạn 0: Đo (0,5 ngày)
- Thêm header `Server-Timing` (thời gian DB và số query mỗi request) trong [connection.mjs `api()`](file:///d:/Truong/Code/project_20261/findBack/backend/src/database/connection.mjs#L99-L112), chỉ bật ở dev. Giữ script đo [bench.mjs](file:///C:/Users/nguye/.gemini/antigravity/brain/eae4b7a5-bfc2-4ada-bb8e-36c5b2abd38b/scratch/bench.mjs) để so sánh trước/sau.

### Giai đoạn 1: Frontend, khung trang hiện ngay (1–2 ngày), ưu tiên số 1
1. **Đổi hợp đồng trang** thành `{ shell(), load(signal), mount() }`:
   - `shell()` đồng bộ: vẽ ngay tiêu đề, sidebar bộ lọc (từ catalogs đã cache) và **skeleton card** trong lưới.
   - `load()` chỉ lấy bản tin rồi thay nội dung `#explore-grid`.
   - Router không xóa toàn trang nữa. Áp dụng trước cho `/posts`, `/me/posts`, `/`, `/posts/:id`, `/profile`, sau đó tới các trang V2.
2. **Header bền vững:** chỉ dựng lại khi trạng thái đăng nhập, ngôn ngữ hoặc avatar đổi. Khi chuyển tab chỉ đổi `is-active`. Chuông thông báo gọi lại tối đa mỗi 60 giây hoặc khi có sự kiện.
3. **Cache phía client:**
   - `catalogs()`: memo trong bộ nhớ và `localStorage` (TTL 24 giờ, có version).
   - Danh sách bài: stale-while-revalidate theo URL, quay lại tab thì hiện ngay dữ liệu cũ.
4. **Hủy request cũ khi chuyển tab:** `AbortController` gắn với `viewState.epoch`, truyền `signal` vào `api()`. Ảnh trong lưới lấy từ trang cũ cũng bị hủy khi `innerHTML` bị thay.
5. `hydrate()`: không `await` trước `mount`, tải song song tối đa khoảng 3 ảnh.
6. Song song hóa các chỗ đang nối đuôi: `list.js`, `detail.js`, `public-profile.js`.
7. **Khởi động:** vẽ header (theo profile cache không nhạy cảm) và skeleton trước `await refresh()`.
8. Tải trước khi rê chuột hoặc focus vào `a[data-nav]`.

> [!NOTE]
> Theo AGENTS.md, template và CSS skeleton mới phải đồng bộ 1-1 sang `temp/` (xem `temp/SYNC_MAP.md`). Không đè lên `api.js`, `bootstrap.js` hay adapter auth bằng bản mock.

### Giai đoạn 2: Ảnh (1 ngày), ưu tiên số 2
1. `getPostImage` trả về `__cacheControl`:
   - Bài public (OPEN/RESERVED): `public, max-age=31536000, immutable`, cộng `ETag`. ID ảnh không bao giờ đổi, vì sửa ảnh sẽ sinh ID mới.
   - Bài private: `private, max-age=600`.
   - Lần xem sau sẽ tốn **0 request**.
2. Chỉ 1 query join để kiểm tra quyền xem và lấy `storage_key`, thay cho `getPost` 5 bảng cộng thêm một query nữa.
3. **Thumbnail khoảng 480px** tạo bằng `sharp` (lúc upload, hoặc lần đầu được yêu cầu rồi lưu lại). Thẻ dùng `?size=thumb`. Dung lượng giảm khoảng 4–6 lần.
4. LRU cache buffer ảnh trong bộ nhớ server (khoảng 50 MB) để khỏi tải lại từ Storage.
5. (Phương án thay thế) Trả `302` sang signed URL của Supabase Storage. Cách này cần thêm `https://*.supabase.co` vào `img-src`, **đồng bộ** cả `backend/src/app.mjs` lẫn `frontend/public/_headers`.

### Giai đoạn 3: Bỏ N+1 ở backend (1 ngày)
1. `postViews(d, rows, u)` batch: chỉ 2 query `WHERE post_id IN (?,…)` cho `post_images` và `post_locations`. Dùng cho `listPosts`, `getRelatedPosts`, matching. `/posts?limit=50`: từ 800 ms xuống **khoảng 200 ms**.
2. `getPublicProfile` / `profileData`: `Promise.all` cho các thống kê độc lập, batch ảnh đầu của mỗi bài, peer và review bằng `JOIN`/`IN`. Từ 1,6 s xuống **khoảng 300 ms**.
3. Danh mục, khu vực, phường xã: cache trong bộ nhớ server, kèm `Cache-Control: public, max-age=3600`.
4. (Tùy chọn) Cache kết quả `authenticate` theo `sid` trong 15–30 giây, xóa ngay khi logout hoặc thu hồi phiên trong cùng process.

Tất cả câu lệnh dùng placeholder `?`, SQL chuẩn, chạy được cả SQLite lẫn PostgreSQL.

### Giai đoạn 4: Pool và khóa ghi (0,5–1 ngày)
1. Pool: `keepAlive: true`, `idleTimeoutMillis` khoảng 5 phút (hoặc tắt), và hâm nóng 2–3 kết nối lúc `init()`. Bỏ được độ trễ khoảng 400 ms đến 1,5 s khi kết nối nguội.
2. Presence: authenticate một lần khi mở stream, giữ presence trong bộ nhớ, rồi **flush bằng một `UPSERT` theo lô mỗi 15–30 giây**, không đi qua `transaction()`.
3. Lượt xem, `/messenger/conversations`, `/account/settings`: dùng câu lệnh đơn hoặc upsert qua pool, không cần khóa toàn cục.
4. Thu hẹp advisory lock: chỉ khóa trong các luồng claim, bàn giao, đổi trạng thái tin, và khóa theo từng đối tượng (`hashtext(post_id)`).

### Giai đoạn 5: Tài nguyên tĩnh cho production (0,5 ngày, ưu tiên thấp)
- Thay `@import` bằng nhiều `<link>` song song, thêm `modulepreload` cho module lõi, tải lười map, messenger, settings và admin bằng `import()`, `Cache-Control`/`ETag` khi Node tự phục vụ file tĩnh. Tăng `CACHE` trong `sw.js`.

### Phụ: sửa tài liệu
- Cập nhật ref project trong [findback-workflow/SKILL.md](file:///d:/Truong/Code/project_20261/findBack/.agents/skills/findback-workflow/SKILL.md#L47) và [SUPABASE_SETUP.md](file:///d:/Truong/Code/project_20261/findBack/docs/SUPABASE_SETUP.md) sang `zjuxdwwoisoovzirtfdh` (ap-southeast-1).

---

## Kết quả dự kiến

| Tình huống | Hiện tại (đo) | Sau tối ưu (ước tính) |
|---|---|---|
| Header, sidebar hiện khi bấm "Khám phá" | khoảng 1 s (cùng lúc với dữ liệu) | **dưới 50 ms** (Giai đoạn 1) |
| Lưới bài có dữ liệu (lần đầu) | khoảng 1 s | khoảng 250–300 ms (Giai đoạn 1 + 3) |
| Quay lại tab đã xem | khoảng 1 s cộng tải lại toàn bộ ảnh | **tức thì** (SWR + cache ảnh) |
| Ảnh thẻ | 400–700 ms mỗi ảnh, lần nào cũng tải | khoảng 100–150 ms lần đầu (thumbnail), 0 ms các lần sau |
| Hồ sơ cá nhân | khoảng 1,6 s | khoảng 300 ms |
| Bấm tab sau hơn 30 giây không thao tác | thêm 0,4–1,5 s (kết nối nguội) | thêm 0 |

**Thứ tự đề xuất: 0, 2 (ảnh), 3 (N+1), 4.1 (pool), 1 (frontend shell), 4.2–4.4, 5.** Giai đoạn 2, 3 và 4.1 nhỏ, ít rủi ro, cho kết quả đo được ngay. Giai đoạn 1 đụng nhiều file UI và phải đồng bộ `temp/`.

**Kiểm tra sau mỗi giai đoạn** (theo AGENTS.md): `npm run check`, `node --check` các file `temp/src/` đã sửa, `npm run db:check` nếu đụng DB, và chạy lại `bench.mjs` để so số liệu.

## Cần bạn quyết định
1. **Ảnh:** giữ proxy qua backend (thêm cache, thumbnail, không đổi CSP) hay chuyển sang **signed URL** Supabase (phải sửa CSP)?
2. **Cache `authenticate` 15–30 giây:** chấp nhận được không? Đánh đổi là phiên bị thu hồi từ thiết bị khác có thể còn hiệu lực tối đa khoảng 30 giây.
3. Có muốn mình bắt đầu triển khai ngay **Giai đoạn 0, 2, 3 và 4.1** không?
