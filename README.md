# FindBack 2.0

**Cấu trúc đã tái tổ chức:** [docs/architecture.md](docs/architecture.md). **Đối chiếu bản Git trước và sau:** [docs/refactoring/verification.md](docs/refactoring/verification.md).

**Hướng dẫn nâng cấp, cấu hình và kiểm thử:** [docs/V2.md](docs/V2.md). Nội dung dưới là hướng dẫn nền tảng v1 còn áp dụng; xem V2.md để biết các thay đổi.

# FindBack — Hệ thống tìm kiếm và hoàn trả đồ thất lạc

Ứng dụng Web tiếng Việt, giao diện nền sáng, có đăng ký/đăng nhập, phân quyền, tin mất/nhặt, kiểm duyệt, gợi ý ảnh và thông tin, tìm bằng ảnh, yêu cầu nhận đồ, trao đổi riêng, bàn giao hai phía, thông báo, báo cáo vi phạm, tranh chấp, trang quản trị và nhật ký. Ảnh mẫu là hình minh họa tự tạo. Không phải cổng chính thức của trường.

## 1. Chạy nhanh trên Windows 11

Cài Node.js **22 LTS, từ 22.13 trở lên** (đã kiểm tra 22.16.0): https://nodejs.org/. Không cần Python, GPU, Docker hay PostgreSQL cho bản local. Giải nén ZIP và mở thư mục chứa `package.json` trong VS Code. PowerShell:

```powershell
node -v
npm ci
npm run seed:demo
npm start
```

Mở http://localhost:3000 (không dùng 127.0.0.1 nếu chưa đổi FRONTEND_ORIGIN). Có thể nhấp `start-windows.cmd` để tự cài nếu thiếu sharp, nạp dữ liệu mẫu và khởi động. Lần đầu npm install cần mạng, có thể mất thời gian. Kiểm tra `npm ls sharp @mediapipe/tasks-vision`. Nếu PowerShell chặn npm.ps1, thay `npm` bằng `npm.cmd`. Dừng bằng Ctrl+C.

Linux/WSL: cùng bốn lệnh trên. Nếu port bận, copy `.env.example` thành `.env`, sửa PORT và FRONTEND_ORIGIN cùng nhau. Cơ sở dữ liệu và ảnh nằm trong `.local/`, không mất khi tắt server. Xóa `.local/` khi server đã dừng nếu muốn xóa **toàn bộ dữ liệu** và tạo lại demo. Không xóa khi có dữ liệu cần giữ.

## 2. Đặt mô hình AI (duy nhất một tệp)

Tải mô hình Google MediaPipe đã huấn luyện sẵn:
https://storage.googleapis.com/mediapipe-models/image_embedder/mobilenet_v3_small/float32/1/mobilenet_v3_small.tflite

Đặt đúng đường dẫn `frontend/public/models/mobilenet_v3_small.tflite`. FP32 khoảng 4,12 MB, đầu ra 1024 chiều. Không cần huấn luyện hoặc lượng tử hóa. Đây là mô hình trích xuất đặc trưng, không phải classifier MobileNet bất kỳ. Đối chiếu https://developers.google.com/edge/mediapipe/solutions/vision/image_embedder và https://huggingface.co/litert-community/MediaPipe-ImageEmbedder-MobileNet-V3-Small.

Tệp mô hình đã có sẵn trong bản ZIP Git được sử dụng để tái cấu trúc; chỉ tải lại nếu bị thiếu. PowerShell (tùy chọn):

```powershell
Invoke-WebRequest -Uri "https://storage.googleapis.com/mediapipe-models/image_embedder/mobilenet_v3_small/float32/1/mobilenet_v3_small.tflite" -OutFile "frontend/public/models/mobilenet_v3_small.tflite"
npm run model:audit
```

Mở http://localhost:3000/ai-check.html, chọn hai ảnh, bấm **Chạy kiểm tra**. Kết quả PASS_REAL_INFERENCE chỉ khi MediaPipe thực sự trả hai vector hợp lệ. Trang này báo kích thước, chuẩn L2, thời gian suy luận lạnh/ấm và độ tương đồng. Nếu báo lỗi, kiểm tra đường dẫn, kích thước, phiên bản runtime, console trình duyệt. Không có mô hình thì chức năng tìm thủ công vẫn chạy.

**Dữ liệu mẫu không có vector AI giả.** Đăng nhập từng chủ tin, vào Tin của tôi → chi tiết tin → Bổ sung đặc trưng AI. Làm cho ít nhất hai tin đối ứng rồi thử gợi ý. Khi đăng tin mới, đánh dấu trích xuất AI; nếu lỗi vẫn đăng được. Mặc định thông báo AI tự động tắt do chưa có đánh giá chất lượng, tìm thủ công và gợi ý vẫn hoạt động. Điểm xếp hạng không phải xác suất sở hữu.

