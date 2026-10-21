# TrackerRT – điểm khác biệt so với Google Maps, Apple Maps và Waze

> Tóm tắt một câu: Google Maps, Apple Maps và Waze là bản đồ **đa năng cho cả thế giới**; TrackerRT là bản đồ giao thông
> **chuyên cho TP.HCM trong giai đoạn thi công metro và sau sáp nhập hành chính 2025**, tập trung vào ba việc mà các ứng
> dụng lớn không làm sâu: **cảnh báo công trình đã được kiểm chứng**, **chia tách dòng xe thay vì dồn mọi người vào một
> tuyến**, và **hiểu cách người Việt gọi tên đường, địa điểm**.

## 1. Bảng so sánh nhanh

| Tiêu chí | Google Maps | Apple Maps | Waze | **TrackerRT** |
|---|---|---|---|---|
| Phạm vi | Toàn cầu | Toàn cầu | Toàn cầu | **TP.HCM mới (sau 1/7/2025), có thể nhân rộng** |
| Cảnh báo công trình / rào metro | Có, cập nhật chậm, ít chi tiết | Hạn chế | Người dùng báo, **không kiểm chứng** | **Loại riêng "rào chắn metro"**, ảnh bắt buộc, **AI duyệt 2 lượt + moderator** |
| Chống báo cáo sai / spam | Nội bộ, không công khai | Nội bộ | Bình chọn cộng đồng | **Nhiều lớp công khai**: AI phản biện độc lập, đối chiếu GPS thực, trùng ảnh, uy tín thiết bị, học từ moderator |
| Chọn tuyến | Tuyến nhanh nhất cho từng người | Tuyến nhanh nhất | Tuyến nhanh nhất | **Chia tách đám đông**: tính cả số người dùng đang đi mỗi đoạn (BPR), đề xuất xác suất để không dồn mọi người vào một tuyến |
| Tình trạng "thường ngày" của một con đường | Biểu đồ giờ đông cho địa điểm (không cho đường) | Không | Không | **Thẻ thông tin từng đoạn đường**: giờ hay kẹt theo giờ, theo thứ, trung bình 7 / 30 ngày |
| Địa giới hành chính mới (2025) | Đang cập nhật dần | Đang cập nhật dần | Phụ thuộc dữ liệu | **Dùng tên phường mới**, vẫn hiểu "Quận 1", "Phường 4" cũ khi người dùng gõ |
| Tìm kiếm kiểu Việt | Tốt | Trung bình | Trung bình | Hiểu viết tắt **ĐHSP, HCMUE, cmt8, ntmk, hagl, pmh**, không dấu, "sĩ = sỹ", "3/2" là tên đường; **tự học** địa điểm mới |
| Đăng nhập / dữ liệu cá nhân | Tài khoản Google | Apple ID | Tài khoản Waze | **Không cần đăng nhập**; mã thiết bị ẩn danh, ảnh **bị xoá EXIF/GPS**, vị trí tự hết hạn sau vài phút |
| Đồng hồ thông minh | Có (Wear OS) | Apple Watch | Không có app đồng hồ độc lập | **Wear OS độc lập** (không cần điện thoại), dẫn đường từng bước, rung trước chỗ rẽ |
| Camera giao thông | Không hiển thị | Không | Cảnh báo camera tốc độ | **Bấm xem hình trực tiếp (30 giây/hình)**; **AI đọc hình** → tình trạng đường dưới camera và **các đường nối tới trong 500 m** |
| Giao thông công cộng | Có | Có | Không | Lớp **metro (2 tuyến, 14 ga) + 168 tuyến xe buýt** từ OpenStreetMap |
| Minh bạch thuật toán | Đóng | Đóng | Đóng | **Mở**: thuật toán, ngưỡng duyệt, độ chính xác AI theo từng loại báo cáo đều xem được |
| Chi phí vận hành | Hạ tầng khổng lồ | Hạ tầng khổng lồ | Hạ tầng Google | **Chạy trên 1 vCPU / 1 GB RAM**, dữ liệu mở + các gói miễn phí |

## 2. Sáu điểm đột phá

### 2.1. Cảnh báo công trình **đã được kiểm chứng**, không chỉ "người dùng báo"
Waze dựa vào số đông bình chọn; báo cáo sai vẫn hiện tới khi đủ người phản đối. TrackerRT không đăng gì chỉ vì một người nói:
- **Có ảnh**: AI chấm lượt 1, rồi một **lượt AI phản biện độc lập** (không thấy kết quả lượt 1, nhiệm vụ là tìm lý do báo
  cáo sai). Chỉ khi cả hai đồng ý mới tự đăng; AI lỗi thì **không** tự đăng (fail closed).
- **Không ảnh**: lời kể một mình **không bao giờ** đủ. Cần một thiết bị khác ở gần xác nhận, hoặc **tốc độ GPS thực** quanh
  điểm đó thấp (kẹt, tai nạn, chặn đường). Nếu xe vẫn chạy bình thường → cờ "dữ liệu thực mâu thuẫn", chuyển người duyệt.
- Ảnh từng bị từ chối dùng lại → tự loại; ảnh chụp màn hình / ảnh mạng / ảnh AI → bị đánh dấu.
- **Học từ moderator**: mỗi quyết định của mod là một mẫu học; loại báo cáo nào AI hay sai thì tự **nâng ngưỡng** hoặc **tắt
  tự duyệt**; loại nào AI đúng liên tục (≥ 98%) thì được tự duyệt nhiều hơn.

