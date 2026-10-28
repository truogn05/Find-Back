# FindBack — Đặc tả sản phẩm, kỹ thuật và nghiệm thu

**Phiên bản:** 1.0 (thiết kế đề xuất, 12/12/2026)  
**Môn học:** Công nghệ Web và ứng dụng — Đại học Bách khoa Hà Nội  
**Đối tượng đọc:** nhóm phát triển, AI sinh mã, người kiểm tra và giảng viên.  
**Trạng thái:** chưa triển khai; mọi chỉ tiêu hiệu năng và chất lượng dưới đây là mục tiêu kiểm thử, không phải kết quả thực nghiệm.

## 0. Hợp đồng triển khai cho AI lập trình

Đọc toàn bộ tài liệu trước khi sinh mã. Đây là nguồn yêu cầu chuẩn; báo cáo LaTeX diễn giải nghiệp vụ. Nếu có mâu thuẫn, báo lại thay vì tự thay đổi hợp đồng. Xây dựng ứng dụng Web hoàn chỉnh, không chỉ một trang demo AI. Không đổi mô hình, kiến trúc hay tên trạng thái mà không ghi vào `docs/decisions.md`. Không tạo kết quả kiểm thử giả, không coi dữ liệu seed là dữ liệu thật, không bỏ qua phân quyền ở API. Mỗi giai đoạn phải có mã chạy được, migration (tệp thay đổi cấu trúc CSDL), kiểm thử và hướng dẫn tái lập. Không đưa mật khẩu, token, khóa R2, URL cơ sở dữ liệu vào Git. Không huấn luyện, chuyển đổi hoặc lượng tử hóa mô hình.

**Quy ước:** P0 = bắt buộc nghiệm thu; P1 = mở rộng nếu đủ thời gian; P2 = ngoài phiên bản đầu. Mọi trạng thái, mã lỗi, URL và tên trường trong tài liệu là hợp đồng triển khai, không dịch trong mã nguồn. Giao diện và báo cáo dùng tiếng Việt. Các mốc dưới đây là thứ tự phụ thuộc, không phải cam kết thời gian.

## 1. Bài toán và phạm vi

FindBack kết nối người mất đồ và người nhặt được đồ trong khuôn viên trường. Người dùng đăng bài mất/nhặt, cung cấp ảnh nếu có, thời gian và khu vực; hệ thống tìm các bài đối ứng, xếp hạng theo ảnh và thông tin mô tả. Người dùng yêu cầu nhận lại đồ, trao đổi riêng, cung cấp dấu hiệu nhận biết và xác nhận bàn giao. Quản trị viên xử lý nội dung vi phạm và tranh chấp. Một người có thể vừa là người mất vừa là người nhặt ở các giao dịch khác nhau.

Không xác minh danh tính pháp lý, không chứng minh quyền sở hữu bằng AI, không thanh toán, không định vị GPS chính xác, không nhận diện khuôn mặt, không tự động liên lạc ngoài hệ thống. Không yêu cầu ảnh thật của giấy tờ tùy thân, thẻ ngân hàng, mã OTP hoặc chìa khóa có thông tin sao chép; hướng dẫn liên hệ bộ phận có thẩm quyền đối với vật nhạy cảm. Điểm tương đồng không phải xác suất. HUST là phạm vi thí điểm, không tuyên bố là hệ thống chính thức của trường.

### 1.1 Đối tượng và quyền

| Vai trò                | Quyền chính                                                                                                                                                                           |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GUEST (chưa đăng nhập) | Xem danh sách/chi tiết tin công khai, lọc; đăng ký/đăng nhập. Không thấy thông tin liên hệ hay bằng chứng.                                                                            |
| USER                   | Toàn bộ quyền đọc công khai; đăng/sửa tin của mình; nhận gợi ý; yêu cầu nhận đồ; chat trong yêu cầu mà mình tham gia; xác nhận bàn giao; báo cáo vi phạm; quản lý thông báo.          |
| ADMIN                  | Duyệt/ẩn tin, xử lý báo cáo, khóa tài khoản, giải quyết tranh chấp, xem nhật ký quản trị. Chỉ xem bằng chứng/chat liên quan vụ việc được báo cáo hoặc tranh chấp; ghi lý do và audit. |

Không cho đăng ký ADMIN công khai. Tài khoản quản trị được cấp bằng lệnh seed quản trị riêng, lấy mật khẩu từ biến môi trường. Tài khoản khóa không thể tạo phiên mới hoặc ghi dữ liệu; mọi API bảo vệ kiểm tra trạng thái tài khoản. Quyền sở hữu tài nguyên được xác định từ token + CSDL, không từ `userId` trong request.

## 2. Yêu cầu chức năng và tiêu chí nghiệm thu

| ID    | Mức | Chức năng                                    | Điều kiện nghiệm thu tối thiểu                                                                                              |
| ----- | --- | -------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| FR-01 | P0  | Đăng ký, đăng nhập, đăng xuất, làm mới phiên | Email duy nhất không phân biệt hoa thường; mật khẩu băm; token hết hạn; đăng xuất thu hồi phiên                             |
| FR-02 | P0  | Hồ sơ cá nhân                                | Sửa tên hiển thị, xem tin và yêu cầu của mình; không lộ email người khác                                                    |
| FR-03 | P0  | Tạo tin LOST/FOUND                           | Tiêu đề, mô tả, danh mục, khu vực, thời điểm; LOST 0–3 ảnh, FOUND 1–3 ảnh; trạng thái PENDING                               |
| FR-04 | P0  | Duyệt và quản lý tin                         | Admin duyệt/từ chối/ẩn; chủ tin sửa trước khi có yêu cầu đang xử lý, sửa nội dung công khai phải duyệt lại; đóng tin hợp lệ |
| FR-05 | P0  | Tìm kiếm và lọc                              | Từ khóa, loại, danh mục, khu vực, khoảng ngày; phân trang ổn định; khách chỉ thấy OPEN/RESERVED                             |
| FR-06 | P0  | Gợi ý đối ứng bằng AI                        | Vector 1024 chiều từ ảnh, xếp hạng tin ngược loại; loại bỏ tin của mình, tin không OPEN; không tạo kết quả giả khi AI lỗi   |
| FR-07 | P0  | Tìm kiếm bằng ảnh                            | USER chọn ảnh và loại tin muốn tìm; trả các tin OPEN theo tương đồng và bộ lọc; không lưu ảnh truy vấn mặc định             |
| FR-08 | P0  | Gửi yêu cầu nhận đồ                          | Chỉ đối với FOUND OPEN của người khác; câu trả lời bí mật; có thể liên kết LOST OPEN của chính mình                         |
| FR-09 | P0  | Xử lý yêu cầu                                | Chủ tin FOUND chấp nhận/từ chối; chỉ một yêu cầu hoạt động được duyệt trên mỗi tin FOUND và mỗi tin LOST được liên kết      |
| FR-10 | P0  | Trao đổi riêng                               | Hai bên trong yêu cầu SUBMITTED/ACCEPTED/DISPUTED; tin nhắn text, lưu DB, phân trang; người ngoài nhận 404                  |
| FR-11 | P0  | Bàn giao và kết thúc                         | Hai bên xác nhận độc lập; chỉ hoàn tất khi cả hai xác nhận; giao dịch CSDL nguyên tử cập nhật tin liên quan                 |
| FR-12 | P0  | Thông báo                                    | Gợi ý mới, yêu cầu, quyết định, chat, bàn giao, duyệt tin; đọc/chưa đọc; không trùng thông báo cùng sự kiện                 |
| FR-13 | P0  | Báo cáo nội dung và tranh chấp               | Báo cáo tin/tin nhắn; tranh chấp yêu cầu ACCEPTED; Admin quyết định có lý do, nhật ký bất biến ở tầng ứng dụng              |
| FR-14 | P0  | Trang quản trị                               | Danh sách chờ duyệt, báo cáo, tranh chấp, khóa tài khoản, thống kê số tin/yêu cầu hoàn tất theo thời gian                   |
| FR-15 | P0  | Triển khai và dữ liệu mẫu                    | URL frontend HTTPS, API health, migration, seed demo, tài liệu chạy lại và kịch bản demo                                    |
| FR-16 | P1  | Cập nhật tức thời                            | Socket.IO thông báo sự kiện; REST vẫn là nguồn dữ liệu chuẩn và có phương án polling                                        |
| FR-17 | P1  | Điểm uy tín                                  | Số giao dịch đã hoàn tất, không tự động đánh giá quyền sở hữu; hiển thị theo quy tắc minh bạch                              |
| FR-18 | P1  | Khôi phục mật khẩu/xác minh email            | Token một lần, hết hạn, không tiết lộ email tồn tại; chỉ bật khi cấu hình dịch vụ email                                     |

