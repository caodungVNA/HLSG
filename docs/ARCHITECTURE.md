# Kiến trúc & thuật toán

```
 Android / iOS / iPadOS / Windows / Linux / macOS / Web (Flutter)      Wear OS (Kotlin)      Website React (/ , /editor, /mod)
                 │  REST (X-Device-Id ẩn danh)  +  Socket.IO (websocket)                          │
                 └──────────────────────────────────┬─────────────────────────────────────────────┘
                                                    ▼
                                   server (Node 24, Express, Socket.IO)
     ┌───────────────┬──────────────────────┬────────────────────────┬───────────────────────────┐
     │ GraphStore    │ TrafficState (RAM)   │ Moderation pipeline    │ SQLite (node:sqlite, WAL) │
     │ OSM → đồ thị  │ vị trí, tốc độ thực, │ ảnh → AI (Claude) →    │ reports, votes, devices,  │
     │ nút giao (CSR)│ phiên dẫn đường, BPR │ hợp nhất tín hiệu      │ feedback, audit_log       │
     └──────┬────────┴──────────────────────┴───────────┬────────────┴───────────────────────────┘
            ▼                                           ▼
   Overpass API (OSM, tự host được)            Anthropic API (vision)
```

## 1. Đồ thị đường

- Tải dữ liệu `highway=*` theo ô 0,05° (~5,5 km) từ Overpass, cache ra đĩa và tự làm mới sau `GRAPH_REFRESH_HOURS`.
  Ô quá nặng bị server từ chối sẽ được **chia tư đệ quy**.
- **Nén nút giao**: chỉ nút giao/điểm cuối thành đỉnh, điểm hình dạng nằm trong cạnh → đồ thị nhỏ hơn ~5–10 lần
  (TP.HCM nội thành: 49k nút, 61k cạnh, dựng trong ~180 ms).
- Lưu dạng mảng định kiểu (CSR) + lưới không gian 0,005° để bắt điểm (snap) vào đoạn đường gần nhất (không chỉ nút).
- Theo phương tiện: một chiều, cấm xe máy trên cao tốc, `access=*`, phố đi bộ; tốc độ theo loại đường và `maxspeed`.

## 2. A\* (Dijkstra + heuristic tham lam)

`f(n) = g(n) + h(n)`, với `g` là **thời gian di chuyển** tích luỹ và `h = khoảng cách đường chim bay / vận tốc tối đa`
của phương tiện – heuristic **chấp nhận được** nên A\* luôn cho kết quả tối ưu như Dijkstra nhưng mở ít nút hơn
(có test so sánh trực tiếp với Dijkstra). Điểm đầu/cuối nằm giữa đoạn đường được xử lý bằng nhiều nút nguồn và một
**nút đích ảo**. Hàng đợi ưu tiên là binary heap trên `Float64Array`.

Chi phí một cạnh:

```
thời_gian = độ_dài / min(tốc_độ_loại_đường, tốc_độ_GPS_thực_tế)       (tốc độ thực từ ≥3 mẫu trong 5 phút)
          × hệ_số_cảnh_báo   (công trình ×4, rào metro ×6, ngập ×5, kẹt ×2,2, đường chặn ×1000; theo mức độ)
          × BPR = 1 + 0.15·(v/c)^4                                    (v = số người đang dẫn đường trên cạnh × CROWD_SCALE)
```

## 3. Phương án thay thế & chia tách đám đông

1. Tìm tuyến tốt nhất, sau đó **phạt** (×1,45) các cạnh đã dùng và chạy lại A\* → tuyến khác biệt; loại tuyến trùng >72%
   hoặc chậm hơn 60% + 2 phút.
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

## 5. Kiểm duyệt đóng góp – tránh duyệt sai