### 2.2. **Chia tách đám đông** thay vì "ai cũng đi đường tắt"
Các ứng dụng lớn đưa *mỗi người* tuyến nhanh nhất – khi hàng nghìn người cùng nhận một gợi ý, tuyến đó lại kẹt
("hiệu ứng bầy đàn"). TrackerRT:
- Đếm **số người dùng đang dẫn đường trên từng đoạn** và cộng vào chi phí theo công thức BPR `1 + 0,15·(v/c)^4`.
- Đưa ra tối đa 5 phương án có mục đích rõ ràng (*Nhanh nhất, Ít kẹt nhất, Đường lớn dễ đi, Ngắn nhất, Tuyến khác*) kèm số
  người đang đi tương tự.
- **Đề xuất xác suất** (softmax) giữa các tuyến chậm hơn không quá 15% → người dùng tự nhiên được rải ra nhiều tuyến.

### 2.3. Hiểu **giao thông "thường ngày" của từng con đường**
Bấm vào một đoạn đường để xem nó *thường* kẹt lúc mấy giờ, vào thứ mấy, trung bình 7 và 30 ngày – học từ GPS ẩn danh.
Bản đồ tô màu "dự đoán theo giờ" cho cả thành phố, nhưng **chỉ tô đỏ khi có số liệu thật** (không vẽ đỏ vì phỏng đoán).

### 2.4. Sinh ra cho **TP.HCM sau sáp nhập 2025**
- Hiển thị theo **phường mới** (Chợ Quán, Bến Thành, Chánh Hưng…), nhưng vẫn hiểu khi người dùng gõ quận/phường cũ:
  "12 Lê Lợi **Quận 1**" được dùng làm *gợi ý vị trí* chứ không làm hỏng kết quả.
- Tìm kiếm hiểu cách gọi tắt của người Việt và **5 nguồn song song** (dữ liệu offline + TomTom + Esri + OpenStreetMap
  Nominatim + Photon), gợi ý hiện sau ~0,15 giây; địa điểm tìm được sẽ được **học lại** để lần sau ra ngay.
- Thiết kế quanh **xe máy** (phương tiện chính), cấm xe máy lên cao tốc, tôn trọng đường một chiều.

### 2.5. **Camera giao thông thành cảm biến**
- Camera có nguồn ảnh tĩnh công khai (moderator gắn link, hoặc nguồn chính thức) hiện chấm xanh trên bản đồ; bấm vào xem hình
  mới mỗi 30 giây. Máy chủ lấy hình **tối đa 1 lần / 30 giây** rồi chia cho mọi người xem (link gốc không lộ ra ngoài, chặn
  địa chỉ nội bộ).
- AI đọc từng hình (thông thoáng / đông / kẹt / đứng yên, đếm xe, bỏ qua hình tối, mờ, mất tín hiệu) và đưa kết quả vào mô
  hình giao thông: đúng đoạn dưới camera, rồi **lan ngược** ra các đoạn nối tới trong 500 m với mức giảm dần theo khoảng
  cách. Thẻ camera liệt kê các đường đó kèm tình trạng hiện tại (kết hợp cả GPS thực), có hạn mức số hình mỗi ngày.

### 2.6. **Riêng tư mặc định, chi phí thấp, minh bạch**
- Không tài khoản, không quảng cáo; ảnh bị xoá EXIF/GPS trước khi lưu; vị trí xe chỉ giữ trong RAM vài phút.
- Toàn bộ hệ thống chạy trên một máy chủ nhỏ (1 vCPU / 1 GB), dữ liệu đường dựng sẵn từ OpenStreetMap; có thể tự triển khai
  cho thành phố khác.

## 3. Thẳng thắn về giới hạn

| Mảng | Thực tế |
|---|---|
| Độ phủ dữ liệu địa điểm | Kém Google/Apple: nguồn mở và gói miễn phí không có mọi toà nhà/cửa hàng. Đã bù bằng nhiều nguồn + tự học, nhưng vẫn có chỗ chưa ra |
| Mật độ dữ liệu giao thông thực | Phụ thuộc số người dùng TrackerRT và hạn mức TomTom miễn phí (~2.500 lượt/ngày) |
| Phạm vi | Một thành phố; metro / xe buýt mới ở mức hiển thị tuyến (chưa chỉ đường bằng xe buýt); chưa có 3D, Street View |
| Camera trực tiếp | Thành phố chưa mở API công khai cho camera: mỗi camera cần một nguồn ảnh tĩnh công khai được phép dùng |
| Quy mô | Chưa kiểm chứng ở hàng triệu người dùng đồng thời |

**Kết luận cho buổi trình bày:** TrackerRT không cạnh tranh "bản đồ tốt hơn Google" – nó giải một bài toán hẹp mà các ứng dụng
lớn làm chưa tới: *khi thành phố đang thi công và vừa đổi địa giới, người đi xe máy cần biết **chỗ nào thật sự đang chặn**, đi
đường nào **không cùng dồn với mọi người**, và tìm được địa chỉ theo **cách họ vẫn gọi**.*
