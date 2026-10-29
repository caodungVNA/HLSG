# HLSG – Hết Lạc Sài Gòn

> *HLSG: HCMC Line Smart Guide.* Tên cũ: **TrackerRT** (đổi từ bản 1.0.24; kho mã vẫn tên TrackerRT, mã gói Android giữ nguyên).

Bản đồ giao thông **dự đoán & cập nhật liên tục** cho bối cảnh đô thị Việt Nam: đường xá thay đổi liên tục do thi công
metro, nên ứng dụng **cảnh báo các tuyến đang thi công**, **tự tính tuyến khác phù hợp hơn** (A\*), và **tính lượng xe
đang đi cùng tuyến** để đưa ra phương án khác nhằm **chia tách đám đông**. Cộng đồng đóng góp báo cáo kèm ảnh, **AI duyệt** trước (Google Gemini miễn phí), moderator xác nhận các ca chưa chắc chắn.
Không cần đăng nhập để dùng bản đồ; đăng nhập Google (tuỳ chọn) để lên **bảng xếp hạng đóng góp**. Hỗ trợ **Tiếng Việt & English**, nền **sáng/tối**.

Trang giới thiệu sản phẩm: **https://incident404.com/gioi-thieu** (mã ở `web/landing` và `web/src/landing`).

Website nhóm (đồ án Kỹ năng mềm, Nhóm 8): **https://incident404.com/nhom** và **https://trackerrt-ffdf91.gitlab.io** (React, thiết kế "Paper Atlas" chung với /gioi-thieu, spotlight từng thành viên, sáng/tối, Việt/Anh; nội dung sửa trong /mod → Website nhóm; mã ở `web/team` và `web/src/team`).

Bản đang chạy: **https://incident404.com** (phiên bản hiện tại: `/api/version`).

*Live traffic map for Ho Chi Minh City: metro-construction alerts, A\* routing with crowd balancing,
AI-moderated community reports, bilingual (VI/EN), no sign-in.*

Mã nguồn: **https://gitlab.com/cttdung2620/TrackerRT** · Tài liệu: [Wiki](https://gitlab.com/cttdung2620/TrackerRT/-/wikis/home) ·
Thay đổi: [CHANGELOG.md](CHANGELOG.md) · Minh chứng đồ án & minh bạch AI: [docs/MINH-CHUNG-DO-AN.md](docs/MINH-CHUNG-DO-AN.md) · Nguồn dữ liệu & tài liệu tham khảo: [source.md](source.md) · Bản Word: [docs/word/](docs/word/)

## Khu vực phục vụ

Chỉ **TP. Hồ Chí Minh sau sáp nhập (1/7/2025)**: TP.HCM cũ + Bình Dương + Bà Rịa – Vũng Tàu (kể cả Côn Đảo).
Ranh giới lấy từ OpenStreetMap (relation 1973756) tại `server/src/region/hcmc.json`. Server từ chối tính đường,
nhận báo cáo, tìm kiếm và GPS ngoài ranh giới; bản đồ web/app bị khoá trong thành phố và tô mờ phần bên ngoài.

## Tính năng chính

- **Mới ở 1.0.24**: tên và logo mới **HLSG**; **khởi động nhẹ** (mở là bản đồ chạy ngay, các lớp phụ bật sau – ý tưởng của
  Lâm Gia Phú); zoom mượt hơn trên điện thoại; **bảng xếp hạng đóng góp** + hồ sơ (đăng nhập Google, `/xep-hang`, `/u/<id>`);
  **tiến độ các tuyến metro** (menu ☰, có nguồn báo chí); tìm kiếm thêm nguồn **Vietmap** (khi có `VIETMAP_API_KEY`).

- **Bản đồ chiếm trọn màn hình**: một ô tìm kiếm duy nhất, danh sách gợi ý trải rộng hết khung; trên điện thoại là bảng kéo
  từ dưới lên. Không có thành phần nào đè lên nhau ở mọi kích thước màn hình (kiểm tra 360 → 1440 px).
- **Màu giao thông**: 🟢 thông thoáng · 🟡 đông hơn bình thường *so với chính đoạn đường đó trong khung giờ này* · 🔴 kẹt.
  Nguồn: GPS ẩn danh của người dùng TrackerRT + **TomTom Traffic** (khi có key) + mô hình giờ cao điểm TP.HCM (nét đứt = dự đoán).
- **Chỉ đường gần → xa** (nội thành tới Vũng Tàu, ~100 km): tối đa 5 phương án *Nhanh nhất / Ít kẹt xe nhất / Đường lớn,
  dễ đi / Ngắn nhất / Tuyến khác*, mỗi tuyến có thanh màu giao thông; dẫn đường từng bước có giọng nói.
