# Bảo mật / Security

TrackerRT có hai nhóm người dùng với mô hình bảo mật khác nhau:

- **Người dùng bản đồ**: dùng ẩn danh, đăng nhập Google tuỳ chọn (phiên HttpOnly) cho hồ sơ và xếp hạng. Mỗi thiết bị có một ID ngẫu nhiên. Mức tin cậy của thiết bị, giới hạn tần suất và AI
  kiểm duyệt cùng chặn spam. Thiết bị không có quyền gì ngoài gửi báo cáo, bình chọn và phản ánh.
- **Nhóm kiểm duyệt** (`/mod`, app mod): **1 owner + tối đa 4 moderator**, đăng nhập bằng mật khẩu + 2FA. Hệ thống **không dùng
  token** nào (không có API key, bearer token hay `MOD_TOKENS`).

## Đăng nhập

| Lớp | Cách làm |
|---|---|
| Mật khẩu | Băm bằng **scrypt** (N=2¹⁵, r=8, p=1, salt 16 byte). Mật khẩu mới phải dài ≥ 8 ký tự, có ≥ 2 loại ký tự (chữ, số, ký tự đặc biệt), không phải mật khẩu phổ biến và không chứa tên đăng nhập |
| 2FA | **TOTP** (RFC 6238), tuỳ chọn: tài khoản đã bật thì phải nhập mã khi đăng nhập; owner tắt được cho từng thành viên. Mỗi mã chỉ dùng được 1 lần (chặn replay) |
| Secret 2FA | Mã hoá **AES-256-GCM** bằng `SECRET_KEY` (hoặc `DATA_DIR/secret.key` tự sinh). Lộ bản dump database cũng không lấy được secret |
| Chống dò mật khẩu | Khoá tài khoản sau 5 lần sai; thời gian khoá tăng theo cấp số nhân (15 phút → tối đa 24 giờ). Giới hạn 20 lần thử / 15 phút / IP |
| Liệt kê tài khoản | Sai tên hay sai mật khẩu đều trả cùng một thông báo. Tên không tồn tại vẫn chạy scrypt trên một hash giả để thời gian phản hồi như nhau |
| Tài khoản đầu tiên | Owner được tạo từ `OWNER_USERNAME` + `OWNER_PASSWORD_HASH` (**chỉ là bản băm**, sinh bằng `npm run admin -- hash`), hoặc bằng mã thiết lập dùng 1 lần, hết hạn sau 60 phút, in ra log |
| Mật khẩu tạm | Moderator mới, hoặc người được owner đặt lại mật khẩu, phải đổi mật khẩu trước khi gọi được bất kỳ API nào |

## Phiên đăng nhập (session)

- ID phiên dài 256 bit, nằm trong cookie **HttpOnly + SameSite=Strict**. Qua HTTPS, cookie có thêm `__Host-` và **Secure**. JavaScript trên trang không đọc được cookie này.
- Database chỉ lưu **SHA-256 của ID phiên**, nên bản sao database không dùng lại được làm phiên.
- Phiên hết hạn sau 30 phút không hoạt động và tối đa 12 giờ (`SESSION_IDLE_MINUTES`, `SESSION_MAX_HOURS`).
- ID phiên được cấp mới mỗi khi đổi cấp quyền: sau mật khẩu, sau 2FA, sau khi đổi mật khẩu.
- Đổi mật khẩu sẽ đăng xuất mọi phiên khác. Owner khoá tài khoản, đặt lại 2FA hoặc đặt mật khẩu tạm thì người đó bị đăng xuất ngay. Socket realtime của mod được kiểm tra lại mỗi 60 giây.
- **CSRF**: mọi yêu cầu thay đổi dữ liệu phải có header `X-TRT-CSRF: 1` và `Origin` cùng domain. CORS mặc định tắt.

## Phân quyền

Owner luôn có mọi quyền. Moderator chỉ có những quyền owner bật cho họ:
`reports.review`, `reports.publish`, `reports.delete`, `feedback.manage`, `devices.manage`, `live.view`, `ai.view`, `audit.view`.
Riêng `team.manage` (quản lý nhóm) chỉ owner có, không cấp được cho moderator.

Quyền được kiểm tra **trên server ở từng API**; giao diện chỉ ẩn những gì người dùng không được làm. Không có API nào hạ quyền
hay khoá được tài khoản owner. Mọi hành động đăng nhập và quản trị đều được ghi vào nhật ký kèm IP.

## Dữ liệu và upload

- Mọi input đều qua schema `zod` dạng strict, nên trường lạ (ví dụ `role`) bị từ chối. Truy vấn MongoDB chỉ nhận chuỗi đã ép
  kiểu và id đúng định dạng, nên không bị NoSQL injection kiểu `{"$gt": ""}`.
- Ảnh báo cáo và avatar được nhận dạng theo nội dung (magic bytes), chỉ nhận JPEG/PNG/WebP. Ảnh JPEG bị xoá EXIF/GPS trước
  khi lưu. Ảnh được phục vụ với CSP `sandbox`.
- Avatar chỉ thành viên nhóm đã đăng nhập mới xem được. Mỗi ảnh tối đa 300 KB, cả nhóm tối đa 20 MB.
- Header bảo mật: CSP chặt (`frame-ancestors 'none'`), HSTS (khi chạy HTTPS), `X-Frame-Options: DENY`, `nosniff`,
  `Referrer-Policy`, không có `X-Powered-By`.

## Bí mật và cấu hình

- `.env`, `key.properties`, keystore và `DATA_DIR/secret.key` đều **không commit** (đã có trong `.gitignore`). Trên hosting,
  đặt bí mật bằng biến môi trường.
- Không bao giờ ghi mật khẩu dạng chữ vào file, README, issue hay log. Chỉ bản băm `scrypt$...` được phép nằm trong biến môi
  trường.
- Hãy sao lưu `SECRET_KEY`: mất key thì mọi thành viên phải đăng ký lại 2FA (`npm run admin -- reset-2fa <user>`).

## Khi nghi bị lộ

1. Owner: vào **Nhóm kiểm duyệt**, chọn **Đăng xuất mọi nơi** hoặc **Vô hiệu hoá** cho tài khoản bị nghi ngờ, rồi đặt mật khẩu tạm và đặt lại 2FA.
2. Owner tự đổi mật khẩu (thao tác này đăng xuất mọi phiên khác của owner).
3. Nếu `SECRET_KEY` bị lộ: tạo key mới, sau đó chạy `npm run admin -- reset-2fa <user>` cho từng người.
4. Xem **Nhật ký** (`auth.*`, `team.*`) để biết đã có những thao tác gì.

Báo lỗ hổng bảo mật: liên hệ riêng với owner của repo, không mở issue công khai.
