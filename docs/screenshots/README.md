# Ảnh chụp màn hình HLSG

Giao diện "Hướng A · Bản đồ tràn màn hình" (từ 18/11/2026). Chụp bằng Playwright trên máy, với máy chủ chạy thử tại chỗ
(dữ liệu SQLite trên máy, không có báo cáo nào và không có khoá giao thông TomTom/Google, nên danh sách cảnh báo trống
và bản đồ không có lớp màu giao thông). Thời gian đến trong ảnh chỉ đường là giờ lúc chụp.

## Web, máy tính (1440 × 900) – `web/`

| Ảnh | Trang |
|---|---|
| [01-ban-do.webp](web/01-ban-do.webp) | Bản đồ `/` |
| [02-chi-duong.webp](web/02-chi-duong.webp) | Chỉ đường từ vị trí hiện tại tới Landmark 81 |
| [03-bao-cao.webp](web/03-bao-cao.webp) | Báo cáo trên đường |
| [04-metro.webp](web/04-metro.webp) | Tiến độ các tuyến metro |
| [05-xep-hang.webp](web/05-xep-hang.webp) | Bảng xếp hạng `/xep-hang` |
| [06-ho-so.webp](web/06-ho-so.webp) | Hồ sơ của tôi `/xep-hang/toi` (chưa đăng nhập) |
| [07-mod.webp](web/07-mod.webp) | Đăng nhập kiểm duyệt `/mod` |
| [08-tam-dung.webp](web/08-tam-dung.webp) | Thông báo tạm dừng `/tam-dung` (bản xem trước) |
| [09-bao-tri.webp](web/09-bao-tri.webp) | Trang bảo trì (bản xem trước) |
| [10-toi.webp](web/10-toi.webp) | Bản đồ, chế độ tối |
| [11-info.webp](web/11-info.webp) | Trang giới thiệu `/info`, giao diện Daybreak (từ 19/11/2026) |
| [12-info-toi.webp](web/12-info-toi.webp) | `/info`, chế độ tối (hoàng hôn) |
| [13-info-dien-thoai.webp](web/13-info-dien-thoai.webp) | `/info` trên điện thoại (390 × 844 @2x) |

## Web trên điện thoại (390 × 844, @2x)

Bốn ảnh dùng trong /info nằm ở `web/info/public/app/` (`map`, `route`, `report`, `metro`).

## App Android (Flutter), 390 × 844 @2x – `app/`

Chụp từ bản Flutter build cho web (`/app/`), cùng mã nguồn với app Android: [01-ban-do-sang.webp](app/01-ban-do-sang.webp),
[01-ban-do-toi.webp](app/01-ban-do-toi.webp).
