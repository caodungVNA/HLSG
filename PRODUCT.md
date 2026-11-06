# Product

<!-- impeccable:product-schema 1 -->

> Viết bởi Claude theo yêu cầu "bạn viết cho tôi luôn đi" (2026-10-29), không qua phỏng vấn. Nguồn: mã nguồn, tài liệu trong repo
> và những gì nhóm đã xác nhận khi làm sản phẩm. Mục ghi **(suy luận)** là phỏng đoán chưa được xác nhận; **(mở)** là chưa quyết.

## Platform

web

Các bề mặt thiết kế trong repo này là web: bản đồ (`incident404.com`), trang giới thiệu kiêm website nhóm `/info` (địa chỉ cũ `/gioi-thieu`, `/nhom` chuyển về đây)
và khu kiểm duyệt `/mod`. Sản phẩm còn có app Android (Flutter, `app/`), đồng hồ Wear OS (Kotlin, `wear/`) và bản cài lên
ứng dụng web (PWA) cho các thiết bị khác, kể cả iPhone; app Android dùng cùng ngôn ngữ thiết kế với web chứ không theo kiểu riêng từng hệ điều hành.

## Users

- **Người đi đường ở TP. HCM**, chủ yếu đi **xe máy**, ngoài ra ô tô, xe đạp, đi bộ, trong bối cảnh nhiều tuyến đường bị rào
  chắn, thu hẹp hoặc đổi chiều do **thi công metro**. Việc họ cần làm: biết đoạn nào đang chặn hay sắp kẹt và chọn đường né,
  thường xem nhanh trên điện thoại ngay trước hoặc trong lúc di chuyển.
- **Người báo cáo**: chính những người đi đường, gửi cảnh báo kèm ảnh (công trình, rào chắn, ngập, tai nạn, kẹt xe, camera
  phạt nguội) và xác nhận cảnh báo của người khác. Dùng ẩn danh; đăng nhập Google để có hồ sơ và lên bảng xếp hạng đóng góp.
- **Kiểm duyệt viên** (`/mod`): 1 chủ sở hữu + tối đa 4 moderator, duyệt các báo cáo AI chưa chắc chắn, quản lý địa điểm,
  bảo trì, website nhóm.
- **Giảng viên và lớp học**: HLSG là đồ án cuối kỳ môn Kỹ năng mềm của Nhóm 8; trang `/info` (giới thiệu sản phẩm + website nhóm) là
  nơi giảng viên đánh giá nhóm và sản phẩm.

## Product Purpose

HLSG – Hết Lạc Sài Gòn là bản đồ giao thông cho TP. HCM (phạm vi sau sáp nhập 1/7/2025, gồm Bình Dương và Bà Rịa – Vũng Tàu)
giúp người dân đi lại trong những năm thi công metro: cho biết chỗ nào đang rào chắn, **dự đoán** đoạn nào sắp đông, gợi ý
đường né và chia bớt người sang tuyến khác để không ai bị dồn vào cùng một đường. Thành công nghĩa là người dùng tới nơi đúng
giờ mà không phải lạc vào đoạn bị chặn, và cảnh báo trên bản đồ đáng tin vì đã được kiểm chứng.

## Positioning

- Làm riêng cho bối cảnh **thi công metro TP. HCM**: rào chắn, ngày dự kiến kết thúc, tiến độ các tuyến metro kèm nguồn báo chí.
- **Cảnh báo đã kiểm chứng**: báo cáo kèm ảnh được AI kiểm tra hai lượt độc lập, đối chiếu tốc độ giao thông thực tế, cộng
  đồng xác nhận; trường hợp chưa chắc do người kiểm duyệt quyết. Báo cáo sai hoặc giả không được đăng.
- **Chia tách đám đông**: khi một tuyến sắp đông, gợi ý tuyến khác cho một phần người đi, thay vì đưa mọi người vào cùng
  đường như các ứng dụng chỉ đường thông thường.
- **Tìm kiếm kiểu Việt**: không dấu, viết tắt (HCMUE, hagl, pmh…), số nhà, tên phường mới sau sáp nhập 2025.
- **Hồ sơ và bảng xếp hạng** đóng góp (đăng nhập Google), song ngữ Việt / Anh, miễn phí.

## Operating Context

