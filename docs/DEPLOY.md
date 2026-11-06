# Triển khai (deploy)

## 1. Máy chủ Docker (khuyên dùng)

Yêu cầu: VPS Linux (2 vCPU / 4 GB RAM trở lên cho TP.HCM; thêm 8 GB nếu tự host Overpass), Docker + Compose, tên miền trỏ về VPS.

```bash
git clone <repo> trackerrt && cd trackerrt
cp .env.example .env
#   DOMAIN=map.example.com
#   MONGODB_URI=...                    (bỏ trống = SQLite trong volume)
#   SECRET_KEY=<openssl rand -hex 32>
#   AI_API_KEY=...                       (Google Gemini miễn phí – bật AI duyệt; bỏ trống => mọi báo cáo chờ moderator)
#   USER_AGENT=TrackerRT/1.0 (contact: you@example.com)
docker compose --profile https up -d --build
```

- Website: `https://map.example.com` · App web: `/app/` · Moderator: `/mod` · Health: `/api/health`
- Dữ liệu (SQLite, ảnh, cache đồ thị đường) nằm trong volume `trackerrt-data` → sao lưu volume này.
- Cập nhật phiên bản: `git pull && docker compose --profile https up -d --build` (hoặc kéo image từ GHCR do CI build).

### Dữ liệu đường luôn mới, không phụ thuộc server công cộng

Định tuyến dùng dữ liệu OpenStreetMap qua Overpass. Server **cache theo ô** và **tự tải lại** ô cũ hơn
`GRAPH_REFRESH_HOURS` (mặc định 24h) ở nền, nên đường mới mở / đổi chiều xuất hiện mà không cần khởi động lại.
Server Overpass công cộng hay quá tải, vì vậy production nên tự host:

```bash
docker compose --profile overpass up -d        # lần đầu nhập dữ liệu Việt Nam (30–90 phút), sau đó tự cập nhật mỗi giờ
# rồi trong .env:
OVERPASS_URLS=http://overpass/api/interpreter
docker compose --profile https --profile overpass up -d
```

### Bản đồ nền

- Mặc định (không cần khoá): OpenStreetMap (nền sáng), **Esri Dark Gray** (nền tối), OSM Humanitarian, Esri Street Map và
  **ảnh vệ tinh Esri World Imagery** (kèm nhãn đường). Lưu lượng lớn → đặt `OSM_TILE_URL` về tile server/CDN của bạn
  (chính sách sử dụng tile OSM công cộng có giới hạn).
- Có khoá thì tự hiện thêm trong menu *Lớp bản đồ*: `MAPBOX_TOKEN`, `GOOGLE_MAPS_KEY` (Map Tiles API – server tự tạo
  session và làm mới), `GOONG_TILE_URL`/`GOONG_API_KEY`, `MAP4D_TILE_URL`/`MAP4D_KEY`.
- Tìm kiếm địa điểm: chỉ mục offline trên server trước (địa điểm + tên đường OSM), sau đó Goong → Mapbox → Google → Nominatim.

### Nhóm kiểm duyệt: 1 owner + tối đa 4 moderator (ngoài AI)

| Vai trò | Quyền |
|---|---|
| **Owner** (duy nhất) | Mọi quyền + quản lý nhóm: tạo moderator, bật/tắt từng quyền, khoá/mở, đặt lại 2FA, đặt mật khẩu tạm, xem dung lượng ảnh |
| **Moderator** | Chỉ những quyền owner cấp: duyệt báo cáo, đăng thông báo, xoá báo cáo, xử lý phản ánh, khoá thiết bị, giám sát trực tiếp, chất lượng AI, nhật ký |

Server kiểm tra quyền ở **mọi API** (giao diện chỉ ẩn bớt nút). Thay đổi quyền có hiệu lực ngay ở yêu cầu kế tiếp; khoá tài
khoản / đặt lại 2FA / đặt mật khẩu tạm sẽ đăng xuất người đó ngay. `MAX_MODERATORS` (mặc định 4) giới hạn số moderator.

**Tạo owner** – chọn một trong hai cách:

1. *Từ biến môi trường (khuyên dùng khi deploy)*: trên máy của bạn chạy `cd server && npm run admin -- hash`, gõ mật khẩu (ẩn,
   không lưu vào lịch sử shell) → nhận dòng `OWNER_PASSWORD_HASH=scrypt$...`. Đặt `OWNER_USERNAME` và `OWNER_PASSWORD_HASH`
   trong biến môi trường của hosting. Lần khởi động đầu (database chưa có tài khoản), server tạo owner từ **bản băm** – mật khẩu
   gốc không bao giờ nằm trong file, repo hay log. Sau khi owner đã tồn tại, hai biến này bị bỏ qua (có thể xoá).
2. *Mã thiết lập*: để trống hai biến trên, log server in một **mã dùng 1 lần** (hết hạn sau 60 phút):

   ```
   [auth] No moderator account exists yet.
          Open /mod and create the owner with this one-time setup code (valid 60 min): XXXXXXXXXXXX
   ```

Lần đăng nhập đầu tại `https://<domain>/mod`: mật khẩu → quét QR bằng Google/Microsoft Authenticator → nhập mã 6 số (2FA bắt buộc).
Owner thêm moderator ở mục **Nhóm kiểm duyệt** (mật khẩu tạm; moderator phải đổi mật khẩu + bật 2FA khi đăng nhập lần đầu).
Có shell trên server: `npm run admin:create`, `npm run admin -- unlock|reset-2fa|disable|list <user>`.

**Chế độ bảo trì**: `/mod` → *Bảo trì* (owner hoặc moderator có quyền *Bật / tắt bảo trì*): nhập thông báo + giờ dự kiến →
*Bật bảo trì*. Người dùng web thấy `/maintenance`, app thấy màn hình bảo trì; `/mod` và đăng nhập vẫn hoạt động. Trạng thái
lưu trong database nên giữ nguyên qua các lần deploy lại; nhớ *Tắt bảo trì* khi xong. Xem trước: `/maintenance?preview=1`.

**Tạm dừng hoạt động (end of life)**: `/mod` → *Bảo trì* → *Tạm dừng hoạt động*, cùng quyền với bảo trì. Soạn lời nhắn → *Bật tạm dừng hoạt động* → xác nhận. Mọi trang tự chuyển tới
`/tam-dung`, app hiện lời nhắn, API công khai dừng; `/mod`, `/info`, `/privacy`, `/delete-data` và `/xep-hang/toi` vẫn mở. Trạng thái giữ nguyên qua các lần deploy; *Tắt, cho hoạt động lại* có tác
dụng ngay. Xem trước khi bật: `/tam-dung?preview=1`.

**Địa điểm tìm kiếm**: `/mod` → *Địa điểm* (quyền *Thêm địa điểm tìm kiếm*): nhập tên, tên khác / viết tắt, địa chỉ, bấm
lên bản đồ để chọn vị trí → *Thêm địa điểm*. Dùng cho nơi OpenStreetMap còn thiếu (vd. một cơ sở mới của trường).

**Ảnh đại diện** được cắt/chỉnh ngay trên trình duyệt (kéo, phóng to, xoay) thành 256×256 rồi lưu vào MongoDB (GridFS):
tối đa `AVATAR_MAX_KB` (300 KB) mỗi ảnh, giữ `AVATAR_KEEP` (3) ảnh gần nhất mỗi người để dùng lại, cả nhóm tối đa
`AVATAR_QUOTA_MB` (20 MB). Chưa có ảnh thì hiện chữ cái đầu của tên, căn giữa khung tròn.

## 1b. MatBao Vibe Host – https://trackerrt.n1.tinhgon.xyz

Bảng điều khiển MatBao (*Quản lý dự án → Website / Cơ sở dữ liệu*) có sẵn **MongoDB 7.0** với *Host nội bộ* dạng
`vays-db-dbeaf7fa-mongodb-27017:27017`. Host nội bộ chỉ truy cập được từ các dịch vụ cùng dự án, nên website TrackerRT phải
chạy **trong cùng dự án đó** (an toàn: database không lộ ra Internet).

1. **Cơ sở dữ liệu**: mở `mongodb-instance` → lấy *user/password* (hoặc tạo user riêng cho TrackerRT với quyền `readWrite`
   trên database `trackerrt`, không dùng tài khoản root).
