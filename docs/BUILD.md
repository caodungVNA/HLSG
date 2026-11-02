# Build & xuất file theo từng hệ điều hành

Yêu cầu chung: **Node.js 24**, **Flutter (stable, ≥ 3.27)**, **JDK 17** (Android/Wear OS). Kiểm tra môi trường: `flutter doctor`.

Địa chỉ server được nhúng vào bản build bằng `--dart-define=API_URL=https://map.example.com`
(người dùng vẫn đổi được trong *Cài đặt → Máy chủ*). Không truyền thì: Web dùng chính domain đang mở, Android emulator
dùng `http://10.0.2.2:8080`, còn lại `http://localhost:8080`.

> Thư mục nền tảng (`app/android`, `app/web`) đã được tạo sẵn và vá quyền (vị trí, camera, ảnh, mạng).
> Nếu bạn chạy lại `flutter create .`, hãy chạy tiếp `dart run tool/patch_platforms.dart` để vá lại.

## Android (điện thoại, máy tính bảng) – Android Studio

1. Cài **Android Studio** + plugin *Flutter* và *Dart*. SDK Manager: Android SDK Platform 36, Build-Tools, Command-line Tools.
2. *File → Open* → chọn thư mục **`TrackerRT/app`** (Android Studio nhận dạng project Flutter).
   Chỉ muốn mở phần native: mở **`TrackerRT/app/android`**.
3. Chạy: chọn thiết bị/emulator → ▶. Hoặc dòng lệnh:

```bash
cd app
flutter build apk --release --dart-define=API_URL=https://map.example.com        # build/app/outputs/flutter-apk/app-release.apk
flutter build appbundle --release --dart-define=API_URL=https://map.example.com  # build/app/outputs/bundle/release/app-release.aab (Google Play)
```

Ký bản phát hành: tạo keystore và file `app/android/key.properties` (xem [PUBLISHING.md](PUBLISHING.md#google-play)).

## Wear OS – Android Studio

1. *File → Open* → **`TrackerRT/wear`** (project Gradle độc lập, Kotlin + Compose for Wear OS).
2. *Device Manager* → tạo **Wear OS Large Round** emulator → ▶.
3. Dòng lệnh:

```bash
cd wear
./gradlew :app:assembleRelease -PapiUrl=https://map.example.com   # app/build/outputs/apk/release/app-release.apk
./gradlew :app:bundleRelease   -PapiUrl=https://map.example.com   # app/build/outputs/bundle/release/app-release.aab
```

Đồng hồ chạy **độc lập** (không cần điện thoại ghép đôi): kết nối thẳng tới server qua Wi-Fi/LTE,
nhận cảnh báo realtime qua websocket và **rung** khi có cảnh báo mới trong bán kính 500 m.

## Web

```bash
# Website React (bản đồ + editor + mod dashboard)
cd web && npm ci && npm run build                 # web/dist/
# App Flutter bản web, phục vụ tại /app/
cd app && flutter build web --release --base-href /app/ --pwa-strategy=none   # app/build/web/
```

`--pwa-strategy=none` tắt service worker để người dùng **luôn nhận bản mới nhất** (không bị cache bản cũ).
Website React tự phát hiện bản deploy mới (`/version.json`) và hiện nút *Tải lại*.

## Server

```bash
cd server
npm ci
npm test            # 103 test: A*, định tuyến, kiểm duyệt
npm run build       # dist/
npm start           # production
```

## Bảng tóm tắt file xuất

| Nền tảng | Lệnh | File |
|---|---|---|
| Android | `flutter build apk` / `appbundle` | `.apk` / `.aab` |
| Wear OS | `./gradlew :app:assembleRelease` / `bundleRelease` | `.apk` / `.aab` |
| Web | `npm run build` / `flutter build web` | thư mục tĩnh |
| Server | `docker build .` | Docker image |
