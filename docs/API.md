# Đặc Tả API Routes FindBack (`/api/v1`)

## 1. Quy Ước Chung

- **Base URL:** `/api/v1`
- **Định dạng phản hồi:**
  - Thành công đơn: `{ "data": ... }` (HTTP `200` / `201`, riêng `/auth/logout` trả `204`).
  - Danh sách phân trang: `{ "data": [...], "meta": { "nextCursor": "...", "total": N } }`.
  - Lỗi chuẩn: `{ "error": { "code": "...", "message": "...", "requestId": "..." } }`.
  - Ảnh nhị phân: trả byte trực tiếp kèm `Content-Type: image/jpeg`, `ETag`, `Cache-Control` (hỗ trợ `304 Not Modified`).
- **4 mức quyền trên router:**
  - `static`: Công khai, **bỏ qua** truy vấn `authenticate()` (dữ liệu danh mục tĩnh có `Cache-Control: public, max-age=3600`).
  - `public`: Công khai (nếu có Bearer token vẫn giải mã `ctx.u` để mở rộng quyền xem tin riêng tư của tác giả/admin).
  - `user`: Bắt buộc Bearer JWT hợp lệ (`401 UNAUTHORIZED` nếu thiếu/hết hạn).
  - `admin`: Bắt buộc tài khoản có `role = 'ADMIN'` (`403 FORBIDDEN` nếu không đủ quyền).
- **Bảo mật:** Cookie refresh `fb_refresh` là `HttpOnly; SameSite=Lax`; mọi request ghi kiểm tra `Origin === FRONTEND_ORIGIN`; giới hạn tần suất (`rate()`) theo IP/user.

---

## 2. Danh Sách Toàn Bộ API Routes

### 2.1. Hệ thống & Xác thực cơ bản (`auth.routes.mjs`)

| Method | Endpoint | Quyền | Mô tả chi tiết |
|---|---|---|---|
| `GET` | `/health` | `public` | Kiểm tra tình trạng sống của server HTTP (không chạm DB, trả `{ status: 'ok' }`). |
| `POST` | `/auth/register-otp` | `public` | Kiểm tra email/ngày sinh/khu vực hợp lệ, tạo và gửi mã OTP 6 chữ số qua email để đăng ký. |
| `POST` | `/auth/register` | `public` | Xác thực Turnstile + OTP + thông tin hồ sơ, tạo tài khoản mới và cấp phiên đăng nhập. |
| `POST` | `/auth/register/resend` | `public` | Gửi lại mã xác nhận đăng ký (legacy challenge). |
| `POST` | `/auth/register/verify` | `public` | Xác minh mã xác nhận đăng ký (legacy challenge). |
| `POST` | `/auth/login` | `public` | Đăng nhập bằng email hoặc username + mật khẩu (và mã MFA nếu tài khoản đã bật 2FA), trả accessToken + cookie refresh. |
| `POST` | `/auth/refresh` | `public` | Đọc cookie `fb_refresh`, xoay vòng refresh token (phát hiện reuse để thu hồi cả family) và cấp accessToken mới. |
| `POST` | `/auth/logout` | `public` | Thu hồi toàn bộ family phiên hiện tại, xóa cache auth và xóa cookie `fb_refresh`. |

### 2.2. Tài khoản, Bảo mật, Phiên & Khôi phục (`account.routes.mjs`, `google.routes.mjs`, `mfa.routes.mjs`)