## 3. Quy tắc nghiệp vụ và trạng thái

### 3.1 Tin đăng (`posts`)

| Từ                                            | Đến      | Người thực hiện / điều kiện                                                                                                                              |
| --------------------------------------------- | -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| —                                             | PENDING  | USER tạo tin; hợp lệ về dữ liệu và ảnh                                                                                                                   |
| PENDING                                       | OPEN     | ADMIN duyệt                                                                                                                                              |
| PENDING                                       | REJECTED | ADMIN từ chối, phải có lý do                                                                                                                             |
| REJECTED / OPEN / PENDING                     | PENDING  | Chủ tin chỉnh sửa; không có claim SUBMITTED/ACCEPTED/DISPUTED liên quan; sửa ảnh làm mất vector cũ                                                       |
| OPEN                                          | RESERVED | Hệ thống khi claim được ACCEPTED; khóa FOUND và LOST liên kết nếu có                                                                                     |
| RESERVED                                      | RESOLVED | Hệ thống khi claim COMPLETED                                                                                                                             |
| RESERVED                                      | OPEN     | Hệ thống khi claim ACCEPTED bị CANCELLED hoặc tranh chấp kết thúc theo hướng hủy                                                                         |
| OPEN / PENDING / REJECTED                     | CLOSED   | Chủ tin đóng; không có claim hoạt động liên quan; lý do tự tìm được/không còn nhu cầu                                                                    |
| OPEN / PENDING / REJECTED / CLOSED / RESOLVED | HIDDEN   | ADMIN ẩn với lý do; nếu OPEN có claim SUBMITTED phải hủy các claim liên quan trong cùng transaction; RESERVED không ẩn trực tiếp, xử lý tranh chấp trước |

CLOSED, RESOLVED, HIDDEN là kết thúc trong P0; muốn đăng lại tạo tin mới. RESERVED hiển thị nhãn đang xử lý, không nhận yêu cầu mới và không xuất hiện trong gợi ý AI. Không xóa vật lý tin có lịch sử giao dịch qua API thông thường. Tin HIDDEN/REJECTED/PENDING chỉ chủ tin và admin có quyền xem. Admin không tự chuyển một tin sang RESOLVED mà không có giao dịch hoàn tất.

### 3.2 Yêu cầu nhận đồ (`claims`)

`claimant_id` là người yêu cầu; `finder_id` là chủ tin FOUND (lấy từ CSDL, bất biến). Một yêu cầu có thể không liên kết tin LOST. Khi có liên kết, LOST thuộc claimant và phải OPEN tại thời điểm gửi và duyệt. Người nhặt không yêu cầu nhận lại chính tin của mình. Mỗi claimant chỉ có một claim SUBMITTED/ACCEPTED/DISPUTED trên cùng FOUND.

| Từ        | Đến       | Điều kiện                                                                                                    |
| --------- | --------- | ------------------------------------------------------------------------------------------------------------ |
| —         | SUBMITTED | Claimant gửi bằng chứng bí mật 10–2000 ký tự, FOUND OPEN                                                     |
| SUBMITTED | ACCEPTED  | Finder duyệt; khóa các post liên quan, kiểm tra lại OPEN và không có claim đã duyệt/tranh chấp; đặt RESERVED |
| SUBMITTED | REJECTED  | Finder từ chối, có lý do                                                                                     |
| SUBMITTED | CANCELLED | Claimant rút; hoặc hệ thống hủy do post liên quan bị ẩn/đã được giữ chỗ                                      |
| ACCEPTED  | COMPLETED | Cả finder và claimant xác nhận; cập nhật post RESOLVED                                                       |
| ACCEPTED  | CANCELLED | Hai bên đồng ý hủy trước khi bất kỳ bên nào xác nhận bàn giao; ghi hai cờ đồng ý hủy và mở lại post          |
| ACCEPTED  | DISPUTED  | Một trong hai mở tranh chấp; giữ RESERVED, ngừng xác nhận/hủy thông thường                                   |
| DISPUTED  | ACCEPTED  | ADMIN trả về tiếp tục, ghi lý do; giữ lịch sử xác nhận, xóa cờ đồng ý hủy                                    |
| DISPUTED  | CANCELLED | ADMIN xử lý hủy, ghi lý do, mở lại tin liên quan                                                             |

Khi chấp nhận một claim, hủy các SUBMITTED khác dùng cùng FOUND hoặc LOST liên kết, thông báo cho người liên quan. Không tự khôi phục chúng khi mở lại tin. Không cho sửa tin liên quan khi có claim hoạt động. Nếu một bên đã xác nhận bàn giao thì hủy chỉ qua tranh chấp. Chấp nhận hủy đơn phương chỉ ghi ý định, chưa đổi trạng thái. Khi đã có ý định hủy, không cho xác nhận bàn giao cho tới khi cả hai ý định bị xóa (người tạo ý định có thể rút ý định của mình). Xác nhận bàn giao chỉ là xác nhận của người tham gia, không thay thế chứng cứ pháp lý.

**Chống tranh chấp đồng thời:** tất cả thao tác đổi trạng thái thực hiện trong transaction; khóa các post theo UUID tăng dần, sau đó khóa claim liên quan theo UUID tăng dần; đọc lại điều kiện sau khóa. Các thao tác tạo claim, sửa/đóng/ẩn post, accept, confirm, cancel, dispute đều theo cùng thứ tự khóa. Với thao tác ảnh hưởng nhiều claim/post, thu thập tập khóa, khóa theo thứ tự, kiểm tra lại tập liên quan; retry khi deadlock/serialization failure có giới hạn, trả 409 khi xung đột nghiệp vụ. Partial unique index (chỉ mục duy nhất có điều kiện) bảo đảm mỗi FOUND và LOST tối đa một claim ACCEPTED/DISPUTED. Hai request accept song song chỉ một thành công. Xác nhận lặp lại không tạo thông báo hoặc giao dịch hoàn tất lần hai.

### 3.3 Dữ liệu công khai và bí mật

