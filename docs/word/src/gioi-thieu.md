# Giới thiệu TrackerRT

## 1. TrackerRT là gì

TrackerRT là bản đồ giao thông **thời gian thực** dành cho người dân TP. Hồ Chí Minh. Trong giai đoạn thành phố xây dựng
metro, nhiều tuyến đường bị rào chắn, thu hẹp hoặc đổi chiều. TrackerRT giúp người đi đường:

- biết **chỗ nào đang thi công, rào chắn** và kéo dài đến khi nào;
- **tìm đường vòng** tránh các khu vực đó;
- **không dồn tất cả mọi người vào cùng một tuyến**: khi một tuyến sắp đông, ứng dụng gợi ý tuyến khác cho một phần
  người đi.

Người dùng dùng ẩn danh; đăng nhập Google để có hồ sơ và lên bảng xếp hạng. Ứng dụng có tiếng Việt và tiếng Anh (cả tiêu đề cảnh báo và kết quả AI đều đúng ngôn
ngữ người xem), giao diện sáng và tối. Người dùng tự xoá được toàn bộ dữ liệu mình đã gửi trong phần Cài đặt.

## 2. Dùng ở đâu

- **Website**: mở trên mọi trình duyệt tại incident404.com.
- **Ứng dụng Android** cho điện thoại.
- **iPhone / iPad**: không cần App Store – mở incident404.com trong Safari, chọn *Chia sẻ → Thêm vào MH chính*, ứng dụng
  chạy toàn màn hình với biểu tượng riêng.
- **Ứng dụng đồng hồ thông minh** (Wear OS): xem bản đồ, chỉ đường, rung trước chỗ rẽ.
- **Trang quản trị** cho nhóm kiểm duyệt (moderator).

Ứng dụng chỉ phục vụ **TP. Hồ Chí Minh sau sáp nhập ngày 1/7/2025** (gồm TP.HCM cũ, Bình Dương và Bà Rịa – Vũng Tàu).

## 3. Tính năng chính

### Bản đồ và giao thông
- Lớp giao thông TomTom trên bản đồ: **xanh** thông thoáng, **cam** đông hơn bình thường, **đỏ** kẹt xe.
- Dữ liệu lấy từ vị trí ẩn danh của người dùng, từ dịch vụ giao thông TomTom và từ mô hình giờ cao điểm của thành phố.
- **Chốt chặn, đường cấm, công trình** đang diễn ra được cập nhật mỗi 30 phút, có ghi ngày dự kiến kết thúc.
- Lớp **metro và xe buýt**: 2 tuyến metro, 168 tuyến xe buýt, khoảng 4.500 trạm có biểu tượng riêng.
- **Biển báo tốc độ** hiện khi phóng to bản đồ.

### Chỉ đường
- Từ gần đến xa (trong nội thành hoặc đi Vũng Tàu).
- Tối đa 5 phương án: nhanh nhất, ít kẹt nhất, đường lớn dễ đi, ngắn nhất và tuyến khác.
- Tự tránh đoạn đang rào chắn, tự tính lại khi có cảnh báo mới trên đường đang đi.
- Dẫn đường từng bước có giọng nói, cảnh báo camera phạt nguội phía trước.

### Tìm kiếm
- Hiểu tiếng Việt không dấu và các cách viết tắt quen thuộc (ví dụ "HCMUE", "hagl", "pmh").
- Tìm được địa chỉ có số nhà và tên phường mới.
- Có sẵn hơn 180 nghìn địa điểm (trường học, bệnh viện, cửa hàng, chung cư…) nên gợi ý hiện gần như ngay lập tức.

### Đóng góp của cộng đồng
- Người dùng báo công trình, rào chắn, kẹt xe, ngập nước, tai nạn… kèm ảnh.
- **Trí tuệ nhân tạo (AI) kiểm tra** báo cáo hai lượt độc lập; trường hợp chưa chắc chắn được chuyển cho người kiểm
  duyệt. Báo cáo sai hoặc giả không được đăng.

## 4. Các thành phần

| Thành phần | Vai trò |
|---|---|
| Máy chủ | Tính đường, tổng hợp giao thông, kiểm duyệt báo cáo, tìm kiếm |
| Website | Bản đồ trực tiếp, trang đóng góp, trang quản trị |
| Ứng dụng Android | Bản đồ, chỉ đường, đóng góp trên điện thoại |
| Ứng dụng đồng hồ | Bản đồ, chỉ đường, báo cáo nhanh trên đồng hồ |

## 5. Tài liệu đi kèm

- **Kiến trúc và thuật toán**: cách hệ thống tính đường và kiểm duyệt.
- **Nguồn dữ liệu và tài liệu tham khảo**: dữ liệu lấy từ đâu, giấy phép sử dụng.
- **Minh chứng đồ án**: quy trình thực hiện, cách dùng AI, phân công.
- Mã nguồn, lịch sử thay đổi và các bản cài đặt: gitlab.com/cttdung2620/TrackerRT.

## 6. Nhóm thực hiện

Đồ án cuối kỳ I của **nhóm 8**, môn **Kỹ năng mềm**, năm học 2026–2027: Cao Trần Tiến Dũng, Trần Lê Diễm Quỳnh,
Lâm Gia Phú, Nguyễn Trần Triệu Lộc, Nguyễn Công Phúc Thịnh.