2. **Website → Tạo mới** trong cùng dự án. Gói **Vibe Host Basic** chỉ có **2 core / 4 GB cho mọi dịch vụ** và việc
   build trên hosting (npm + Vite + Flutter + TypeScript) vượt quota CPU. Vì vậy **không build trên MatBao**: CI build sẵn và
   đẩy lên nhánh **`deploy`** (server đã biên dịch + node_modules production + web + Flutter web).
   - **Nguồn**: repo `caodungVNA/TrackerRT`, **nhánh `deploy`** (không phải `main`).
   - Nếu MatBao build bằng **Dockerfile**: Dockerfile của nhánh `deploy` chỉ copy file (vài giây CPU).
   - Nếu chọn kiểu **Node.js**: *Build command* để trống (hoặc `npm run build` – không làm gì), *Start command* `npm start`,
     Node **24**.
   - Cổng **8080**.
   - **Tài nguyên** (từ 2026-11-02): server **1.5 core / 2 GB RAM**, web 0.5 core / 1 GB. `PREWARM_BBOX` (w,s,e,n, ví dụ
     `106.30,10.30,107.45,11.30`) nạp sẵn mọi con đường trong vùng đó từ seed ở nền khi heap Node ≥ `PREWARM_MIN_HEAP_MB`
     (900); **mặc định tắt** vì trên host này graph toàn vùng (~500k đoạn, RSS ~750 MB) làm tìm đường và dựng lại chậm đi
     nhiều lần. `/api/health` cho thấy `memory` (rss, heap, giới hạn heap) và
     `graph.load` / `graph.maxLoad`. Tối thiểu chạy được: 0.25 core / 512 MB kèm `NODE_OPTIONS=--max-old-space-size=320`,
     `MAX_LOADED_TILES=30` và `PREWARM_BBOX=` (tắt nạp sẵn).
   - Deploy từ máy (từ 2026-10-30, không tốn phút CI): commit rồi chạy `bash scripts/deploy-local.sh`. Script build
     server (kèm kiểm tra kiểu + test), web và – khi app đổi hoặc có `--app` – Flutter web `/app/`, ghi đè lên bản build
     trước trong nhánh `deploy` (giữ `graph-seed/`, hoặc thay bằng `--seed <thư mục>`, xem [BUILD.md](BUILD.md)), push rồi gọi Vibe Host deploy lại. Token Vibe Host đọc từ
     `$VIBEHOST_TOKEN` hoặc file `~/TrackerRT-keys/vibehost.token` (ngoài repo, không bao giờ in ra).
   - GitLab CI ([.gitlab-ci.yml](../.gitlab-ci.yml)) không chạy khi push nữa; chỉ còn lịch dữ liệu bản đồ hằng tháng (ngày 1,
     02:00) và pipeline chạy tay (`FULL=1`, `BUNDLE=1`, `SEED=1`, `PAGES=1`) khi cần.
   - **Không** bấm *Compare & pull request* cho nhánh `deploy`: nhánh này chỉ chứa bản build, không bao giờ merge vào `main`.
   - Nhánh `deploy` trên GitLab luôn là bản build mới nhất, không cần build gì thêm.
