# Triển khai (deploy)

## 1. Máy chủ Docker (khuyên dùng)

Yêu cầu: VPS Linux (2 vCPU / 4 GB RAM trở lên cho TP.HCM; thêm 8 GB nếu tự host Overpass), Docker + Compose, tên miền trỏ về VPS.

```bash
git clone <repo> trackerrt && cd trackerrt
cp .env.example .env
#   DOMAIN=map.example.com
#   MOD_TOKENS=admin:<openssl rand -hex 24>
#   ANTHROPIC_API_KEY=sk-ant-...         (bật AI duyệt; bỏ trống => mọi báo cáo chờ moderator)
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

- Mặc định (không cần khoá): OpenStreetMap, OSM tối, OSM Humanitarian, Esri. Lưu lượng lớn → đặt `OSM_TILE_URL`
  về tile server/CDN của bạn (chính sách sử dụng tile OSM công cộng có giới hạn).
- Có khoá thì tự hiện thêm trong menu *Lớp bản đồ*: `MAPBOX_TOKEN`, `GOOGLE_MAPS_KEY` (Map Tiles API – server tự tạo
  session và làm mới), `GOONG_TILE_URL`/`GOONG_API_KEY`, `MAP4D_TILE_URL`/`MAP4D_KEY`.
- Tìm kiếm địa điểm thử lần lượt Goong → Mapbox → Google → Nominatim.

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

## 4. Chạy nhiều instance

SQLite + trạng thái giao thông trong bộ nhớ phù hợp 1 instance (đủ cho hàng chục nghìn người dùng đồng thời trên 1 VPS).
Khi cần scale ngang: chuyển sang PostgreSQL và dùng `@socket.io/redis-adapter` + sticky session ở load balancer.

## 5. Phiên bản & cập nhật bắt buộc

`APP_VERSION` / `MIN_CLIENT_VERSION` trong `.env`: app có version nhỏ hơn `MIN_CLIENT_VERSION` sẽ hiện thông báo yêu cầu
cập nhật. Website tự nhận bản deploy mới qua `/version.json`.
