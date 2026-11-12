# Nâng cấp giao diện khách và tài khoản sau tái cấu trúc

## Phạm vi và mốc mã nguồn

Bản cập nhật được tích hợp lại trên `findback-main(1).zip`, commit `054dcfad90e71e9ed2010b100314eb20339a7f2e`, bao gồm Supabase, cập nhật cấu trúc dữ liệu v3 và tối ưu truy vấn của nhóm. Không đổi phiên bản package, mô hình AI, nghiệp vụ tìm đồ, tin đăng, bản đồ, Messenger, bàn giao hay các chức năng quản trị. Nếu mã nguồn trên máy đã được sửa thêm, chạy `git apply --check` trước khi áp dụng. Không xóa thư mục cũ.

## Áp dụng trên Windows

1. Dừng máy chủ, sao lưu `.env` và `.local/` (hoặc thư mục `DATA_DIR` thật) ra ngoài dự án, lưu thay đổi đang làm vào Git.
2. Tải `FindBack_Account_Upgrade_054dcfa.patch` vào Downloads. Tại thư mục gốc dự án chạy:

```powershell
 git apply --check "$HOME\Downloads\FindBack_Account_Upgrade_054dcfa.patch"
```

3. Nếu bước trên không lỗi, chạy:

```powershell
 git apply "$HOME\Downloads\FindBack_Account_Upgrade_054dcfa.patch"
 npm ci
 npm run format
 npm run db:migrate
 # Chỉ chạy seed:accounts nếu đang dùng cơ sở dữ liệu phát triển riêng.
 npm run seed:accounts
 npm start
```

Nếu `git apply --check` lỗi, không ép cập nhật. Kiểm tra các chỉnh sửa hiện tại hoặc gửi lại ZIP mới nhất để tích hợp. Không cần tải lại mô hình nếu máy đã có tệp. ZIP Git mới không chứa tệp TFLite do .gitignore; bản cập nhật không đụng vào tệp mô hình cục bộ. Không cần chạy `seed:demo`.

## Giao diện và nghiệp vụ

- Trang chủ khách: giới thiệu và hình SVG tự vẽ, không có công cụ tìm kiếm/đăng tin trong phần giới thiệu; thanh điều hướng chỉ có Khám phá, Bản đồ và nút Đăng nhập. Tin mới vẫn lấy từ API thật. Không có số liệu quảng cáo giả.
- Đăng nhập/đăng ký: bố cục hai cột, tab chuyển trang, mật khẩu có nút hiện/ẩn, giao diện thích ứng với màn hình nhỏ. Không có nút Google/Facebook ở màn hình đăng nhập. Tài khoản mới không phải xác thực hai bước khi đăng nhập. Để không hạ thấp bảo mật, tài khoản đã bật xác thực hai bước trước đó vẫn cần mã, chỉ hiện trường nhập khi máy chủ yêu cầu. Có thể tắt hợp lệ tại `/account`; không có nút bật mới trong giao diện. API xác thực hai bước cũ được giữ nguyên.
- Ghi nhớ đăng nhập dùng cookie HttpOnly lâu tối đa 7 ngày mỗi lần cấp/làm mới. Khi bỏ chọn, cookie là cookie phiên (hành vi khôi phục phiên phụ thuộc trình duyệt). Không lưu mật khẩu ở localStorage; trường mật khẩu hỗ trợ trình quản lý mật khẩu của trình duyệt.
- Đăng ký: xác nhận mật khẩu, tên người dùng duy nhất (3–30 ký tự không dấu, chữ/số/gạch dưới, không phân biệt hoa thường), mã 6 chữ số ngẫu nhiên có thể bắt đầu bằng 0, hết hạn 10 phút, 5 lần nhập sai mỗi mã, gửi lại sau 60 giây, giới hạn gửi theo email và IP. Mã mới vô hiệu mã cũ; mã được bảo vệ bằng HMAC, mật khẩu được băm scrypt. Không có tài khoản hoạt động trong bảng users trước khi xác thực. Sau thành công chuyển về đăng nhập.
- Quên mật khẩu: email chứa liên kết bí mật dùng một lần, hết hạn 30 phút. Sau đặt lại mật khẩu, thu hồi tất cả phiên cũ. Không thông báo email có tồn tại hay không. Tiếp tục dùng hàng đợi email cũ (máy chủ đang chạy để xử lý hàng đợi).
- Tài khoản cũ giữ nguyên trạng thái, mật khẩu và dữ liệu. Tên người dùng của tài khoản mới được lưu và hiển thị trong hồ sơ. Không bắt tài khoản cũ đăng ký lại; tài khoản cũ chưa xác thực email vẫn được giữ như trước. Không cho tạo tài khoản mới qua API Google để tránh bỏ qua quy trình xác thực đăng ký. API đăng nhập Google liên kết cũ vẫn được giữ cho tương thích; giao diện hiện chỉ dùng email/mật khẩu.
- Bổ sung ba bảng qua migration 004_email_registration, chạy sau các migration v3 hiện có; bổ sung migration tương ứng cho Supabase CLI và bảo vệ ba bảng riêng tư bằng RLS (phân quyền theo hàng dữ liệu) trên PostgreSQL. Không sửa bảng cũ. Không có thay đổi khóa mô hình hoặc dữ liệu tin đăng.