3. **Biến môi trường** của website:

   | Biến | Giá trị |
   |---|---|
   | `MONGODB_URI` | `mongodb://<user>:<password>@vays-db-dbeaf7fa-mongodb-27017:27017/trackerrt?authSource=admin` |
   | `MONGODB_DB` | `trackerrt` |
   | `SECRET_KEY` | kết quả `openssl rand -hex 32` (lưu lại, mất key = mọi moderator phải đặt lại 2FA) |
   | `ANTHROPIC_API_KEY` | (tuỳ chọn, trả phí) khoá Claude – chỉ dùng khi không đặt `AI_API_KEY` |
   | `DATA_DIR` | thư mục có **ổ lưu trữ bền** (persistent volume) cho ảnh, cache đồ thị đường, `traffic-baseline.json`; trên Vibe Host là `/srv/trackerrt` |
   | `USER_AGENT` | `TrackerRT/1.0 (contact: <email của bạn>)` |
   | `OWNER_USERNAME` | tên đăng nhập của owner |
   | `OWNER_PASSWORD_HASH` | dòng `scrypt:32768:8:1:...` từ `npm run admin -- hash` (**chỉ bản băm**, không bao giờ dán mật khẩu; dạng dấu `:` để trang quản trị không “ăn” ký tự `$`) |
   | `MAX_MODERATORS` | `4` |
   | `AI_API_KEY` | **AI miễn phí**: key Google Gemini lấy ở https://aistudio.google.com/apikey (đánh dấu bí mật). Có biến này thì server dùng Gemini thay cho Anthropic |
   | `ANTHROPIC_MODEL` / `ANTHROPIC_VERIFIER_MODEL` | (nếu dùng Claude trả phí) `claude-haiku-5-5` cho lượt duyệt, `claude-sonnet-5-5` cho lượt kiểm chứng |
   | `GOOGLE_MAPS_KEY` | (tuỳ chọn) Google Map Tiles API: bản đồ + ảnh vệ tinh Google + lớp giao thông trực tiếp |
   | `TOMTOM_API_KEY` | (tuỳ chọn) giao thông trực tiếp TomTom: lớp phủ trên bản đồ + tốc độ thực dọc tuyến khi chỉ đường (gói miễn phí 2.500 lượt/ngày) |
   | `TOMTOM_DAILY_LIMIT` | số lượt TomTom tối đa mỗi ngày cho tốc độ dọc tuyến (mặc định `2000`) |
   | `VIETMAP_DAILY_LIMIT` | số lượt gọi Vietmap tối đa mỗi ngày (mặc định `1000`; một lần tìm = 1 autocomplete + tối đa 3 tra toạ độ) |
   | `GOOGLE_CLIENT_ID` | (tuỳ chọn) OAuth Client ID loại *Web application* (Google Cloud Console → APIs & Services → Credentials); *Authorized JavaScript origins*: `https://incident404.com`. Bật nút "Đăng nhập Google" ở bảng xếp hạng và trong app (app Android còn cần OAuth client loại *Android*, xem dưới bảng). Không phải bí mật |
   | `AI_REASONING` | mức "suy nghĩ" của Gemini khi duyệt ảnh (mặc định `low` – nhanh; `off` = không gửi) |
   | `CAMERAS_FEED_URL` | (tuỳ chọn) danh sách camera giao thông chính thức dạng GeoJSON (điểm; thuộc tính `kind` = speed / red_light / traffic, `maxspeed`, `name`), nhập lại mỗi 6 giờ |
   | `OFFICIAL_FEED_URL` | (tuỳ chọn) GeoJSON thông báo chính thức (thi công, cấm đường…) – tự nhập thành cảnh báo nguồn *chính thức* |

   **Đăng nhập Google ngay trong app Android** (Credential Manager): trong **cùng project** với client web ở trên, tạo một
   OAuth client loại *Android* cho mỗi khoá ký (Google Cloud Console → *Google Auth Platform → Clients → Create client →
   Android*), package `vn.trackerrt.trackerrt`:

   | Bản cài | SHA-1 của chứng chỉ ký |
   |---|---|
   | APK trên GitLab / GitHub Releases (khoá debug của máy phát hành) | `79:87:B3:58:83:71:82:52:AF:F8:F5:03:C3:A4:0C:41:49:02:16:29` |
   | Google Play (khoá ký ứng dụng do Play giữ) | Play Console → *Test and release → App integrity → App signing* → *App signing key certificate* → SHA-1 |
   | AAB ký bằng upload key cài thẳng (thử nội bộ, không cần cho người dùng) | `0B:48:41:F0:50:25:03:F3:90:25:87:26:56:9F:0C:FC:DF:D4:2B:2D` |

   Không cần biến môi trường mới hay bản app mới: app lấy client web từ `/api/config`, Google nhận client mới sau vài phút.
   Thiếu client Android thì app ghi lý do trên thẻ đăng nhập (ví dụ "Developer console is not set up correctly") rồi mở trang
   đăng nhập web; nút "Đăng nhập trên trang web" luôn có sẵn. Kiểm tra: `GET /api/health` → `accounts.signIns`: `app` = đăng nhập trong
   app, `web` = qua trang web, `rejected` = token bị máy chủ từ chối (đếm từ lần khởi động). Tài khoản ngoài danh sách test bị Google chặn
   thì xem *Google Auth Platform → Audience*: trạng thái phải là *In production*. Lấy lại SHA-1: `keytool -list -v -keystore ~/.android/debug.keystore -alias androiddebugkey -storepass android` (APK),
   `keytool -printcert -jarfile <file>.aab` (upload key).

   Dữ liệu đường của toàn thành phố đã được đóng gói sẵn trong nhánh `deploy` (CI build từ bản OSM Geofabrik mỗi lần
   push), nên chỉ đường chạy ngay, không phụ thuộc máy chủ Overpass công cộng.

   **Giao thông**: bản đồ hiện lớp TomTom (cần `TOMTOM_API_KEY`), không còn vẽ màu riêng. Mức đông tính từ GPS ẩn danh của người dùng
   vẫn nuôi chỉ đường: đỏ = kẹt (< 8 km/h hoặc
   < 40 % tốc độ thông thoáng), vàng = chậm hơn mức bình thường *của chính đoạn đường đó trong khung giờ này* (máy chủ
   tự học theo từng giờ trong tuần, lưu ở `traffic-baseline.json`), xanh = thông thoáng.

   Mật khẩu có ký tự đặc biệt phải URL-encode (`@` → `%40`, `:` → `%3A`, `/` → `%2F`).
