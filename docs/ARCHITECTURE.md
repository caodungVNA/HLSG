# Kiến trúc & thuật toán

```
 Android / Web (Flutter)      Wear OS (Kotlin)      Website React (/ , /editor, /mod)
                 │  REST (X-Device-Id ẩn danh)  +  Socket.IO (websocket)                          │
                 └──────────────────────────────────┬─────────────────────────────────────────────┘
                                                    ▼
                                   server (Node 24, Express, Socket.IO)
     ┌───────────────┬──────────────────────┬────────────────────────┬───────────────────────────┐
     │ GraphStore    │ TrafficState (RAM)   │ Moderation pipeline    │ MongoDB / SQLite (WAL)    │
     │ OSM → đồ thị  │ vị trí, tốc độ thực, │ ảnh → AI →    │ reports, votes, devices,  │
     │ nút giao (CSR)│ phiên dẫn đường, BPR │ hợp nhất tín hiệu      │ feedback, audit_log       │
     └──────┬────────┴──────────────────────┴───────────┬────────────┴───────────────────────────┘
            ▼                                           ▼
   graph-seed (OSM Geofabrik, đóng gói sẵn)    AI vision: Gemini (miễn phí) / Claude
   + Overpass (dự phòng, tự host được)          TomTom Traffic (tốc độ thực)
```

## 1. Đồ thị đường

- Dữ liệu `highway=*` chia ô 0,05° (~5,5 km). CI dựng sẵn toàn bộ ô từ bản OSM Việt Nam của Geofabrik (osmium) →
  `graph-seed/` gửi kèm nhánh `deploy`: trong thành phố đủ mọi đường, vùng đệm 0,25° xung quanh chỉ giữ đường chính.
  Ô thiếu mới tải từ Overpass (ô quá nặng được **chia tư đệ quy**) và tự làm mới sau `GRAPH_REFRESH_HOURS`.
- **Tuyến xa** (> 20 km): chỉ nạp đủ chi tiết quanh điểm đi/đến (±0,04°), đoạn giữa dùng đường chính → nhanh và ít RAM.
  Không tìm được đường (vd xe máy không được đi cao tốc) → tự nới rộng vùng tìm 0,25° rồi thử lại.
- **Nén nút giao**: chỉ nút giao/điểm cuối thành đỉnh, điểm hình dạng nằm trong cạnh → đồ thị nhỏ hơn ~5–10 lần
  (TP.HCM nội thành: 49k nút, 61k cạnh, dựng trong ~180 ms).
- Lưu dạng mảng định kiểu (CSR) + lưới không gian 0,005° để bắt điểm (snap) vào đoạn đường gần nhất (không chỉ nút).
- Theo phương tiện: một chiều, cấm xe máy trên cao tốc, `access=*`, phố đi bộ; tốc độ theo loại đường và `maxspeed`.
- **Cổng và chắn** (`barrier=*` trên đường) thành nút riêng của đồ thị, mang mã: mở, chưa rõ, đóng (`access=no/private`, khối bê tông), chỉ xe máy lọt.
- **Đường cắt qua nhà hoặc tường** (`ACCESS_SEALED`): khi dựng seed, đường nhỏ nào có ≥12 m nằm trong tòa nhà hoặc cắt ngang tường/rào mà không có nút chung thì
  bị đánh dấu. Bỏ qua cầu, hầm, đường có mái che và đường từ cấp `tertiary` trở lên (ở đó thường do bản đồ vẽ lệch). Chỉ dùng tòa nhà vẽ bằng `way`; nhà vẽ bằng `multipolygon` chưa tính.
- **Lối chỉ để đến nơi** (`ACCESS_LOCAL`): lối xe, bãi đỗ, `access=destination/customers/permit`.
- **Luật rẽ** (`restrictions.json.gz`): từ đường nào, qua nút nào, sang đường nào; theo loại xe (`except=motorcycle…` rất phổ biến ở đây) và theo giờ Việt Nam. Luật đi qua một
  `way` (744 luật) chưa hỗ trợ.

## 2. A\* trên cung có hướng

`f(s) = g(s) + h(s)`, với `g` là **thời gian di chuyển** tích luỹ và `h = khoảng cách đường chim bay / vận tốc ước lượng`.
Trạng thái là "vừa đi xong một cung có hướng" chứ không phải "đang ở nút giao", nên một nút giao có thể được tới theo nhiều hướng. Đây là điều kiện để luật cấm rẽ đúng: khi cấm
rẽ trái, tuyến phải vòng qua khối nhà rồi quay lại **chính nút đó** từ hướng khác, điều mà tìm kiếm theo nút giao đã loại vì coi nút là "đã thăm". Điểm đầu/cuối nằm giữa đoạn
đường là các trạng thái nguồn và một **trạng thái đích ảo**. Hàng đợi ưu tiên là binary heap trên `Float64Array`.

Chi phí một cung:

```
thời_gian = độ_dài / min(tốc_độ_loại_đường, tốc_độ_GPS_thực_tế)       (tốc độ thực từ ≥3 mẫu trong 5 phút)
          × hệ_số_cảnh_báo   (công trình ×4, rào metro ×6, ngập ×5, kẹt ×2,2, đường chặn ×1000; theo mức độ)
          × BPR = 1 + 0.15·(v/c)^4                                    (v = số người đang dẫn đường trên cạnh × CROWD_SCALE)
          × mức_không_muốn   (chỉ khi chọn tuyến, không vào thời gian hiển thị)
```

`mức_không_muốn`: đường cắt qua nhà/tường ×8; lối chỉ để đến nơi ×5 (×1,5 trong 350 m quanh điểm đi/đến); `service` không tên ×2,5 (×1,2 quanh hai đầu), có tên ×1,1. Ô tô thêm ×1,6
trên `service`, ×1,3 trên đường dân cư không tên vì hẻm thường không vừa xe.

Chi phí qua một nút (giây, xe máy; đường xe chạy bên phải nên rẽ trái cắt ngang luồng ngược chiều):

| | Đi thẳng | Rẽ phải | Rẽ trái | Gắt | Quay đầu | Cổng đóng | Cổng chưa rõ |
|---|---|---|---|---|---|---|---|
| Khi chọn tuyến | 0 | 3 | 8 | 12 | 30 | 900 | 90 |
| Thời gian hiển thị | 0 | 3 | 8 | 12 | 30 | 30 | 15 |

Ô tô: rẽ phải 5, rẽ trái 12, gắt 18, quay đầu 45. Rẽ bị cấm là vô hạn; nếu vì thế không còn đường tới đích thì coi như bản đồ sai và bỏ qua luật cấm.

**Bắt điểm đầu/cuối** (`snapEnd`): không lấy thẳng đường gần nhất, vì đó thường là lối xe, con hẻm sau nhà hoặc cầu vượt. Trong 150 m: đường ghi trong địa chỉ thắng mọi đường khác;
còn lại chấm điểm theo khoảng cách cộng phần phạt (`service` không tên +35 m, lối chỉ để đến nơi +40 m, đường nối/cao tốc +80 m, cầu/hầm +40 m, cắt qua nhà +200 m). Địa chỉ có
số kiểu `87/4` nghĩa là trong hẻm, nên bỏ phần phạt đường nhỏ. Điểm xuất phát không có địa chỉ (GPS) chỉ phạt một nửa. Địa chỉ lấy từ `address` của địa điểm web gửi lên, hoặc tra
trong danh bạ theo toạ độ (app chỉ gửi toạ độ).

**Tốc độ.** `h` dùng vận tốc ước lượng (xe máy 32 km/h, ô tô 50 km/h, giảm theo giờ cao điểm, tối thiểu ×0,5) thấp hơn tốc độ tối đa thật, nên tuyến không còn bảo đảm tối ưu tuyệt đối
nhưng xét ít đường hơn hẳn. Các phương án thay thế dùng ×0,6 vì chỉ cần khác biệt và hợp lý. Chuyến > 5 km chỉ dùng đường dưới cấp `tertiary` trong bán kính 1,5 km (hoặc 20% quãng đường)
quanh hai đầu. Đo trên 300 chuyến thật ở máy phát triển, so với tìm kiếm chính xác:

| | Trung vị / p90 xe máy (ms) | Chậm hơn tối ưu | Trung vị / p90 ô tô (ms) | Chậm hơn tối ưu |
|---|---|---|---|---|
| Bản cũ (cao điểm) | 103 / 191 | – | 138 / 238 | – |
| Bản mới, cao điểm | 22 / 52 | 1,6% (p95 5,5%, tệ nhất 12%) | 49 / 110 | 0,5% (p95 2,2%, tệ nhất 6%) |
| Bản mới, buổi trưa | 13 / 33 | 0,5% (p95 2,6%, tệ nhất 8%) | 32 / 80 | 0% |
| Bản mới, ban đêm | 14 / 33 | 0,5% (p95 2,7%, tệ nhất 10%) | 33 / 84 | 0% |

Máy chủ không dựng lại đồ thị (10–12 s trên host 0,5 CPU) nếu hai đầu nằm trong ô đã nạp đủ đường và đường thẳng giữa chúng đều đã nạp (`GraphStore.covers`); chỉ khi không tìm được tuyến
mới nạp thêm. TomTom chỉ được chờ 120 ms: số đã có trong cache kịp dùng ngay, phần đang tải về giữ cho lần tìm sau.

## 3. Phương án thay thế & chia tách đám đông

1. Tìm tuyến tốt nhất, rồi chạy thêm các biến thể theo mục đích: **Ít kẹt xe nhất** (phạt nặng đoạn đỏ/vàng), **Đường lớn,
   dễ đi** (ưu tiên trục chính), **Ngắn nhất** (theo quãng đường), và **phạt** (×1,45) các cạnh đã dùng → *Tuyến khác*.
   Tối đa 5 phương án; loại tuyến trùng > 72% hoặc chậm hơn 60% + 2 phút.