| Method | Endpoint | Quyền | Mô tả chi tiết |
|---|---|---|---|
| `GET` | `/supabase/config` | `public` | Trả cấu hình công khai của Supabase (`url`, `publishableKey`, `jwksUrl`) cho client. |
| `GET` | `/account/google/config` | `public` | Trả `clientId` Google OAuth và `turnstileSiteKey` cho trang đăng nhập/đăng ký. |
| `POST` | `/auth/google` | `public` | Xác thực Google ID token, tự liên kết/tạo tài khoản (hỗ trợ MFA) và cấp phiên đăng nhập. |
| `POST` | `/account/google/link` | `user` | Liên kết thêm tài khoản Google vào tài khoản FindBack đang đăng nhập. |
| `GET` | `/account/settings` | `user` | Lấy cài đặt tài khoản, trạng thái xác thực email/SĐT, email khôi phục, nhật ký bảo mật gần đây. |
| `PATCH` | `/account/settings` | `user` | Cập nhật tùy chọn hiển thị, ngôn ngữ (`vi`/`en`), theme (`light`/`dark`), cài đặt riêng tư/email digest. |
| `POST` | `/account/verify/request` | `user` | Yêu cầu gửi email token xác minh tài khoản cho người dùng đang đăng nhập. |
| `POST` | `/account/verify` | `public` | Xác nhận token xác minh email từ liên kết trong hộp thư. |
| `POST` | `/account/password/request` | `public` | Gửi liên kết đặt lại mật khẩu tới email đã đăng ký. |
| `POST` | `/account/password/reset` | `public` | Đặt lại mật khẩu mới bằng token khôi phục và thu hồi toàn bộ phiên cũ. |
| `POST` | `/account/password/change` | `user` | Đổi mật khẩu (kiểm tra mật khẩu cũ nếu đã có) và thu hồi các phiên đăng nhập khác. |
| `POST` | `/account/recovery-email/otp` | `user` | Gửi mã OTP 6 chữ số để thêm và xác thực email khôi phục phụ. |
| `POST` | `/account/recovery-email/verify` | `user` | Xác nhận mã OTP để lưu email khôi phục cho tài khoản. |
| `DELETE` | `/account/recovery-emails/:rid` | `user` | Xóa một email khôi phục đã liên kết khỏi tài khoản. |
| `POST` | `/account/password/recovery-otp` | `public` | Gửi OTP đặt lại mật khẩu tới email khôi phục khi quên mật khẩu. |
| `POST` | `/account/password/recovery-otp/verify` | `public` | Kiểm tra tính hợp lệ của OTP khôi phục mật khẩu trước khi nhập mật khẩu mới. |
| `POST` | `/account/password/recovery-reset` | `public` | Hoàn tất đặt lại mật khẩu bằng OTP khôi phục và thu hồi các phiên cũ. |
| `GET` | `/account/sessions` | `user` | Liệt kê các phiên đăng nhập đang hoạt động và đánh dấu phiên hiện tại. |
| `DELETE` | `/account/sessions/:sid` | `user` | Thu hồi từ xa một phiên đăng nhập khác theo family phiên và xóa khỏi cache auth. |
| `GET` | `/account/mfa` | `user` | Lấy trạng thái bật/tắt xác thực hai lớp (TOTP) của tài khoản. |
| `POST` | `/account/mfa/setup` | `user` | Sinh bí mật TOTP mới và URI QR để người dùng quét bằng ứng dụng Authenticator. |
| `POST` | `/account/mfa/enable` | `user` | Xác minh mã TOTP 6 số, kích hoạt 2FA, sinh 8 mã khôi phục dự phòng và thu hồi các phiên khác. |
| `POST` | `/account/mfa/disable` | `user` | Xác thực mật khẩu + mã TOTP/mã dự phòng để tắt 2FA. |
| `GET` | `/account/export` | `user` | Xuất dữ liệu cá nhân của người dùng (tài khoản, tin đăng, yêu cầu nhận đồ, tin nhắn) dưới dạng JSON. |
| `POST` | `/account/delete-request` | `user` | Xác nhận mật khẩu, ẩn danh thông tin cá nhân, khóa tài khoản (`LOCKED`) và thu hồi toàn bộ phiên. |

### 2.3. Hồ Sơ & Người Dùng (`users.routes.mjs`)

| Method | Endpoint | Quyền | Mô tả chi tiết |
|---|---|---|---|
| `GET` | `/avatars` | `public` | Lấy danh sách 40 ảnh đại diện SVG có sẵn của hệ thống. |
| `GET` | `/avatars/u/:key` | `public` | Tải ảnh đại diện tùy chỉnh do người dùng tải lên (cache 24 giờ). |
| `GET` | `/me` | `user` | Lấy thông tin ngắn gọn của người dùng đang đăng nhập kèm `username`. |
| `GET` | `/me/profile` | `user` | Lấy toàn bộ hồ sơ công khai + thống kê + tin đăng (kể cả `PENDING`/`REJECTED`/`CLOSED`) + lịch sử bàn giao của chính mình. |
| `PATCH` | `/me` | `user` | Cập nhật thông tin hồ sơ (tên, username, SĐT, ngày sinh, quê quán, địa chỉ, bio, avatar) và làm mới cache auth. |
| `GET` | `/users/:uid/profile` | `public` | Xem hồ sơ công khai của người dùng theo `id` hoặc `username` (tin công khai, huy hiệu, điểm uy tín, lịch sử bàn giao, báo cáo). |
| `POST` | `/users/:uid/reports` | `user` | Gửi báo cáo hành vi tiêu cực của một người dùng khác lên quản trị viên. |

