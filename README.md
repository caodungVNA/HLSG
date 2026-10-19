# TrackerRT

Bản đồ giao thông **thời gian thực** kiểu Waze cho bối cảnh đô thị Việt Nam: đường xá thay đổi liên tục do thi công
metro, nên ứng dụng **cảnh báo các tuyến đang thi công**, **tự tính tuyến khác phù hợp hơn** (A\*), và **tính lượng xe
đang đi cùng tuyến** để đưa ra phương án khác nhằm **chia tách đám đông**. Cộng đồng đóng góp báo cáo kèm ảnh, **AI duyệt** trước (Google Gemini miễn phí), moderator xác nhận các ca chưa chắc chắn.
Không cần đăng nhập. Hỗ trợ **Tiếng Việt & English**, nền **sáng/tối**.

Bản đang chạy: **https://trackerrt.n2.tinhgon.xyz** (phiên bản hiện tại: `/api/version`).

*Waze-style live traffic map for Vietnamese cities: metro-construction alerts, A\* routing with crowd balancing,
AI-moderated community reports, bilingual (VI/EN), no sign-in.*

## Khu vực phục vụ

Chỉ **TP. Hồ Chí Minh sau sáp nhập (1/7/2025)**: TP.HCM cũ + Bình Dương + Bà Rịa – Vũng Tàu (kể cả Côn Đảo).
Ranh giới lấy từ OpenStreetMap (relation 1973756) tại `server/src/region/hcmc.json`. Server từ chối tính đường,
nhận báo cáo, tìm kiếm và GPS ngoài ranh giới; bản đồ web/app bị khoá trong thành phố và tô mờ phần bên ngoài.

## Tính năng chính

- **Bản đồ chiếm trọn màn hình**: một ô tìm kiếm duy nhất, danh sách gợi ý trải rộng hết khung; trên điện thoại là bảng kéo
  từ dưới lên. Không có thành phần nào đè lên nhau ở mọi kích thước màn hình (kiểm tra 360 → 1440 px).
- **Màu giao thông**: 🟢 thông thoáng · 🟡 đông hơn bình thường *so với chính đoạn đường đó trong khung giờ này* · 🔴 kẹt.
  Nguồn: GPS ẩn danh của người dùng TrackerRT + **TomTom Traffic** (khi có key) + mô hình giờ cao điểm TP.HCM (nét đứt = dự đoán).
- **Chỉ đường gần → xa** (nội thành tới Vũng Tàu, ~100 km): tối đa 5 phương án *Nhanh nhất / Ít kẹt xe nhất / Đường lớn,
  dễ đi / Ngắn nhất / Tuyến khác*, mỗi tuyến có thanh màu giao thông; dẫn đường từng bước có giọng nói.
- **Tìm kiếm** hiểu tiếng Việt không dấu, viết tắt và tên tiếng Anh (vd `HCMUE`, `ĐH SP TP. HCM`, `HCMUS`):
  ~53 nghìn địa điểm + tên đường lấy từ OpenStreetMap, chạy ngay trên server. Gõ **số nhà** (`227 Nguyễn Văn Cừ`,
  `12/3A Lê Lợi`, hay chỉ `45`) → gợi ý địa chỉ dự kiến trên từng đoạn đường trùng tên, kèm phường/khu phố để phân biệt;
  gõ thừa/sai một từ (`bv chợ rẫy quận 5`) vẫn ra kết quả.
- **Địa giới mới (từ 1/7/2025)**: bản đồ mặc định là OpenStreetMap (đã theo phường/xã mới, không còn quận); địa chỉ trong
  tìm kiếm ghi phường mới ("Phường Chợ Quán"), quận / phường số cũ bị loại khỏi kết quả.
- **Moderator thêm địa điểm** (`/mod` → *Địa điểm*): nơi OpenStreetMap thiếu (vd. cơ sở 3 của một trường) – tìm thấy ngay
  trên web, app và đồng hồ. Các cơ sở của cùng một trường được xếp cạnh nhau (cơ sở chính trước).
- **Bản đồ vector sắc nét** (web, mặc định): OpenFreeMap – dữ liệu OSM cập nhật hằng tuần (phường mới), chữ vẽ trên máy nên
  rõ ở mọi độ phân giải / mức zoom; app và đồng hồ dùng OpenStreetMap raster (cũng theo địa giới mới).
- **Thẻ thông tin đường**: bấm lên một con đường → tình trạng hiện tại, khung giờ / thứ thường kẹt nhất, biểu đồ trong ngày và
  theo thứ, trung bình 7 / 30 ngày (học từ GPS ẩn danh; chưa đủ dữ liệu thì theo mô hình giờ cao điểm).
- **Camera giao thông**: lớp camera (tốc độ / đèn đỏ / giám sát), số camera trên mỗi phương án tuyến, cảnh báo + đọc giọng nói
  ~300 m trước camera khi dẫn đường (web, app). Nguồn: OpenStreetMap, báo cáo **"Camera phạt nguội"** của cộng đồng (đã duyệt),
  camera moderator thêm trong `/mod` (thêm từng cái hoặc dán danh sách), và `CAMERAS_FEED_URL` (GeoJSON chính thức) khi có.