Công khai: mã tin, loại, tiêu đề, mô tả đã duyệt, ảnh đã làm sạch, danh mục, khu vực cấp tòa/khu, thời gian sự kiện, tên hiển thị, trạng thái. Không công khai email, số điện thoại, vị trí chính xác, số serial đầy đủ, câu trả lời bí mật, token, vector. Nhắc người dùng che thẻ, giấy tờ, khuôn mặt trước khi đăng. Bằng chứng text chỉ finder, claimant và admin có quyền xử lý vụ việc; không xuất trong log hay thông báo. Không hỗ trợ đính kèm bằng chứng trong P0. Chat chỉ text, không HTML; admin chỉ truy cập khi có báo cáo/tranh chấp cụ thể và lưu audit.

## 4. Luồng nghiệp vụ chính

### UC-01 — Đăng tin và sinh gợi ý (FR-03/04/06)

1. USER chọn LOST/FOUND, nhập thông tin, chọn/cắt ảnh; kiểm tra trường bắt buộc.
2. Trình duyệt chuẩn hóa ảnh (áp dụng hướng EXIF, RGB, kích thước tối đa 1280 px), tạo blob JPEG; chạy mô hình ngay trên cùng blob được gửi. Không crop tự động làm mất vật thể; cho người dùng tự crop trước.
3. Tạo tin PENDING bằng multipart chứa JSON `payload` và ảnh theo thứ tự. Nếu AI lỗi, gửi ảnh với vector null và hiển thị thông báo vẫn đăng được.
4. API kiểm tra quyền, MIME theo nội dung, ảnh, vector, ghi ảnh vào kho riêng, ghi DB; nếu thất bại xóa object vừa tạo (nếu xóa lỗi ghi job dọn dẹp). Admin duyệt hoặc từ chối.
5. Khi tin OPEN, API tính gợi ý đối ứng trong cùng phiên bản mô hình, thông báo một lần cho cặp đủ ngưỡng. Người dùng có thể mở danh sách gợi ý để xem; không tự tạo claim.
6. Nếu không có ảnh/vector, dùng tìm kiếm từ khóa, danh mục, thời gian, khu vực; không gắn nhãn AI cho kết quả này.

### UC-02 — Tìm tin (FR-05/07)

Guest lọc hoặc tìm từ khóa. USER chọn ảnh truy vấn và loại tin cần tìm, client chạy embedding, gửi vector + bộ lọc tới API. API chỉ trả OPEN phù hợp. Không lưu ảnh/vector truy vấn hoặc log request body. Người dùng có thể chuyển sang lọc thông thường khi AI lỗi hoặc kết quả không đúng.

### UC-03 — Nhận lại đồ (FR-08–11)

Người mất mở tin FOUND, nhập đặc điểm riêng (ví dụ vết xước), tùy chọn liên kết tin LOST. Người nhặt xem bằng chứng, hỏi thêm qua chat, từ chối hoặc chấp nhận. Khi duyệt, hệ thống giữ chỗ, thông báo các bên và hủy yêu cầu cạnh tranh. Hai bên tự thỏa thuận địa điểm công cộng hoặc điểm tiếp nhận của trường qua chat. Mỗi bên xác nhận sau khi đã giao/nhận thực tế. Hệ thống chỉ hoàn tất khi cả hai xác nhận; nếu có bất đồng, mở tranh chấp. Không cần chia sẻ số điện thoại công khai.

### UC-04 — Kiểm duyệt và xử lý vi phạm (FR-13/14)

USER báo cáo tin/tin nhắn với lý do; API kiểm tra quyền xem mục tiêu. Admin nhận hàng đợi, xem đúng đối tượng và thông tin tối thiểu, ghi quyết định DISMISSED hoặc ACTIONED. Nếu là tin RESERVED, không ẩn trực tiếp; dùng tranh chấp và giải quyết trước. Khóa tài khoản không tự hủy giao dịch, admin theo dõi và giải quyết giao dịch còn mở. Tất cả hành động nhạy cảm ghi audit cùng transaction.

## 5. Kiến trúc, công nghệ và triển khai

```mermaid
flowchart LR
  U[Trình duyệt] --> F[React + Vite trên Cloudflare Pages]
  F --> M[MediaPipe Image Embedder WASM trên thiết bị]
  F -->|HTTPS cùng origin /api/v1| P[Pages Function proxy]
  P -->|HTTPS| B[Node.js + Express trên Render]
  B --> D[(PostgreSQL + pgvector trên Neon)]
  B --> R[(Cloudflare R2 riêng tư)]
  B -->|REST polling| F
```

- Frontend: React + Vite + TypeScript, React Router, TanStack Query, Tailwind CSS; form có nhãn, kiểm tra lỗi, responsive. Mô hình chạy lazy-load (chỉ tải khi cần), không chặn form. MediaPipe JS CPU/WASM; nếu chạy worker (luồng nền trình duyệt) không tương thích môi trường, dùng main thread với trạng thái tải, tối ưu sau khi đo. Không yêu cầu WebGPU.
- Backend: Node.js LTS, Express, TypeScript, `pg` + SQL migration có phiên bản, Zod, bcrypt, thư viện JWT, `multer` giới hạn memory, `sharp` giải mã/re-encode, AWS SDK S3 tương thích R2. Dùng `pg` thay Prisma để SQL vector/transaction rõ ràng; không bắt buộc thêm ORM. PostgreSQL + pgvector trên Neon hoặc nhà cung cấp tương đương hỗ trợ extension; DB local bằng Docker.
- Cloudflare Pages phục vụ frontend và proxy `/api/v1/*` tới Render. Không chạy mô hình trong Worker. Proxy forward method, query, request/response body dạng stream khi phù hợp, Authorization, Cookie, Origin, Set-Cookie (giữ từng header), status, Content-Type; không cache API, không chuyển hướng tới origin tùy ý. Backend Render có `FRONTEND_ORIGIN`, `PROXY_SECRET` (secret riêng ở Pages và Render, proxy ghi đè header nội bộ); API nghiệp vụ từ internet trực tiếp phải từ chối nếu thiếu secret, ngoại trừ `/api/v1/health` công khai. Không coi proxy secret là thay thế xác thực user. Dev Vite proxy thêm secret từ env; không đưa vào client bundle.
- Token: access JWT 15 phút chỉ giữ trong memory, refresh token ngẫu nhiên 256 bit, lưu hash SHA-256 DB, cookie `HttpOnly; Secure; SameSite=Lax; Path=/api/v1/auth` không Domain, rotation mỗi refresh. Local HTTP được cấu hình riêng cookie không Secure. Kiểm tra Origin đúng frontend đối với ghi dữ liệu/refresh/logout; không mở CORS `*`. Lúc tải lại trang gọi refresh; serialize refresh trong một tab, xử lý 401 ở nhiều tab bằng yêu cầu đăng nhập lại hoặc đồng bộ; không retry vô hạn. Phát hiện reuse token thu hồi family. Logout thu hồi phiên, access token còn hiệu lực tối đa TTL trừ khi API kiểm tra session bị revoke (P0 kiểm tra session + user status). Không lưu token ở localStorage.
- R2 bucket private, key UUID không chứa tên tệp gốc; API serve ảnh đã duyệt theo quyền post, trả JPEG, `nosniff`, `Cache-Control: private, no-store` cho mọi ảnh trong P0; tin đã ẩn không tiếp tục được cấp ảnh (không thể thu hồi bản người dùng đã tải trước đó). Không lưu file trên ổ Render (ephemeral). R2 có thể yêu cầu thiết lập thanh toán; nếu không phù hợp, thay adapter bằng dịch vụ object storage tương thích, ghi quyết định; local dùng MinIO hoặc thư mục riêng ngoài public. Không dùng ổ local Render cho production.
- P0 chat và thông báo dùng polling 5–10 giây khi trang đang mở, dừng khi tab ẩn, tải lại từ DB theo cursor. P1 Socket.IO chỉ phát sự kiện sau commit, không đưa bằng chứng vào broadcast; fallback polling. Nếu dùng socket trực tiếp Render, bổ sung thiết kế xác thực/Origin riêng; không giả định Pages proxy hiện tại hỗ trợ nâng cấp WebSocket.