### 2.4. Danh Mục, Tin Đăng & Hình Ảnh (`posts.routes.mjs`)

| Method | Endpoint | Quyền | Mô tả chi tiết |
|---|---|---|---|
| `GET` | `/categories` | `static` | Lấy danh sách danh mục đồ vật đang hoạt động (cache server + browser 1 giờ). |
| `GET` | `/areas` | `static` | Lấy danh sách Tỉnh/Thành phố theo vùng miền (cache server + browser 1 giờ). |
| `GET` | `/areas/:aid/wards` | `static` | Lấy danh sách Xã/Phường thuộc một Tỉnh/Thành phố theo `aid` (cache server + browser 1 giờ). |
| `GET` | `/posts` | `public` | Liệt kê tin công khai (`OPEN`, `RESERVED`) hỗ trợ lọc (`type`, `categoryId`, `areaId`, `zone`, `ward`, `from`, `to`, `q`, `location`) và phân trang cursor. |
| `GET` | `/me/posts` | `user` | Liệt kê toàn bộ tin của người dùng đang đăng nhập (bao gồm mọi trạng thái) kèm bộ lọc. |
| `GET` | `/posts/:pid` | `public` | Xem chi tiết một tin đăng kèm tọa độ, thông tin tác giả, trạng thái online, thống kê và trạng thái đã lưu. |
| `POST` | `/posts/:pid/view` | `public` | Tăng bộ đếm lượt xem (`view_count`) của tin đăng (có giới hạn tần suất theo IP). |
| `GET` | `/posts/:pid/related` | `public` | Lấy tối đa 4 tin liên quan cùng khu vực hoặc cùng danh mục. |
| `POST` | `/posts/:pid/save` | `user` | Bật/tắt lưu tin đăng vào danh sách quan tâm của cá nhân. |
| `GET` | `/posts/:pid/images/:iid` | `public` | Tải ảnh của tin (hỗ trợ `?size=thumb` 480px, `ETag`/`304`, `Cache-Control` public immutable hoặc private 10 phút). |
| `POST` | `/posts` | `user` | Tạo tin mất/nhặt mới ở trạng thái `PENDING` kèm 0–3 ảnh (tin `FOUND` bắt buộc ít nhất 1 ảnh), vector AI và vị trí bản đồ. |
| `PATCH` | `/posts/:pid` | `user` | Cập nhật nội dung/ảnh/vị trí của tin ở trạng thái `OPEN`/`PENDING`/`REJECTED` (kiểm tra optimistic `version`). |
| `POST` | `/posts/:pid/close` | `user` | Tác giả tự đóng tin kèm lý do khi không còn nhu cầu tìm/trả đồ. |

### 2.5. Tìm Kiếm & Đối Ứng AI (`matching.routes.mjs`)

| Method | Endpoint | Quyền | Mô tả chi tiết |
|---|---|---|---|
| `PUT` | `/posts/:pid/images/:iid/embedding` | `user` | Bổ sung vector đặc trưng MobileNet-V3 (1024 chiều) cho ảnh chưa có embedding và kích hoạt đối ứng. |
| `GET` | `/posts/:pid/matches` | `user` | Lấy 2 danh sách gợi ý đối ứng cho chủ tin: nhóm khớp theo AI (`ai`) và nhóm khớp theo thông tin (`metadata`). |
| `POST` | `/search/image` | `user` | Tìm kiếm top 20 tin `OPEN` đối ứng theo độ tương đồng cosine của vector ảnh tải lên (có lọc kèm danh mục/khu vực/ngày). |