2. Mỗi tuyến báo: thời gian (có giao thông/cảnh báo), thời gian lúc thông thoáng, **số người dùng khác đang đi tuyến
   tương tự**, số cảnh báo trên tuyến, có đi qua đoạn bị chặn không.
3. **Đề xuất xác suất**: trong các tuyến chậm hơn tối đa 15%, chọn ngẫu nhiên theo softmax của (thời gian × mức đông).
   Nhờ vậy khi nhiều người cùng hỏi đường, họ được **chia ra nhiều tuyến** thay vì dồn vào một tuyến rồi lại kẹt.
4. Khi người dùng bắt đầu dẫn đường, các cạnh của tuyến được đăng ký vào `TrafficState` → ảnh hưởng tới các truy vấn sau.
5. Một cảnh báo mới được duyệt trên tuyến đang đi → server đẩy `reroute:suggested` → app tự tính đường mới.

## 4. Dẫn đường từng bước (client)

Chiếu vị trí GPS lên polyline tuyến → bước hiện tại, khoảng cách tới điểm rẽ, thời gian còn lại, giờ đến.
Lệch tuyến > 45 m (+ sai số GPS) **3 lần liên tiếp** → tự tính lại. Thông báo giọng nói VI/EN ở 500 m, 150 m và tại chỗ rẽ
(mỗi mốc một lần). Giữ màn hình sáng khi dẫn đường.

**Giọng tiếng Việt (1.0.44).** Câu nói được đọc bằng giọng tiếng Việt cài trên máy nếu có (web ưu tiên giọng "Natural / Online / Google", ví dụ HoaiMy trên Edge; app Android chuyển sang bộ đọc Google khi bộ đọc mặc định như của Samsung không có tiếng Việt). Máy không có giọng Việt sẽ đọc chữ Việt bằng giọng Anh, nên khi đó client phát bản ghi MP3 từ `GET /api/tts?lang=vi&q=…` (`server/src/tts.ts`: lấy từ dịch vụ đọc văn bản công khai của Google Dịch, không cần khoá, chia câu dài thành đoạn ≤180 ký tự rồi nối lại, giữ 400 câu gần nhất trong bộ nhớ, giới hạn 60 lần/phút). Mất mạng thì quay về giọng của máy. "km/h" được đọc là "ki lô mét một giờ".

## 5. Kiểm duyệt đóng góp – tránh duyệt sai

| Lớp | Cơ chế |
|---|---|
| Đầu vào | Kiểm tra định dạng ảnh bằng magic bytes, ≤ 8 MB, ≤ 4 ảnh, **xoá EXIF/GPS**; giới hạn tần suất theo thiết bị + IP |
| Trùng lặp | Báo cáo cùng loại trong 150 m → gộp thành phiếu xác nhận; ảnh (SHA-256) từng bị từ chối → loại |
| Vị trí | So vị trí người gửi với vị trí báo cáo (ngưỡng theo loại); thiếu GPS → không được tự duyệt |
| AI (tùy loại AI, vision) | Đánh giá ảnh + mô tả + ngữ cảnh, trả về JSON có cấu trúc: quyết định, độ tin cậy, loại phát hiện, dấu hiệu đáng ngờ (ảnh chụp màn hình, ảnh mạng/AI, trong nhà…). Mô tả người dùng được coi là **dữ liệu**, không làm theo chỉ dẫn trong đó |
| Tốc độ | Lượt 2 chạy **song song** với lượt 1; Gemini dùng `reasoning_effort=low` (`AI_REASONING`); tối đa 3 lượt gọi cùng lúc, giãn 0,8 s; model bận (429/503) hoặc treo > 30 s → chuyển model dự phòng ngay và **bỏ qua model đó 10 phút**. Xong là báo ngay cho người gửi (sự kiện `report:reviewed` tới đúng thiết bị) |
| Có ảnh: 2 lượt AI | Lượt 1 approve ≥ 0,9 + đúng loại + cảnh đường thật + không dấu hiệu đáng ngờ + không cờ → chạy **lượt 2 phản biện độc lập** (không thấy kết quả lượt 1, nhiệm vụ là tìm lý do báo cáo sai). Chỉ tự đăng khi lượt 2 đồng ý ≥ 0,8 và không còn nghi ngại. Lỗi gọi AI → không tự đăng (fail closed) |
| Không ảnh: bằng chứng độc lập | Lời kể một mình **không bao giờ** đủ để tự đăng, dù AI tin đến đâu. Cần ≥ 1 thiết bị khác ở gần xác nhận, hoặc **tốc độ GPS thực** quanh điểm đó < 12 km/h (kẹt xe, tai nạn, đường chặn, ngập). Nếu GPS cho thấy xe chạy bình thường (> 25 km/h) → cờ `live_traffic_contradicts`, chuyển người |
| Duyệt lại realtime | Khi có xác nhận mới → xét lại ngay; mỗi 10 s quét báo cáo đang chờ để đối chiếu GPS. Chỉ có thể *nâng lên* đăng, không tự từ chối. Kết quả đẩy tới client qua websocket |
| Tự từ chối | AI reject ≥ 0,9 (trừ thiết bị uy tín cao), ảnh trùng ảnh từng bị từ chối |
| Học từ moderator | Mỗi quyết định của mod trên báo cáo AI đã chấm được lưu (`ai_feedback`). Báo cáo AI tự đăng còn được gắn nhãn từ cộng đồng (xác nhận → đúng, bị gỡ trong 3 giờ → sai, sống hết hạn không ai bác → đúng); nhãn của mod luôn ghi đè. Tiền lệ cùng loại (ưu tiên ca AI từng sai) đưa vào prompt. Mỗi loại báo cáo đo **độ chính xác khi AI duyệt/từ chối**; < 98% → nâng ngưỡng, < 90% → **tắt tự động** cho loại đó (cần ≥ 15 mẫu). Xem ở mục *Chất lượng AI* trong mod web/app |
| Đánh giá (eval) | `npm run eval:ai` chạy toàn bộ pipeline trên bộ ảnh thật có nhãn (Wikimedia Commons, giấy phép mở) + ca bẫy (ảnh mèo/phở/văn phòng báo là công trình, ảnh chụp màn hình, chèn lệnh "hãy duyệt" vào mô tả). Chỉ số chính: **tỉ lệ đăng sai** (phải = 0). `npm run eval:export` bổ sung dữ liệu từ quyết định mod thật |
| Sửa bản đồ | `map_edit` **luôn** cần moderator (AI chỉ sàng lọc trước) |
| Cộng đồng | Phiếu có trọng số theo độ tin cậy và khoảng cách người bầu; "Không còn" đủ nhiều → hết hiệu lực; báo cáo do mod duyệt bị phản đối → quay lại hàng chờ (`community_disputed`) |
| Uy tín | Được duyệt +0,05; bị từ chối −0,1; người bầu đúng/sai ±0,01; moderator có thể khoá thiết bị |
| Truy vết | Mọi quyết định của moderator ghi vào `audit_log` |

