# Phát hành lên các store

Trước khi phát hành: deploy server có **HTTPS** (xem [DEPLOY.md](DEPLOY.md)) và build app với
`--dart-define=API_URL=https://<domain>`. Tăng `version:` trong `app/pubspec.yaml` (vd `1.0.4+5`) mỗi lần phát hành, cùng `server/package.json`, `web/package.json` và `versionCode`/`versionName` của Wear OS.

Các store đều yêu cầu **Chính sách quyền riêng tư**. Nội dung chính nên nêu: tài khoản Google là tuỳ chọn; mã thiết bị ẩn danh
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
3. Khai báo *Data safety*: Location (approximate + precise, không chia sẻ, không bắt buộc tài khoản), Photos; từ 1.0.35
   (đăng nhập Google ngay trong app) thêm *Personal info* và mục tạo / xoá tài khoản – xem
   `docs/wiki/quyen-rieng-tu-va-google-play.md`.
4. Application ID mặc định `vn.trackerrt.trackerrt` – đổi trong `app/android/app/build.gradle.kts` trước lần phát hành đầu.
5. Đăng nhập Google trong app: SHA-1 của *App signing key* (Play Console → *App integrity → App signing*) phải có OAuth
   client loại Android trong Google Cloud – xem `docs/DEPLOY.md`. Thiếu thì bản cài từ Play mở trang đăng nhập web.

### Wear OS

1. `cd wear && ./gradlew :app:bundleRelease -PapiUrl=https://<domain>`.
2. Cùng ứng dụng trên Play Console → *Release → Advanced settings → Form factors → Wear OS* → thêm track Wear OS và tải AAB.
3. Ảnh chụp màn hình đồng hồ tròn 384×384, đánh dấu ứng dụng **standalone** (đã khai báo trong manifest).

## Website

Deploy server Docker là website và app web (`/app/`) cùng lên. Mỗi lần deploy, người dùng đang mở web sẽ thấy nút
*Tải lại* để nhận bản mới; app web Flutter không dùng service worker nên luôn tải bản mới nhất.

## Quy trình phát hành

```bash
git tag vX.Y.Z && git push origin vX.Y.Z
bash scripts/release-local.sh vX.Y.Z
```

Script build trên máy APK Android (universal) + APK Wear OS, ký bằng cùng khoá debug với mọi APK trước đây (cờ Gradle
`-Psideload=true`, nên điện thoại cập nhật đè được), tải lên GitLab (generic packages) cùng `SHA256SUMS.txt`, tạo GitLab
Release và GitHub Release (caodungVNA/HLSG). Gắn tag **không** chạy pipeline (tiết kiệm phút CI; đường cũ vẫn còn: chạy tay
một pipeline trên tag). Bản cho Google Play (AAB, ký bằng upload key) build riêng như trên.

GitHub công khai release ở bước cuối; bước này từng hỏng do mất kết nối (1.0.37) và HTTP 500 (1.0.38), nên script thử lại tối đa 4 lần và
thoát với mã khác 0 nếu vẫn hỏng. Sau khi chạy, kiểm tra mã thoát và trang release của GitHub.

**Khi GitLab CI không chạy được** (hết phút CI miễn phí, hoặc tài khoản chưa xác minh để dùng runner chung): build trên máy với
`--dart-define=API_URL=https://incident404.com` (Android, Wear OS), tạo `SHA256SUMS.txt` rồi tạo Release bằng `glab release create vX.Y.Z <file…>`.