### 5.1 Cấu trúc kho mã đề xuất

```text
findback/
  apps/web/src/{pages,components,features,api,auth,ai}/
  apps/web/public/models/model-manifest.json
  apps/web/public/models/mobilenet_v3_small.tflite
  apps/web/functions/api/v1/[[path]].ts
  apps/api/src/{routes,controllers,services,repositories,middleware,storage,db}/
  apps/api/migrations/
  packages/contracts/                 # schema dùng chung
  tests/{integration,e2e,ai}/
  docs/{decisions.md,openapi.yaml,verification.md,model-audit.json}
  docker-compose.yml
  .env.example
  README.md
```

Biến môi trường: `DATABASE_URL`, `JWT_SECRET`, `FRONTEND_ORIGIN`, `PROXY_SECRET`, `R2_ENDPOINT`, `R2_BUCKET`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `PORT`, `NODE_ENV`, `STORAGE_DRIVER`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` (chỉ seed). Cloudflare server-side `API_ORIGIN`, `PROXY_SECRET`; client dùng đường dẫn tương đối, không có secret. Pin Node LTS và phiên bản package bằng lockfile; không lấy `latest` trong runtime. `npm ci`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npm run db:migrate`, `npm run seed:demo`, `npm run dev` phải được triển khai ở root hoặc ghi lệnh tương đương rõ ràng.

## 6. Thành phần AI: hợp đồng và thuật toán

### 6.1 Mô hình đã có sẵn

| Thuộc tính      | Thiết kế                                                                                                              |
| --------------- | --------------------------------------------------------------------------------------------------------------------- |
| Mô hình         | MediaPipe MobileNet-V3 Small (depth multiplier 0.75), trích xuất đặc trưng ảnh                                        |
| Tệp             | `mobilenet_v3_small.tflite`, FP32, khoảng 4.12 MB (kho công bố)                                                       |
| Đầu ra          | 1024 số thực cho mỗi ảnh, chuẩn hóa L2                                                                                |
| Phiên bản logic | `mobilenet-v3-small-f32-v1`                                                                                           |
| Nguồn chính     | https://storage.googleapis.com/mediapipe-models/image_embedder/mobilenet_v3_small/float32/1/mobilenet_v3_small.tflite |
| Kho đối chiếu   | https://huggingface.co/litert-community/MediaPipe-ImageEmbedder-MobileNet-V3-Small/tree/main                          |
| Runtime         | `@mediapipe/tasks-vision`, `FilesetResolver`, `ImageEmbedder`, CPU/WASM                                               |

Không tự chọn kích thước tensor đầu vào hoặc normalization khác metadata. Truyền ảnh đã giải mã vào MediaPipe, runtime tự xử lý đầu vào. Kiểm tra thực tế shape, số bytes, SHA-256, giấy phép/phân phối và phiên bản package trước khi commit/host. Ghi vào `model-manifest.json` và `docs/model-audit.json`; chưa có checksum thực đo trong tài liệu này. Host mô hình và WASM cùng origin nếu từng file phù hợp giới hạn 25 MiB; nếu runtime asset vượt, dùng R2/CDN với CORS phù hợp hoặc tệp runtime tương thích, ghi kiểm thử. Không tải runtime từ URL `@latest`. Mô hình được công bố dưới 30 MB; tổng WASM/RAM không bằng kích thước model.

```ts
// Minh họa API; xác thực bằng smoke test với package đã pin.
import { FilesetResolver, ImageEmbedder } from '@mediapipe/tasks-vision';
const files = await FilesetResolver.forVisionTasks('/wasm');
const embedder = await ImageEmbedder.createFromOptions(files, {
    baseOptions: { modelAssetPath: '/models/mobilenet_v3_small.tflite', delegate: 'CPU' },
    runningMode: 'IMAGE',
    l2Normalize: true,
    quantize: false,
});
const out = embedder.embed(imageElement).embeddings[0].floatEmbedding;
if (!out || out.length !== 1024) throw new Error('INVALID_EMBEDDING');
const embedding = Array.from(out);
// Kiểm tra finite, norm > 0; gửi embedding và modelVersion cùng ảnh.
```

Singleton runtime + promise khởi tạo; nếu lỗi có nút thử lại. Giới hạn 1 tác vụ AI đồng thời trên tab. Thu hồi object URL sau sử dụng. Không gửi ảnh tới API bên thứ ba. Không chặn đăng LOST không ảnh. Khi sửa ảnh phải thay ảnh/vector cùng transaction; không dùng vector cũ. Cho chủ tin thêm vector thiếu bằng xử lý lại ảnh của chính mình khi tin không có claim hoạt động; không cần duyệt lại nếu không đổi nội dung/ảnh. Backend không thể xác nhận vector được tạo từ ảnh thật vì suy luận ở client: dữ liệu không tin cậy, chỉ dùng gợi ý, không quyết định quyền sở hữu. Với P1 có thể bổ sung suy luận server để xác thực, không nằm trong P0.

### 6.2 Dữ liệu và điểm xếp hạng

Một ảnh một vector 1024 chiều. API kiểm tra đúng model version, đủ 1024 số hữu hạn, norm trong [0.99, 1.01] (sau đó chuẩn hóa lại), không vector zero. Vector lưu `vector(1024)` với `model_version`. Với hai vector cùng phiên bản:

`cos(a,b) = dot(a,b)/(||a||*||b||)`; `V = clamp((cos+1)/2, 0, 1)`.

Với hai tin nhiều ảnh, `V = max(V_ij)` trên mọi cặp ảnh hợp lệ (tối đa 9 cặp). Đây là heuristic (quy tắc kinh nghiệm), có thể thiên lệch do nền hoặc đồ vật cùng loại. Không dùng kết quả như xác suất. Danh mục `C = 1` nếu trùng, `0` nếu khác; khu vực `L = 1` cùng khu vực, `0.5` nếu cùng cụm khu, `0` nếu khác. `T = exp(-abs(hours_found - hours_lost)/168)` (7 ngày là tham số đề xuất). Loại bỏ cặp có FOUND sớm hơn LOST trên 24 giờ (sai số nhập cho phép) hoặc cách nhau quá 30 ngày. Người dùng vẫn có thể tìm thủ công ngoài khoảng này.

**Đối ứng tin:** `S = 0.60*V + 0.15*C + 0.15*L + 0.10*T`. Nếu thiếu vector ở một phía, tính `S_meta = (0.15*C + 0.15*L + 0.10*T)/0.40`, ghi `method=METADATA`, hiển thị ở nhóm riêng; không so sánh trực tiếp S_meta với S. `method=AI` chỉ khi có cặp ảnh đúng phiên bản. Không tự gán điểm ảnh cho thiếu vector. Lọc OPEN, khác chủ, ngược loại, thời gian hợp lệ. Danh mục/khu vực không bắt buộc trùng để tránh bỏ sót; chỉ hard filter nếu user chọn. Top 10 mỗi nhóm, ổn định theo score DESC, created_at DESC, id ASC. Ngưỡng thông báo AI ban đầu `S >= 0.80 AND V >= 0.80` chỉ là giả thuyết, điều chỉnh sau tập đánh giá. Chỉ thông báo cặp AI vượt ngưỡng, tối đa 10 cặp mới mỗi lần duyệt/tính lại vector; dedup theo cặp, recipient và version. Không thông báo tự động cho METADATA. Gợi ý tính lại khi người dùng mở trang; thông báo tạo khi duyệt tin hoặc bổ sung vector. Nếu notification job lỗi, API retry idempotent khi yêu cầu lại hoặc admin chạy reconcile.