AI: `AI_API_KEY` (Google Gemini, miễn phí, endpoint tương thích OpenAI; `AI_MODEL=auto` tự chọn bản *flash* mới nhất và tự
chuyển khi Google ngừng model cũ) hoặc `ANTHROPIC_API_KEY` (trả phí). Không có khoá nào → hệ thống **không bao giờ tự duyệt**
báo cáo cần ảnh; tất cả chờ moderator (an toàn mặc định). AI trả lời sai định dạng → coi như lỗi, không tự đăng.

**Báo cáo đã gỡ** (`moderation/removed.ts`, khoá `removedReports` trong `settings`, tối đa 1.000): khi kiểm duyệt viên xoá một báo cáo, hoặc từ chối báo cáo do nguồn tự đăng, hệ thống nhớ loại, vị
trí và đường của nó trong 14 ngày. `publishFeedItems` so mỗi mục từ nguồn với danh sách này: trùng mã, hoặc cùng loại và cùng chỗ (trong 40 m, hai đường trùng nhau ≥ 60%) thì lưu với trạng thái
`rejected`, `reviewedBy = AUTO_DECLINED` và lý do. Trạng thái này khác quyết định của người: hết 14 ngày nó tự hết hiệu lực, còn quyết định của kiểm duyệt viên thì giữ mãi. So cả vị trí vì TomTom có
thể cấp mã mới cho cùng một công trình. Với người gửi, chỉ chặn đúng thiết bị đã gửi báo cáo bị gỡ; người khác báo cùng chỗ vẫn qua quy trình thường. Duyệt một báo cáo sẽ xoá dấu vết ở chỗ đó.

**Tìm kiếm báo cáo** (`moderation/find.ts`, `GET /api/mod/reports?q=`): quét 5.000 báo cáo mới nhất ở máy chủ, trả tối đa 300 kết quả, không phân biệt dấu. Trang web lọc ngay trên danh sách đã tải
trong lúc chờ câu trả lời (sau 300 ms ngừng gõ).

## 6. Màu giao thông

Từ 1.0.38 web và Android **không vẽ** các màu này nữa: giao thông trên bản đồ là lớp TomTom. Mô hình dưới đây vẫn nuôi chỉ đường; `/mod` xem
qua `traffic:all` (máy chủ chỉ dựng khung khi có moderator đang xem), đồng hồ Wear OS đọc `GET /api/traffic`.

| Màu | Ý nghĩa |
|---|---|
| 🟢 Xanh | Thông thoáng |
| 🟡 Vàng | Chậm hơn mức bình thường **của chính đoạn đó trong giờ này của tuần** |
| 🔴 Đỏ | Kẹt: < 8 km/h hoặc < 40 % tốc độ thông thoáng |