- Dùng chủ yếu trên điện thoại khi sắp hoặc đang di chuyển, nên phải nhìn nhanh là hiểu; còn có web trên máy tính, app
  Android, đồng hồ Wear OS (bản đồ, chỉ đường, rung trước chỗ rẽ, báo cáo nhanh) và ứng dụng web cho thiết bị khác. App Android trên Google Play: https://play.google.com/store/apps/details?id=vn.trackerrt.trackerrt
- Song ngữ **Tiếng Việt / English** và **sáng / tối** trên mọi bề mặt; có cài đặt cỡ chữ.
- Có **chế độ bảo trì** do kiểm duyệt viên bật / tắt trong `/mod`; khi bật, bản đồ và API công khai tạm dừng, trang giới
  thiệu và website nhóm vẫn xem được.
- Có công tắc **tạm dừng hoạt động (end of life)** trong `/mod`, mặc định tắt: khi bật, mọi trang tự chuyển tới thông báo
  `/tam-dung`; `/mod`, `/info`, quyền riêng tư và xoá dữ liệu vẫn mở.
- Bối cảnh học thuật: đồ án Kỹ năng mềm, Nhóm 8, Trường ĐH Khoa học Tự nhiên – ĐHQG-HCM, học kỳ I năm học 2026/2027, giảng
  viên Thầy Đặng Hoài Thương và Thầy Bùi Thanh Lâm. Mã nguồn trên GitLab (`cttdung2620/TrackerRT`), bản sao trên GitHub.

## Capabilities and Constraints

**Có thật trong sản phẩm:**
- Giao thông trên bản đồ: lớp TomTom xanh – cam – đỏ. Chỉ đường dự đoán tốc độ từ mô hình giờ-trong-tuần học từ lịch sử, TomTom và
  tốc độ GPS ẩn danh của người dùng.
- Chỉ đường tối đa 5 phương án (nhanh nhất, ít kẹt nhất, đường lớn dễ đi, ngắn nhất, tuyến khác), thuật toán A* có phân
  cấp đường cho chặng xa (hẻm chỉ gần điểm đi / đến), tự tránh đoạn rào chắn, dẫn đường bằng giọng nói, cảnh báo camera phạt nguội phía trước.
- Báo cáo cộng đồng có ảnh, AI duyệt (Gemini), hàng chờ kiểm duyệt, bảng chất lượng AI học từ kết quả cộng đồng.
- Lớp metro bật sẵn: tuyến đang chạy, đoạn đang thi công và đoạn quy hoạch vẽ theo màu của bảng tiến độ metro; xe buýt, biển báo
  tốc độ tắt sẵn (để mở nhanh); tiến độ metro; người dùng đề xuất địa điểm mới.
- Bảng xếp hạng đóng góp (đăng nhập Google); xoá dữ liệu thiết bị theo yêu cầu.
- Website nhóm sửa nội dung trong `/mod` (thông tin, thành viên, ảnh, video prototype, hoạt động, hợp đồng nhóm).

**Ràng buộc phải giữ:**
- **Không gọi là "thời gian thực" / "real-time"**: chỉ đường không đọc hình camera nên bản chất là **dự đoán và cập nhật
  liên tục**. Dùng đúng cách gọi này trong mọi nội dung.
- **Camera giao thông của thành phố** (1.0.37): danh sách điểm do nhóm cung cấp; bấm một điểm hiện **trang player của Cổng thông tin
  giao thông TP.HCM** ngay trong popup (khung nhúng, máy người xem tự tải). Không cào cổng; máy chủ không gọi cổng, không trung gian,
  không lưu hình; không dùng riêng link ảnh của cổng; AI không đọc hình. Đơn vị quản lý chưa cho phép (Sở chưa trả lời; hình có người
  và biển số xe), đây là quyết định của nhóm: họ yêu cầu thì tắt ngay trong `/mod`.
- Hạn mức dịch vụ ngoài: TomTom (giữ lượt cho lớp giao thông), Vietmap 1000 lượt/ngày.
- Dữ liệu cá nhân theo Nghị định 13/2023: ảnh báo cáo xoá EXIF/GPS, có trang chính sách quyền riêng tư và xoá dữ liệu.
- Hiệu năng là yêu cầu cứng: mở nhanh, kéo/zoom bản đồ không giật trên điện thoại phổ thông.

**(mở)** Video prototype, ảnh hoạt động nhóm, MSSV và thông tin liên hệ của thành viên chưa có.