## Cấu hình gửi mail

Nếu đã có cấu hình email thì giữ nguyên. Nếu chưa, tạo `.env` tại thư mục gốc và thêm (dùng giá trị thật của bạn):

```dotenv
FRONTEND_ORIGIN=http://localhost:3000
GMAIL_USER=your-sender@gmail.com
GMAIL_APP_PASSWORD=your-app-password
```

Tài khoản gửi Gmail cần bật xác thực hai bước để tạo mật khẩu ứng dụng tại https://myaccount.google.com/apppasswords. Đây là bảo mật của tài khoản Gmail gửi thư, không phải xác thực hai bước của người dùng FindBack. Không commit `.env`. Nếu tài khoản không hỗ trợ mật khẩu ứng dụng hoặc khi triển khai Render không cho SMTP, dùng dịch vụ Resend đã có:

```dotenv
RESEND_API_KEY=your-api-key
EMAIL_FROM=FindBack <notify@your-verified-domain.com>
```

Nếu có cả hai cấu hình, Resend được ưu tiên. Đăng ký gửi mã trực tiếp và sẽ báo lỗi nếu gửi không được; không in mã vào terminal hay trả mã trong API. Việc gửi trực tiếp nằm trong giao dịch hiện tại của dự án, có thể làm chậm các yêu cầu khác trong lúc chờ nhà cung cấp; nên chuyển sang hàng đợi riêng khi cần mở rộng lưu lượng. Luồng quên mật khẩu tiếp tục dùng hàng đợi hiện có; có thể chạy `npm run jobs:once` để thử xử lý ngay. Khi chạy cloud, đặt FRONTEND_ORIGIN thành đúng URL HTTPS công khai. Khi cấu hình gửi email thất bại, đăng ký thật không kích hoạt được tài khoản; không có mã xác thực mặc định.

## Tài khoản thử nghiệm (chỉ local)

`npm run seed:accounts` tạo hoặc giữ tài khoản đang có, không ghi đè mật khẩu và không tạo tin mẫu. Mặc định, nếu chưa tồn tại và chưa tùy chỉnh ADMIN_EMAIL/ADMIN_PASSWORD:

| Email               | Vai trò       | Mật khẩu ban đầu |
| ------------------- | ------------- | ---------------- |
| admin@findback.test | Quản trị viên | FindBack123!     |
| an@findback.test    | Thành viên    | FindBack123!     |
| binh@findback.test  | Thành viên    | FindBack123!     |
| chi@findback.test   | Thành viên    | FindBack123!     |

Tài khoản mẫu được tạo sẵn ở trạng thái hoạt động bằng công cụ quản trị cục bộ, không gửi email. Không dùng chúng trên môi trường công khai. Nếu đã tồn tại thì đăng nhập bằng mật khẩu hiện tại. Tên miền `.test` không gửi mail thật. `seed:accounts` bị chặn khi NODE_ENV=production.

## Nghiệm thu

- Cú pháp JavaScript: đạt.
- Kiểm thử tích hợp: 12/13 đạt trên Node.js 22.16.0, SQLite, bộ xử lý ảnh ImageMagick có sẵn. Bài V2-01 không đạt do thiếu gói Leaflet cục bộ, môi trường không phân giải được npm Registry.
- Kiểm thử OTP dùng bộ gửi thư kiểm thử được tiêm riêng qua entrypoint trong tests/fixtures, không có chế độ bỏ xác thực trong máy chủ thật. Kiểm tra mã sai/hết hạn, số lần nhập, gửi lại, trùng dữ liệu, lỗi gửi email, không đăng nhập trước kích hoạt, tái sử dụng mã, cookie ghi nhớ và làm mới phiên.
- Kiểm tra đóng gói và tài nguyên: 64 tài nguyên tĩnh, 12 đường dẫn trang đạt. Supabase SDK chỉ tải nếu cấu hình Supabase thực sự cần nó. Chưa gửi Gmail/Resend thật, chưa kiểm tra PostgreSQL/Cloudflare/Render trực tuyến, chưa kiểm thử giao diện đầu-cuối bằng Chromium vì môi trường chặn localhost. Chưa chạy suy luận AI thật. Chưa chạy Prettier đầy đủ vì thiếu gói npm, chạy npm run format ở máy phát triển.

Không chạy seed:accounts trên cơ sở dữ liệu dùng chung hoặc công khai. Nếu dùng DATABASE_URL của Supabase thật, hãy sao lưu cơ sở dữ liệu trên Supabase và kiểm tra quyền của tài khoản kết nối trước khi migrate; sao lưu .local không bao gồm dữ liệu PostgreSQL. Có thể dùng npm run db:migrate với kết nối backend có quyền sở hữu bảng/bypass RLS, hoặc áp dụng migration Supabase bằng quy trình CLI của nhóm. Không cần chạy cả hai vì cùng ghi nhận phiên bản migration.