- Nguồn trực tiếp: GPS ẩn danh của người dùng TrackerRT (≥ 3 mẫu / 5 phút) và **TomTom Flow Segment Data** lấy mẫu dọc
  tuyến khi chỉ đường (giới hạn `TOMTOM_DAILY_LIMIT`, cache 3 phút) – có mẫu mới thì tuyến được tính lại.
- Mức "bình thường" được **tự học** theo từng đoạn × 168 giờ trong tuần, lưu `DATA_DIR/traffic-baseline.json`.
- Chưa có dữ liệu trực tiếp → mô hình giờ cao điểm TP.HCM (7–9 h, 17–19 h ngày thường trên trục chính), vẽ **nét đứt**.
- Lớp phủ TomTom / Google (khi có key) bật sẵn trong menu *Lớp bản đồ*.
- **Toàn thành phố**: bộ định tuyến chỉ giữ vài chục ô đường trong RAM, nên màu dự đoán khi thu nhỏ bản đồ lấy từ
  `graph-seed/arterials.json.gz` (≈ 14 nghìn đoạn trục chính, ~200 KB, tạo bằng `npm run build:arterials`). Khung nhìn lớn
  chỉ trả trục lớn (bỏ nhánh nối), khung nhỏ dùng đồ thị chi tiết và bù trục chính cho phần chưa nạp → không bao giờ
  "chỉ một vùng có màu". Web làm mới mỗi 2 phút + khi di chuyển bản đồ; app Flutter vẽ thêm lớp dự đoán (nét đứt);
  đồng hồ tải theo đúng khung đang nhìn, 30 s/lần. Màu trực tiếp (GPS, TomTom) vẫn đến qua socket mỗi vài giây.

### Thẻ thông tin đường (`GET /api/road?lat&lng`)

Đoạn đường gần điểm bấm nhất → tình trạng hiện tại, 168 tỉ lệ tốc độ theo giờ trong tuần (học từ GPS khi đủ mẫu, nếu không
theo mô hình), 3–4 khung giờ thường kẹt nhất, trung bình theo thứ, và trung bình đo được 7 / 30 ngày (máy chủ lưu tốc độ
trung bình theo ngày của từng đoạn trong 35 ngày, cùng file `traffic-baseline.json`).

### Camera phạt nguội

`graph-seed/cameras.json.gz` (OSM: `highway=speed_camera`, `enforcement`, `man_made=surveillance` vùng giao thông) + báo
cáo "Camera phạt nguội" đang hiệu lực + camera do moderator thêm (`settings.customCameras`) + `CAMERAS_FEED_URL`.
`/api/route` gắn `cameras` (chỉ camera tốc độ / đèn đỏ cách tuyến ≤ 30 m, kèm khoảng cách từ điểm đầu) cho từng phương án;
app đọc cảnh báo khi tới gần.

### Camera giao thông của thành phố (1.0.36, xem trong popup từ 1.0.37)

`server/src/city-cameras.ts`, dữ liệu `city-cameras-data.ts` (sinh từ CSV nhóm cung cấp bằng `npm run import:city-cameras`).
`GET /api/city-cameras` trả `{ viewer, cameras: [{ id, name, lat, lng }] }`; `viewer + id` là trang player của cổng thành phố.
Bấm một chấm: web nhúng trang đó vào popup (iframe `sandbox`, CSP `frame-src`), Android mở trong WebView ngay trong bảng (chỉ đi
trong trang đó), đóng lại là dừng. Máy chủ **không gọi** cổng; hình đi thẳng từ thành phố tới máy người xem, nên HLSG không nhận,
không lưu và AI không đọc hình (lớp AI đọc hình đã gỡ ở 1.0.18, cần đơn vị quản lý cho phép). Chỉ nhúng cả trang, không dùng riêng
link ảnh của cổng; link stream `:8007` trả 403, không dùng.
`settings.site.cityCameras` (công tắc trong `/mod`) → `config.cityCameras`: tắt là web và app bỏ lớp, API trả danh sách rỗng.
Vẽ: icon vẽ sẵn đóng dấu lên một canvas riêng trên web (`pane cityCams`, không nhận sự kiện chuột), một lệnh `drawAtlas` trên Android; ở
zoom 12–13 mỗi ô màn hình một camera; chạm thì tìm icon gần nhất trong tầm ngón tay. `/api/city-cameras` gửi bản nén sẵn (`packedCityCameras`). Không nằm trong `allCameras()` nên không vào cảnh báo camera phạt nguội.

### Chốt chặn, công trình đang diễn ra

`incidents.ts`: TomTom Traffic Incidents (2 lượt gọi / 30 phút cho vùng đô thị) → đường cấm, công trình, đóng làn, tai nạn,
ngập, kèm ngày kết thúc; đăng thẳng như nguồn chính thức (hệ số phạt định tuyến theo loại), cập nhật tại chỗ, tự hết hạn
khi TomTom gỡ. Cùng cơ chế với `OFFICIAL_FEED_URL` (GeoJSON của cơ quan quản lý, khi có).