**Tìm bằng ảnh:** chỉ lọc OPEN, loại/danh mục/khu vực/ngày do user chọn; xếp theo `max(V(query, ảnh_i))`, không dùng T nếu không có thời điểm đối ứng. Nếu có đăng nhập, loại tin của chính mình; top 20, không lưu vector truy vấn. Hiển thị “độ tương đồng ảnh”, không dùng từ “xác suất đúng”. Không dùng ANN (tìm kiếm gần đúng) ở P0: exact search bằng toán tử pgvector `<=>` (cosine distance), nhóm theo post và lấy điểm lớn nhất; benchmark trước khi thêm HNSW. Index thường trên status/type/category/area/event_at và post_images.post_id.

Ví dụ giả định: cosine 0.86 ⇒ V=0.93; trùng danh mục C=1; cùng khu L=1; cách 24h T≈0.867; S≈0.945. Đồ vật giống mẫu mã có thể đạt điểm cao dù không phải cùng vật. Bằng chứng và xác nhận hai bên là quyết định nghiệp vụ duy nhất.

### 6.3 Kế hoạch kiểm chứng AI

Tự thu thập hoặc dùng ảnh có quyền sử dụng: mục tiêu 30 vật thật, mỗi vật 3 góc ảnh, thêm 30 ảnh vật khác cùng loại (hard negative). Không dùng ảnh giấy tờ cá nhân. Tách theo **vật thể**: 10 vật điều chỉnh ngưỡng, 20 vật kiểm thử giữ kín; negative chia riêng, không dùng test để chỉnh. Mỗi vật test có ít nhất một ảnh query và một gallery khác góc; đo cả nhiễu nền, ánh sáng, cùng loại khác cá thể. Đối chứng A metadata-only, B ảnh-only, C kết hợp; cùng tập gallery và nhãn, metadata cố định giả lập rõ ràng (không thiên vị C). Báo Recall@1/5/10 (tỷ lệ query có đúng vật trong top K), MRR (trung bình nghịch đảo thứ hạng đúng đầu tiên), precision thông báo (cặp đúng / cặp được báo), tỷ lệ query không có match bị báo nhầm; ghi số mẫu, thiết bị, trình duyệt, thời gian tải lạnh, suy luận ấm p50/p95, RAM nếu đo được. Mục tiêu thử nghiệm Recall@5 >= 0.70 và precision thông báo >= 0.70; nếu không đạt, báo thất bại, điều chỉnh ngưỡng bằng validation hoặc bỏ thông báo AI tự động, vẫn duy trì gợi ý thủ công. Không tuyên bố phân biệt chính xác mọi cá thể. Kết quả ghi `docs/verification.md` + CSV/JSON, ghi rõ nguồn ảnh và phiên bản model.

## 7. Thiết kế dữ liệu quan hệ

UUID PK, timestamps `timestamptz` UTC, hiển thị Asia/Ho_Chi_Minh. Tất cả FK có index khi truy vấn. Mọi chuỗi nhập được trim; không xóa cascade lịch sử nghiệp vụ, trừ session và bản ghi tạm có chính sách rõ. `updated_at` cập nhật server, không từ client. Dùng enum hoặc CHECK cho trạng thái.

| Bảng          | Cột chính (ngoài id, created_at nếu phù hợp)                                                                                                                                              | Ràng buộc                                                                                                                       |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| users         | email, password_hash, display_name, role USER/ADMIN, status ACTIVE/LOCKED, updated_at                                                                                                     | unique lower(email); email private                                                                                              |
| sessions      | user_id, family_id, token_hash, expires_at, revoked_at, replaced_by                                                                                                                       | unique token_hash; giữ token đã rotate để phát hiện reuse; access JWT chứa sid của phiên hiện hành                              |
| categories    | name, active                                                                                                                                                                              | unique name                                                                                                                     |
| areas         | name, zone, active                                                                                                                                                                        | unique name; zone cho điểm L                                                                                                    |
| posts         | author_id, type LOST/FOUND, status, title, description, category_id, area_id, event_at, moderation_reason, close_reason, updated_at, version                                              | FK; optimistic version; type bất biến; public projection theo status                                                            |
| post_images   | post_id, storage_key, mime, bytes, sort_order, embedding vector(1024) NULL, model_version NULL                                                                                            | unique(post_id,sort_order); unique storage_key; vector/model cùng null hoặc cùng có; max 3 ảnh ở transaction                    |
| claims        | found_post_id, lost_post_id NULL, claimant_id, finder_id, evidence, status, decision_reason, finder_confirmed_at, claimant_confirmed_at, finder_cancel_at, claimant_cancel_at, updated_at | claimant != finder; hai partial unique index đã duyệt/tranh chấp; unique active claimant/found; type/owner kiểm tra transaction |
| messages      | claim_id, sender_id, body, client_msg_id                                                                                                                                                  | unique(claim_id,sender_id,client_msg_id); text 1–2000; FK                                                                       |
| notifications | user_id, event_key, type, payload jsonb, read_at                                                                                                                                          | unique(user_id,event_key); payload chỉ chứa ID/thông tin không nhạy cảm                                                         |
| reports       | reporter_id, post_id NULL, message_id NULL, reason, status OPEN/DISMISSED/ACTIONED, resolved_by, resolution, resolved_at                                                                  | đúng một target; lý do bắt buộc; tránh trùng report OPEN cùng reporter/target                                                   |
| disputes      | claim_id, opened_by, reason, status OPEN/RESOLVED, resolution, resolved_by, resolved_at                                                                                                   | unique claim_id WHERE status=OPEN; mỗi lần tranh chấp mới là một bản ghi                                                        |
| audit_logs    | actor_id NULL, action, target_type, target_id, reason, metadata jsonb, request_id                                                                                                         | append-only ở app; không chứa evidence/chat/token                                                                               |
| cleanup_jobs  | storage_key, attempts, last_error, status PENDING/DONE, next_attempt_at                                                                                                                   | unique storage_key; chỉ chạy nếu không còn tham chiếu ảnh                                                                       |

ERD rút gọn:

```mermaid
erDiagram
  USERS ||--o{ SESSIONS : owns
  USERS ||--o{ POSTS : authors
  CATEGORIES ||--o{ POSTS : classifies
  AREAS ||--o{ POSTS : locates
  POSTS ||--o{ POST_IMAGES : contains
  POSTS ||--o{ CLAIMS : found
  POSTS o|--o{ CLAIMS : optional_lost
  USERS ||--o{ CLAIMS : claimant
  USERS ||--o{ CLAIMS : finder
  CLAIMS ||--o{ MESSAGES : contains
  USERS ||--o{ MESSAGES : sends
  CLAIMS ||--o{ DISPUTES : disputes
  USERS ||--o{ NOTIFICATIONS : receives
  USERS ||--o{ REPORTS : files
  USERS o|--o{ AUDIT_LOGS : acts
```

