# Camera và dữ liệu giao thông

## Giao thông
Trên bản đồ: lớp **TomTom** (xanh / cam / đỏ, bật tắt trong bảng lớp). Lớp màu riêng của HLSG đã bỏ ở 1.0.38.

Chỉ đường vẫn dự đoán tốc độ: GPS ẩn danh của người dùng → tốc độ thực từng đoạn; **TomTom Traffic Flow** trên các tuyến được đề xuất; khi
không có số đo: mô hình giờ cao điểm TP.HCM. Xanh / vàng / đỏ trên tuyến so với **chính đoạn đường đó ở khung giờ này**.

## Chốt chặn, đường cấm, công trình
**TomTom Traffic Incidents** mỗi 30 phút: đường cấm, công trình, đóng làn, tai nạn, ngập – kèm ngày dự kiến kết thúc,
tiêu đề bằng cả tiếng Việt và tiếng Anh. Hiện trên bản đồ, tìm đường tự tránh, TomTom gỡ thì tự hết hạn.

**Tự kiểm chứng** (từ 1.0.18):
- chỉ nhận sự cố TomTom ở mức "chắc chắn / có khả năng";
- đường "cấm" mà GPS của người dùng TrackerRT cho thấy xe vẫn chạy bình thường (> 25 km/h) thì không đăng;
- moderator **từ chối** mục nào thì mục đó giữ nguyên trạng thái từ chối, lần đồng bộ sau không bật lại.

Nguồn chính thức khác: `OFFICIAL_FEED_URL` (GeoJSON). Trạng thái: `/api/health` → `incidents`.

## Camera phạt nguội
| Nguồn | Ghi chú |
|---|---|
| Cộng đồng | báo cáo "Camera phạt nguội" (duyệt như mọi báo cáo) |
| OpenStreetMap | `highway=speed_camera`, `enforcement=*` |
| Moderator | `/mod` → Địa điểm → Camera: thêm từng cái, dán danh sách hoặc GeoJSON |
| Nguồn chính thức | `CAMERAS_FEED_URL` (GeoJSON) khi có |

Khi dẫn đường, mỗi phương án ghi số camera trên tuyến và app đọc cảnh báo ~300 m trước camera.

## Camera giao thông của thành phố (1.0.36, xem trong popup từ 1.0.37)
Lớp **591 điểm** trên bản đồ (bảng lớp → *Camera giao thông*). Bấm một điểm hiện **trang player của Cổng thông tin giao thông
TP.HCM** ngay trong popup (web) hoặc bảng (Android); nút *Mở riêng* mở tab mới / Custom Tab.

| | |
|---|---|
| Nguồn danh sách | File CSV nhóm cung cấp; nhập lại: `cd server && npm run import:city-cameras -- file.csv` rồi commit `src/city-cameras-data.ts` |
| Hình | Trang của cổng trong khung nhúng, máy người xem tự tải. Máy chủ HLSG không gọi cổng, không nhận, không lưu hình |
| Link stream `:8007/Render/CameraHandler.ashx` | Trả 403, không dùng, không tìm cách vượt qua |
| Cho phép | Đơn vị quản lý chưa cho phép (cổng không mở dữ liệu, Sở chưa trả lời; hình có người và biển số xe). Nhúng trang là quyết định của nhóm; trang không cấm nhúng nhưng họ có thể chặn bất cứ lúc nào |
| Không làm | Lấy riêng link ảnh của cổng, máy chủ trung gian, lưu hình, AI đọc hình: cần đơn vị quản lý cho phép. Lớp AI cũ đã gỡ ở 1.0.18 |
| Tắt | `/mod` → Tuỳ chọn trang → *Lớp camera giao thông của thành phố*: lớp biến mất ngay khỏi web và app, không cần phát hành lại |

Có lúc trang của cổng báo "IMAGE NOT AVAILABLE" (thử 5 camera: 3 có hình, 2 báo vậy; chưa thử hết để không quét cổng). Trang của cổng nặng: 93 tệp, 3,3 MB lần đầu (3–9 s tuỳ lúc), các lần sau kiểm tra lại cả 93 tệp (1–3 s).

## Giao thông công cộng và biển báo
- Metro (2 tuyến, 14 ga) + 168 tuyến xe buýt, ~4.500 trạm – từ OSM (`npm run build:transit`).
- Biển tốc độ: theo `maxspeed` của OSM, gộp biển trùng trong 300 m và hai chiều đường tách riêng.