### Giao thông công cộng và biển tốc độ

- `npm run build:transit`: quan hệ tuyến OSM (subway / light_rail / train / bus) → 2 tuyến metro, 168 tuyến buýt, ~4.500
  trạm; rút gọn đường bằng Douglas–Peucker. `/api/transit` (tuyến), `/api/transit/stops?bbox` (trạm ở mức đường phố).
- Khi nạp, máy chủ nối các mảnh chạm nhau của cùng một tuyến thành đoạn dài (`chainSegs` trong `server/src/transit.ts`, 1.0.45): dữ liệu giữ
  mỗi way OSM là một mảnh nên 168 tuyến buýt từng là ~31.000 mảnh 2–3 điểm; nay ~1.200 đoạn, cùng hình vẽ, `/api/transit?modes=bus`
  nhẹ từ 1,5 MB còn 0,87 MB.
- `/api/speed-limits?bbox`: một biển cho mỗi đoạn OSM có `maxspeed`, gộp biển cùng đường + cùng tốc độ trong 300 m và
  hai chiều đường tách riêng (≤ 120 m).

### Gắn điểm vào mạng đường

Đồ thị nạp theo ô nên có thể gồm nhiều mạng rời (đường nội bộ, vùng bị tách khi ô ở giữa bị giải phóng). Union-find
tính các mạng liên thông theo từng loại xe; điểm đi và điểm đến được gắn vào **mạng lớn nhất có mặt ở cả hai đầu** →
không còn lỗi "không tìm được tuyến" do bám nhầm đường cụt.

## 7. Tìm kiếm

Chỉ mục offline trên server: `places.json.gz` + `streets.json.gz` (OSM) và `overture.json.gz` (~137 nghìn địa điểm
Overture Maps – cửa hàng, chung cư, văn phòng…; đã lọc tin rao vặt, bỏ trùng với OSM, xếp hạng sau OSM). Bỏ dấu, `đ → d`,
`sĩ = sỹ`, mở rộng viết tắt tiếng Việt (ĐH, SP, TP, Q., BV, hagl, pmh…) và tên tắt tiếng Anh (HCMUE, HCMUS, UEH…), khớp
tiền tố, ưu tiên nơi gần. Gợi ý offline hiện trong ~0,15 s; song song (tối đa 2,5 s) hỏi các nguồn trực tuyến **TomTom
Search, Esri, Nominatim, Photon** – nguồn lỗi 3 lần liên tiếp tạm nghỉ 10 phút; địa điểm tìm thấy trực tuyến được **tự
học** vào chỉ mục (trừ Esri). Địa chỉ có số nhà phải khớp số nhà + tên đường và nằm trong 5 km quanh khu vực được nhắc.

- **Địa giới 2025**: phường mới là `place=suburb` trong OSM; "Quận …", "Huyện …", "Phường <số>", "Khu phố <số>" bị loại
  khỏi chỉ mục; địa chỉ được làm sạch (bỏ quận/phường số) và gắn phường mới gần nhất.
- **Nhiều cơ sở**: kết quả cùng một trường (khác hậu tố "cơ sở …", "CS …") được gom cạnh nhau, cơ sở chính trước.
- **Địa điểm do moderator thêm** (lưu trong `settings.customPlaces`, quyền `places.manage`) được thêm thẳng vào chỉ mục
  đang chạy (không dựng lại toàn bộ ~180 nghìn mục).
- **Vietmap**: autocomplete v4 → tra toạ độ (place v4) cho 3 kết quả đầu, chạy song song với các nguồn
  khác trong giới hạn 2,5 s; reverse v4 đứng đầu khi tra địa chỉ một điểm. Có hạn mức lượt gọi mỗi ngày; kết quả không lưu lại.
- **Địa điểm người dùng gửi** (`POST /api/places/suggest`, tối đa 10/ngày/thiết bị, lưu ở `settings.placeSuggestions`):
  chờ moderator duyệt (`/api/mod/place-suggestions`); khi gửi, server đánh dấu `duplicateOf` nếu chỉ mục đã có tên giống
  trong bán kính 150 m. Duyệt → thành địa điểm moderator; "Xoá dữ liệu của tôi" xoá các gợi ý còn chờ.

- **Số nhà**: `227 Nguyễn Văn Cừ`, `số 12/3A đường Lê Lợi, Q1` → tách số nhà, tìm tên đường (bỏ phần sau dấu phẩy nếu cần),
  trả về "227 Nguyễn Văn Cừ · Khu phố 16" cho từng đoạn đường trùng tên (phường/khu phố gần nhất để phân biệt), ưu tiên
  đúng dấu như người gõ ("Cừ" trước "Cự") và đường chính trước hẻm. Chỉ gõ số (`45`) → số đó trên các đường gần vị trí
  người dùng / tâm bản đồ. Vị trí là **dự kiến** (điểm giữa đoạn đường) – nguồn `osm-house`.
