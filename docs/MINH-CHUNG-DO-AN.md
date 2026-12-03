# HLSG – Minh chứng quy trình, minh bạch AI và phân công

Đồ án cuối kỳ I · **Nhóm 8 – lớp 26C09** · bộ môn **Kỹ năng mềm** · năm học 2026/2027 · kỳ 28/10 – 01/12/2026.
Sản phẩm: **HLSG – Hết Lạc Sài Gòn** (*HCMC Line Smart Guide*; tên cũ đến 28/10: TrackerRT) – bản đồ giao thông TP. HCM
dự đoán đoạn sắp kẹt, cảnh báo rào chắn metro và gợi ý đường né.

- Website và bản đồ: https://incident404.com · trang giới thiệu và website nhóm: https://incident404.com/info/
  (địa chỉ phụ trên Vibe Host: https://trackerrt.n1.tinhgon.xyz)
- Mã nguồn: https://gitlab.com/cttdung2620/TrackerRT · bản sao: https://github.com/caodungVNA/HLSG
- App Android / Wear OS: Google Play `vn.trackerrt.trackerrt` và trang Releases trên GitHub / GitLab

Cập nhật lần cuối: 03/12/2026.

## 1. Yêu cầu của giảng viên (email ngày 21/10/2026)

Thầy Đặng Hoài Thương đồng ý về chủ trương làm ứng dụng, với điều kiện làm rõ:

| # | Yêu cầu | Nhóm đáp ứng bằng |
|---|---|---|
| 1 | **Quy trình thực hiện**: minh chứng cụ thể về thời gian tiến hành và các bản phác thảo ban đầu cho đến khi hoàn thiện sản phẩm. | [Mục 3](#3-quy-trình-thực-hiện-và-dòng-thời-gian): phác thảo ban đầu (lưu trong [`docs/minh-chung/`](minh-chung/)), dòng thời gian theo lịch sử commit (189 commit, 16/10 → 02/12/2026) và 40 bản phát hành có tag (v1.0.0 → v1.0.45), [CHANGELOG](../CHANGELOG.md); tiến độ theo Gantt của nhóm trên trang [/info – Tiến độ](https://incident404.com/info/#/tiendo). |
| 2 | **Tính minh bạch khi ứng dụng AI**: lưu trữ và truy vết toàn bộ lịch sử làm việc; ghi nhận rõ cá nhân / bên liên quan chịu trách nhiệm cho từng phần nội dung. | [Mục 4](#4-minh-bạch-khi-dùng-ai): công cụ AI đã dùng và vào việc gì, [nhật ký hội thoại với AI](ai-log/claude-code-conversation.md), commit ghi đồng tác giả AI; [mục 2](#2-phân-công) và [mục 5–6](#5-đối-chiếu-mindmap-với-sản-phẩm): việc nào của ai, ý tưởng nào của ai. |
| 3 | Khi đến các buổi báo cáo mà **không hiển thị được** thì đồng nghĩa sẽ được đánh giá thấp. | [Mục 7](#7-chuẩn-bị-cho-buổi-báo-cáo): danh sách kiểm tra trước buổi báo cáo, phương án dự phòng (video, bản /info xuất thành một file HTML chạy không cần mạng). |

## 2. Phân công

### 2.1. Nội dung báo cáo theo mindmap

Theo cấu trúc báo cáo nhóm thống nhất (tin nhắn của Quỳnh trong nhóm), bám theo 5 nhánh của [mindmap](minh-chung/mindmap-fc1.pdf):

| Phần | Nội dung | Phụ trách |
|---|---|---|
| Đặt vấn đề | Hệ thống metro (kế hoạch xây dựng, số liệu…), thực trạng, các giải pháp hiện có (vài ứng dụng như Google Maps / Waze\* và nhược điểm) | **Nguyễn Công Phúc Thịnh** |
| Giải pháp | Tính năng chính, định hướng phát triển | **Lâm Gia Phú** |
| Kỹ thuật (không quá 3 nhánh) | Phương thức hoạt động, tìm đường né công trình, cập nhật & chia luồng | **Cao Trần Tiến Dũng** |
| Tính sáng tạo & tính mới | Ưu điểm vượt trội; so sánh 2 nhánh với Google Maps và Waze, mỗi nhánh một câu ngắn về ưu điểm của HLSG | **Nguyễn Trần Triệu Lộc** |
| Ý nghĩa | Tác động với người dùng, tác động với xã hội | **Trần Lê Diễm Quỳnh** |
| Tổng hợp, proofread, định dạng | | **Trần Lê Diễm Quỳnh** |

\* Tin nhắn phân công ghi "moze"; mindmap ghi **Waze** – báo cáo dùng tên Waze.

### 2.2. Phân công cả đồ án theo Gantt (bản 01/12/2026)

Bảng đầy đủ 27 hạng mục, người phụ trách, người hỗ trợ, thời gian và trạng thái: trang
[/info – Tiến độ](https://incident404.com/info/#/tiendo) (cùng dữ liệu với file Gantt của nhóm).

| Nhóm việc | Phụ trách chính | Hỗ trợ | Thời gian | Trạng thái 01/12 |
|---|---|---|---|---|
| Quản lý nhóm, theo dõi tiến độ, cập nhật Gantt, thư mục chung (Drive) | Quỳnh | Cả nhóm | 28/10 – 01/12 | Đã xong |
| Họp nhóm hằng tuần và viết biên bản | Thịnh | Quỳnh | 28/10 – 01/12 | Đã xong |
| Sản phẩm app HLSG (phân tích, lập trình, kiểm thử, bảo trì) | Dũng | Phú, Quỳnh, cả nhóm | 28/10 – 01/12 | Đã xong |
| Website nhóm (xây dựng, bảo trì) | Dũng | Thịnh, cả nhóm | 02/11 – 01/12 | Đã xong |
| Video (ý tưởng, storyboard, quay / hoạt hình, lồng tiếng, dựng, đăng YouTube) | Phú (đăng: Quỳnh) | Quỳnh, Dũng, Lộc, Thịnh | 28/10 – 27/11 | Đã xong |
| Poster quảng cáo video | Thịnh | Phú, Quỳnh | 13/11 – 24/11 | Đã xong |
| Slide báo cáo cuối và tập dượt | Quỳnh, cả nhóm | Lộc | 24/11 – 30/11 | Đang tiến hành |
| Cuốn báo cáo (khảo sát, các chương, định dạng) | Lộc, Quỳnh | Phú, Thịnh, cả nhóm | 05/11 – 30/11 | Khảo sát và phần "Sản phẩm → Kết luận" đã xong; các phần còn lại đang tiến hành |
| Tổng duyệt, đối chiếu yêu cầu đề bài | Quỳnh | Cả nhóm | 30/11 – 01/12 | Đang tiến hành |

Phần sản phẩm (ứng dụng, website, đồng hồ, máy chủ, dữ liệu) do **Cao Trần Tiến Dũng** thực hiện cùng công cụ AI
Claude Code (xem mục 4) và chịu trách nhiệm kiểm tra, vận hành.

## 3. Quy trình thực hiện và dòng thời gian

### 3.1. Phác thảo ban đầu (16/10/2026)
- **Nội dung chốt** của nhóm: thực trạng đường xá thay đổi do xây dựng metro; ý tưởng ứng dụng bản đồ theo dõi thời gian
  thực – cảnh báo tuyến đang thi công, chọn đường khác phù hợp hơn, tính lượng xe đi cùng tuyến để đưa thêm phương án
  chia tách đám đông. → [`docs/minh-chung/2026-10-16-noi-dung-chot.png`](minh-chung/2026-10-16-noi-dung-chot.png)
- **Nguồn bản đồ** nhóm ghim để cân nhắc: Google Maps API, Mapbox, OpenStreetMap + OpenLayers/Leaflet, Goong / Map4D.
  → [`docs/minh-chung/2026-10-16-source-map.png`](minh-chung/2026-10-16-source-map.png)
- **Mindmap** 5 nhánh (Đặt vấn đề, Giải pháp, Kỹ thuật, Tính sáng tạo & tính mới, Ý nghĩa).
  → [`docs/minh-chung/mindmap-fc1.pdf`](minh-chung/mindmap-fc1.pdf)
- 16/10 20:03 (giờ VN): yêu cầu đầu tiên gửi công cụ AI, kèm 2 ảnh trên – xem đầu
  [nhật ký hội thoại](ai-log/claude-code-conversation.md).

### 3.2. Từ bản mẫu đến bản hoàn thiện
Toàn bộ lịch sử nằm trong Git: **189 commit** từ 16/10 đến 02/12/2026, mỗi commit có thời gian và nội dung thay đổi
(GitLab → *Code → Commits*). Mỗi phiên bản phát hành là một tag; chi tiết từng bản ở [CHANGELOG](../CHANGELOG.md),
ghi chú phát hành ở [`docs/release-notes/`](release-notes/).

| Ngày | Số commit | Mốc chính (phiên bản · nội dung) |
|---|---|---|
| 16/10 | 4 | Bản đầu: bản đồ thời gian thực, A\* chia tách đám đông, báo cáo cộng đồng có AI duyệt (commit `b21c25c`, 21:49) |
| 17/10 | 9 | **v1.0.0** (02:12): nhóm 1 owner + 4 người kiểm duyệt, giới hạn TP.HCM sau sáp nhập, AI học từ người kiểm duyệt |
| 18/10 | 3 | Dũng tự chỉnh README / ARCHITECTURE (3 commit không có AI) |
| 19/10 | 19 | **v1.0.1 → v1.0.7**: AI miễn phí (Gemini), giao thông thực TomTom, bố cục không chồng lấn, bảo trì, bản đồ vector, camera, Wear OS dẫn đường |
| 20/10 | 23 | **v1.0.8 → v1.0.12**: ảnh lưu bền, 2FA, chuyển máy chủ, tìm kiếm trực tuyến + viết tắt + địa chỉ cụ thể |
| 21/10 | 16 | **v1.0.13 → v1.0.16**: metro / xe buýt, camera + AI, biển tốc độ, chốt chặn TomTom, sửa lỗi tìm đường, Overture, chuyển sang GitLab + CI/CD |
| 22/10 – 26/10 | 21 | **v1.0.17 → v1.0.22**: chính sách quyền riêng tư và xoá dữ liệu (chuẩn bị Google Play), iPhone / iPad, song ngữ, tên miền incident404.com, người dùng gửi địa điểm còn thiếu, kết quả AI báo ngay cho người gửi |
| 27/10 – 30/10 | 34 | **v1.0.23 → v1.0.33**: hiệu ứng GSAP / Lenis / React Bits; đổi tên **HLSG – Hết Lạc Sài Gòn**, logo chợ Bến Thành; bảng xếp hạng đóng góp + đăng nhập Google; tiến độ các tuyến metro; Vietmap; website nhóm `/info`; khởi động nhẹ |
| 02/11 – 11/11 | 40 | **v1.0.34 → v1.0.41**: đăng nhập Google trên Android; 591 camera giao thông xem ngay trong popup; xoá tài khoản trong app; trang `/mod` quản lý website nhóm; xuất `/info` thành một file HTML; **báo cáo tiến độ 11/11** |
| 17/11 – 19/11 | 15 | **v1.0.42 → v1.0.44**: giao diện "bản đồ tràn màn hình", hàng "Đi nhanh" (Nhà, Trường, Sân bay, Báo cáo), tự ẩn bảng khi dùng bản đồ; nhập địa chỉ Nhà / Trường; giọng đọc chỉ đường tiếng Việt; trang `/info` mới (mẫu "Daybreak", chọn từ 50 mẫu) |
| 30/11 – 02/12 | 5 | **v1.0.45**: bản đồ mượt khi bật các lớp (đo trên `/app`: thời gian giật 91 s → 12,8 s); vá lỗ hổng thư viện (multer, body-parser) và gói hệ điều hành của ảnh Docker; `/info` cập nhật tiến độ theo Gantt cuối, bản xuất HTML kèm ảnh nhóm |

Bản phát hành có file cài đặt: GitHub / GitLab → *Releases* (APK Android, APK Wear OS); bản cho Google Play là file AAB
ký bằng khoá tải lên của nhóm.

## 4. Minh bạch khi dùng AI

### 4.1. Công cụ AI đã dùng

| Công cụ | Dùng vào việc | Ai quyết định / kiểm tra |
|---|---|---|
| **Claude Code** (Anthropic, mô hình Claude) – công cụ lập trình AI trên máy | Viết và sửa mã nguồn (máy chủ, website, app Flutter, Wear OS), tài liệu, kịch bản dựng và phát hành; chạy kiểm thử; đo hiệu năng; dựng các bản xem trước thiết kế (50 mẫu trang `/info`, 30 kiểu nền) để nhóm chọn | **Cao Trần Tiến Dũng**: đưa yêu cầu, chọn hướng và mẫu, kiểm tra kết quả trên web / điện thoại / đồng hồ, quyết định phát hành |
| **Google Gemini** (qua API tương thích OpenAI) – *bên trong sản phẩm* | Duyệt báo cáo kèm ảnh của người dùng (2 lượt độc lập); dịch tiêu đề / lý do sang tiếng Anh | Người kiểm duyệt duyệt lại các ca AI chưa chắc chắn; AI lỗi thì không tự đăng (chi tiết: [ARCHITECTURE](ARCHITECTURE.md)) |

Giọng đọc chỉ đường tiếng Việt (từ 1.0.44) dùng chức năng đọc văn bản của Google Dịch khi máy không có giọng Việt; đây
là dịch vụ đọc văn bản, không phải AI tạo nội dung (nguồn: [`source.md`](../source.md), mục 3).

Phần báo cáo / thuyết trình, video và poster do thành viên phụ trách (mục 2) thực hiện và chịu trách nhiệm. Thành viên
nào có dùng AI khi làm phần của mình thì ghi vào bảng ở mục 4.3.

### 4.2. Lưu trữ và truy vết
- **Nhật ký hội thoại với AI**: [`docs/ai-log/claude-code-conversation.md`](ai-log/claude-code-conversation.md) – toàn bộ
  yêu cầu của Dũng và câu trả lời của Claude từ 16/10 đến 21/10, xuất từ lịch sử Claude Code; khoá bí mật, token và mật
  khẩu đã được che. Các phiên làm việc sau 21/10 vẫn lưu trong lịch sử Claude Code trên máy của Dũng; thay đổi của
  chúng được ghi lại qua commit, CHANGELOG và ghi chú phát hành.
- **Git**: 128 commit (từ 16/10 đến 02/11) có dòng `Co-Authored-By: Claude …` (mã do AI viết theo yêu cầu, người dùng
  commit dưới tên mình); 3 commit ngày 18/10 (`d64b514`, `26e1c86`, `2c15124`) do Dũng tự sửa, không dùng AI. Từ sau
  02/11 commit không còn ghi dòng đồng tác giả, nhưng mã vẫn do Claude Code viết theo yêu cầu của Dũng như mục 4.1.
- **CHANGELOG** và ghi chú từng phiên bản ([`docs/release-notes/`](release-notes/)): thay đổi nào ở bản nào.
- **Nguồn dữ liệu và tài liệu tham khảo**: [`source.md`](../source.md) – dữ liệu lấy từ đâu, giấy phép gì.

### 4.3. Thành viên tự khai báo việc dùng AI

| Thành viên | Phần | Có dùng AI? Công cụ, dùng vào việc gì |
|---|---|---|
| Nguyễn Công Phúc Thịnh | Đặt vấn đề, biên bản họp, poster | *(thành viên tự điền)* |
| Lâm Gia Phú | Giải pháp, video | *(thành viên tự điền)* |
| Cao Trần Tiến Dũng | Kỹ thuật + sản phẩm (app, website) | Claude Code: viết mã, tài liệu kỹ thuật, bản xem trước thiết kế (mục 4.1, 4.2) |
| Nguyễn Trần Triệu Lộc | Tính sáng tạo & tính mới, khảo sát, cuốn báo cáo | *(thành viên tự điền)* |
| Trần Lê Diễm Quỳnh | Ý nghĩa, tổng hợp, quản lý nhóm, slide, cuốn báo cáo | *(thành viên tự điền)* |

## 5. Đối chiếu mindmap với sản phẩm

Mỗi ý trong mindmap được đối chiếu với lịch sử commit / CHANGELOG và nhật ký hội thoại. Cột **Ý tưởng của** ghi theo
người phụ trách nhánh đó (mục 2.1) khi sản phẩm có làm đúng ý đó; ✅ đã có · ⚠️ có một phần · 📄 nội dung báo cáo (không phải tính năng).

### 5.1. Đặt vấn đề – Nguyễn Công Phúc Thịnh

| Ý trong mindmap | Trạng thái | Trong sản phẩm |
|---|---|---|
| Metro tuyến 2 Bến Thành – Tham Lương, 11,3 km, 11 ga, dự kiến 2030 | 📄 ✅ | Số liệu cho báo cáo (đối chiếu nguồn MAUR trong [`source.md`](../source.md)); bản đồ có lớp metro gồm tuyến 2 (v1.0.13) và bảng tiến độ các tuyến (v1.0.24) |
| Trọng điểm thi công: Cách Mạng Tháng 8, Trường Chinh, ga Bến Thành | 📄 ✅ | Loại báo cáo "rào chắn metro" (v1.0.0); đường cấm Trường Chinh hiện trên bản đồ từ nguồn TomTom (v1.0.15) |
| Thực trạng: rào chắn, đường còn 1 chiều, di chuyển chậm, ùn tắc | 📄 ✅ | Tôn trọng đường một chiều khi tìm đường; màu giao thông 3 mức (v1.0.0 → v1.0.2) |
| Giải pháp hiện có: Google Maps, Waze, Apple Maps – nhược điểm: cập nhật chậm, phụ thuộc người dùng | 📄 | So sánh chi tiết: [`DIEM-KHAC-BIET.md`](DIEM-KHAC-BIET.md) |

### 5.2. Giải pháp – Lâm Gia Phú

| Ý trong mindmap | Trạng thái | Trong sản phẩm |
|---|---|---|
| Cảnh báo điểm thi công, rào chắn metro theo thời gian thực | ✅ | Báo cáo công trình / rào metro + cập nhật tức thì (v1.0.0); chốt chặn TomTom 30 phút / lần (v1.0.15) |
| Tự động tìm đường vòng né khu vực thi công | ✅ | Đoạn có công trình bị phạt thời gian, đường chặn coi như cấm (v1.0.0) |
| Chia luồng: tìm tuyến thay thế đường sắp đông | ✅ | Hàm BPR theo số người đang đi mỗi đoạn; chỉ một phần người đi được gợi ý đường khác (v1.0.0) |
| Định hướng: người dùng tự báo rào chắn, khoá xe / kẹt xe, ngập nước | ✅ | Các loại báo cáo: công trình, rào metro, đường chặn, kẹt xe, ngập, tai nạn… (v1.0.0) |
| Định hướng: AI dự đoán giờ / tuyến dễ kẹt và lọc báo cáo | ✅ | AI duyệt báo cáo 2 lượt (v1.0.0, Gemini từ v1.0.1); dự đoán giờ cao điểm (v1.0.2), thẻ "giờ hay kẹt" của từng đường (v1.0.7) |
| Định hướng: lấy thông tin thi công trực tiếp từ chính phủ | ⚠️ | Đã có cổng nhận nguồn chính thức `OFFICIAL_FEED_URL` (v1.0.2) nhưng cơ quan nhà nước chưa công bố API; tạm dùng TomTom Traffic (v1.0.15) |

### 5.3. Kỹ thuật – Cao Trần Tiến Dũng

| Ý trong mindmap | Trạng thái | Trong sản phẩm |
|---|---|---|
| Website bản đồ, ứng dụng điện thoại / máy tính, đồng hồ thông minh | ✅ | Website + `/mod`, app Android (Flutter) và bản web của app (`/app`), Wear OS; máy tính dùng website (bản Windows bỏ ở v1.0.11) |
| Người dùng đóng góp, báo cáo, chỉnh sửa thông tin trên bản đồ | ✅ | Trang đóng góp `/editor`, báo cáo kèm ảnh, sửa bản đồ (v1.0.0), gửi địa điểm còn thiếu (v1.0.20) |
| Công cụ hỗ trợ lập trình: Anthropic Claude | ✅ | Claude Code (mục 4) |
| Đoạn bị rào đánh dấu "cấm đi" | ✅ | Hệ số phạt đường chặn ×1000 (v1.0.0) |
| Gợi ý 2–3 tuyến thay thế | ✅ | Tới 5 phương án: nhanh nhất, ít kẹt, đường lớn, ngắn nhất, tuyến khác (v1.0.2) |
| Cảnh báo các tuyến đang thi công | ✅ | Hiển thị trên bản đồ, trên từng phương án tuyến và khi dẫn đường (có giọng đọc tiếng Việt từ v1.0.44) |
| Dữ liệu cập nhật theo thời gian thực | ✅ | Socket.IO, GPS ẩn danh, TomTom (v1.0.0, v1.0.2) |
| Trạng thái 3 màu | ✅ | Xanh / vàng / đỏ so với chính đoạn đường đó ở khung giờ đó (v1.0.1) |
| Tuyến sắp đông thì gợi ý tuyến khác | ✅ | Chia tách đám đông + tự tính lại khi có cảnh báo mới trên tuyến |

### 5.4. Tính sáng tạo và tính mới – Nguyễn Trần Triệu Lộc

| Ý trong mindmap | Trạng thái | Trong sản phẩm |
|---|---|---|
| Chuyên biệt cảnh báo đường thi công: hiển thị thời gian, phạm vi, mức ảnh hưởng | ✅ | Mỗi cảnh báo có thời hạn / ngày kết thúc, đoạn đường bị ảnh hưởng, mức độ (v1.0.0; ngày kết thúc từ TomTom v1.0.15) |
| Dữ liệu chính thống, cập nhật thời gian thực | ⚠️ | Báo cáo đã kiểm chứng (AI + GPS + người kiểm duyệt) và nguồn TomTom; chưa có dữ liệu trực tiếp từ cơ quan nhà nước (xem 5.2) |
| Phân tách đám đông: chia xe sang nhiều tuyến | ✅ | Như 5.2 |
| So sánh: Google Maps dồn xe vào tuyến nhanh nhất; Waze phụ thuộc người dùng tự báo | 📄 ✅ | [`DIEM-KHAC-BIET.md`](DIEM-KHAC-BIET.md); HLSG có chia tải và kiểm chứng nhiều lớp |

### 5.5. Ý nghĩa – Trần Lê Diễm Quỳnh

| Ý trong mindmap | Trạng thái | Liên hệ với sản phẩm |
|---|---|---|
| Người dùng: tiếp cận thông tin công trình minh bạch | 📄 ✅ | Cảnh báo có nguồn, thời hạn; thuật toán và ngưỡng duyệt công khai |
| Người dùng: tiết kiệm thời gian, chi phí, giảm áp lực tinh thần | 📄 | Tìm đường né công trình, ít kẹt; "Đi nhanh" tới Nhà / Trường / Sân bay |
| Xã hội: đồng hành cùng công cuộc phát triển metro | 📄 | Lớp metro, bảng tiến độ các tuyến, cảnh báo rào metro |
| Xã hội: thúc đẩy đô thị thông minh và tinh thần cộng đồng | 📄 | Báo cáo cộng đồng, bảng xếp hạng đóng góp, dữ liệu mở |

## 6. Ý tưởng bổ sung ngoài mindmap

Các ý sau không có trong mindmap; được **Cao Trần Tiến Dũng** đề xuất trong lúc làm sản phẩm (ngày đề xuất theo
[nhật ký hội thoại](ai-log/claude-code-conversation.md) đến 21/10, sau đó theo ngày commit / CHANGELOG, giờ VN) và
Claude Code thực hiện:

| Ý tưởng | Đề xuất | Phiên bản |
|---|---|---|
| Dùng ẩn danh theo mã thiết bị; website riêng cho người kiểm duyệt quản lý báo cáo, phản ánh | 16/10 | v1.0.0 |
| Thuật toán A\* (tham lam + Dijkstra); bố cục co giãn mọi thiết bị | 16/10 | v1.0.0 |
| Bảo mật không dùng token (phiên HttpOnly, 2FA tuỳ chọn), cơ sở dữ liệu MongoDB (nay mặc định SQLite, MongoDB tuỳ chọn) | 16/10 | v1.0.0, v1.0.9 |
| Dùng AI miễn phí để duyệt (thay Anthropic) | 19/10 | v1.0.1 |
| Tìm kiếm hiểu viết tắt (HCMUE = ĐH Sư phạm), tính đường quãng xa | 19/10 | v1.0.2 |
| Dữ liệu camera trên tuyến; địa giới hành chính mới; báo cáo "camera phạt nguội" | 19/10 | v1.0.7 |
| Wear OS cho mặt tròn và vuông | 19/10 | v1.0.7 |
| Tìm địa chỉ cụ thể / địa điểm ít phổ biến bằng nhiều nguồn | 20/10 | v1.0.10 – v1.0.12, v1.0.16 |
| Tuyến metro / xe buýt; camera bấm xem hình mới mỗi 30 giây | 21/10 | v1.0.13 |
| AI đọc hình camera để đánh giá đường và các đường lân cận | 21/10 | v1.0.13 |
| Biển báo tốc độ, trạm xe buýt dạng icon có thông tin | 21/10 | v1.0.14 – v1.0.15 |
| Bổ sung chốt chặn thi công hiện tại | 21/10 | v1.0.15 |
| Làm việc qua GitLab, CI/CD, Wiki, CHANGELOG, tài liệu nguồn | 21/10 | v1.0.16 |
| Đăng Google Play: khoá phát hành, chính sách quyền riêng tư, xoá dữ liệu | 25–26/10 | v1.0.17 – v1.0.18 |
| Song ngữ cảnh báo và kết quả AI; tên miền incident404.com; app Android nhẹ hơn (R8) | 26/10 | v1.0.18 |
| Người dùng gửi địa điểm còn thiếu, người duyệt kiểm tra; AI báo kết quả ngay cho người gửi | 26/10 | v1.0.20 – v1.0.22 |
| Đổi tên **HLSG – Hết Lạc Sài Gòn**, logo mới; bảng xếp hạng đóng góp + đăng nhập Google; tiến độ metro; Vietmap; website nhóm | 28/10 | v1.0.24 |
| Hồ sơ và bảng xếp hạng trên mọi nền tảng; nút metro; logo tháp đồng hồ và cổng chợ Bến Thành | 29/10 | v1.0.29 – v1.0.31 |
| Đăng nhập Google trên Android; bảng tiến độ metro dẫn tới tuyến trên bản đồ | 02/11 | v1.0.34 |
| Lớp 591 camera giao thông của thành phố (danh sách do nhóm tổng hợp), xem ngay trong popup; xoá tài khoản ngay trong app | 05/11 | v1.0.35 – v1.0.37 |
| Trang `/mod` sửa website nhóm (thành viên, biên bản, tiến độ, ảnh); xuất `/info` thành một file HTML | 11/11 | v1.0.41 |
| Giao diện "bản đồ tràn màn hình"; hàng "Đi nhanh"; tự ẩn bảng khi dùng bản đồ; nhập địa chỉ Nhà / Trường | 18–19/11 | v1.0.42 – v1.0.43 |
| Chỉ đường đọc đúng giọng tiếng Việt trên máy không có sẵn giọng Việt | 19/11 | v1.0.44 |
| Trang `/info` mới: nhóm chọn mẫu "Daybreak × Tách đôi" và nền "Cực quang" từ các bản xem trước | 19–20/11 | (web) |
| Bản đồ mượt khi bật các lớp; vá lỗ hổng theo kết quả quét Trivy | 30/11 | v1.0.45 |

**Ý tưởng của thành viên khác (ghi nhận theo tin nhắn nhóm):** "Khi mở ban đầu, tắt hết tính năng để map chạy và khởi động
được tối ưu hơn, tránh delay, giật lag" – **Lâm Gia Phú** (28/10) → *khởi động nhẹ*, v1.0.24.

## 7. Chuẩn bị cho buổi báo cáo

Để chắc chắn **hiển thị được** sản phẩm:

- [ ] Mở trước https://incident404.com trên máy chiếu và điện thoại; kiểm tra `…/api/health` trả `"ok":true`. Nếu tên miền chính có sự cố, dùng địa chỉ phụ https://trackerrt.n1.tinhgon.xyz (cùng máy chủ, cùng dữ liệu).
- [ ] Cài sẵn APK Android 1.0.45 (và Wear OS nếu demo đồng hồ) từ trang Releases trên GitHub / GitLab; mở app một lần khi có mạng.
- [ ] Chuẩn bị mạng dự phòng (4G / điểm phát của điện thoại).
- [ ] Mở sẵn video giới thiệu của nhóm (YouTube) và bản tải về máy – dùng khi mạng hỏng.
- [ ] Mang theo file `hlsg-info.html` (trang `/info` xuất thành một file, có sẵn ảnh nhóm, biên bản, tiến độ đồ án và tiến độ metro; mở được không cần mạng).
- [ ] Chụp màn hình các bước chính đưa vào slide ([`docs/screenshots/`](screenshots/)).
- [ ] Mở sẵn trang GitLab / GitHub (commit, CHANGELOG, Releases) và file này để trả lời về quy trình và việc dùng AI.
