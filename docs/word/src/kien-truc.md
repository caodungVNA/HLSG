# Kiến trúc và thuật toán

## 1. Tổng quan hệ thống

TrackerRT gồm một **máy chủ** và ba **ứng dụng** dùng chung máy chủ đó:

- Website, ứng dụng Android và ứng dụng đồng hồ gửi yêu cầu (tìm đường, tìm địa điểm, gửi báo cáo) lên máy chủ.
- Máy chủ trả kết quả và **đẩy thông tin mới ngay lập tức** (cảnh báo) xuống các ứng dụng đang mở.
- Máy chủ lưu báo cáo, tài khoản người kiểm duyệt và lịch sử quyết định trong cơ sở dữ liệu.

Dữ liệu đầu vào đến từ: bản đồ mở OpenStreetMap, dữ liệu địa điểm Overture Maps, dịch vụ giao thông TomTom, và các
báo cáo của người dùng.

## 2. Bản đồ đường đi

- Toàn bộ đường của thành phố được chuyển thành một **đồ thị**: mỗi ngã giao là một điểm, mỗi đoạn đường là một cạnh
  nối hai điểm.
- Mỗi đoạn biết: độ dài, loại đường, một chiều hay hai chiều, tốc độ cho phép, loại xe được đi.
- Bản đồ được chia thành các ô nhỏ, chỉ nạp những ô cần dùng nên máy chủ chạy nhanh và tốn ít bộ nhớ.
- Chuyến đi xa: chỉ nạp đủ chi tiết quanh điểm đi và điểm đến, đoạn giữa chỉ dùng các trục đường chính.

## 3. Thuật toán tìm đường A\*

A\* là thuật toán tìm đường ngắn nhất (theo thời gian) trên đồ thị, kết hợp hai ý:

- **Dijkstra**: luôn mở rộng từ điểm có tổng thời gian nhỏ nhất, nên chắc chắn tìm ra đường tốt nhất.
- **Ước lượng tham lam**: ưu tiên hướng về phía điểm đến (dựa trên khoảng cách đường chim bay), nên xét ít điểm hơn và
  chạy nhanh hơn Dijkstra.

Thời gian đi qua một đoạn đường được tính từ:

- độ dài đoạn đường chia cho tốc độ (tốc độ thực tế đo được nếu có, nếu không thì tốc độ thường thấy vào giờ đó);
- **hệ số cảnh báo**: đoạn có công trình đi chậm hơn 4 lần, rào chắn metro 6 lần, ngập 5 lần, đường bị chặn coi như
  không đi được;
- **hệ số đông xe**: càng nhiều người đang được chỉ đường qua đoạn đó thì thời gian càng tăng.

## 4. Chia tách đám đông

Các ứng dụng bản đồ thông thường chỉ đưa mọi người vào cùng một tuyến nhanh nhất, nên tuyến đó lại nhanh chóng kẹt.
TrackerRT xử lý như sau:

1. Tìm nhiều phương án: nhanh nhất, ít kẹt nhất, đường lớn dễ đi, ngắn nhất, và tuyến khác (tránh trùng tuyến đầu).
   Chặng trên 8 km dùng **phân cấp đường**: hẻm và đường nội bộ chỉ được dùng gần điểm đi và điểm đến, đoạn giữa đi đường
   lớn, nên chặng xa tính nhanh hơn khoảng 4 lần.
2. Ghi nhận **số người đang đi** trên từng đoạn đường.
3. Trong các tuyến chỉ chậm hơn tối đa 15%, ứng dụng **gợi ý ngẫu nhiên có trọng số** để chia người đi ra nhiều
   tuyến thay vì dồn vào một.
4. Khi có cảnh báo mới trên tuyến đang đi, ứng dụng tự gợi ý đường khác.

## 5. Màu giao thông

Từ phiên bản 1.0.38, bản đồ dùng lớp giao thông của TomTom; mức đông dưới đây được dùng để chỉ đường.

