# TrackerRT – chọn đúng file cho thiết bị / Which file for which device

Khu vực phục vụ / Service area: **TP. Hồ Chí Minh** (sau sáp nhập 2025: gồm Bình Dương, Bà Rịa – Vũng Tàu, Côn Đảo).
Bản đồ, chỉ đường và báo cáo dùng ẩn danh theo mã thiết bị; đăng nhập Google để có hồ sơ và xếp hạng. Moderator đăng nhập bằng tài khoản + mật khẩu + mã 2FA.

| Hệ điều hành / OS | File | Yêu cầu tối thiểu / Minimum | CPU | Ghi chú / Notes |
|---|---|---|---|---|
| **Android** (điện thoại, máy tính bảng) | `TrackerRT-android-universal.apk` | Android 7.0 (API 24) | Mọi CPU (ARM 32/64-bit, x86-64) | Một file cho mọi máy; cài trực tiếp (cho phép *Cài ứng dụng không rõ nguồn gốc*) |
| **Wear OS** (đồng hồ) | `TrackerRT-wearos.apk` | Wear OS 3 (API 30) | ARM / x86 | Chạy độc lập, không cần điện thoại; mặt tròn và vuông; cài qua `adb install` (gỡ bản cũ trước nếu báo xung đột chữ ký) |
| **iPhone / iPad** | Không cần file: mở **incident404.com** trong Safari → nút *Chia sẻ* → **Thêm vào MH chính** | iOS 16.4+ (Safari) | — | Chạy toàn màn hình như app, có biểu tượng và màn hình chờ riêng, tự cập nhật. Không có file .ipa: phát hành iOS cần tài khoản Apple Developer (99 USD/năm) |
| Trình duyệt | Mở **incident404.com** | Chrome / Edge / Safari / Firefox 2 năm gần nhất | — | Website do server phục vụ; Chrome / Edge cho *Cài đặt* thành app |
| Server | `ghcr.io/caodungVNA/trackerrt` (Docker) | Linux x86-64, Node 24 trong image | x86-64 | Xem docs/DEPLOY.md (MongoDB MatBao / SQLite) |

**Kiểm tra file tải về / Verify downloads:** `SHA256SUMS.txt` chứa mã băm SHA-256 của mọi file.

Server mặc định cho các bản build: `https://incident404.com` (đổi được trong *Cài đặt → Máy chủ*).