- **Tìm kiếm** hiểu tiếng Việt không dấu, viết tắt và tên tiếng Anh (vd `HCMUE`, `ĐH SP TP. HCM`, `HCMUS`, `hagl`):
  địa điểm + tên đường từ OpenStreetMap và **Overture Maps** chạy ngay trên server (gợi ý ~0,15 s), cộng các nguồn trực tuyến
  chạy song song (TomTom Search, Esri, Nominatim, Photon); địa điểm tìm thấy được học lại để lần sau ra ngay. Gõ **số nhà** (`227 Nguyễn Văn Cừ`,
  `12/3A Lê Lợi`, hay chỉ `45`) → gợi ý địa chỉ dự kiến trên từng đoạn đường trùng tên, kèm phường/khu phố để phân biệt;
  gõ thừa/sai một từ (`bv chợ rẫy quận 5`) vẫn ra kết quả.
- **Địa giới mới (từ 1/7/2025)**: bản đồ mặc định là OpenStreetMap (đã theo phường/xã mới, không còn quận); địa chỉ trong
  tìm kiếm ghi phường mới ("Phường Chợ Quán"), quận / phường số cũ bị loại khỏi kết quả.
- **Moderator thêm địa điểm** (`/mod` → *Địa điểm*): nơi OpenStreetMap thiếu (vd. cơ sở 3 của một trường) – tìm thấy ngay
  trên web, app và đồng hồ. Các cơ sở của cùng một trường được xếp cạnh nhau (cơ sở chính trước).
- **Người dùng gửi địa điểm còn thiếu** (giữ lâu trên bản đồ → *Thêm địa điểm ở đây*): cửa hàng, chung cư, số nhà… vào hàng
  chờ duyệt ở `/mod/places`; người duyệt sửa nếu cần rồi duyệt là tìm kiếm thấy ngay. Gửi trùng bị chặn, tên đã có gần đó
  được đánh dấu "có thể trùng".
- **Bản đồ vector sắc nét** (web, mặc định): OpenFreeMap – dữ liệu OSM cập nhật hằng tuần (phường mới), chữ vẽ trên máy nên
  rõ ở mọi độ phân giải / mức zoom; app và đồng hồ dùng OpenStreetMap raster (cũng theo địa giới mới).
- **Thẻ thông tin đường**: bấm lên một con đường → tình trạng hiện tại, khung giờ / thứ thường kẹt nhất, biểu đồ trong ngày và
  theo thứ, trung bình 7 / 30 ngày (học từ GPS ẩn danh; chưa đủ dữ liệu thì theo mô hình giờ cao điểm).
- **Camera phạt nguội**: người dùng báo "Camera phạt nguội" (được duyệt như mọi báo cáo); khi dẫn đường, mỗi phương án tuyến
  ghi số camera và app đọc cảnh báo ~300 m trước camera. Nguồn: báo cáo cộng đồng, OpenStreetMap, camera moderator thêm
  trong `/mod` và `CAMERAS_FEED_URL` khi có. *(Lớp xem camera giao thông trực tiếp đã bỏ ở 1.0.18 vì thành phố không mở
  dữ liệu camera.)*
- **Song ngữ toàn bộ**: tiêu đề cảnh báo, kết quả AI (DUYỆT / TỪ CHỐI…) hiện đúng ngôn ngữ người xem chọn.
- **iPhone**: không cần App Store – mở incident404.com trong Safari → *Chia sẻ* → **Thêm vào MH chính**, app chạy toàn
  màn hình với biểu tượng và màn hình chờ riêng. Bấm thẻ **Cài TrackerRT** trên bản đồ là mở sẵn bảng Chia sẻ (Android /
  Chrome máy tính: hộp cài đặt thật). Mã web và ô bản đồ đã xem được lưu trên máy (service worker) nên mở lại rất nhanh.