## Brand Commitments

- Tên: **HLSG – Hết Lạc Sài Gòn**; tiếng Anh **HLSG – HCMC Line Smart Guide** (viết "HCMC", không viết "hcmc").
- Khẩu hiệu: **"Bỏ qua sự phức tạp – Đơn giản hoá."** / EN **"Cut through the clutter – simplify."** (đổi 2026-10-29).
- Logo sản phẩm: tháp đồng hồ và cổng **chợ Bến Thành** màu san hô – trái tim Sài Gòn, ga trung tâm metro số 1
  (đổi 2026-10-29). Logo Nhóm 8: số **8** vẽ tay một nét. File gốc trong `web/public/brand/`.
- Giọng điệu: thẳng, thiết thực, nói rõ giới hạn của dữ liệu; không phóng đại.
- Những hướng người dùng đã **từ chối** (không quay lại): kính mờ kiểu Liquid Glass trên giao diện bản đồ (2026-10-17), phong
  cách biển báo đường phố, neon (2026-10-28). Từ 2026-10-29 bản đồ dùng "Paper Atlas" (giấy ấm, mực, một màu san hô); trang `/info` (từ 2026-11-05) mở đầu bằng "Giờ Bến Thành" – tháp chợ Bến Thành dựng lên, kim chỉ giờ Sài Gòn, mặt đồng hồ mở ra Sài Gòn 3D về đêm –, rồi các chương bản đồ 3D, tên đường Sài Gòn, số liệu trên bảng giờ tàu lật chữ, ứng dụng thật trên điện thoại và phần sáng kiểu tạp chí; xuất được thành một file HTML độc lập; không liquid glass.
- Người dùng nhiều lần nhận xét thiết kế "xấu", "giống AI": tránh mẫu giao diện chung chung, cần có cá tính rõ.

## Evidence on Hand

- Số liệu có trong tài liệu sản phẩm: hơn **180 nghìn** địa điểm tìm kiếm có sẵn; **2** tuyến metro, **168** tuyến xe buýt,
  khoảng **4.500** trạm; tối đa **5** phương án tuyến; đồ thị đường ~274 nghìn đoạn ở vùng tải sẵn.
- 5 thành viên Nhóm 8 và phần việc của từng người (`web/src/team/data.ts`); hợp đồng nhóm, quy tắc, kế hoạch giao tiếp.
- Logo, ảnh xem trước link, icon các nền tảng (`web/public/`, `web/public/brand/`).
- Tài liệu: `README.md`, `CHANGELOG.md`, `docs/ARCHITECTURE.md`, `docs/MINH-CHUNG-DO-AN.md`, nội dung Google Play trong
  `docs/play-store/`.
- **Không có** (không được bịa): lời chứng thực người dùng, số người dùng, đánh giá sao, báo chí viết về HLSG, đối tác.

## Product Principles

1. **Trung thực về dữ liệu**: nói rõ đây là dự đoán, ghi nguồn, không phóng đại, không dùng số liệu không có thật.
2. **Nhìn nhanh là hiểu khi đang di chuyển**: bản đồ là chính, chữ lớn dễ đọc, ít thao tác, mở là dùng được ngay.
3. **Kiểm chứng trước khi hiển thị**: cảnh báo phải qua AI, cộng đồng hoặc người kiểm duyệt; thà chậm còn hơn sai.
4. **Cho tất cả mọi người**: không bắt đăng nhập, song ngữ, sáng / tối, miễn phí.
5. **Nhẹ và mượt trên máy phổ thông**: lớp phụ tải sau, hạn chế hiệu ứng nặng, tôn trọng "giảm chuyển động" và tiết kiệm dữ liệu.

## Accessibility & Inclusion

- Chữ lớn, rõ là yêu cầu của người dùng; có cài đặt cỡ chữ (tăng chữ và nút, bản đồ giữ nguyên).
- Song ngữ Việt / Anh; tiếng Việt đủ dấu trong mọi font (font không có dấu tiếng Việt thì không dùng).
- Tôn trọng `prefers-reduced-motion` và tiết kiệm dữ liệu (tắt video, hiệu ứng).
- **(mở)** Chuẩn WCAG cụ thể chưa được chốt; **(suy luận)** nên hướng tới độ tương phản WCAG AA.
