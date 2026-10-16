# TrackerRT

Bản đồ giao thông **thời gian thực** kiểu Waze cho bối cảnh đô thị Việt Nam: đường xá thay đổi liên tục do thi công
metro, nên ứng dụng **cảnh báo các tuyến đang thi công**, **tự tính tuyến khác phù hợp hơn** (A\*), và **tính lượng xe
đang đi cùng tuyến** để đưa ra phương án khác nhằm **chia tách đám đông**. Cộng đồng đóng góp báo cáo kèm ảnh, **AI
(Claude) duyệt** trước, moderator xác nhận các ca chưa chắc chắn. Không cần đăng nhập. Hỗ trợ **Tiếng Việt & English**,
nền **sáng/tối**, giao diện **Liquid Glass** có thanh chỉnh độ trong của kính.

*Waze-style live traffic map for Vietnamese cities: metro-construction alerts, A\* routing with crowd balancing,
AI-moderated community reports, bilingual (VI/EN), no sign-in.*

## Khu vực phục vụ

Chỉ **TP. Hồ Chí Minh sau sáp nhập (1/7/2025)**: TP.HCM cũ + Bình Dương + Bà Rịa – Vũng Tàu (kể cả Côn Đảo).
Ranh giới lấy từ OpenStreetMap (relation 1973756) tại `server/src/region/hcmc.json`. Server từ chối tính đường,
nhận báo cáo, tìm kiếm và GPS ngoài ranh giới; bản đồ web/app bị khoá trong thành phố và tô mờ phần bên ngoài.

## Thành phần

| Thư mục | Nội dung | Nền tảng |
|---|---|---|
| [`server/`](server/) | API + realtime (Socket.IO), định tuyến A\*, phân luồng, AI duyệt, SQLite | Node.js 24 (Docker) |
| [`web/`](web/) | Website: bản đồ trực tiếp `/`, trình đóng góp `/editor`, **bảng điều khiển moderator** `/mod` | Mọi trình duyệt |
| [`app/`](app/) | Ứng dụng Flutter: bản đồ, chỉ đường từng bước, đóng góp, **mod app**, cài đặt | Android, iOS, iPadOS, Windows, Linux (Ubuntu), macOS, **Web** (`/app/`) |
| [`wear/`](wear/) | Ứng dụng đồng hồ: cảnh báo quanh đây (rung khi có cảnh báo mới), báo cáo 1 chạm, xác nhận | **Wear OS** |

## Chạy nhanh (local)

```bash
# 1) Server (cổng 8080)
cd server && npm install && cp ../.env.example ../.env   # (tuỳ chọn) MONGODB_URI, ANTHROPIC_API_KEY
npm run dev

# 2) Website (cổng 5173, proxy tới server)
cd web && npm install && npm run dev

# 3) App Flutter (cần Flutter SDK)
cd app && flutter pub get && flutter run            # chọn thiết bị: Android/iOS/Windows/Linux/macOS/Chrome
```

- Bản đồ trực tiếp: http://localhost:5173 · Đóng góp: `/editor` · Moderator: `/mod`  
  (nhóm 1 owner + tối đa 4 moderator, owner cấp quyền cho từng người; owner tạo từ `OWNER_USERNAME` + `OWNER_PASSWORD_HASH` hoặc **mã thiết lập** trong log; đăng nhập = tài khoản + mật khẩu + mã 2FA – xem `docs/DEPLOY.md`)
- Dữ liệu mẫu (gắn nhãn `[DEMO]`): `cd server && npm run seed:demo` · xoá: `npm run seed:demo -- --clear`
- Deep link chỉ đường: `/?from=10.7725,106.698&to=10.7884,106.6907&profile=motorbike`

## Triển khai (deploy)

```bash
cp .env.example .env        # điền DOMAIN, MONGODB_URI, ANTHROPIC_API_KEY, khoá bản đồ (nếu có)
docker compose up -d                          # http://<server>:8080
docker compose --profile https up -d          # + HTTPS tự động (Caddy / Let's Encrypt) cho $DOMAIN
docker compose --profile overpass up -d       # + Overpass tự host (dữ liệu đường Việt Nam, khuyên dùng production)
```

Một image phục vụ tất cả: API, websocket, website React và bản Flutter Web tại `/app/`.
Chi tiết: [docs/DEPLOY.md](docs/DEPLOY.md).

## Build & xuất file từng hệ điều hành

Xem [docs/BUILD.md](docs/BUILD.md) – mở bằng **Android Studio** (Android, Wear OS), **Xcode** (iOS/iPadOS/macOS),
**Visual Studio 2022** (Windows), **VS Code/CLion** (Linux), và lệnh xuất APK/AAB/IPA/MSIX/Snap/tar.gz.
CI ([.github/workflows/ci.yml](.github/workflows/ci.yml)) build tất cả nền tảng mỗi lần push và đính kèm file cài đặt
vào GitHub Release khi gắn tag `v*`.

## Bảo mật

[docs/SECURITY.md](docs/SECURITY.md): tài khoản moderator (mật khẩu scrypt + 2FA TOTP bắt buộc), phiên HttpOnly
thay cho token, CSRF, CSP/HSTS, khoá tài khoản khi dò mật khẩu, mã hoá bí mật 2FA, chống NoSQL injection, nhật ký.

## Chọn file cài đặt theo hệ điều hành

[docs/COMPATIBILITY.md](docs/COMPATIBILITY.md): file nào cho Android (theo CPU), Wear OS, iPhone/iPad, macOS, Windows, Ubuntu…
kèm phiên bản hệ điều hành tối thiểu. Các file nằm trong trang **Releases** của repo.

## Phát hành lên store

[docs/PUBLISHING.md](docs/PUBLISHING.md): Google Play (điện thoại + Wear OS), App Store (iPhone/iPad/Mac),
Microsoft Store (MSIX), Snap Store (Ubuntu), và website.

## Kiến trúc & thuật toán

[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): đồ thị đường từ OpenStreetMap, A\* (Dijkstra + heuristic tham lam),
phạt công trình/đường chặn, tốc độ thực từ GPS, hàm tắc nghẽn BPR, chia tải xác suất, quy trình kiểm duyệt nhiều lớp
chống báo cáo sai/giả.

## Kiểm thử

```bash
cd server && npm test          # A*, phương án thay thế, một chiều, né đường chặn, BPR, quy tắc duyệt, xoá EXIF
cd app && flutter test         # theo dõi tiến trình dẫn đường, lệch tuyến, thông báo giọng nói, định dạng VI/EN
```