```sql
CREATE EXTENSION IF NOT EXISTS vector;
CREATE UNIQUE INDEX uq_claim_found_reserved ON claims(found_post_id)
 WHERE status IN ('ACCEPTED','DISPUTED');
CREATE UNIQUE INDEX uq_claim_lost_reserved ON claims(lost_post_id)
 WHERE lost_post_id IS NOT NULL AND status IN ('ACCEPTED','DISPUTED');
CREATE UNIQUE INDEX uq_claim_active_user ON claims(found_post_id,claimant_id)
 WHERE status IN ('SUBMITTED','ACCEPTED','DISPUTED');
-- DDL minh họa, tạo bảng và enum/CHECK trước khi chạy index.
```

Không sử dụng điểm tương đồng lưu cứng làm nguồn chuẩn; tính khi cần. `notifications.event_key` lưu khóa `match:<lostId>:<foundId>:<version>` cho cả hai recipient (unique theo user); các sự kiện claim dùng claimId + transition/confirmation. Version dùng để phát hiện sửa cũ; sau mỗi thay đổi trạng thái post tăng version.

## 8. API REST — hợp đồng triển khai

Prefix `/api/v1`; JSON camelCase; response thành công `{data: ..., meta?: ...}`; lỗi `{error:{code,message,details?,requestId}}`. `201` tạo mới, `200` đọc/đổi trạng thái, `204` logout nếu không body. `400` sai cú pháp, `401` chưa xác thực/token hết hạn, `403` thiếu vai trò, `404` tài nguyên không tồn tại/không có quyền xem, `409` xung đột hoặc version cũ, `413` quá dung lượng, `415` sai định dạng, `422` lỗi trường, `429` quá giới hạn, `503` dịch vụ phụ lỗi. Không trả stack trace.

| Method + path                                | Quyền              | Nội dung chính                                                                        |
| -------------------------------------------- | ------------------ | ------------------------------------------------------------------------------------- |
| GET /health                                  | Public             | `{status:"ok"}`; không tiết lộ config                                                 |
| POST /auth/register                          | Guest              | email, password, displayName; trả user public; không cấp ADMIN                        |
| POST /auth/login                             | Guest              | email,password → accessToken,user; set refresh cookie                                 |
| POST /auth/refresh                           | Cookie             | rotate; accessToken,user; set cookie mới                                              |
| POST /auth/logout                            | Cookie hoặc bearer | revoke session/family tương ứng, clear cookie                                         |
| GET /me; PATCH /me                           | USER/ADMIN         | đọc hồ sơ; sửa displayName                                                            |
| GET /categories; GET /areas                  | Public             | danh mục/khu vực active                                                               |
| GET /posts                                   | Public             | type,status,categoryId,areaId,q,from,to,cursor,limit; status public chỉ OPEN/RESERVED |
| GET /posts/:id                               | Public/owner/admin | projection theo quyền                                                                 |
| GET /posts/:id/images/:imageId               | Theo quyền post    | stream JPEG sanitized                                                                 |
| GET /me/posts                                | USER               | tất cả tin của mình, phân trang                                                       |
| POST /posts                                  | USER               | multipart payload + images; trả PENDING                                               |
| PATCH /posts/:id                             | Owner              | multipart, version, nội dung đầy đủ, keepImageIds, images mới; PENDING                |
| POST /posts/:id/close                        | Owner              | version,reason; CLOSED nếu hợp lệ                                                     |
| PUT /posts/:id/images/:imageId/embedding     | Owner              | modelVersion, embedding; chỉ bổ sung vector thiếu, đúng ảnh, không có claim hoạt động |
| GET /posts/:id/matches                       | Owner              | data `{ai:[],metadata:[]}`; chỉ nguồn OPEN                                            |
| POST /search/image                           | USER               | embedding,modelVersion,type,filters; top 20                                           |
| POST /claims                                 | USER               | foundPostId,lostPostId?,evidence                                                      |
| GET /me/claims                               | USER               | role=claimant/finder/all,status,cursor                                                |
| GET /claims/:id                              | Participant        | trạng thái, evidence, xác nhận, tin liên quan                                         |
| POST /claims/:id/accept                      | Finder             | kiểm tra OPEN, giữ chỗ                                                                |
| POST /claims/:id/reject                      | Finder             | reason                                                                                |
| POST /claims/:id/withdraw                    | Claimant           | chỉ SUBMITTED                                                                         |
| POST /claims/:id/cancel-intent               | Participant        | `{agree:true/false}`; ACCEPTED, chưa confirm                                          |
| POST /claims/:id/confirm                     | Participant        | xác nhận một lần; idempotent                                                          |
| POST /claims/:id/dispute                     | Participant        | reason; ACCEPTED                                                                      |
| GET /claims/:id/messages                     | Participant        | cursor,limit; lịch sử kể cả terminal                                                  |
| POST /claims/:id/messages                    | Participant        | body,clientMsgId; SUBMITTED/ACCEPTED/DISPUTED                                         |
| GET /notifications                           | USER               | unread,cursor,limit                                                                   |
| PATCH /notifications/:id/read                | Owner              | read=true; idempotent                                                                 |
| POST /notifications/read-all                 | USER               | đọc tất cả                                                                            |
| POST /reports                                | USER               | postId XOR messageId,reason                                                           |
| GET /admin/posts                             | ADMIN              | status, filters, cursor                                                               |
| POST /admin/posts/:id/moderate               | ADMIN              | version,action APPROVE/REJECT/HIDE,reason nếu cần                                     |
| GET /admin/reports; GET /admin/reports/:id   | ADMIN              | hàng đợi/chi tiết, truy cập nội dung đúng vụ việc, audit                              |
| POST /admin/reports/:id/resolve              | ADMIN              | action DISMISS/ACTION,reason; ACTION ghi hành động đã thực hiện hoặc hướng xử lý      |
| GET /admin/disputes; GET /admin/disputes/:id | ADMIN              | hàng đợi/chi tiết, audit truy cập evidence/chat                                       |
| POST /admin/disputes/:id/resolve             | ADMIN              | action RESUME/CANCEL,reason                                                           |
| GET /admin/users                             | ADMIN              | q,status, cursor; không password/token                                                |
| PATCH /admin/users/:id/status                | ADMIN              | ACTIVE/LOCKED,reason; không khóa ADMIN qua P0                                         |
| GET /admin/stats; GET /admin/audit           | ADMIN              | thống kê theo ngày, audit phân trang                                                  |

Payload tạo tin (JSON part `payload`; `images` lặp theo thứ tự):

```json
{
    "type": "FOUND",
    "title": "Tai nghe màu đen tại thư viện",
    "description": "Nhặt được gần bàn học tầng 2. Chủ sở hữu mô tả dấu hiệu riêng.",
    "categoryId": "<uuid>",
    "areaId": "<uuid>",
    "eventAt": "2026-12-12T09:00:00+07:00",
    "imageFeatures": [{ "modelVersion": "mobilenet-v3-small-f32-v1", "embedding": null }]
}
```

Nếu AI thành công, embedding là mảng 1024 số, ví dụ trên chủ ý mô tả fallback. `imageFeatures.length == images.length`; PATCH chỉ cung cấp features cho ảnh mới, `keepImageIds` theo thứ tự giữ lại; tổng ảnh ≤ 3, ảnh giữ lại phải thuộc post. Nếu null embedding, modelVersion lưu null. Tệp cũ xóa sau commit qua cleanup_jobs; không xóa trước transaction. Không dựa vào thứ tự multipart không xác định: client append images theo thứ tự và server kiểm tra số lượng.