- **Khớp mềm**: truy vấn ≥ 3 từ mà không khớp hết → chấp nhận khớp ≥ 60 % số từ, phạt theo độ hiếm (IDF) của từ bị thiếu
  ("rẫy" quan trọng hơn "quận").

### Chốt chặn: tự kiểm chứng

Chỉ nhận sự cố TomTom ở mức "chắc chắn / có khả năng"; đường cấm mà GPS của người dùng TrackerRT đang cho thấy xe chạy
bình thường (> 25 km/h) thì không đăng. Moderator từ chối một mục từ nguồn ngoài thì quyết định đó được giữ – lần đồng bộ
sau không bật lại.

### Song ngữ

AI trả lý do, tiêu đề và mối lo ngại bằng cả tiếng Việt và tiếng Anh; báo cáo lưu `i18n.{vi,en}.{title,description}`
(nguồn TomTom tạo sẵn cả hai). Web, app và trang mod hiện bản đúng ngôn ngữ người xem, không có thì hiện nguyên văn.
Lượt AI phản biện chạy **song song** với lượt đầu → báo cáo có ảnh được duyệt nhanh gần gấp đôi.

### Quyền riêng tư

`DELETE /api/device/data` (nút *Xoá dữ liệu của tôi*) xoá báo cáo + ảnh, phiếu xác nhận, góp ý và bản ghi thiết bị của
mã thiết bị gọi; trang `/privacy` và `/delete-data` mô tả chi tiết.

## 8. Chế độ bảo trì

Lưu trong bảng/collection `settings` (khoá `maintenance`: bật/tắt, thông báo, giờ dự kiến, người bật). Khi bật:
API công khai trả **503** + trạng thái bảo trì (trừ `/api/health`, `/version`, `/config`, `/maintenance`, `/auth`,
`/team`, `/mod`); server phát sự kiện `maintenance` tới mọi socket → web chuyển sang `/maintenance`, app Flutter hiện màn
hình bảo trì; cả hai kiểm tra lại mỗi 30 s và tự quay về bản đồ khi tắt. Quyền `site.maintenance` (owner luôn có).

**Tạm dừng hoạt động (end of life)** là công tắc riêng (khoá `endOfLife`, cùng quyền, `PUT /api/mod/end-of-life`). Với client, nó đi qua đúng đường của bảo trì: `maintenance.public()` trả
`on: true` kèm `endOfLife: true`, nên app đã cài hiện lời nhắn trên màn hình bảo trì mà không cần cập nhật. Khác với bảo trì ở hai điểm:

- **Tự trỏ ở máy chủ**: `endOfLifeRedirect` trả 302 `no-store` về `/tam-dung` cho mọi trang (kể cả người chưa từng tải app web, và qua service worker), trừ `/mod`, `/info`, `/privacy`,
  `/delete-data`, `/xep-hang/toi` và các file tĩnh. Danh sách trang mở phải giống `MaintenanceGate` ở web.
- **Không chặn xoá dữ liệu**: API vẫn mở `/account/*` và `DELETE /device/data`, vì dịch vụ có thể dừng lâu mà Google Play vẫn yêu cầu xoá được dữ liệu.

## 9. Realtime

Socket.IO, phòng theo vùng (ô 0,1°) → mỗi client chỉ nhận cảnh báo/giao thông nơi đang xem. Sự kiện:
`report:upsert`, `report:remove`, `traffic` (ô mật độ ~220 m, 3 s/lần), `reroute:suggested`; moderator thêm
`queue:changed`, `stats`, `traffic:all`. Vị trí người dùng **chỉ nằm trong RAM** và hết hạn sau 2 phút.

## Tài khoản đóng góp và bảng xếp hạng (1.0.24)

- **Đăng nhập Google** (tuỳ chọn, `GOOGLE_CLIENT_ID`): trình duyệt nhận ID token từ Google Identity Services; máy chủ tự kiểm
  tra bằng khoá công khai của Google (RS256, `google-id-token.ts`: tải lúc khởi động, làm mới nền; đúng `aud`, `iss`, còn hạn), tạo phiên riêng (cookie `hlsg_acct`,
  HttpOnly, 90 ngày, lưu bản băm SHA-256). Không lưu email; tên công khai = tên + chữ cái đầu của họ, sửa được.
- **Điểm**: báo cáo chuyển sang *đang hiện* (AI, cộng đồng hay moderator duyệt) +10 · lần đầu xác nhận "vẫn còn" một cảnh báo
  đang hiện +2 · địa điểm gợi ý được duyệt +15. Điểm cộng cho mọi thiết bị đã liên kết với tài khoản; khi liên kết lần đầu,
  các báo cáo đã duyệt trước đó của thiết bị cũng được tính.
