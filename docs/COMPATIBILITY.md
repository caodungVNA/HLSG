# TrackerRT – chọn đúng file cho thiết bị / Which file for which device

Khu vực phục vụ / Service area: **TP. Hồ Chí Minh** (sau sáp nhập 2025: gồm Bình Dương, Bà Rịa – Vũng Tàu, Côn Đảo).
Không cần tài khoản để dùng bản đồ, chỉ đường và báo cáo. Moderator đăng nhập bằng tài khoản + mật khẩu + mã 2FA.

| Hệ điều hành / OS | File | Yêu cầu tối thiểu / Minimum | CPU | Ghi chú / Notes |
|---|---|---|---|---|
| Android điện thoại, máy tính bảng | `TrackerRT-android-arm64-v8a.apk` | Android 7.0 (API 24) | ARM 64-bit | **Chọn file này** cho hầu hết máy từ 2017 trở lại đây |
| Android máy cũ 32-bit | `TrackerRT-android-armeabi-v7a.apk` | Android 7.0 (API 24) | ARM 32-bit | Máy giá rẻ / đời cũ |
| Android emulator, Chromebook x86 | `TrackerRT-android-x86_64.apk` | Android 7.0 (API 24) | x86-64 | Android Studio emulator |
| Android (không rõ CPU) | `TrackerRT-android-universal.apk` | Android 7.0 (API 24) | Tất cả | Lớn hơn nhưng chạy mọi máy |
| Google Play | `TrackerRT-android-playstore.aab` | Android 7.0 (API 24), target API 36 | Tất cả | Tải lên Play Console, không cài trực tiếp |
| **Wear OS** (đồng hồ) | `TrackerRT-wearos.apk` | Wear OS 3 (API 30) | ARM / x86 | Chạy độc lập, không cần điện thoại; mặt tròn và vuông; cài qua `adb install` (gỡ bản cũ trước nếu báo xung đột chữ ký) |
| Wear OS – Google Play | `TrackerRT-wearos-playstore.aab` | Wear OS 3 (API 30) | Tất cả | Track Wear OS trên Play Console |
| iPhone / **iPadOS** | `TrackerRT-ios-ipados-unsigned.ipa` | iOS / iPadOS 15.0 | ARM64 | **Chưa ký**: cần ký bằng tài khoản Apple Developer (Xcode / AltStore) hoặc phát hành qua TestFlight / App Store |
| macOS | `TrackerRT-macos-universal.dmg` | macOS 12 Monterey | Apple Silicon + Intel | Chưa notarize: lần đầu mở bằng chuột phải → Open |
| Windows 10 / 11 | `TrackerRT-windows-x64.msix` | Windows 10 1809+ / Windows 11 | x64 (chạy được trên ARM64 qua giả lập) | Gói cài đặt; bản test cần tin cậy chứng chỉ, bản Store thì không |
| Windows (không cài đặt) | `TrackerRT-windows-x64-portable.zip` | Windows 10 / 11 | x64 | Giải nén và chạy `trackerrt.exe` |
| Ubuntu / Debian | `TrackerRT-linux-amd64.deb` | Ubuntu 22.04+ / Debian 12+ (glibc ≥ 2.35, GTK 3) | x86-64 | `sudo apt install ./TrackerRT-linux-amd64.deb` |
| Linux khác | `TrackerRT-linux-x64.tar.gz` | glibc ≥ 2.35, GTK 3 | x86-64 | Giải nén, chạy `./trackerrt`; vị trí GPS cần GeoClue |
| Trình duyệt | `trackerrt-web.zip` / `trackerrt-flutter-web.zip` | Chrome / Edge / Safari / Firefox 2 năm gần nhất | — | Bản web do server phục vụ sẵn tại `/` và `/app/` |
| Server | `ghcr.io/caodungGDSC/trackerrt` (Docker) | Linux x86-64, Node 24 trong image | x86-64 | Xem docs/DEPLOY.md (MongoDB MatBao / SQLite) |

**Kiểm tra file tải về / Verify downloads:** `SHA256SUMS.txt` chứa mã băm SHA-256 của mọi file.

Server mặc định cho các bản build: `https://trackerrt.n2.tinhgon.xyz` (đổi được trong *Cài đặt → Máy chủ*).