| Màu | Ý nghĩa |
|---|---|
| Xanh | Thông thoáng |
| Vàng | Chậm hơn mức bình thường của chính đoạn đường đó ở khung giờ này |
| Đỏ | Kẹt xe |

- Tốc độ thực tế lấy từ vị trí ẩn danh của người dùng và dịch vụ TomTom.
- Hệ thống **tự học** tốc độ "bình thường" của từng đoạn đường theo từng giờ trong tuần.
- Chỗ chưa có số đo thì dùng mô hình giờ cao điểm và vẽ bằng nét đứt (dự đoán).
- Bấm vào một con đường để xem giờ nào thường kẹt và tốc độ trung bình 7 ngày, 30 ngày.

## 6. Kiểm duyệt báo cáo nhiều lớp

Mục tiêu: không đăng báo cáo sai hoặc giả.

| Lớp kiểm tra | Cách làm |
|---|---|
| Đầu vào | Kiểm tra ảnh hợp lệ, xoá thông tin vị trí trong ảnh, giới hạn số lần gửi |
| Trùng lặp | Gộp các báo cáo giống nhau ở gần nhau; loại ảnh từng bị từ chối |
| Vị trí | So vị trí người gửi với vị trí được báo |
| AI lượt 1 | Xem ảnh và mô tả, đánh giá có đúng không và độ tin cậy |
| AI lượt 2 | Một AI khác kiểm tra lại độc lập, tìm lý do báo cáo có thể sai |
| Người kiểm duyệt | Quyết định các trường hợp AI chưa chắc chắn |
| Dữ liệu thực tế | Báo cáo kẹt xe được đối chiếu với tốc độ đo được |
| Cộng đồng | Người dùng khác xác nhận còn hay đã hết |

Báo cáo **không có ảnh** không bao giờ được tự đăng chỉ dựa vào lời kể. Khi AI gặp lỗi, báo cáo chờ người kiểm duyệt
chứ không tự đăng. Hệ thống học thêm từ các quyết định của người kiểm duyệt.

## 7. Tìm kiếm

- Hơn 180 nghìn địa điểm và tên đường có sẵn trên máy chủ, gợi ý hiện trong khoảng 0,15 giây.
- Cùng lúc hỏi thêm các dịch vụ tìm kiếm trực tuyến để tìm cửa hàng, toà nhà, số nhà còn thiếu; địa điểm tìm được sẽ
  được ghi nhớ cho lần sau.
- Hiểu tiếng Việt không dấu, chữ viết tắt, tên phường mới sau sáp nhập.

## 8. Chốt chặn, metro, biển báo và camera phạt nguội

- **Chốt chặn và công trình**: lấy từ dịch vụ giao thông TomTom mỗi 30 phút, tự gỡ khi hết hiệu lực. Hệ thống tự kiểm
  chứng: bỏ các sự cố TomTom chưa chắc chắn, và bỏ đường "cấm" mà vị trí thực tế của người dùng cho thấy xe vẫn chạy
  bình thường. Người kiểm duyệt từ chối mục nào thì mục đó không tự hiện lại.
- **Metro, xe buýt, biển tốc độ**: lấy từ bản đồ mở OpenStreetMap.
- **Camera phạt nguội**: do cộng đồng báo và người kiểm duyệt nhập; ứng dụng cảnh báo bằng giọng nói khi sắp tới camera.

## 9. Cập nhật thời gian thực và riêng tư

- Ứng dụng chỉ nhận thông tin của khu vực đang xem, nên nhanh và tiết kiệm dữ liệu.
- Vị trí người dùng **chỉ lưu tạm trong bộ nhớ** và tự xoá sau vài phút; tài khoản Google là tuỳ chọn, không quảng cáo.
- Chế độ **bảo trì**: người quản trị bật một lần, mọi ứng dụng chuyển sang trang thông báo và tự trở lại khi tắt.