### 2.6. Yêu Cầu Nhận Đồ, Lịch Hẹn & Bàn Giao QR (`claims.routes.mjs`, `appointments.routes.mjs`, `handover.routes.mjs`, `reputation.routes.mjs`)

| Method | Endpoint | Quyền | Mô tả chi tiết |
|---|---|---|---|
| `POST` | `/claims` | `user` | Gửi yêu cầu nhận đồ cho tin `FOUND` kèm dấu hiệu nhận biết riêng (`evidence`) và tùy chọn liên kết tin `LOST`. |
| `GET` | `/me/claims` | `user` | Lấy danh sách yêu cầu nhận đồ mà người dùng là người gửi hoặc người nhặt được. |
| `GET` | `/claims/:cid` | `user` | Xem chi tiết yêu cầu nhận đồ, trạng thái xác nhận hai phía và quyền thao tác. |
| `POST` | `/claims/:cid/accept` | `user` | Người nhặt chấp nhận claim (`RESERVED` tin đăng, tự động hủy các claim cạnh tranh khác). |
| `POST` | `/claims/:cid/reject` | `user` | Người nhặt từ chối yêu cầu nhận đồ kèm lý do. |
| `POST` | `/claims/:cid/withdraw` | `user` | Người gửi rút lại yêu cầu đang ở trạng thái `SUBMITTED`. |
| `POST` | `/claims/:cid/cancel-intent` | `user` | Ghi nhận đề nghị hủy bàn giao từ một phía; chỉ khi cả hai phía xác nhận thì claim mới chuyển `CANCELLED`. |
| `POST` | `/claims/:cid/confirm` | `user` | Xác nhận đã giao/nhận đồ từ một phía; khi cả hai phía xác nhận thì claim hoàn tất (`COMPLETED`) và tin chuyển `RESOLVED`. |
| `POST` | `/claims/:cid/dispute` | `user` | Mở tranh chấp trên claim đang `ACCEPTED` để chuyển cho Admin phân xử. |
| `GET` | `/claims/:cid/messages` | `user` | Đọc luồng trao đổi gắn với claim giữa người nhặt và người yêu cầu nhận đồ. |
| `POST` | `/claims/:cid/messages` | `user` | Gửi tin nhắn trao đổi trong claim (idempotent theo `clientMsgId`). |
| `GET` | `/claims/:cid/appointments` | `user` | Liệt kê các đề xuất lịch hẹn gặp bàn giao trong claim. |
| `POST` | `/claims/:cid/appointments` | `user` | Tạo đề xuất thời gian và địa điểm hẹn bàn giao đồ. |
| `POST` | `/claims/:cid/appointments/:aid/decision` | `user` | Chấp nhận, từ chối hoặc hủy một lịch hẹn bàn giao. |
| `POST` | `/claims/:cid/qr` | `user` | Sinh mã/QR xác nhận bàn giao dùng một lần cho claim đang `ACCEPTED`. |
| `POST` | `/claims/:cid/qr/redeem` | `user` | Quét/nhập mã xác nhận để ghi nhận xác thực bàn giao phía đối tác. |
| `POST` | `/claims/:cid/review` | `user` | Gửi đánh giá 1–5 sao và nhận xét cho đối tác sau khi bàn giao `COMPLETED`. |
| `GET` | `/reputation/:uid` | `public` | Lấy điểm uy tín trung bình, số lượt đánh giá và danh sách nhận xét của một người dùng. |

### 2.7. Messenger & Realtime SSE (`messenger.routes.mjs` & `messenger-events.mjs`)

