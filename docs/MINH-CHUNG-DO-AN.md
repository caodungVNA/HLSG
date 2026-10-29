# TrackerRT – Minh chứng quy trình, minh bạch AI và phân công

Đồ án cuối kỳ I · **nhóm 8** · bộ môn **Kỹ năng mềm** · năm học 2026/2027.
Sản phẩm: **TrackerRT – Bản đồ số cho công dân TP. HCM** · https://incident404.com ·
mã nguồn https://gitlab.com/cttdung2620/TrackerRT

## 1. Yêu cầu của giảng viên (email ngày 21/10/2026)

Thầy Đặng Hoài Thương đồng ý về chủ trương làm ứng dụng, với điều kiện làm rõ:

| # | Yêu cầu | Nhóm đáp ứng bằng |
|---|---|---|
| 1 | **Quy trình thực hiện**: minh chứng cụ thể về thời gian tiến hành và các bản phác thảo ban đầu cho đến khi hoàn thiện sản phẩm. | [Mục 3](#3-quy-trình-thực-hiện-và-dòng-thời-gian): phác thảo ban đầu (lưu trong [`docs/minh-chung/`](minh-chung/)), dòng thời gian theo lịch sử commit và 16 phiên bản phát hành, [CHANGELOG](../CHANGELOG.md). |
| 2 | **Tính minh bạch khi ứng dụng AI**: lưu trữ và truy vết toàn bộ lịch sử làm việc; ghi nhận rõ cá nhân / bên liên quan chịu trách nhiệm cho từng phần nội dung. | [Mục 4](#4-minh-bạch-khi-dùng-ai): công cụ AI đã dùng và vào việc gì, [nhật ký hội thoại với AI](ai-log/claude-code-conversation.md), commit ghi đồng tác giả AI; [mục 5–6](#5-đối-chiếu-mindmap-với-sản-phẩm): ý tưởng nào của ai, ai chịu trách nhiệm. |
| 3 | Khi đến các buổi báo cáo mà **không hiển thị được** thì đồng nghĩa sẽ được đánh giá thấp. | [Mục 7](#7-chuẩn-bị-cho-buổi-báo-cáo): danh sách kiểm tra trước buổi báo cáo, phương án dự phòng. |

## 2. Phân công báo cáo

Theo cấu trúc báo cáo nhóm thống nhất (tin nhắn của Quỳnh trong nhóm), bám theo 5 nhánh của [mindmap](minh-chung/mindmap-fc1.pdf):

| Phần | Nội dung | Phụ trách |
|---|---|---|
| Đặt vấn đề | Hệ thống metro (kế hoạch xây dựng, số liệu…), thực trạng, các giải pháp hiện có (vài ứng dụng như Google Maps / Waze\* và nhược điểm) | **Nguyễn Công Phúc Thịnh** |
| Giải pháp | Tính năng chính, định hướng phát triển | **Lâm Gia Phú** |
| Kỹ thuật (không quá 3 nhánh) | Phương thức hoạt động, tìm đường né công trình, cập nhật & chia luồng | **Cao Trần Tiến Dũng** |
| Tính sáng tạo & tính mới | Ưu điểm vượt trội; so sánh 2 nhánh với Google Maps và Waze, mỗi nhánh một câu ngắn về ưu điểm của TrackerRT | **Nguyễn Trần Triệu Lộc** |
| Ý nghĩa | Tác động với người dùng, tác động với xã hội | **Trần Lê Diễm Quỳnh** |
| Tổng hợp, proofread, định dạng | | **Trần Lê Diễm Quỳnh** |

\* Tin nhắn phân công ghi "moze"; mindmap ghi **Waze** – báo cáo dùng tên Waze.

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
Toàn bộ lịch sử nằm trong Git: **73 commit** từ 16/10 đến 21/10/2026, mỗi commit có thời gian và nội dung thay đổi
(GitLab → *Code → Commits*). Mỗi phiên bản phát hành là một tag; chi tiết từng bản ở [CHANGELOG](../CHANGELOG.md).

| Ngày | Số commit | Mốc chính (phiên bản · thời điểm) |
|---|---|---|
| 16/10 | 4 | Bản đầu: bản đồ thời gian thực, A\* chia tách đám đông, báo cáo cộng đồng có AI duyệt (commit `b21c25c`, 21:49) |
| 17/10 | 9 | **v1.0.0** (02:12): nhóm 1 owner + 4 moderator, giới hạn TP.HCM sau sáp nhập, AI học từ moderator |
| 18/10 | 3 | Dũng tự chỉnh README / ARCHITECTURE (3 commit không có AI) |
| 19/10 | 19 | **v1.0.1 → v1.0.7**: AI miễn phí (Gemini), giao thông thực TomTom, bố cục không chồng lấn, bảo trì, bản đồ vector, camera, Wear OS dẫn đường |
| 20/10 | 23 | **v1.0.8 → v1.0.12**: ảnh lưu bền, 2FA, chuyển máy chủ, tìm kiếm trực tuyến + viết tắt + địa chỉ cụ thể |
| 21/10 | 15 | **v1.0.13 → v1.0.16**: metro / xe buýt, camera trực tiếp + AI, biển tốc độ, chốt chặn TomTom, sửa lỗi tìm đường, Overture, chuyển sang GitLab + CI/CD |

Bản phát hành có file cài đặt: GitLab → *Deploy → Releases* (APK Android, APK Wear OS).

## 4. Minh bạch khi dùng AI

### 4.1. Công cụ AI đã dùng

| Công cụ | Dùng vào việc | Ai quyết định / kiểm tra |
|---|---|---|
| **Claude Code** (Anthropic, mô hình Claude) – công cụ lập trình AI trên máy | Viết và sửa mã nguồn (server, website, app Flutter, Wear OS), tài liệu, CI/CD; chạy kiểm thử; build và phát hành theo yêu cầu | **Cao Trần Tiến Dũng**: đưa yêu cầu, chọn hướng, kiểm tra kết quả trên web / điện thoại / đồng hồ, quyết định phát hành |
| **Google Gemini** (qua API tương thích OpenAI) – *bên trong sản phẩm* | Duyệt báo cáo kèm ảnh của người dùng (2 lượt độc lập); đọc ảnh camera để đánh giá mức kẹt xe | Moderator duyệt lại các ca AI chưa chắc chắn; AI lỗi thì không tự đăng (chi tiết: [ARCHITECTURE](ARCHITECTURE.md)) |

Phần báo cáo / thuyết trình của từng thành viên (mục 2) do thành viên đó viết và chịu trách nhiệm. Thành viên nào
có dùng AI khi viết phần của mình thì ghi chú thêm vào bảng ở mục 4.3.

### 4.2. Lưu trữ và truy vết
- **Nhật ký hội thoại với AI**: [`docs/ai-log/claude-code-conversation.md`](ai-log/claude-code-conversation.md) – toàn bộ
  yêu cầu của Dũng và câu trả lời của Claude theo thời gian (16/10 → 21/10), xuất từ lịch sử Claude Code; khoá bí mật,
  token và mật khẩu đã được che.
- **Git**: 70/73 commit có dòng `Co-Authored-By: Claude …` (mã do AI viết theo yêu cầu, người dùng commit dưới tên
  mình); 3 commit ngày 18/10 (`d64b514`, `26e1c86`, `2c15124`) do Dũng tự sửa, không dùng AI.
- **CHANGELOG** và ghi chú từng phiên bản ([`docs/release-notes/`](release-notes/)): thay đổi nào ở bản nào.
- **Nguồn dữ liệu và tài liệu tham khảo**: [`source.md`](../source.md) – dữ liệu lấy từ đâu, giấy phép gì.

### 4.3. Thành viên tự khai báo việc dùng AI khi viết báo cáo

| Thành viên | Phần | Có dùng AI? Công cụ, dùng vào việc gì |
|---|---|---|
| Nguyễn Công Phúc Thịnh | Đặt vấn đề | *(thành viên tự điền)* |
| Lâm Gia Phú | Giải pháp | *(thành viên tự điền)* |
| Cao Trần Tiến Dũng | Kỹ thuật + sản phẩm | Claude Code: viết mã, tài liệu kỹ thuật (mục 4.1, 4.2) |
| Nguyễn Trần Triệu Lộc | Tính sáng tạo & tính mới | *(thành viên tự điền)* |
| Trần Lê Diễm Quỳnh | Ý nghĩa, tổng hợp | *(thành viên tự điền)* |

## 5. Đối chiếu mindmap với sản phẩm

Mỗi ý trong mindmap được đối chiếu với lịch sử commit / CHANGELOG và nhật ký hội thoại. Cột **Ý tưởng của** ghi theo
người phụ trách nhánh đó (mục 2) khi sản phẩm có làm đúng ý đó; ✅ đã có · ⚠️ có một phần · 📄 nội dung báo cáo (không phải tính năng).

### 5.1. Đặt vấn đề – Nguyễn Công Phúc Thịnh

| Ý trong mindmap | Trạng thái | Trong sản phẩm |
|---|---|---|
| Metro tuyến 2 Bến Thành – Tham Lương, 11,3 km, 11 ga, dự kiến 2030 | 📄 ✅ | Số liệu cho báo cáo (đối chiếu nguồn MAUR trong [`source.md`](../source.md)); bản đồ có lớp metro gồm tuyến 2 (v1.0.13) |
| Trọng điểm thi công: Cách Mạng Tháng 8, Trường Chinh, ga Bến Thành | 📄 ✅ | Loại báo cáo "rào chắn metro" (v1.0.0); đường cấm Trường Chinh hiện trên bản đồ từ nguồn TomTom (v1.0.15) |
| Thực trạng: rào chắn, đường còn 1 chiều, di chuyển chậm, ùn tắc | 📄 ✅ | Tôn trọng đường một chiều khi tìm đường; màu giao thông 3 mức (v1.0.0 → v1.0.2) |
| Giải pháp hiện có: Google Maps, Waze, Apple Maps – nhược điểm: cập nhật chậm, phụ thuộc người dùng | 📄 | So sánh chi tiết: [`DIEM-KHAC-BIET.md`](DIEM-KHAC-BIET.md) |

### 5.2. Giải pháp – Lâm Gia Phú

| Ý trong mindmap | Trạng thái | Trong sản phẩm |
|---|---|---|
| Cảnh báo điểm thi công, rào chắn metro theo thời gian thực | ✅ | Báo cáo công trình / rào metro + cập nhật tức thì (v1.0.0); chốt chặn TomTom 30 phút / lần (v1.0.15) |
| Tự động tìm đường vòng né khu vực thi công | ✅ | Đoạn có công trình bị phạt thời gian, đường chặn coi như cấm (v1.0.0) |
| Chia luồng: tìm tuyến thay thế đường sắp đông | ✅ | Hàm BPR theo số người đang đi mỗi đoạn, đề xuất xác suất (v1.0.0) |
| Định hướng: người dùng tự báo rào chắn, khoá xe / kẹt xe, ngập nước | ✅ | Các loại báo cáo: công trình, rào metro, đường chặn, kẹt xe, ngập, tai nạn… (v1.0.0) |
| Định hướng: AI dự đoán giờ / tuyến dễ kẹt và lọc báo cáo | ✅ | AI duyệt báo cáo 2 lượt (v1.0.0, Gemini từ v1.0.1); dự đoán giờ cao điểm (v1.0.2), thẻ "giờ hay kẹt" của từng đường (v1.0.7) |
| Định hướng: lấy thông tin thi công trực tiếp từ chính phủ | ⚠️ | Đã có cổng nhận nguồn chính thức `OFFICIAL_FEED_URL` (v1.0.2) nhưng cơ quan nhà nước chưa công bố API; tạm dùng TomTom Traffic (v1.0.15) |

### 5.3. Kỹ thuật – Cao Trần Tiến Dũng

| Ý trong mindmap | Trạng thái | Trong sản phẩm |
|---|---|---|
| Website bản đồ, ứng dụng điện thoại / máy tính, đồng hồ thông minh | ✅ | Website + `/mod`, app Android (Flutter), Wear OS; máy tính dùng website (bản Windows bỏ ở v1.0.11) |
| Người dùng đóng góp, báo cáo, chỉnh sửa thông tin trên bản đồ | ✅ | Trang đóng góp `/editor`, báo cáo kèm ảnh, sửa bản đồ (v1.0.0) |
| Công cụ hỗ trợ lập trình: Anthropic Claude | ✅ | Claude Code (mục 4) |
| Đoạn bị rào đánh dấu "cấm đi" | ✅ | Hệ số phạt đường chặn ×1000 (v1.0.0) |
| Gợi ý 2–3 tuyến thay thế | ✅ | Tới 5 phương án: nhanh nhất, ít kẹt, đường lớn, ngắn nhất, tuyến khác (v1.0.2) |
| Cảnh báo các tuyến đang thi công | ✅ | Hiển thị trên bản đồ, trên từng phương án tuyến và khi dẫn đường |
| Dữ liệu cập nhật theo thời gian thực | ✅ | Socket.IO, GPS ẩn danh, TomTom (v1.0.0, v1.0.2) |
| Trạng thái 3 màu | ✅ | Xanh / vàng / đỏ so với chính đoạn đường đó ở khung giờ đó (v1.0.1) |
| Tuyến sắp đông thì gợi ý tuyến khác | ✅ | Chia tách đám đông + tự tính lại khi có cảnh báo mới trên tuyến |

### 5.4. Tính sáng tạo và tính mới – Nguyễn Trần Triệu Lộc

| Ý trong mindmap | Trạng thái | Trong sản phẩm |
|---|---|---|
| Chuyên biệt cảnh báo đường thi công: hiển thị thời gian, phạm vi, mức ảnh hưởng | ✅ | Mỗi cảnh báo có thời hạn / ngày kết thúc, đoạn đường bị ảnh hưởng, mức độ (v1.0.0; ngày kết thúc từ TomTom v1.0.15) |
| Dữ liệu chính thống, cập nhật thời gian thực | ⚠️ | Báo cáo đã kiểm chứng (AI + GPS + moderator) và nguồn TomTom; chưa có dữ liệu trực tiếp từ cơ quan nhà nước (xem 5.2) |
| Phân tách đám đông: chia xe sang nhiều tuyến | ✅ | Như 5.2 |
| So sánh: Google Maps dồn xe vào tuyến nhanh nhất; Waze phụ thuộc người dùng tự báo | 📄 ✅ | [`DIEM-KHAC-BIET.md`](DIEM-KHAC-BIET.md); TrackerRT có chia tải và kiểm chứng nhiều lớp |

### 5.5. Ý nghĩa – Trần Lê Diễm Quỳnh

| Ý trong mindmap | Trạng thái | Liên hệ với sản phẩm |
|---|---|---|
| Người dùng: tiếp cận thông tin công trình minh bạch | 📄 ✅ | Cảnh báo có nguồn, thời hạn; thuật toán và ngưỡng duyệt công khai |
| Người dùng: tiết kiệm thời gian, chi phí, giảm áp lực tinh thần | 📄 | Tìm đường né công trình, ít kẹt |
| Xã hội: đồng hành cùng công cuộc phát triển metro | 📄 | Lớp metro, cảnh báo rào metro |
| Xã hội: thúc đẩy đô thị thông minh và tinh thần cộng đồng | 📄 | Báo cáo cộng đồng, dữ liệu mở |

## 6. Ý tưởng bổ sung ngoài mindmap

Các ý sau không có trong mindmap; được **Cao Trần Tiến Dũng** đề xuất trong lúc làm sản phẩm (ngày đề xuất theo
[nhật ký hội thoại](ai-log/claude-code-conversation.md), giờ VN) và Claude Code thực hiện:

| Ý tưởng | Đề xuất | Phiên bản |
|---|---|---|
| Dùng ẩn danh theo mã thiết bị; website riêng cho moderator quản lý báo cáo, phản ánh | 16/10 | v1.0.0 |
| Thuật toán A\* (tham lam + Dijkstra); bố cục co giãn mọi thiết bị | 16/10 | v1.0.0 |
| Bảo mật không dùng token (phiên HttpOnly, 2FA tuỳ chọn), cơ sở dữ liệu MongoDB | 16/10 | v1.0.0, v1.0.9 |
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
| Bỏ lớp camera giao thông (thành phố không mở dữ liệu), giữ báo cáo camera phạt nguội | 26/10 | v1.0.18 |
| Người dùng gửi địa điểm còn thiếu, người duyệt kiểm tra; AI báo kết quả ngay cho người gửi | 26/10 | v1.0.20 – v1.0.22 |
| Đổi tên **HLSG – Hết Lạc Sài Gòn**, logo mới; bảng xếp hạng đóng góp + đăng nhập Google; tiến độ metro; Vietmap; website nhóm | 28/10 | v1.0.24 |

**Ý tưởng của thành viên khác (ghi nhận theo tin nhắn nhóm):** "Khi mở ban đầu, tắt hết tính năng để map chạy và khởi động
được tối ưu hơn, tránh delay, giật lag" – **Lâm Gia Phú** (28/10) → *khởi động nhẹ*, v1.0.24.

## 7. Chuẩn bị cho buổi báo cáo

Để chắc chắn **hiển thị được** sản phẩm:

- [ ] Mở trước https://incident404.com trên máy chiếu và điện thoại; kiểm tra `…/api/health` trả `"ok":true`.
- [ ] Cài sẵn APK Android (và Wear OS nếu demo đồng hồ) từ trang Releases trên GitLab; mở app một lần khi có mạng.
- [ ] Chuẩn bị mạng dự phòng (4G / điểm phát của điện thoại).
- [ ] Quay sẵn video ngắn: tìm đường né công trình, chia tuyến, cảnh báo, camera, metro – dùng khi mạng hỏng.
- [ ] Chụp màn hình các bước chính đưa vào slide.
- [ ] Mở sẵn trang GitLab (commit, CHANGELOG, Wiki) và file này để trả lời về quy trình và việc dùng AI.