## 3. Tài khoản minh họa

| Email               | Vai trò             | Mật khẩu     |
| ------------------- | ------------------- | ------------ |
| an@findback.test    | Người mất           | FindBack123! |
| binh@findback.test  | Người nhặt          | FindBack123! |
| chi@findback.test   | Người tham gia khác | FindBack123! |
| admin@findback.test | Quản trị            | FindBack123! |

Chỉ dùng local; không nạp tài khoản mẫu lên public. Seed không tạo trùng nếu chạy lại, không reset các trạng thái đã thay đổi. Tạo tài khoản mới từ trang Đăng ký.

## 4. Kịch bản trình diễn

1. Đăng nhập admin, vào Quản trị → Kiểm duyệt, duyệt ví nhặt được đang chờ.
2. Đăng nhập An trong cửa sổ riêng, Tin của tôi → Tai nghe không dây → Gợi ý đối ứng. Không có AI vẫn có nhóm gợi ý thông tin.
3. Nếu có model, bổ sung vector cho tin của An và Bình, thử tìm ảnh. Có thể dùng ảnh thật của đồ vật khác góc thay ảnh minh họa, không dùng ảnh giấy tờ thật.
4. An mở tin hộp tai nghe của Bình, chọn liên kết tin mất và nhập dấu hiệu riêng (ít nhất 10 ký tự), gửi yêu cầu. Chi có thể gửi yêu cầu cạnh tranh.
5. Bình xem Yêu cầu đến, trò chuyện với An, chấp nhận yêu cầu của An. Các yêu cầu cạnh tranh bị hủy; tin chuyển Đang bàn giao.
6. An xác nhận nhận đồ, Bình xác nhận giao đồ. Chỉ sau hai xác nhận yêu cầu mới Hoàn tất và tin chuyển Đã tìm lại. Tải lại trang nếu trạng thái phía đối tác chưa cập nhật.
7. Thử một giao dịch khác với đề nghị hủy hoặc tranh chấp, đăng nhập admin để xử lý và xem thống kê/nhật ký.

Nên dùng cửa sổ thường và cửa sổ ẩn danh hoặc hồ sơ Chrome khác nhau, không dùng nhiều tab với cùng phiên refresh cookie để giả lập nhiều người.

## 5. Kiểm thử và xây dựng

```powershell
npm run check
npm test
npm run build
```

`npm test` tự tạo cơ sở dữ liệu tạm, chạy máy chủ cổng 3199 và xóa dữ liệu sau kiểm thử. Cần cài sharp bằng npm để kiểm thử upload. Trong môi trường Linux tạo mã đã dùng `IMAGE_MAGICK=1 npm test` để kiểm tra giải mã ảnh bằng ImageMagick thay thế; không bật cờ này khi triển khai công khai. `npm run build` sao chép giao diện và tài nguyên vào `dist/`; không cần Vite. Bản Git hiện tại đã có `package-lock.json`; dùng `npm ci` để cài đúng phiên bản. Chạy thêm `npm run check:layout` sau `npm run build` để kiểm tra tài nguyên tĩnh và các đường dẫn trang. Hai bộ kiểm thử HTTP dùng cổng 3199 và 3200.

## 6. Triển khai cloud (cấu hình đã chuẩn bị, chưa kiểm chứng trực tuyến)

