# Mẫu đề nghị cung cấp dữ liệu camera giao thông

Gửi qua email / Cổng dịch vụ công của **Sở Xây dựng (lĩnh vực giao thông) / Trung tâm Quản lý điều hành giao thông
đô thị TP.HCM** – đơn vị vận hành cổng https://giaothong.hochiminhcity.gov.vn. Điền phần trong ngoặc vuông trước khi gửi;
nên nhờ giảng viên hướng dẫn ký xác nhận hoặc gửi kèm.

---

**CỘNG HOÀ XÃ HỘI CHỦ NGHĨA VIỆT NAM**
Độc lập – Tự do – Hạnh phúc

TP. Hồ Chí Minh, ngày [..] tháng [..] năm 2026

**ĐƠN ĐỀ NGHỊ**
V/v cung cấp danh sách camera giao thông phục vụ đồ án sinh viên

Kính gửi: [Trung tâm Quản lý điều hành giao thông đô thị TP.HCM / Sở ... TP.HCM]

Chúng em là nhóm 8, sinh viên [Trường Đại học Khoa học Tự nhiên, ĐHQG-HCM], đang thực hiện đồ án môn Kỹ năng mềm
(giảng viên hướng dẫn: [ThS./TS. Đặng Hoài Thương]) với sản phẩm **TrackerRT** – bản đồ giao thông giúp người dân
né các khu vực thi công metro và chia tách dòng xe (https://trackerrt.n1.tinhgon.xyz, phi lợi nhuận, không quảng cáo).

Chúng em kính đề nghị Quý đơn vị xem xét cho phép sử dụng:

1. **Danh sách camera giao thông**: mã, tên / vị trí, toạ độ (vĩ độ, kinh độ), loại camera – định dạng GeoJSON, CSV
   hoặc Excel.
2. (Nếu được phép) **Đường dẫn ảnh tĩnh** của từng camera để hiển thị lại cho người dùng, kèm điều kiện sử dụng.

Chúng em cam kết:
- Ghi rõ nguồn "Sở GTVT TP.HCM – giaothong.hochiminhcity.gov.vn" ở mọi nơi hiển thị;
- Chỉ dùng cho mục đích học tập và thông tin giao thông, không thương mại;
- Không lưu trữ hình ảnh, không nhận dạng khuôn mặt hay biển số xe; mỗi camera lấy tối đa 1 ảnh / 30 giây và dùng
  chung cho mọi người xem để không làm tăng tải hệ thống;
- Ngừng sử dụng ngay khi Quý đơn vị yêu cầu.

Thông tin liên hệ: [Cao Trần Tiến Dũng – email sinh viên – số điện thoại].

Trân trọng cảm ơn.

Đại diện nhóm
[ký, ghi rõ họ tên]

---

**Khi nhận được dữ liệu**: moderator dán GeoJSON vào `/mod` → *Địa điểm* → *Camera*, hoặc đặt biến `CAMERAS_FEED_URL`
(GeoJSON có thể kèm `snapshot_url` cho từng camera) – camera hiện ngay trên web, app và đồng hồ.
