# Phát hành lên các store

Trước khi phát hành: deploy server có **HTTPS** (xem [DEPLOY.md](DEPLOY.md)) và build app với
`--dart-define=API_URL=https://<domain>`. Tăng `version:` trong `app/pubspec.yaml` (vd `1.0.4+5`) mỗi lần phát hành, cùng `server/package.json`, `web/package.json`, `msix_version` và `versionCode`/`versionName` của Wear OS.

Các store đều yêu cầu **Chính sách quyền riêng tư**. Nội dung chính nên nêu: không cần tài khoản; mã thiết bị ẩn danh
ngẫu nhiên; vị trí chỉ dùng để dẫn đường/thống kê giao thông và **không lưu lịch sử vị trí** (chỉ giữ trong bộ nhớ ~2 phút);
ảnh báo cáo được **xoá EXIF/GPS** trước khi lưu và được gửi tới dịch vụ AI để xác minh.

## Google Play

### Ký ứng dụng

```bash
keytool -genkey -v -keystore upload-keystore.jks -keyalg RSA -keysize 2048 -validity 10000 -alias upload
```

Tạo `app/android/key.properties` (và `wear/key.properties` cho đồng hồ) – **không commit** (đã có trong `.gitignore`):

```properties
storePassword=...
keyPassword=...
keyAlias=upload
storeFile=/đường/dẫn/upload-keystore.jks
```

Trên CI: lưu keystore dạng base64 vào secret `ANDROID_KEYSTORE_BASE64` cùng `ANDROID_KEYSTORE_PASSWORD`,
`ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`.

### Điện thoại / máy tính bảng

1. `flutter build appbundle --release --dart-define=API_URL=https://<domain>` → `app-release.aab`.
2. Play Console → *Create app* → tải AAB lên *Internal testing* → *Production*.
3. Khai báo *Data safety*: Location (approximate + precise, không chia sẻ, không bắt buộc tài khoản), Photos.
4. Application ID mặc định `vn.trackerrt.trackerrt` – đổi trong `app/android/app/build.gradle.kts` trước lần phát hành đầu.

### Wear OS

1. `cd wear && ./gradlew :app:bundleRelease -PapiUrl=https://<domain>`.
2. Cùng ứng dụng trên Play Console → *Release → Advanced settings → Form factors → Wear OS* → thêm track Wear OS và tải AAB.
3. Ảnh chụp màn hình đồng hồ tròn 384×384, đánh dấu ứng dụng **standalone** (đã khai báo trong manifest).

## Microsoft Store (Windows)

1. Partner Center → *Reserve app name*. Lấy *Package/Identity/Name* và *Publisher* điền vào `msix_config` trong
   `app/pubspec.yaml` (`identity_name`, `publisher`, thêm `store: true`).
2. `flutter build windows --release --dart-define=API_URL=https://<domain> && dart run msix:create`
3. Tải file `.msix` lên Partner Center. (Phát hành ngoài store: ký `.msix` bằng chứng chỉ code-signing.)

## Website

Deploy server Docker là website và app web (`/app/`) cùng lên. Mỗi lần deploy, người dùng đang mở web sẽ thấy nút
*Tải lại* để nhận bản mới; app web Flutter không dùng service worker nên luôn tải bản mới nhất.

## Quy trình phát hành tự động

```bash
git tag v1.0.4 && git push --tags
```

GitHub Actions build toàn bộ (APK/AAB, Wear OS, MSIX, web), đẩy Docker image lên GHCR
và tạo GitHub Release đính kèm file. Push thường lên `main` **không** chạy các bản build nặng này (tiết kiệm phút:
Windows tính ×2). Store vẫn cần tải lên thủ công lần đầu (hoặc dùng fastlane cho các lần sau).

**Khi GitHub Actions không chạy được** (hết phút / lỗi thanh toán: *"The job was not started because recent account
payments have failed or your spending limit needs to be increased"*): build trên máy với
`--dart-define=API_URL=https://trackerrt.n2.tinhgon.xyz` (Android, Wear OS; Windows cần bật *Developer Mode*), tạo `SHA256SUMS.txt` rồi tạo Release thủ công trên GitHub.