- Tạo PostgreSQL ở Neon hoặc dịch vụ tương đương. Lấy chuỗi DATABASE_URL. Adapter PostgreSQL dùng schema chung; vector lưu JSON và so sánh trên Node, không cần extension pgvector.
- Tạo bucket R2 riêng tư, key chỉ được phép đọc/ghi/xóa bucket đó. Lấy endpoint S3, tên bucket và khóa. Không đưa khóa vào client hoặc Git.
- Push mã lên GitHub sau npm install (commit lockfile). Tạo Render Web Service từ repo: Build `npm install`, Start `npm start`, health `/api/v1/health`, Node 22.16.0. Có `render.yaml` nếu dùng Blueprint. Cấu hình `NODE_ENV=production`, `DATABASE_URL`, `STORAGE_DRIVER=r2`, `R2_ENDPOINT`, `R2_BUCKET`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `JWT_SECRET` (>=32 ký tự ngẫu nhiên), `PROXY_SECRET` (bí mật riêng), `FRONTEND_ORIGIN=https://<ten-du-an>.pages.dev`. Không dùng ổ cục bộ Render cho dữ liệu production.
- Tạo quản trị viên trước khi public: từ máy cá nhân, dùng **tệp .env riêng** chứa biến cloud tương ứng và `ADMIN_EMAIL`, `ADMIN_PASSWORD` mạnh, chạy `npm run seed:admin`. Lệnh chỉ tạo quản trị, không tạo mẫu; nhớ phục hồi cấu hình local sau đó. Không để mật khẩu mặc định. Không cần mở port DB nếu dịch vụ cho phép kết nối qua TLS theo URL.
- Tạo Cloudflare Pages project kết nối repo, root là thư mục có package.json và `functions/`, build command `npm run build`, output directory `dist`, đặt Node 22. Cấu hình **biến môi trường server-side** `API_ORIGIN=https://<api>.onrender.com`, `PROXY_SECRET` giống Render. `functions/api/v1/[[path]].js` chuyển API cùng origin, giữ cookie và mã phản hồi. Không dùng Workers để chạy mô hình.
- Tệp model nằm trong `.gitignore`. Sau khi xác minh quyền phân phối, có thể commit riêng tệp đó (`git add -f frontend/public/models/mobilenet_v3_small.tflite`) hoặc đặt `FETCH_MODEL=1` trong build environment Pages để build tải từ nguồn chính thức. Không đưa secret vào bundle. Runtime MediaPipe được copy nếu có và từng tệp <=25 MiB; nếu không, dùng CDN pin phiên bản.
- Sau khi deploy, thử đăng ký, login, refresh, upload ảnh, duyệt, chat, xác nhận và `/ai-check.html` trực tiếp trên URL Pages. Kiểm tra deep link sau refresh, admin, quyền ảnh private và API direct bị chặn nếu thiếu proxy secret. Render free có thể ngủ khi không hoạt động; R2 có thể cần thiết lập thanh toán. Chưa có URL thật trong bản giao này.

## 7. Cấu trúc và giới hạn

```
frontend/public/   HTML, mô hình AI, PWA và tài nguyên công khai
frontend/src/      giao diện chia theo chức năng
backend/src/       định tuyến, nghiệp vụ, dữ liệu, dịch vụ tích hợp
shared/            cấu hình đường dẫn dùng chung
scripts/           xây dựng, kiểm tra, cập nhật dữ liệu, tạo dữ liệu mẫu
functions/         chuyển tiếp API Cloudflare Pages
seed/              ảnh minh họa cho dữ liệu mẫu
tests/integration/ kiểm thử tích hợp Node
docs/              đặc tả, kiến trúc và kết quả kiểm tra
```

Đọc `docs/decisions.md` và `docs/verification.md` để đối chiếu bản phân tích thiết kế: bản này dùng Node HTTP + JS SPA + SQLite local, không phải React/Express/pgvector như phương án ban đầu. Có adapter PostgreSQL/R2 chưa chạy thử. Chưa kiểm thử mô hình thật, UI end-to-end, triển khai cloud, hiệu năng và chất lượng AI. Không xem là đã nghiệm thu production. Messenger dùng SSE và truy vấn định kỳ, không phải WebSocket. Khôi phục mật khẩu và đánh giá uy tín đã có trong v2; xem V2.md về các giới hạn. Cần kiểm tra bảo mật và chính sách lưu giữ nếu đưa dữ liệu thật lên hệ thống.

## 8. Phát triển và định dạng mã nguồn

```powershell
npm run format
npm run format:check
npm run check
npm test
npm run build
npm run check:layout
```

Không chạy `seed:demo` khi đang dùng dữ liệu thật. Nếu thay thế bản v2 cũ bằng thư mục mới, dừng máy chủ cũ và sao lưu rồi sao chép `.env` và `.local/` (hoặc giữ nguyên đường dẫn `DATA_DIR` đã cấu hình). Không đưa các dữ liệu này lên Git. Mô hình mới nằm ở `frontend/public/models/`, URL công khai `/models/mobilenet_v3_small.tflite` không đổi.

## Nâng cấp giao diện khách và tài khoản

Xem [hướng dẫn tài khoản và email](docs/account-upgrade.md). Đăng ký mới yêu cầu email, tên người dùng, họ tên, mật khẩu và xác nhận mật khẩu; chỉ tạo tài khoản khi nhập đúng mã 6 chữ số. Để tạo riêng tài khoản thử nghiệm cục bộ, chạy `npm run seed:accounts` (không thêm tin mẫu, không đặt lại mật khẩu đã tồn tại).
