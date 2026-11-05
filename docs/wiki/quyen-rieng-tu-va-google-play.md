# Quyền riêng tư và Google Play

| Mục | Địa chỉ / file |
|---|---|
| Chính sách quyền riêng tư (VI + EN) | https://incident404.com/privacy |
| Xoá dữ liệu (VI + EN) | https://incident404.com/delete-data |
| Nội dung cửa hàng: ghi chú phát hành, mô tả ngắn / dài (VI + EN) | `docs/play-store/TrackerRT-<phiên bản>-GooglePlay.txt` |

## Xoá dữ liệu
Nút **Xoá dữ liệu của tôi** (Cài đặt trên app và web) gọi `DELETE /api/device/data`: xoá ngay báo cáo và ảnh, phiếu xác
nhận, góp ý, địa điểm gửi còn chờ duyệt, bản ghi thiết bị của mã thiết bị đó; app tạo mã thiết bị mới. Giữ lại: tốc độ trung bình theo đoạn đường
(không gắn với ai) và một dòng nhật ký quản trị. Thiết bị cũng được gỡ khỏi tài khoản bảng xếp hạng (nếu có).

## Tài khoản bảng xếp hạng (1.0.24, tuỳ chọn)
Đăng nhập Google **trên web** (`/xep-hang`): lưu mã định danh Google, tên + chữ cái đầu của họ (sửa được), ảnh đại diện,
điểm và số đóng góp. **Không lưu email.** Nút **Xoá tài khoản** xoá ngay các thông tin này; báo cáo vẫn ở lại, ẩn danh.
Từ **1.0.35** app Android đăng nhập Google **ngay trong app** (Credential Manager): Google trả cho app một ID token (có tên,
ảnh, email), app gửi nó cho máy chủ; máy chủ kiểm tra rồi lưu như trên, **không lưu email**. Tài khoản tạo được trong app
nên **xoá được trong app**: tab *Hồ sơ* → *Xoá tài khoản* (trên web: `/xep-hang/toi`); cách làm ghi ở `/delete-data`.
Wear OS và máy không có Google Play services vẫn đăng nhập trên web bằng mã liên kết một lần.

## Phiên bản trên Play
- App điện thoại và đồng hồ dùng chung một trang Play (`vn.trackerrt.trackerrt`).
- Mã phiên bản: điện thoại = số sau dấu `+` trong `app/pubspec.yaml`; đồng hồ = 1.000.000 + số đó (tự tính khi build).
- File .aab phải ký bằng **khoá phát hành** (upload key) – xem `docs/PUBLISHING.md`. Bản APK trên GitLab Releases ký bằng
  khoá debug, chỉ để cài thử.
- Bản phát hành bật R8 (tối ưu, thu gọn, làm rối mã) và làm rối mã Dart (`--obfuscate --split-debug-info`).

## Khai báo "An toàn dữ liệu"
Thu thập: vị trí chính xác (tuỳ chọn), ảnh (tuỳ chọn), mã thiết bị, nội dung do người dùng tạo, lịch sử tìm kiếm (xử lý
tạm thời), email nếu tự nhập vào góp ý. Không chia sẻ (các bên như Google Gemini, TomTom là nhà cung cấp dịch vụ). Mã
hoá khi truyền: có. Cho phép yêu cầu xoá: có – URL trang xoá dữ liệu ở trên.

Từ 1.0.35 (đăng nhập trong app) thêm:
- *Thông tin cá nhân* → **Tên**, **Mã người dùng** (mã tài khoản Google) và **Thông tin khác** (ảnh đại diện Google): thu thập,
  không chia sẻ, tuỳ chọn, mục đích *Chức năng ứng dụng* và *Quản lý tài khoản*. **Địa chỉ email**: thu thập, *xử lý tạm thời*
  (nằm trong ID token, máy chủ đọc để kiểm tra rồi bỏ, không lưu).
- Câu hỏi tạo tài khoản: **có** (đăng nhập bằng Google). URL xoá tài khoản: https://incident404.com/delete-data (mục "Xoá
  tài khoản đóng góp"); trong app: *Hồ sơ* → *Xoá tài khoản*.