- **Quyền riêng tư**: [chính sách](https://incident404.com/privacy) và [xoá dữ liệu](https://incident404.com/delete-data);
  nút **Xoá dữ liệu của tôi** trong Cài đặt xoá ngay mọi thứ thiết bị đã gửi.
- **Giao thông công cộng**: 2 tuyến metro + 168 tuyến xe buýt, ~4.500 trạm / ga có icon riêng; bấm tuyến hoặc trạm để xem.
- **Biển báo tốc độ** (mức đường phố): biển tròn viền đỏ theo dữ liệu OpenStreetMap, bấm để xem đường và tốc độ tối đa.
- **Chốt chặn, đường cấm, công trình đang diễn ra**: tự cập nhật mỗi 30 phút từ TomTom Traffic (kèm ngày dự kiến kết thúc);
  tìm đường tự tránh, hết hạn thì tự gỡ.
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
| [`server/`](server/) | API + đẩy trực tiếp (Socket.IO), định tuyến A\*, phân luồng, giao thông, tìm kiếm, AI duyệt, MongoDB / SQLite | Node.js 24 (Docker) |
| [`web/`](web/) | Website: bản đồ trực tiếp `/`, trình đóng góp `/editor`, **bảng điều khiển moderator** `/mod` | Mọi trình duyệt |
| [`app/`](app/) | Ứng dụng Flutter: bản đồ, chỉ đường từng bước, đóng góp, **mod app**, cài đặt | Android |
| [`wear/`](wear/) | Ứng dụng đồng hồ: **bản đồ giao thông**, **chỉ đường + dẫn đường từng bước** (rung trước chỗ rẽ, tự tính lại khi lệch tuyến), cảnh báo quanh đây, báo cáo 1 chạm, Credits; bố cục tự co giãn cho mặt **tròn / vuông** mọi cỡ | **Wear OS** 3+ |

## Chạy nhanh (local)

```bash
# 1) Server (cổng 8080)
cd server && npm install && cp ../.env.example ../.env   # (tuỳ chọn) MONGODB_URI, AI_API_KEY, TOMTOM_API_KEY
npm run dev

# 2) Website (cổng 5173, proxy tới server)
cd web && npm install && npm run dev

# 3) App Flutter (cần Flutter SDK)
cd app && flutter pub get && flutter run            # chọn thiết bị: Android / Chrome
```

- Bản đồ trực tiếp: http://localhost:5173 · Đóng góp: `/editor` · Moderator: `/mod`  
  (nhóm 1 owner + tối đa 4 moderator, owner tạo tài khoản và cấp quyền cho từng người; đăng nhập bằng tài khoản + mật khẩu, xác thực 2 bước là tuỳ chọn)
- Dữ liệu mẫu (gắn nhãn `[DEMO]`): `cd server && npm run seed:demo` · xoá: `npm run seed:demo -- --clear`
- Deep link chỉ đường: `/?from=10.7725,106.698&to=10.7884,106.6907&profile=motorbike`

## Build & xuất file từng hệ điều hành

Xem [docs/BUILD.md](docs/BUILD.md) – mở bằng **Android Studio** (Android, Wear OS) và lệnh xuất APK.
CI/CD trên GitLab ([.gitlab-ci.yml](.gitlab-ci.yml)):

- **Push lên `main`**: kiểm tra server (test), web (typecheck + build), Flutter (analyze + test), rồi đóng gói bản deploy
  vào nhánh `deploy`.
- **Gắn tag `v*`**: build APK Android (universal) + APK Wear OS và tạo **GitLab Release** kèm 2 file cài đặt.
- **Lịch hằng tuần / chạy tay với `SEED=1`**: dựng lại dữ liệu đường, địa điểm (OSM + Overture), camera phạt nguội, metro/xe buýt.
- Khi CI không chạy được, build trên máy theo [docs/BUILD.md](docs/BUILD.md).

## Bảo mật

[docs/SECURITY.md](docs/SECURITY.md): tài khoản moderator (mật khẩu scrypt, 2FA TOTP tuỳ chọn), phiên HttpOnly
thay cho token, CSRF, CSP/HSTS, khoá tài khoản khi dò mật khẩu, mã hoá bí mật 2FA, chống NoSQL injection, nhật ký.

## Chọn file cài đặt theo hệ điều hành

[docs/COMPATIBILITY.md](docs/COMPATIBILITY.md): phiên bản hệ điều hành tối thiểu. Mỗi bản phát hành có đúng 2 file trong trang
[Releases](https://gitlab.com/cttdung2620/TrackerRT/-/releases): `TrackerRT-android-universal.apk` (mọi điện thoại Android)
và `TrackerRT-wearos.apk` (đồng hồ, cài qua adb). Website dùng trực tiếp tại địa chỉ ở trên, không cần tải.

## Phát hành lên store

[docs/PUBLISHING.md](docs/PUBLISHING.md): Google Play (điện thoại + Wear OS) và website.

## Kiến trúc & thuật toán

[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): đồ thị đường từ OpenStreetMap, A\* (Dijkstra + heuristic tham lam),
phạt công trình/đường chặn, tốc độ thực từ GPS, hàm tắc nghẽn BPR, chia tải xác suất, quy trình kiểm duyệt nhiều lớp
chống báo cáo sai/giả.

## Kiểm thử

```bash
cd server && npm test          # 91 test: A*, phương án, tuyến xa, mạng đường bị cắt, giao thông, tìm kiếm, camera, nguồn chính thức, xoá dữ liệu, AI, quy tắc duyệt
cd app && flutter test         # dẫn đường, lệch tuyến, giọng nói, định dạng VI/EN, ảnh đại diện
```

## Nhóm thực hiện

© Dự án thuộc đồ án cuối kỳ I của **nhóm 8** – bộ môn **Kỹ năng mềm**, năm học 2026/2027.
Thành viên: Cao Trần Tiến Dũng, Trần Lê Diễm Quỳnh, Lâm Gia Phú, Nguyễn Trần Triệu Lộc, Nguyễn Công Phúc Thịnh.