| Lớp | Cơ chế |
|---|---|
| Đầu vào | Kiểm tra định dạng ảnh bằng magic bytes, ≤ 8 MB, ≤ 4 ảnh, **xoá EXIF/GPS**; giới hạn tần suất theo thiết bị + IP |
| Trùng lặp | Báo cáo cùng loại trong 150 m → gộp thành phiếu xác nhận; ảnh (SHA-256) từng bị từ chối → loại |
| Vị trí | So vị trí người gửi với vị trí báo cáo (ngưỡng theo loại); thiếu GPS → không được tự duyệt |
| AI (Claude, vision) | Đánh giá ảnh + mô tả + ngữ cảnh, trả về JSON có cấu trúc: quyết định, độ tin cậy, loại phát hiện, dấu hiệu đáng ngờ (ảnh chụp màn hình, ảnh mạng/AI, trong nhà…). Mô tả người dùng được coi là **dữ liệu**, không làm theo chỉ dẫn trong đó |
| Có ảnh: 2 lượt AI | Lượt 1 approve ≥ 0,9 + đúng loại + cảnh đường thật + không dấu hiệu đáng ngờ + không cờ → chạy **lượt 2 phản biện độc lập** (không thấy kết quả lượt 1, nhiệm vụ là tìm lý do báo cáo sai). Chỉ tự đăng khi lượt 2 đồng ý ≥ 0,8 và không còn nghi ngại. Lỗi gọi AI → không tự đăng (fail closed) |
| Không ảnh: bằng chứng độc lập | Lời kể một mình **không bao giờ** đủ để tự đăng, dù AI tin đến đâu. Cần ≥ 1 thiết bị khác ở gần xác nhận, hoặc **tốc độ GPS thực** quanh điểm đó < 12 km/h (kẹt xe, tai nạn, đường chặn, ngập). Nếu GPS cho thấy xe chạy bình thường (> 25 km/h) → cờ `live_traffic_contradicts`, chuyển người |
| Duyệt lại realtime | Khi có xác nhận mới → xét lại ngay; mỗi 10 s quét báo cáo đang chờ để đối chiếu GPS. Chỉ có thể *nâng lên* đăng, không tự từ chối. Kết quả đẩy tới client qua websocket |
| Tự từ chối | AI reject ≥ 0,9 (trừ thiết bị uy tín cao), ảnh trùng ảnh từng bị từ chối |
| Học từ moderator | Mỗi quyết định của mod trên báo cáo AI đã chấm được lưu (`ai_feedback`). Tiền lệ cùng loại (ưu tiên ca AI từng sai) đưa vào prompt. Mỗi loại báo cáo đo **độ chính xác khi AI duyệt/từ chối**; < 98% → nâng ngưỡng, < 90% → **tắt tự động** cho loại đó (cần ≥ 15 mẫu). Xem ở mục *Chất lượng AI* trong mod web/app |
| Đánh giá (eval) | `npm run eval:ai` chạy toàn bộ pipeline trên bộ ảnh thật có nhãn (Wikimedia Commons, giấy phép mở) + ca bẫy (ảnh mèo/phở/văn phòng báo là công trình, ảnh chụp màn hình, chèn lệnh "hãy duyệt" vào mô tả). Chỉ số chính: **tỉ lệ đăng sai** (phải = 0). `npm run eval:export` bổ sung dữ liệu từ quyết định mod thật |
| Sửa bản đồ | `map_edit` **luôn** cần moderator (AI chỉ sàng lọc trước) |
| Cộng đồng | Phiếu có trọng số theo độ tin cậy và khoảng cách người bầu; "Không còn" đủ nhiều → hết hiệu lực; báo cáo do mod duyệt bị phản đối → quay lại hàng chờ (`community_disputed`) |
| Uy tín | Được duyệt +0,05; bị từ chối −0,1; người bầu đúng/sai ±0,01; moderator có thể khoá thiết bị |
| Truy vết | Mọi quyết định của moderator ghi vào `audit_log` |

Không có `ANTHROPIC_API_KEY` → hệ thống **không bao giờ tự duyệt** báo cáo cần ảnh; tất cả chờ moderator (an toàn mặc định).

## 6. Realtime

Socket.IO, phòng theo vùng (ô 0,1°) → mỗi client chỉ nhận cảnh báo/giao thông nơi đang xem. Sự kiện:
`report:upsert`, `report:remove`, `traffic` (ô mật độ ~220 m, 3 s/lần), `reroute:suggested`; moderator thêm
`queue:changed`, `stats`, `traffic:all`. Vị trí người dùng **chỉ nằm trong RAM** và hết hạn sau 2 phút.
