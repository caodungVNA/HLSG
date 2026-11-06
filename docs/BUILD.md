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
# Trang /info thành MỘT file HTML độc lập (mở từ ổ đĩa, gửi email, USB – không cần server)
cd web && npm run export:info                     # exports/hlsg-info.html (~3 MB)
```

`npm run export:info` build `/info` bằng `web/vite.info-export.config.ts` (một file script, không chia chunk; font woff2
nhúng thẳng, bỏ bộ chữ Kirin / Hy Lạp không dùng) rồi `web/scripts/export-info-html.mjs` gói CSS, JS, ảnh cảnh 3D, ảnh
chụp ứng dụng và icon vào trang dưới dạng `data:`. Dữ liệu nhóm và tiến độ metro được lấy từ incident404.com lúc xuất
và nhúng sẵn (`window.__HLSG_SNAPSHOT__`), vì trang mở từ file không gọi được API. Các link (bản đồ, Google Play, quyền
riêng tư) là địa chỉ tuyệt đối nên vẫn dùng được.

`--pwa-strategy=none` tắt service worker để người dùng **luôn nhận bản mới nhất** (không bị cache bản cũ).
Website React tự phát hiện bản deploy mới (`/version.json`) và hiện nút *Tải lại*.

## Server

```bash
cd server
npm ci
npm test            # 133 test: A*, định tuyến, kiểm duyệt
npm run build       # dist/
npm start           # production
```

## Dữ liệu đường (`server/graph-seed`)

Lịch CI hằng tháng tự dựng lại bằng `osmium` (job `seed` trong `.gitlab-ci.yml`). Khi cần dựng ngay mà không tốn phút CI (máy này không có `osmium`):

```bash
python -m venv venv && venv/Scripts/python -m pip install osmium
curl -L -o vietnam-latest.osm.pbf https://download.geofabrik.de/asia/vietnam-latest.osm.pbf     # ~330 MB
BOX=$(cd server && npm run -s graph:seed -- --bbox)
venv/Scripts/python scripts/osm-extract.py vietnam-latest.osm.pbf osm "$BOX"                    # ~8 phút: hw, barriers, obstacles, restrictions .opl

# seed mới: giữ các file không dựng lại ở bước này (địa điểm, camera, giao thông công cộng…) từ bản đang chạy
cp ~/TrackerRT-deploy/server/graph-seed/{places,overture,cameras,transit,arterials}.json.gz osm-seed/
(cd server && npm run -s graph:seed -- ../osm/hw.opl ../osm-seed --barriers ../osm/barriers.opl --obstacles ../osm/obstacles.opl --restrictions ../osm/restrictions.opl)

bash scripts/deploy-local.sh --seed osm-seed     # đưa seed mới lên cùng bản deploy
```

Máy chủ đọc được cả seed cũ không có cổng và luật rẽ: khi đó tuyến vẫn tính được, chỉ thiếu các thông tin này.

## Bảng tóm tắt file xuất

| Nền tảng | Lệnh | File |
|---|---|---|
| Android | `flutter build apk` / `appbundle` | `.apk` / `.aab` |
| Wear OS | `./gradlew :app:assembleRelease` / `bundleRelease` | `.apk` / `.aab` |
| Web | `npm run build` / `flutter build web` | thư mục tĩnh |
| Trang giới thiệu | `npm run export:info` | `exports/hlsg-info.html` (một file) |
| Server | `docker build .` | Docker image |