4. **Tên miền**: Vibe Host cấp sẵn `https://trackerrt.n1.tinhgon.xyz` (HTTPS); tên miền chính hiện tại là
   **`https://incident404.com`** (qua Cloudflare, trỏ về cùng website). Muốn dùng tên miền riêng thì gắn vào website và bật **SSL/HTTPS** của MatBao (Let's Encrypt). Nếu proxy của MatBao không gửi
   `X-Forwarded-Proto`, đặt `FORCE_HTTPS=true` để cookie luôn `Secure` và có HSTS.
5. Khởi động lại website → log có dòng `[auth] Owner "<tên>" created from environment` → đăng nhập `https://incident404.com/mod`
   và bật 2FA. (Nếu không đặt `OWNER_*`: lấy **mã thiết lập** trong log.)
6. Kiểm tra: `https://incident404.com/api/health` phải trả `"ok":true` (`"store":"mongodb"` nếu có MongoDB, `"sqlite"` nếu không – SQLite nằm trên ổ bền `/srv/trackerrt`).

Các bản app trong GitLab Release đã được build với `API_URL=https://incident404.com` (biến `API_URL` trong CI).

## 2. Không dùng Docker

```bash
cd web && npm ci && npm run build
cd ../app && flutter build web --release --base-href /app/ --pwa-strategy=none   # tuỳ chọn
cd ../server && npm ci && npm run build
NODE_ENV=production PORT=8080 node dist/index.js       # hoặc dùng pm2 / systemd
```

Đặt sau Nginx/Caddy có HTTPS. Với Nginx cần bật websocket:

```nginx
location / {
  proxy_pass http://127.0.0.1:8080;
  proxy_http_version 1.1;
  proxy_set_header Upgrade $http_upgrade;
  proxy_set_header Connection "upgrade";
  proxy_set_header Host $host;
  proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
  client_max_body_size 40m;
}
```

## 3. Realtime & độ trễ

- Socket.IO ưu tiên websocket, tự kết nối lại (500 ms → 5 s) và khôi phục phiên trong 2 phút khi rớt mạng.
- Client chỉ nhận sự kiện của **vùng đang xem** (ô ~11 km) → ít băng thông; moderator nhận toàn bộ.
- Lưới an toàn: client đồng bộ lại toàn bộ cảnh báo mỗi 60 s và khi mở lại tab/app.
- Đo thực tế trên máy dev: cảnh báo đến client 21 ms sau khi duyệt; A\* nội thành TP.HCM ~15–20 ms/tuyến (3 phương án).
- Đo trên production: ĐH KHTN → Vũng Tàu bằng ô tô 98 km (4 phương án), xe máy 114 km (3 phương án, tránh cao tốc).

## 4. Chạy nhiều instance

SQLite + trạng thái giao thông trong bộ nhớ phù hợp 1 instance (đủ cho hàng chục nghìn người dùng đồng thời trên 1 VPS).
Khi cần scale ngang: chuyển sang PostgreSQL và dùng `@socket.io/redis-adapter` + sticky session ở load balancer.

## 5. Phiên bản & cập nhật bắt buộc

`APP_VERSION` / `MIN_CLIENT_VERSION` trong `.env`: app có version nhỏ hơn `MIN_CLIENT_VERSION` sẽ hiện thông báo yêu cầu
cập nhật. Website tự nhận bản deploy mới qua `/version.json`.