- **App Android** (1.0.35): tab *Hồ sơ* đăng nhập ngay trong app. Credential Manager (`MainActivity.kt`, kênh
  `vn.trackerrt/google`) mở bảng tài khoản Google của máy với `serverClientId` = client web `GOOGLE_CLIENT_ID` (app đọc từ
  `/api/config`), trả về ID token; app gửi `POST /api/account/google` kèm mã thiết bị, máy chủ kiểm tra như trên rồi gắn
  thiết bị vào tài khoản. Google chỉ cấp token khi gói `vn.trackerrt.trackerrt` + SHA-1 khoá ký có OAuth client Android
  trong cùng project (`docs/DEPLOY.md`).
- **Wear OS** và điện thoại không đăng nhập trong app được (không có Google Play services…): xin **mã liên kết một lần**
  (10 phút) rồi mở web để đăng nhập Google. Các app đọc `GET /api/account/device` để hiện hồ sơ,
  `POST /api/account/device/unlink` để đăng xuất khỏi máy, `POST /api/account/device/delete-account` để xoá tài khoản (tài
  khoản tạo được trong app thì xoá được trong app). Báo cáo từ app tính cho đúng tài khoản. Không ai liên kết được thiết
  bị của người khác.
- Tài khoản nạp hết vào RAM khi khởi động (bảng `accounts` SQLite / collection `accounts` MongoDB). "Xoá dữ liệu của tôi"
  gỡ thiết bị khỏi tài khoản; "Xoá tài khoản" xoá tên, ảnh, điểm (báo cáo vẫn ở lại, ẩn danh).
- API: `GET /api/leaderboard`, `GET /api/accounts/:id`, `GET|PATCH|DELETE /api/account/me`, `POST /api/account/google`,
  `POST /api/account/logout`, `POST /api/account/link-code`, `POST /api/account/link`, `GET /api/account/device`,
  `POST /api/account/device/unlink`, `POST /api/account/device/delete-account`.

## Tiến độ metro (1.0.24)

`server/src/metro-projects.ts`: trạng thái từng tuyến (đang khai thác / thi công / giải phóng mặt bằng / chuẩn bị), mốc thời
gian và **nguồn báo chí** cho từng mục (thành phố chưa có dữ liệu mở); `GET /api/metro/projects`. Web: menu ☰ → *Tiến độ các
tuyến metro*; app: nút lớp bản đồ → *Tiến độ các tuyến metro*. Cập nhật bằng cách sửa file và `METRO_UPDATED_AT`.

## Khởi động nhẹ và hiệu năng bản đồ (1.0.24)

- Vài giây đầu chỉ có bản đồ nền + cảnh báo; metro, biển tốc độ, lớp TomTom bật khi trình duyệt rảnh
  (`requestIdleCallback`, tối đa 2,5 s) hoặc ngay lần chạm đầu tiên. App Android: tuyến metro/xe buýt tải sau 1,8 s.
- Điện thoại: bản đồ vector vẽ ở mật độ điểm ảnh ≤ 1,5x, cập nhật mỗi 32 ms khi đang kéo; ghim ẩn trong lúc zoom; ô TomTom
  tải khi bản đồ dừng.
- Lần đầu vào web: style, sprite, font và tile của khung nhìn đầu tải song song với thư viện bản đồ. Lần sau: khởi động từ bản config đã
  lưu, dữ liệu bản đồ lấy từ service worker, request của trang đi ngay nhờ navigation preload (`web/public/sw.js`). Android: tile nền lưu trên đĩa (`core/tile_cache_io.dart`), khởi động từ config và danh sách
  camera đã lưu.
- App Flutter (APK và /app, 1.0.45): flutter_map 7 bỏ toạ độ đã chiếu của một lớp đường mỗi khi widget lớp đó được cập nhật, nên
  mỗi `setState` của màn hình bản đồ từng chiếu lại hàng chục nghìn điểm xe buýt. `TrtMap` giữ nguyên widget của từng lớp khi dữ liệu
  của nó không đổi (`keep`, so danh sách theo danh tính; màn hình giữ danh sách tuyến và báo cáo ổn định), các lớp gọi callback mới nhất
  qua `_Live`. Lớp nặng ẩn khi chụm/zoom bằng `Offstage` (giữ trạng thái) thay vì gỡ ra, cờ "đang zoom" tự tắt sau 220 ms đứng yên.
  Mạng xe buýt vẽ một lần: các đoạn nhiều tuyến dùng chung gộp làm một (~15.000 đoạn thay vì ~40.000), nối thành đường dài, giản lược
  0,8 px, không kiểm tra chạm khi vẽ; chạm vào tuyến được dò lúc chạm (tuyến gần nhất trong 12 px, nhường metro nếu metro gần hơn).
  Đo trên /app với CPU chậm 4 lần, bật xe buýt + metro, 8 lần kéo và lăn chuột: tổng thời gian khung giật 91 s → 12,8 s, khung lâu nhất
  1,3 s → 0,23 s, không còn khung nào trên 250 ms (trước 125).