| Method | Endpoint | Quyền | Mô tả chi tiết |
|---|---|---|---|
| `GET` | `/messenger/events` | `user` | Mở kết nối Server-Sent Events (chu kỳ 25 giây) đẩy sự kiện `sync` và cập nhật trạng thái online theo lô. |
| `POST` | `/messenger/conversations` | `user` | Mở hoặc lấy lại cuộc trò chuyện trực tiếp giữa 2 người dùng (có thể gắn ngữ cảnh bài viết). |
| `GET` | `/messenger/conversations` | `user` | Liệt kê các cuộc trò chuyện, tin nhắn cuối, số tin chưa đọc và trạng thái online của đối phương. |
| `GET` | `/messenger/conversations/:cid` | `user` | Lấy chi tiết cuộc trò chuyện, trạng thái chặn/duyệt và thông tin người đối thoại. |
| `POST` | `/messenger/conversations/:cid/decision` | `user` | Chấp nhận hoặc từ chối yêu cầu nhắn tin chờ. |
| `PATCH` | `/messenger/conversations/:cid/settings` | `user` | Cập nhật cài đặt cuộc trò chuyện (tắt thông báo, ghim, ...). |
| `POST` | `/messenger/conversations/:cid/typing` | `user` | Gửi tín hiệu đang nhập (`typing`) cho đối phương. |
| `POST` | `/messenger/conversations/:cid/read` | `user` | Đánh dấu đã đọc các tin nhắn đến thời điểm hiện tại trong cuộc trò chuyện. |
| `GET` | `/messenger/conversations/:cid/messages` | `user` | Tải lịch sử tin nhắn trong cuộc trò chuyện (hỗ trợ phân trang). |
| `POST` | `/messenger/conversations/:cid/messages` | `user` | Gửi tin nhắn văn bản hoặc ảnh (multipart) trong cuộc trò chuyện. |
| `GET` | `/messenger/messages/:mid/image` | `user` | Tải ảnh đính kèm trong một tin nhắn chat (chỉ thành viên cuộc trò chuyện được xem). |
| `POST` | `/messenger/messages/:mid/recall` | `user` | Thu hồi một tin nhắn đã gửi trong cuộc trò chuyện. |
| `POST` | `/messenger/messages/:mid/report` | `user` | Báo cáo tin nhắn chat vi phạm lên quản trị viên. |
| `PUT` | `/messenger/blocks/:uid` | `user` | Chặn hoặc bỏ chặn nhắn tin với một người dùng khác. |

### 2.8. Bản Đồ, Theo Dõi, Thông Báo & Điểm Tiếp Nhận (`geolocation.routes.mjs`, `watches.routes.mjs`, `notifications.routes.mjs`, `push.routes.mjs`, `centers.routes.mjs`)

| Method | Endpoint | Quyền | Mô tả chi tiết |
|---|---|---|---|
| `GET` | `/map/posts` | `public` | Lấy danh sách tin `OPEN`/`RESERVED` có tọa độ trong vùng/bộ lọc để hiển thị ghim trên bản đồ Leaflet. |
| `GET` | `/geo/search` | `public` | Tìm kiếm địa danh / tọa độ phục vụ chọn vị trí đăng tin. |
| `GET` | `/geo/reverse` | `public` | Tra ngược tên địa điểm từ tọa độ `lat`/`lng`. |
| `PUT` | `/posts/:pid/location` | `user` | Cập nhật hoặc gắn lại tọa độ bản đồ (`lat`, `lng`, `precision`) cho tin đăng của mình. |
| `GET` | `/watches` | `user` | Liệt kê các bộ lọc theo dõi tin mới của người dùng. |
| `POST` | `/watches` | `user` | Tạo quy tắc theo dõi mới (từ khóa, loại tin, danh mục, khu vực). |
| `DELETE` | `/watches/:wid` | `user` | Xóa một quy tắc theo dõi đã tạo. |
| `GET` | `/notifications` | `user` | Lấy danh sách thông báo gần nhất của người dùng (hỗ trợ `?limit=...`). |
| `PATCH` | `/notifications/:nid/read` | `user` | Đánh dấu một thông báo là đã đọc. |
| `POST` | `/notifications/read-all` | `user` | Đánh dấu toàn bộ thông báo của người dùng là đã đọc. |
| `POST` | `/push/subscribe` | `user` | Lưu đăng ký Web Push subscription của trình duyệt. |
| `POST` | `/push/unsubscribe` | `user` | Gỡ đăng ký Web Push subscription của trình duyệt. |
| `GET` | `/centers` | `public` | Liệt kê các điểm tiếp nhận đồ thất lạc đang hoạt động. |
| `GET` | `/centers/:cid/items` | `user` | Xem danh sách đồ vật đang lưu giữ tại một điểm tiếp nhận (yêu cầu quyền thành viên/admin). |
| `POST` | `/centers/:cid/items` | `user` | Thành viên điểm tiếp nhận ghi nhận tiếp nhận một món đồ theo tin đăng lên kệ. |
| `POST` | `/centers/:cid/items/:iid/release` | `user` | Thành viên điểm tiếp nhận xác nhận trả đồ ra khỏi kệ lưu giữ. |

