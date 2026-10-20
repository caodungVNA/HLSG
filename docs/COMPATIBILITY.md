# TrackerRT – chọn đúng file cho thiết bị / Which file for which device

Khu vực phục vụ / Service area: **TP. Hồ Chí Minh** (sau sáp nhập 2025: gồm Bình Dương, Bà Rịa – Vũng Tàu, Côn Đảo).
Không cần tài khoản để dùng bản đồ, chỉ đường và báo cáo. Moderator đăng nhập bằng tài khoản + mật khẩu + mã 2FA.

| Hệ điều hành / OS | File | Yêu cầu tối thiểu / Minimum | CPU | Ghi chú / Notes |
|---|---|---|---|---|
| **Android** (điện thoại, máy tính bảng) | `TrackerRT-android-universal.apk` | Android 7.0 (API 24) | Mọi CPU (ARM 32/64-bit, x86-64) | Một file cho mọi máy; cài trực tiếp (cho phép *Cài ứng dụng không rõ nguồn gốc*) |
| **Wear OS** (đồng hồ) | `TrackerRT-wearos.apk` | Wear OS 3 (API 30) | ARM / x86 | Chạy độc lập, không cần điện thoại; mặt tròn và vuông; cài qua `adb install` (gỡ bản cũ trước nếu báo xung đột chữ ký) |
| Trình duyệt | `trackerrt-web.zip` / `trackerrt-flutter-web.zip` | Chrome / Edge / Safari / Firefox 2 năm gần nhất | — | Bản web do server phục vụ sẵn tại `/` và `/app/` |
| Server | `ghcr.io/caodungVNA/trackerrt` (Docker) | Linux x86-64, Node 24 trong image | x86-64 | Xem docs/DEPLOY.md (MongoDB MatBao / SQLite) |

**Kiểm tra file tải về / Verify downloads:** `SHA256SUMS.txt` chứa mã băm SHA-256 của mọi file.

Server mặc định cho các bản build: `https://trackerrt.n1.tinhgon.xyz` (đổi được trong *Cài đặt → Máy chủ*).
