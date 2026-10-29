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
App Android không gọi Google Sign-In trong app (tab Hồ sơ mở web với mã liên kết một lần), nên mục *Data safety* của app không đổi.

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