### 2.9. Quản Trị & Kiểm Duyệt (`admin.routes.mjs`, `insights.routes.mjs`, `posts.routes.mjs`, `messenger.routes.mjs`, `centers.routes.mjs`, `account.routes.mjs`)

| Method | Endpoint | Quyền | Mô tả chi tiết |
|---|---|---|---|
| `POST` | `/reports` | `user` | Người dùng gửi báo cáo vi phạm đối với một tin đăng hoặc tin nhắn claim. |
| `GET` | `/admin/posts` | `admin` | Xem danh sách tin ở mọi trạng thái (ưu tiên lọc tin `PENDING` chờ duyệt). |
| `POST` | `/admin/posts/:pid/moderate` | `admin` | Duyệt (`APPROVE`) hoặc từ chối (`REJECT`) tin đăng kèm lý do và kiểm tra `version`. |
| `GET` | `/admin/reports` | `admin` | Liệt kê danh sách báo cáo tin đăng/tin nhắn claim. |
| `GET` | `/admin/reports/:rid` | `admin` | Xem chi tiết hồ sơ một báo cáo kèm nội dung đối tượng bị báo cáo. |
| `POST` | `/admin/reports/:rid/resolve` | `admin` | Đóng/xử lý báo cáo (có thể kèm ẩn tin `HIDE` hoặc bác bỏ `DISMISS`). |
| `GET` | `/admin/disputes` | `admin` | Liệt kê các vụ tranh chấp bàn giao giữa người nhặt và người nhận. |
| `GET` | `/admin/disputes/:rid` | `admin` | Xem chi tiết hồ sơ tranh chấp kèm lịch sử tin nhắn claim. |
| `POST` | `/admin/disputes/:rid/resolve` | `admin` | Phân xử tranh chấp (hoàn tất bàn giao hoặc hủy claim và mở lại tin). |
| `GET` | `/admin/user-reports` | `admin` | Liệt kê các báo cáo hành vi người dùng (`user_reports`). |
| `POST` | `/admin/user-reports/:rid/resolve` | `admin` | Xác nhận (`VERIFIED`) hoặc bác bỏ (`DISMISSED`) báo cáo người dùng. |
| `GET` | `/admin/chat-reports` | `admin` | Liệt kê báo cáo tin nhắn trong Messenger. |
| `POST` | `/admin/chat-reports/:rid/resolve` | `admin` | Xử lý báo cáo tin nhắn Messenger. |
| `GET` | `/admin/users` | `admin` | Tra cứu danh sách tài khoản người dùng và trạng thái `ACTIVE`/`LOCKED`. |
| `PATCH` | `/admin/users/:uid/status` | `admin` | Khóa (`LOCKED`) hoặc mở khóa (`ACTIVE`) tài khoản (thu hồi toàn bộ phiên và xóa cache auth ngay lập tức). |
| `GET` | `/admin/stats` | `admin` | Thống kê tổng hợp số lượng tin theo trạng thái, claim theo trạng thái và biểu đồ 30 ngày gần nhất. |
| `GET` | `/admin/insights` | `admin` | Trả số liệu phân tích theo danh mục, tỷ lệ hoàn trả và điểm tiếp nhận cho trang `Admin Insights`. |
| `GET` | `/admin/audit` | `admin` | Xem nhật ký kiểm toán (`audit_logs`) các thao tác quản trị. |
| `GET` | `/admin/deletion-requests` | `admin` | Xem lịch sử các yêu cầu xóa tài khoản gần nhất. |
| `GET` | `/admin/email-jobs` | `admin` | Giám sát hàng đợi gửi email nền (`email_jobs`). |
| `POST` | `/centers` | `admin` | Tạo mới một điểm tiếp nhận đồ thất lạc. |
| `POST` | `/centers/:cid/members` | `admin` | Gán người dùng làm thành viên quản lý cho một điểm tiếp nhận. |
