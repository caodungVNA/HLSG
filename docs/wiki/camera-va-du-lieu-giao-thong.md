# Camera và dữ liệu giao thông

## Màu giao thông
GPS ẩn danh của người dùng → tốc độ thực từng đoạn; **TomTom Traffic Flow** trên các tuyến được đề xuất; khi không có số
đo: mô hình giờ cao điểm TP.HCM (nét đứt = dự đoán). Xanh / vàng / đỏ so với **chính đoạn đường đó ở khung giờ này**.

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

**Lớp camera giao thông (xem hình trực tiếp, AI đọc hình) đã gỡ ở 1.0.18**: cổng giaothong.hochiminhcity.gov.vn không
mở dữ liệu (đơn vị quản lý chỉ tổng hợp nguồn), nên TrackerRT không hiển thị camera giám sát của thành phố.

## Giao thông công cộng và biển báo
- Metro (2 tuyến, 14 ga) + 168 tuyến xe buýt, ~4.500 trạm – từ OSM (`npm run build:transit`).
- Biển tốc độ: theo `maxspeed` của OSM, gộp biển trùng trong 300 m và hai chiều đường tách riêng.
