# Hướng dẫn moderator (`/mod`)

Web: https://incident404.com/mod – mỗi mục có địa chỉ riêng (`/mod/places`, `/mod/feedback`…), bấm F5 vẫn ở nguyên mục.
App Android: Cài đặt → Khu vực kiểm duyệt (hàng chuyển mục nằm riêng một dòng, kéo ngang được).

- **Hàng chờ**: báo cáo AI chưa chắc chắn. Kết quả AI (DUYỆT / TỪ CHỐI / CHƯA CHẮC) và lý do hiện theo ngôn ngữ bạn chọn.
  Phím tắt trên web: `J` / `K` chuyển, `A` duyệt, `R` từ chối.
- **Tất cả báo cáo**, **Theo dõi trực tiếp** (bản đồ mật độ), **Góp ý**, **Thiết bị**, **Chất lượng AI**, **Nhật ký**.
- **Chất lượng AI**: độ chính xác từng loại báo cáo, tính từ quyết định của moderator và từ cộng đồng (báo cáo AI tự đăng được
  xác nhận / bị gỡ / sống hết hạn). Cần ≥ 15 mẫu mỗi loại thì ngưỡng mới tự điều chỉnh. Bảng tự cập nhật, có thời gian
  trung bình một lượt AI.
- **Chốt chặn từ TomTom / nguồn chính thức**: thấy sai thì **Từ chối** – quyết định được giữ, không tự bật lại.
- **Đăng cảnh báo** (Publish): vẽ đoạn công trình / đường chặn, đăng thẳng.
- **Địa điểm**: chọn điểm trên bản đồ → tên, tên khác (viết tắt), địa chỉ. Tìm thấy ngay trên web, app, đồng hồ.
- **Địa điểm người dùng gửi** (đầu mục *Địa điểm*, số chờ duyệt hiện trên menu): bấm một dòng để xem trên bản đồ và sửa
  tên / địa chỉ / vị trí → **Duyệt & thêm vào tìm kiếm**; hoặc ✓ duyệt nhanh, ✕ từ chối. Dòng "⚠ Có thể trùng" nghĩa là
  bản đồ đã có tên giống trong 150 m – thường nên từ chối.
- **Camera phạt nguội**: chọn điểm → loại + tốc độ; hoặc dán nhiều dòng `vĩ độ, kinh độ, loại, tốc độ, tên`, hoặc GeoJSON.
- **Lớp camera giao thông của thành phố** (Tuỳ chọn trang): tắt là lớp 591 điểm biến mất ngay khỏi web và app, ví dụ khi đơn
  vị quản lý cổng giao thông yêu cầu.
- **Bảo trì**: bật / tắt trang bảo trì cho web và app (kèm thông báo, giờ dự kiến).
- **Website nhóm** (quyền "Sửa website nhóm"): sửa phần Nhóm 8 của trang https://incident404.com/info – giới thiệu,
  thành viên (MSSV, liên hệ, thế mạnh, ảnh, màu), **link video prototype** (YouTube, Google Drive – nhớ bật "Bất kỳ ai có
  đường liên kết" – hoặc file .mp4), **ảnh hoạt động** (chọn nhiều ảnh một lần; ảnh tự thu nhỏ, xoá thông tin vị trí),
  **hoạt động thực hành / làm nhóm**, quy tắc, kênh liên lạc. Bấm **Lưu** là /info (và bản trên GitLab Pages) đổi ngay.
  Ảnh và hoạt động để trống thì /info ẩn mục đó.
- **Nhóm** (owner): tạo tài khoản, cấp quyền từng người (tối đa 4 moderator). 2FA khuyến khích bật.
