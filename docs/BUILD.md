# Build & xuất file theo từng hệ điều hành

Yêu cầu chung: **Node.js 24**, **Flutter (stable, ≥ 3.27)**, **JDK 17** (Android/Wear OS). Kiểm tra môi trường: `flutter doctor`.

Địa chỉ server được nhúng vào bản build bằng `--dart-define=API_URL=https://map.example.com`
(người dùng vẫn đổi được trong *Cài đặt → Máy chủ*). Không truyền thì: Web dùng chính domain đang mở, Android emulator
dùng `http://10.0.2.2:8080`, còn lại `http://localhost:8080`.

> Thư mục nền tảng (`app/android`, `app/ios`, …) đã được tạo sẵn và vá quyền (vị trí, camera, ảnh, mạng).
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

## iOS & iPadOS – Xcode (cần máy Mac)

1. Cài **Xcode** (App Store) + `sudo gem install cocoapods` (hoặc `brew install cocoapods`).
2. `cd app && flutter pub get && cd ios && pod install`
3. Mở **`TrackerRT/app/ios/Runner.xcworkspace`** (không phải `.xcodeproj`) trong Xcode.
4. *Runner → Signing & Capabilities*: chọn Team, đổi *Bundle Identifier* (mặc định `vn.trackerrt.trackerrt`).
5. Chọn iPhone/iPad hoặc simulator → ▶. Giao diện tự co giãn: iPad dùng bố cục 2 cột (panel bên trái), iPhone dùng bottom sheet.
6. Xuất bản: *Product → Archive → Distribute App* (App Store Connect / Ad Hoc). Dòng lệnh:

```bash
flutter build ipa --release --dart-define=API_URL=https://map.example.com   # build/ios/ipa/*.ipa
```

## macOS – Xcode

```bash
cd app && flutter build macos --release --dart-define=API_URL=https://map.example.com
# Ứng dụng: build/macos/Build/Products/Release/trackerrt.app
```

Mở bằng Xcode: **`TrackerRT/app/macos/Runner.xcworkspace`**. Entitlements đã bật mạng, vị trí, camera.

## Windows 10/11 – Visual Studio 2022

1. Cài **Visual Studio 2022** với workload **"Desktop development with C++"**.
2. Bật **Developer Mode** của Windows (*Settings → System → For developers*) – Flutter cần symlink cho plugin.
3. Chạy / build:

```bash
cd app
flutter run -d windows
flutter build windows --release --dart-define=API_URL=https://map.example.com   # build\windows\x64\runner\Release\trackerrt.exe (+ DLL)
dart run msix:create --build-windows false                                        # gói cài đặt .msix (Microsoft Store / sideload)
```

Mở bằng Visual Studio: sau khi build một lần, mở `app\build\windows\x64\trackerrt.sln`.

## Linux (Ubuntu 22.04/24.04) – VS Code / CLion

```bash
sudo apt-get install -y clang cmake ninja-build pkg-config libgtk-3-dev liblzma-dev
# Vị trí trên Linux dùng GeoClue: sudo apt-get install -y geoclue-2.0
cd app
flutter run -d linux
flutter build linux --release --dart-define=API_URL=https://map.example.com   # build/linux/x64/release/bundle/
tar -czf trackerrt-linux-x64.tar.gz -C build/linux/x64/release/bundle .
snapcraft                                                                       # gói .snap (app/snap/snapcraft.yaml)
```

Mở bằng IDE: thư mục `app/` trong **VS Code** (extension Flutter) hoặc `app/linux/CMakeLists.txt` trong **CLion**.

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
npm test            # 21 test: A*, định tuyến, kiểm duyệt
npm run build       # dist/
npm start           # production
```

## Bảng tóm tắt file xuất

| Nền tảng | Lệnh | File |
|---|---|---|
| Android | `flutter build apk` / `appbundle` | `.apk` / `.aab` |
| Wear OS | `./gradlew :app:assembleRelease` / `bundleRelease` | `.apk` / `.aab` |
| iOS/iPadOS | `flutter build ipa` | `.ipa` |
| macOS | `flutter build macos` | `.app` (zip/dmg) |
| Windows | `flutter build windows` + `dart run msix:create` | `.exe` + `.msix` |
| Linux | `flutter build linux` / `snapcraft` | bundle `.tar.gz` / `.snap` |
| Web | `npm run build` / `flutter build web` | thư mục tĩnh |
| Server | `docker build .` | Docker image |