- **Lớp bản đồ**: bản đồ sáng / tối (OpenStreetMap), **ảnh vệ tinh** Esri World Imagery (Google/Mapbox khi có key),
  lớp giao thông TomTom / Google.
- **Cảnh báo cộng đồng** (công trình, rào metro, ngập, kẹt, tai nạn, đường chặn…) + **nguồn chính thức** (`OFFICIAL_FEED_URL`).
- **Cài đặt**: cỡ chữ (Vừa / Lớn / Rất lớn), giao diện sáng / tối, **Language** (chọn *Tiếng Việt* / *English* trong popup).
- **Định vị**: hỏi quyền khi bấm nút định vị; bị chặn thì hiện hướng dẫn bật lại đúng cho iPhone / Android / máy tính /
  trình duyệt trong Zalo-Facebook, rồi tự theo dõi lại vị trí sau khi được cho phép.
- **Chế độ bảo trì** (`/maintenance`): moderator bật/tắt trong `/mod` → web và app chuyển ngay sang trang bảo trì
  (kèm thông báo + giờ dự kiến), tự quay lại bản đồ khi tắt.

## Thành phần

| Thư mục | Nội dung | Nền tảng |
|---|---|---|
| [`server/`](server/) | API + realtime (Socket.IO), định tuyến A\*, phân luồng, giao thông, tìm kiếm, AI duyệt, MongoDB / SQLite | Node.js 24 (Docker) |
| [`web/`](web/) | Website: bản đồ trực tiếp `/`, trình đóng góp `/editor`, **bảng điều khiển moderator** `/mod` | Mọi trình duyệt |
| [`app/`](app/) | Ứng dụng Flutter: bản đồ, chỉ đường từng bước, đóng góp, **mod app**, cài đặt | Android, iOS, iPadOS, Windows, Linux (Ubuntu), macOS, **Web** (`/app/`) |
| [`wear/`](wear/) | Ứng dụng đồng hồ: **bản đồ giao thông**, **chỉ đường + dẫn đường từng bước** (rung trước chỗ rẽ, tự tính lại khi lệch tuyến), cảnh báo quanh đây, báo cáo 1 chạm, Credits; bố cục tự co giãn cho mặt **tròn / vuông** mọi cỡ | **Wear OS** 3+ |

## Chạy nhanh (local)

```bash
# 1) Server (cổng 8080)
cd server && npm install && cp ../.env.example ../.env   # (tuỳ chọn) MONGODB_URI, AI_API_KEY, TOMTOM_API_KEY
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
cp .env.example .env        # điền DOMAIN, MONGODB_URI, AI_API_KEY, khoá bản đồ / TomTom (nếu có)
docker compose up -d                          # http://<server>:8080
docker compose --profile https up -d          # + HTTPS tự động (Caddy / Let's Encrypt) cho $DOMAIN
docker compose --profile overpass up -d       # + Overpass tự host (dữ liệu đường Việt Nam, khuyên dùng production)
```

Một image phục vụ tất cả: API, websocket, website React và bản Flutter Web tại `/app/`.
Bản production chạy trên **MatBao Vibe Host** từ nhánh `deploy` (đã build sẵn, kèm dữ liệu đường cả thành phố).
Chi tiết: [docs/DEPLOY.md](docs/DEPLOY.md).

## Build & xuất file từng hệ điều hành

Xem [docs/BUILD.md](docs/BUILD.md) – mở bằng **Android Studio** (Android, Wear OS), **Xcode** (iOS/iPadOS/macOS),
**Visual Studio 2022** (Windows), **VS Code/CLion** (Linux), và lệnh xuất APK/AAB/IPA/MSIX/Snap/tar.gz.
CI ([.github/workflows/ci.yml](.github/workflows/ci.yml)):

- **Push lên `main`**: kiểm tra server, web, Flutter (chỉ máy Linux, tốn ít phút) và cập nhật nhánh `deploy`.
- **Gắn tag `v*`** (hoặc bấm *Run workflow*): build thêm Android, Wear OS, Windows, Linux, macOS, iOS, Docker và tạo
  GitHub Release kèm file cài đặt.
- Khi GitHub Actions hết phút/bị khoá billing, có thể build trên máy (xem [docs/BUILD.md](docs/BUILD.md)) và đẩy bản build
  lên nhánh `deploy`.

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
cd server && npm test          # 64 test: A*, phương án, tuyến xa, giao thông, tìm kiếm, AI (Gemini), quy tắc duyệt, xoá EXIF
cd app && flutter test         # dẫn đường, lệch tuyến, giọng nói, định dạng VI/EN, ảnh đại diện
```

## Nhóm thực hiện

© Dự án thuộc đồ án cuối kỳ I của **nhóm 8** – bộ môn **Kỹ năng mềm**, năm học 2026/2027.
Thành viên: Cao Trần Tiến Dũng, Trần Lê Diễm Quỳnh, Lâm Gia Phú, Nguyễn Trần Triệu Lộc, Nguyễn Công Phúc Thịnh.