```json
{
    "data": {
        "ai": [
            {
                "postId": "<uuid>",
                "score": 0.945,
                "visualScore": 0.93,
                "categoryScore": 1,
                "locationScore": 1,
                "timeScore": 0.867,
                "method": "AI"
            }
        ],
        "metadata": []
    }
}
```

Điểm là ví dụ giả định. API không trả embedding trong response. Danh sách thường phân trang cursor `(created_at,id)` giảm dần, limit mặc định 20, max 50; tin nhắn dùng cursor `(created_at,id)` và client sắp tăng dần để hiển thị. Tìm ảnh và gợi ý có giới hạn top K, không phân trang P0. `eventAt` không quá hiện tại + 24h, không cũ hơn 365 ngày (quy ước demo), ISO 8601 có offset. Tiêu đề 5–120, mô tả 10–2000, tên 2–80, mật khẩu 10–72 bytes UTF-8 (bcrypt), email ≤254. Tối đa 3 ảnh JPEG/PNG/WebP, 5 MiB/ảnh, request 18 MiB, tối đa 16 megapixel giải mã; server re-encode JPEG tối đa 1280 px, bỏ EXIF. Từ khóa ≤100 ký tự; query vector size giới hạn JSON body 64 KiB. Các lý do 10–1000 ký tự; evidence 10–2000; message 1–2000. Validate UUID và enum. Seed danh mục (điện tử, sách/vở, đồ dùng cá nhân, quần áo, phụ kiện, khác), khu vực (thư viện, khu giảng đường, sân thể thao, căn tin, khu khác); tên minh họa, không phải dữ liệu chính thức.

## 9. Thiết kế giao diện

| Route                                                                                         | Nội dung / trạng thái cần có                                                 |
| --------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `/`                                                                                           | Giới thiệu, CTA tìm đồ/đăng tin, tin mới, hướng dẫn an toàn                  |
| `/posts`                                                                                      | Tab mất/nhặt, bộ lọc, tìm từ khóa, pagination, skeleton/empty/error          |
| `/posts/:id`                                                                                  | Ảnh, trạng thái, thông tin công khai, yêu cầu nhận đồ nếu hợp lệ, báo cáo    |
| `/login`, `/register`                                                                         | form có label, lỗi trường, loading, redirect an toàn                         |
| `/new`, `/posts/:id/edit`                                                                     | form 2 bước thông tin/ảnh; preview, tiến độ tải AI, fallback, xác nhận       |
| `/image-search`                                                                               | tải ảnh, chọn type, bộ lọc, kết quả ảnh, cảnh báo điểm                       |
| `/me/posts`, `/me/posts/:id/matches`                                                          | tin của tôi, trạng thái duyệt, nhóm AI/metadata, lý do gợi ý                 |
| `/me/claims`, `/claims/:id`                                                                   | yêu cầu đến/đi, bằng chứng riêng, chat, nút theo vai trò/trạng thái, lịch sử |
| `/notifications`, `/profile`                                                                  | chưa đọc, liên kết đúng tài nguyên, sửa hồ sơ                                |
| `/admin`, `/admin/posts`, `/admin/reports`, `/admin/disputes`, `/admin/users`, `/admin/audit` | hàng đợi, chi tiết, lý do bắt buộc, thống kê, nhật ký                        |

Màu chủ đạo xanh đậm và xanh ngọc, nền sáng, ưu tiên tương phản, trạng thái có chữ không chỉ màu. Mobile 360 px không cuộn ngang (bảng admin có thể scroll riêng), desktop 1280 px, bàn phím điều khiển được, focus rõ, alt ảnh, aria-live cho trạng thái tải. Không hiện nút thao tác trái quyền; API vẫn kiểm tra. Sau chuyển trạng thái refetch; 409 thông báo “Dữ liệu đã thay đổi, vui lòng tải lại”. Không mô phỏng AI thành công bằng số ngẫu nhiên.

## 10. An toàn, riêng tư và yêu cầu phi chức năng

| ID     | Yêu cầu                                                                 | Kiểm chứng                                                                                                                                                                                                                     |
| ------ | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| NFR-01 | Xác thực và RBAC server-side; IDOR (truy cập trái quyền qua ID) bị chặn | test user A/B/admin, token expired/revoked, khóa tài khoản                                                                                                                                                                     |
| NFR-02 | Chống SQL injection, XSS, CSRF                                          | parameterized SQL, text escaped, Helmet/CSP phù hợp WASM, Origin, cookie; test payload tấn công                                                                                                                                |
| NFR-03 | Giới hạn abuse                                                          | login 5 lần/15 phút theo IP+email, register 5/giờ/IP, tạo tin 10/giờ/user, claim 20/giờ/user, message 30/phút/user, image search 20/phút/user; rate limit memory cho single instance demo, không coi là production distributed |
| NFR-04 | Upload an toàn                                                          | magic bytes, sharp pixel limit, re-encode, private bucket, không SVG/HTML, test file giả MIME/oversize                                                                                                                         |
| NFR-05 | Nhất quán trạng thái                                                    | transaction, lock, unique index, test accept song song, confirm lặp, rollback                                                                                                                                                  |
| NFR-06 | Hiệu năng mục tiêu                                                      | p95 API đọc 800ms với 1.000 tin/10 client trong trạng thái ấm; p95 image search 2s sau có vector; inference ấm p95 ≤2s trên laptop tham chiếu; đo riêng cold start, upload và model load                                       |
| NFR-07 | Khả dụng và suy giảm                                                    | AI lỗi vẫn đăng/lọc; storage lỗi không tạo tin thiếu ảnh; DB lỗi 503; polling reconnect; Render cold start hiển thị trạng thái thay vì retry vô hạn                                                                            |
| NFR-08 | Quyền riêng tư                                                          | EXIF bị loại, không log request chứa evidence/token/vector, không công khai email; kiểm tra ảnh/tin ẩn không truy cập trực tiếp                                                                                                |
| NFR-09 | Tái lập                                                                 | lockfile, env example, migration, seed, test, build; clean clone chạy được                                                                                                                                                     |
| NFR-10 | Tiếp cận                                                                | kiểm tra mobile, keyboard, contrast, label form, trạng thái tải/lỗi                                                                                                                                                            |

Chính sách dữ liệu đề xuất cho demo: dữ liệu giả, không đưa thông tin thật nhạy cảm. Nếu triển khai người dùng thật, công bố chính sách trước khi thu thập; lưu chat/evidence tối đa 90 ngày sau kết thúc (trừ tranh chấp hoặc nghĩa vụ lưu giữ), ảnh tin đã đóng tối đa 180 ngày; xóa/ẩn danh theo yêu cầu sau khi kiểm tra nghĩa vụ, ghi audit không nhạy cảm. P0 chưa có job retention production: ghi rõ hạn chế, cung cấp lệnh admin dọn dữ liệu demo có dry-run và backup. Tệp orphan cleanup retry có giới hạn; không xóa object đang tham chiếu. Không log credential. Sao lưu DB và test restore trước khi dùng thực tế. HTTPS, security headers, CSP không cho inline script tùy tiện; WASM kiểm tra chính sách `wasm-unsafe-eval` nếu runtime cần. Mã lỗi đăng nhập chung, không phân biệt email tồn tại.

## 11. Kiểm thử, truy vết và nghiệm thu

| Test ID | Yêu cầu       | Ca kiểm thử / kỳ vọng                                                                                                          |
| ------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| T01     | FR01/02,NFR01 | đăng ký, duplicate email, login sai, rotate, reuse, logout, khóa account; không lộ hash                                        |
| T02     | FR03/04,NFR04 | LOST không ảnh, FOUND thiếu ảnh bị 422, tạo PENDING, guest không xem, duyệt rồi công khai                                      |
| T03     | FR04/05,NFR01 | sửa tin người khác bị 404, edit hợp lệ về PENDING, lọc/pagination không trùng, RESERVED không nhận claim                       |
| T04     | FR06/07,NFR07 | 1024 finite, wrong version/norm bị 422; mất WASM vẫn đăng, AI search thất bại có fallback                                      |
| T05     | FR06/07       | test công thức với vector giống/đối/ngẫu nhiên cố định; loại self/same type/hidden, thời gian; multi-image max; metadata riêng |
| T06     | FR08/09,NFR05 | tự claim bị 409, LOST không thuộc claimant bị 404, hai accept đồng thời chỉ một thành công, hủy claim cạnh tranh               |
| T07     | FR10,NFR01    | người ngoài không đọc/chat, gửi lặp clientMsgId không nhân bản, terminal chỉ đọc, script hiển thị text                         |
| T08     | FR11,NFR05    | một confirm vẫn RESERVED; hai confirm COMPLETED/RESOLVED; replay không nhân bản; intent hủy chặn confirm; hủy mở lại           |
| T09     | FR13/14       | dispute giữ RESERVED, admin RESUME/CANCEL đúng, lý do audit, admin đọc chat ngoài vụ việc bị từ chối                           |
| T10     | FR12          | event dedup, người khác không đọc/đánh dấu; reload/polling vẫn có notification                                                 |
| T11     | NFR02/04/08   | SQLi, XSS, CSRF Origin, upload giả MIME, ảnh quá lớn, EXIF, hidden image, proxy secret không lộ                                |
| T12     | NFR07         | R2/DB lỗi, rollback, cleanup retry, model fail, backend wake-up; UI có lỗi có thể phục hồi                                     |
| T13     | NFR06         | k6 hoặc autocannon, 1.000 tin seed/10 client, p50/p95 warm/cold tách riêng; ghi môi trường                                     |
| T14     | NFR09/FR15    | clean clone, migrate, seed, build, deploy, refresh deep link, health, end-to-end trên URL thật                                 |
| T15     | NFR10         | Chrome desktop/mobile, Firefox hoặc Edge, keyboard, 360px; không mất chức năng khi AI không hỗ trợ                             |
| T16     | FR06/07       | tập AI độc lập, Recall@K/MRR/precision false alerts theo mục 6.3; báo cả thất bại                                              |
| T17     | FR13/14,NFR08 | report message chỉ participant, audit truy cập vụ việc, khóa không tự làm mất claim, dữ liệu thống kê đúng seed                |

Unit: Vitest (score, state, validation); integration: Supertest + PostgreSQL/pgvector thật local/test, không dùng mock DB cho transaction; E2E: Playwright (hai browser context + admin); dùng mock AI cho kiểm tra web deterministically nhưng **có smoke test thực** tải model, ảnh và vector hợp lệ, kiểm tra khác biệt ảnh. Không coi mock là chứng minh AI. Test CI lint/typecheck/unit/integration/build; lưu report và commit SHA. Mỗi lỗi P0 phải được sửa hoặc ghi blocker; không đánh dấu PASS nếu chưa chạy.

## 12. Kế hoạch thực hiện và định nghĩa hoàn thành

| Giai đoạn | Đầu ra                                                  | Cổng kiểm tra                  |
| --------- | ------------------------------------------------------- | ------------------------------ |
| G0        | repo, env, schema, migration, seed, health, proxy local | clean clone + migrate + health |
| G1        | auth/RBAC, profile, admin seed                          | T01 + kiểm tra quyền           |
| G2        | tin/ảnh/khu vực/danh mục/duyệt/lọc                      | T02,03,11 upload               |
| G3        | claim/chat/handover/notification/dispute                | T06–10,17 + concurrency        |
| G4        | model manifest, MediaPipe, vector, match/image search   | T04,05,16; fallback bắt buộc   |
| G5        | trang admin, thống kê, responsive, hardening            | T09,11,12,15                   |
| G6        | deploy Pages/Render/DB/R2, tài liệu, kiểm thử E2E, demo | T13,14; URL và bằng chứng thực |

Kịch bản demo: 3 tài khoản (A mất tai nghe, B nhặt, C yêu cầu cạnh tranh) + admin. A đăng LOST có ảnh, B đăng FOUND ảnh khác góc; admin duyệt cả hai; A tìm được gợi ý, gửi bằng chứng, C gửi claim; B chat với A rồi accept A (C CANCELLED); A xác nhận, còn RESERVED; B xác nhận, hai tin RESOLVED, claim COMPLETED; thống kê và audit cập nhật. Demo thêm một tin sai bị từ chối, một lần AI lỗi fallback, một thao tác trái quyền 404. Dùng dữ liệu giả, không dùng ảnh giấy tờ thật. Không hardcode thứ hạng demo; nếu model không ghép đúng, trình bày kết quả và dùng tìm kiếm thủ công.

**Bàn giao bắt buộc:** Git repo; README cài đặt/URL; `.env.example`; OpenAPI; ERD/migration; ảnh chụp giao diện thật sau triển khai; seed; model audit (hash/license/runtime/dimension); test report có commit; report hiệu năng và AI; video/demo script nếu cần. Không nhúng secret hay dữ liệu thật. `docs/verification.md` liệt kê FR/NFR, test ID, trạng thái NOT_RUN/PASS/FAIL, bằng chứng đường dẫn, commit, môi trường, ngày. P0 hoàn thành khi tất cả luồng bắt buộc hoạt động và mọi test P0 đã chạy đạt, ngoại trừ chỉ tiêu chất lượng AI chưa đạt phải công bố và áp dụng fallback; không tuyên bố đạt ngưỡng nếu không đạt. P1 tách riêng, không ngăn nộp bài.

## 13. Nguồn kỹ thuật và các điểm cần xác minh khi triển khai

- Google AI Edge — Image Embedder: https://developers.google.com/edge/mediapipe/solutions/vision/image_embedder
- API JavaScript: https://developers.google.com/edge/api/mediapipe/js/tasks-vision.imageembedder
- Kho mô hình: https://huggingface.co/litert-community/MediaPipe-ImageEmbedder-MobileNet-V3-Small/tree/main
- Ví dụ Google: https://github.com/google-ai-edge/mediapipe-samples-web/blob/main/src/tasks/image-embedder.ts
- pgvector: https://github.com/pgvector/pgvector
- Cloudflare Pages giới hạn file 25 MiB: https://developers.cloudflare.com/pages/platform/limits/
- Render free (idle 15 phút, ổ đĩa tạm): https://render.com/docs/free
- R2 S3 API: https://developers.cloudflare.com/r2/api/s3/
- OWASP API Security: https://owasp.org/API-Security/

Đã đối chiếu tài liệu công bố về mô hình, kích thước tệp, API MediaPipe và giới hạn Cloudflare/Render. Chưa tải và chạy model, chưa kiểm tra toàn bộ giấy phép, chưa đo RAM/latency, chưa xác minh cấu hình tài khoản cloud cụ thể. Không đảm bảo miễn phí vĩnh viễn hoặc không cần thẻ thanh toán. Các ngưỡng xếp hạng, quota, retention và mốc hiệu năng là lựa chọn thiết kế đề xuất; cần ghi quyết định thay đổi và kiểm thử thực tế.
