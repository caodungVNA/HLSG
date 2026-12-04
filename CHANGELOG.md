# Changelog

Mọi thay đổi đáng chú ý của TrackerRT. Định dạng theo [Keep a Changelog](https://keepachangelog.com/vi/1.1.0/),
đánh số phiên bản theo [Semantic Versioning](https://semver.org/lang/vi/). File cài đặt của từng bản nằm ở trang
[Releases](https://gitlab.com/cttdung2620/TrackerRT/-/releases): APK Android (universal) và APK Wear OS.

## [Chưa phát hành]

### Thay đổi
- **/info – Tiến độ:** tất cả 27 hạng mục trong Gantt đã hoàn thành (tính đến 05/12/2026).
- **/info – Video truyền thông** thay cho khung "Video prototype": phim ngắn "Nghìn giờ cô đơn" của Nhóm 8 (YouTube, chỉ tải trình phát khi bấm). Thêm khối **Poster** của phim ngay bên dưới (bấm để xem cỡ lớn); /mod có thẻ "Poster" để đổi ảnh và chú thích. Máy chủ cập nhật bản nội dung đã lưu một lần (chỉ điền video khi chưa có link, chỉ thêm poster khi chưa có).
- **/mod – Website nhóm:** ảnh đi kèm trang /info (ảnh họp nhóm, poster) giờ hiện đúng trong trang chỉnh sửa; trước đây đường dẫn `./team/…` bị hiểu theo gốc site nên ảnh vỡ.
- **Tài liệu đồ án:** `docs/MINH-CHUNG-DO-AN.md` cập nhật tới 03/12/2026 (tên HLSG, tên miền incident404.com và địa chỉ phụ trên Vibe Host, 189 commit và 40 bản phát hành, phân công theo Gantt cuối, mốc thời gian và ý tưởng đến v1.0.45, nhật ký AI và dòng đồng tác giả ghi đúng phạm vi, danh sách chuẩn bị báo cáo có bản HTML chạy không cần mạng); `source.md` đánh số liên tục 1–82 và bổ sung các nguồn mới (giọng đọc tiếng Việt, Mapbox / Google Map Tiles tuỳ chọn, camera giao thông thành phố, font, thư viện app, GitHub, Google Play, Trivy, Braess).
- **/info – Tiến độ:** cập nhật theo Gantt ngày nộp sản phẩm cuối (01/12/2026): 22 việc đã hoàn thành, 5 việc đang tiến hành (slide báo cáo, tập dượt, hai phần cuốn báo cáo, tổng duyệt). Máy chủ tự cập nhật bản nội dung đã lưu một lần (chỉ khi bảng tiến độ vẫn là bản ngày 11/11), các nội dung khác nhóm đã sửa trong /mod được giữ nguyên.
- Ảnh buổi họp nhóm thứ 5: bỏ câu "Đủ 5 thành viên (Dũng, Quỳnh, Phú, Lộc, Thịnh) trước buổi báo cáo tiến độ."

### Sửa lỗi
- **Bản /info xuất thành một file HTML** (nút tải trong /mod và `npm run export:info`) giờ chứa cả ảnh nhóm (`./team/…` và ảnh tải lên qua /mod); trước đây ảnh họp nhóm bị vỡ khi mở file từ máy. File mở từ máy và bản GitLab Pages lấy dữ liệu, nút "Mở bản đồ" và ảnh xem trước khi chia sẻ từ incident404.com.

## [1.0.45] – 2026-11-30

### Hiệu năng
- **Bản đồ trong app (APK và /app) hết giật khi bật các lớp**, nhất là tuyến xe buýt: mỗi lần màn hình cập nhật (kéo xong bản đồ, tải trạm, đổi mức zoom…) app từng tính lại toạ độ của hàng chục nghìn điểm tuyến. Giờ mỗi lớp chỉ dựng lại khi dữ liệu của nó đổi; mạng xe buýt gộp các đoạn nhiều tuyến chạy chung làm một và vẽ một lần; các lớp nặng chỉ tạm ẩn khi phóng to chứ không bị gỡ ra rồi tính lại. Đo trên /app với CPU chậm 4 lần: thời gian giật giảm từ 91 giây xuống 12,8 giây, khung hình lâu nhất từ 1,3 giây còn 0,23 giây.
- **Máy chủ nối các mảnh tuyến** liền nhau thành đoạn dài: 168 tuyến buýt từ ~31.000 mảnh còn ~1.200 đoạn, dữ liệu `/api/transit` nhẹ từ 1,5 MB còn 0,87 MB. Web và cả các bản app cũ cũng nhẹ hơn ngay.
- Chạm vào tuyến xe buýt vẫn mở thông tin tuyến (tìm tuyến gần ngón tay nhất trong 12 px).

### Thay đổi
- **Hợp đồng nhóm (/info):** bỏ chú thích "(nhóm cập nhật)" cạnh các kênh liên lạc và bỏ mục "6. Ký xác nhận". Trang chỉnh sửa trong /mod bỏ ô "đã có" của từng kênh (ô này chỉ dùng để hiện chú thích đó).

### Bảo mật
- **multer 1.4.5-lts.2 → 2.5.0** (server): vá các lỗi từ chối dịch vụ khi tải ảnh lên (CVE-2025-47935, CVE-2025-47944, CVE-2025-48997, CVE-2025-7338, CVE-2026-2359, CVE-2026-3304, CVE-2026-3520, CVE-2026-5079, CVE-2026-77078, CVE-2026-82333) và lỗi vượt giới hạn dung lượng (CVE-2026-77063). Cách dùng không đổi.
- **body-parser 1.20.8 → 1.20.9** (kéo theo express, chỉ cập nhật lockfile trong khoảng express cho phép): vá CVE-2026-111181.
- **Ảnh Docker** (`Dockerfile`, `deploy/bundle/Dockerfile`): nâng gói hệ điều hành libcrypto3, libssl3 (OpenSSL) và zlib ngay sau `FROM node:24-alpine` mỗi lần dựng ảnh.
- Gói tải lên bị cắt dở hoặc sai định dạng giờ trả lỗi 400 "Lỗi tải ảnh" thay vì 500.

### Thay đổi
- **/info, điện thoại như máy thật:** viền mỏng màu than chì, nút nguồn và âm lượng, camera đục lỗ nằm trong thanh trạng thái (giờ, sóng, pin) phía trên ảnh app, nên không che màn hình; tỉ lệ giữ nguyên trên điện thoại. Bỏ thẻ "Cảnh báo đã kiểm chứng" và tấm nền màu đào phía sau hai máy.
- **/info, nền mới #11 "Cực quang"** (chọn từ 30 kiểu nền): ba dải sáng mềm màu san hô, tím nhạt và xanh trời vắt ngang phần đầu trang, cả ở chế độ tối.
- **/info:** khung kết có ảnh Sài Gòn về đêm làm mờ phía sau (chế độ sáng ảnh chuyển sang tông ngày), câu kết và hai nút căn giữa. Phần đầu chỉ còn một dòng mô tả ngắn; câu đầy đủ (sửa được trong /mod) chuyển xuống dưới hàng số liệu. Bỏ mục "Giờ Sài Gòn" ở chân trang.

### Sửa lỗi
- **/info:** chữ nghiêng và chữ có dấu trong tiêu đề không còn bị cắt nét (đuôi chữ g, dấu á…): khung che chữ khi chữ trượt lên chừa đủ chỗ mọi phía.

### Thay đổi
- **Trang /info mới theo mẫu #14 "Daybreak × Tách đôi"** (chọn từ 50 mẫu dựng theo 15 theme của Beautiful.ai): nền bình minh cam đào chuyển sang xanh trời (nền tối là hoàng hôn tím than), tiêu đề Fraunces với dòng thứ hai nghiêng màu san hô, chữ Be Vietnam Pro, nút bo tròn. Phần đầu chia đôi: tiêu đề, giới thiệu, hai nút "Tải trên Android" và "Mở bản đồ" bên trái; hai điện thoại chạy app thật nghiêng trên thẻ màu đào bên phải, kèm ghi chú cách kiểm chứng cảnh báo. Rồi hàng 5 con số kẻ vạch, 4 màn hình app kèm mô tả, tiến độ metro, Nhóm 8, video, ảnh, buổi họp, hợp đồng và thẻ kết màu đào.
- Bỏ màn mở đầu tháp đồng hồ Bến Thành, bản đồ 3D Sài Gòn về đêm, dải tên đường, bảng lật số liệu và điện thoại cuộn: trang nhẹ hơn và hiện nội dung ngay. Nội dung, các trang thành viên / hợp đồng / biên bản / tiến độ, song ngữ, nền tối và logo giữ nguyên.

## [1.0.44] – 2026-11-19

### Sửa lỗi
- **Chỉ đường đọc đúng giọng tiếng Việt** (web và app): trước đây máy không cài giọng tiếng Việt (Chrome trên Windows, điện thoại Samsung, nhiều máy Android) đọc chữ Việt bằng giọng Anh. Giờ HLSG dùng giọng Việt của máy nếu có (web ưu tiên giọng tự nhiên như HoaiMy trên Edge; app Android tự chuyển sang bộ đọc Google khi bộ đọc mặc định không có tiếng Việt), còn không thì phát giọng Việt từ máy chủ (`/api/tts`). "km/h" đọc thành "ki lô mét một giờ".

## [1.0.43] – 2026-11-19

### Thay đổi
- **Nhà và Trường trong "Đi nhanh" nhập được địa chỉ** (web và app): bấm vào ô chưa có địa chỉ, nút "Sửa" cạnh tiêu đề, hoặc chuột phải / giữ lâu để mở hộp "Địa chỉ đi nhanh". Trong đó: chuyển qua lại Nhà / Trường, gõ địa chỉ có gợi ý (như ô tìm kiếm), hoặc lấy "Chỗ bản đồ đang hiện" / "Vị trí của tôi" (tự điền địa chỉ đường), đặt tên hiển thị, rồi Lưu, đổi hoặc Xoá. Ô hiện tên đã lưu thay cho chữ "Đã lưu". Vẫn chỉ lưu trên máy; các chỗ đã lưu từ 1.0.42 vẫn dùng được.
- Tấm thẻ dưới cùng trên điện thoại (web) cao thêm 12px để dòng chữ nhỏ dưới các nút "Đi nhanh" không bị cắt.

## [1.0.42] – 2026-11-19

### Giao diện mới "Hướng A · Bản đồ tràn màn hình" (web, /mod, app Android)
- Bản đồ là nền, giao diện là các thẻ trắng nổi trên bản đồ: bỏ viền mảnh, bóng mềm và sâu hơn, xám trung tính lạnh thay cho nền giấy ấm, nút bản đồ tròn, nút Báo cáo bo tròn hẳn, bo góc lớn hơn (thẻ 24px, bảng nổi 26px). Một màu nhấn san hô `#c73a22` (đậm hơn san hô của logo để chữ trắng đủ tương phản; `#ff6a4d` khi tối). Phông Inter.
- Bố cục bản đồ theo hướng A:
  - Hàng **"Đi nhanh"** dưới ô tìm kiếm với 4 nút tròn: Nhà, Trường, Sân bay (mở chỉ đường tới Tân Sơn Nhất) và Báo cáo. Lần bấm đầu tiên vào Nhà hoặc Trường lưu chỗ bản đồ đang hiện; bấm chuột phải hoặc giữ lâu để xoá. Chỉ lưu trên máy này.
  - Danh sách cảnh báo đổi tên thành **"Gần bạn"**: các dòng ngăn bằng vạch mảnh, có mũi tên bên phải.
  - **Thẻ tuyến**: số phút cỡ lớn, tuyến đang chọn có viền và chữ màu san hô.
  - Nút **"Báo cáo trên đường"** trên máy tính là viên thuốc san hô có chữ; trên điện thoại là nút tròn.
  - Trên điện thoại, tấm thẻ dưới cùng khi thu gọn hiện cả ô tìm kiếm và hàng "Đi nhanh".
- **Tự ẩn bảng khi dùng bản đồ** (web và app): kéo, phóng to (lăn chuột, chụm hai ngón, bấm đúp, nút +/−) hoặc chạm vào bản đồ thì bảng thu lại. Trên máy tính chỉ còn hàng tìm kiếm, bấm "Hiện bảng bên" để mở lại. Trên điện thoại tấm thẻ dưới cùng hạ xuống còn ô tìm kiếm, chạm vào thẻ là hiện lại hàng "Đi nhanh". Khi đang dẫn đường thì không ẩn.
- **Xếp hạng và hồ sơ**: thanh trên cùng mỏng màu trắng, tiêu đề lớn, cả bảng nằm trong một thẻ trắng với các dòng ngăn bằng vạch mảnh, top 3 màu san hô, dòng của bạn tô nền san hô nhạt; thẻ hồ sơ và đăng nhập thành thẻ trắng nổi.
- **/mod**: mục đang chọn ở thanh bên màu san hô nhạt (thay cho nền đen), số đếm màu san hô, thẻ và danh sách bo 22px không viền, báo cáo đang chọn trong hàng chờ tô san hô nhạt.
- **App Android**: cùng hàng "Đi nhanh" (Nhà, Trường lưu trên máy, giữ lâu để xoá; Sân bay; Báo cáo), tiêu đề "Gần bạn", thẻ tuyến số phút 28 và viền san hô, tự hạ tấm thẻ khi kéo hay phóng to bản đồ. Cần phát hành bản Android mới để có trên điện thoại.
- Nội dung, tính năng và logo giữ nguyên. /mod và app Android dùng cùng bảng màu.
- Ảnh chụp app trong /info (bản đồ, chỉ đường, báo cáo, tiến độ metro) chụp lại theo giao diện mới. Bộ ảnh chụp web (máy tính) và app lưu ở `docs/screenshots/`.

### Ổn định khi đổi tên miền
- /info: nút "Mở bản đồ" và link quyền riêng tư trỏ về chính máy chủ đang phục vụ trang (trước đây cố định incident404.com), nên trang vẫn đúng khi gắn tên miền mới. Bản HTML xuất ra (mở từ file) vẫn trỏ về incident404.com.
- App Android: khi địa chỉ máy chủ đang dùng không trả lời `/api/config` (ví dụ tên miền bị gỡ), app tự thử các địa chỉ khác của cùng máy chủ (incident404.com, trackerrt.n1.tinhgon.xyz) và nhớ địa chỉ trả lời được. Địa chỉ gõ tay trong Cài đặt thì không bị đổi. Cần phát hành bản Android mới để có phần này.

- Website nhóm: bấm vào ảnh (ảnh hoạt động, biên bản họp, dòng thời gian, ảnh thành viên) để xem to kèm chú thích; mũi tên, vuốt hoặc phím ←/→ để chuyển ảnh, Esc để đóng.

### Website nhóm (/info)
- Trang **/bbhn** (biên bản họp: 5 buổi, mục tiêu, kết quả, phân công, ảnh từng buổi) và **/tiendo** (27 hạng mục theo Gantt, đã xong / đang làm / chưa); /info có hai thẻ tóm tắt. Cả hai sửa được trong /mod → Website nhóm (có tải ảnh từng buổi họp).
- Thành viên có sẵn MSSV và email; mục Hoạt động có sẵn 7 mốc; chuyển giữa các thành viên có hiệu ứng trượt kèm nút trước/sau; bỏ dòng "Bản dự thảo" ở hợp đồng nhóm.
- Tài liệu: poster A3 giới thiệu HLSG (`docs/poster/`), kịch bản báo cáo tiến độ (`docs/thuyet-trinh/`).

## [1.0.41] – 2026-11-11

### Thêm – /info chỉnh được trong /mod, xuất HTML
- **/mod → Website nhóm** có thêm: chỉnh phần sản phẩm của /info (mô tả dưới "Một bản đồ cho mùa metro", bảng số liệu tối đa 8 dòng, câu kết cuối trang) và **Tài liệu & liên kết** (link https, hiện dưới phần hoạt động; trống thì không hiện). Để trống thì giữ chữ có sẵn.
- **Nút "Xuất HTML"**: tải trang /info (bản đã lưu, kèm danh sách metro và ảnh đã tải lên) thành một file HTML mở được khi không có mạng. Cần quyền `site.group`. Mẫu trang được dựng cùng lúc với `npm run build` (`web/dist/info-export.tpl.html`).
- **Khối giới thiệu nhóm** gọn hơn: đoạn giới thiệu ngắn lại, môn học, trường và từng giảng viên mỗi dòng một mục (không còn bị cắt giữa tên), cột bên phải rộng hơn. Nội dung đã lưu trong /mod giữ nguyên; muốn dùng chữ ngắn mới thì sửa trong /mod hoặc bấm Hoàn tác về mặc định.

### Sửa – Chỉ đường lại và bản đồ
- **Chỉ đường lại giờ xong được** (web và Android): trước đây cứ 8 giây lại hủy yêu cầu đang chờ rồi hỏi lại, nên khi máy chủ trả chậm thì tuyến mới không bao giờ về. Giờ mỗi lần chỉ một yêu cầu, để nó chạy xong; lỗi thì thử lại sau 4 giây. Chỉ đường lại xin 1 phương án thay vì 3 nên nhanh hơn.
- **Bản đồ web ít vẽ lại**: mỗi lần GPS cập nhật, các lớp tuyến và camera không còn bị xoá rồi vẽ lại, và bản đồ không dựng lại chỉ vì hàm gọi lại là bản mới.
- Bản Android cần phát hành bản mới (`scripts/release-local.sh`) mới có phần sửa chỉ đường lại.

### Thêm – Quản lý báo cáo trong /mod
- **Tìm kiếm trong "Tất cả báo cáo"**: theo tên, mô tả, loại, mã, người gửi, không cần gõ dấu. Tìm trên máy chủ nên thấy cả báo cáo cũ ngoài 300 báo cáo mới nhất mà danh sách đang hiện.
- **Kéo rộng danh sách**: tay nắm giữa danh sách và chi tiết, kéo bằng chuột hoặc phím mũi tên, bấm đúp để về mặc định, độ rộng được nhớ trên máy. Tên báo cáo hiện tối đa 2 dòng, rê chuột
  xem đủ; nhãn trạng thái chuyển xuống dòng phụ để nhường chỗ cho tên.
- **Nút xoá ngay trên từng dòng**, và cả nút xoá trong chi tiết, đều hỏi xác nhận trước khi xoá. Cần quyền `reports.delete`.
- **Báo cáo đã gỡ không tự quay lại trong 14 ngày**: trước đây xoá xong, đợt đồng bộ TomTom kế tiếp (30 phút) tạo lại ngay. Giờ nguồn đăng lại, kể cả bằng mã mới ở cùng vị trí, sẽ tự động bị
  từ chối kèm lý do, xem được ở mục *Bị từ chối*; bấm *Duyệt* nếu muốn hiện lại. Từ chối tay một báo cáo do nguồn tự đăng cũng được tính. Hết 14 ngày, nếu nguồn vẫn còn đăng thì nó hiện lại.
- Người gửi đăng lại đúng báo cáo đã gỡ cũng bị tự từ chối. Người khác báo cùng chỗ vẫn được xét bình thường, vì đường có thể bị chặn thật.

### Sửa – Tiêu đề lớn trên /info
- Tiêu đề hero không còn mất dấu: "BIẾT", "CHẮN", "ĐỒ" từng bị cắt tới 6,7 px phần dấu phía trên. Đã đo mọi chữ trên trang ở 3 cỡ màn hình: không còn chỗ nào bị cắt. Hai hàng tiêu đề giãn ra một chút để dấu không chạm hàng trên.

### Sửa – /mod
- Đổi bộ lọc hoặc tìm kiếm ngay sau khi có báo cáo mới không còn bị lần tải lại cũ đè lên, làm danh sách lẫn trạng thái khác.
- Xoá báo cáo không còn để lại dòng "Bị từ chối" giả trong danh sách.
- Thanh nút Duyệt/Từ chối có nền riêng, không còn đè lên ô nhập khi cuộn.
- Hết lỗi `getZoom` khi bản đồ trong chi tiết bị đóng ngay sau khi đổi cỡ.

### Thêm – Công tắc tạm dừng hoạt động (end of life) trong /mod
- `/mod` → *Bảo trì* → *Tạm dừng hoạt động*. Mặc định tắt, hỏi xác nhận trước khi bật, tự giữ nguyên qua các lần deploy cho tới khi tắt.
- Khi bật: mọi trang tự chuyển tới thông báo `/tam-dung` với lời nhắn soạn được, trang đang mở chuyển ngay không cần tải lại, API công khai dừng.
- App Android và đồng hồ đang cài hiện lời nhắn đó ngay trên màn hình bảo trì, không cần cập nhật. Từ bản app sau, tiêu đề mới là "HLSG tạm dừng hoạt động".
- Vẫn mở: `/mod` (để tắt lại), `/info`, `/privacy`, `/delete-data`, và trang tài khoản để xoá tài khoản. Xoá dữ liệu vẫn chạy được theo yêu cầu của Google Play, kể cả nút xoá
  ngay trên trang thông báo.

### Đổi – Trang /info
- Thêm **Thầy Bùi Thanh Lâm** vào phần giảng viên.

### Sửa – Chỉ đường không còn đi xuyên tường, xuyên cổng
Áp dụng ngay cho web, app Android và đồng hồ vì tuyến được tính trên máy chủ, không cần cập nhật app.

- **Biết cổng và tường**: dữ liệu đường trước đây bỏ qua toàn bộ cổng, chốt chắn, tường và nhà, kể cả khoảng 1.300 cổng ghi rõ đóng hoặc riêng tư. Giờ cổng đóng chỉ đi
  qua khi nơi cần đến thật sự nằm sau cổng; đường vẽ cắt qua nhà hoặc tường là lựa chọn cuối cùng.
- **Đến đúng đường trong địa chỉ**: điểm đến trước đây bám vào đường gần nhất theo đường chim bay, thường là một lối xe hay con hẻm phía sau. Giờ ưu tiên đường ghi
  trong địa chỉ. Địa chỉ kiểu 87/4 vẫn dẫn vào hẻm; điểm xuất phát theo GPS không bị kéo ra khỏi con hẻm bạn đang đứng.
- **Không đi tắt qua khuôn viên**: lối `service` không tên, lối xe, bãi đỗ chỉ dùng ở đầu và cuối chuyến. Hẻm có tên vẫn đi bình thường.
- **Đúng luật rẽ**: áp dụng 2.628 luật cấm rẽ, cấm quay đầu của thành phố, gồm cả luật theo giờ và luật miễn cho xe máy.
- **Tính cả công rẽ**: mỗi lần rẽ có chi phí riêng, rẽ trái tốn hơn rẽ phải, nên tuyến bớt lắt léo. Thời gian dự kiến vì vậy dài hơn 7–10% nhưng sát thực tế hơn.

Đo trên 600 chuyến thật giữa các địa điểm trong thành phố, cùng điều kiện cho bản cũ và bản mới:

| | Bản cũ | Bản mới |
|---|---|---|
| Đường nhỏ cắt qua nhà hoặc tường | 6 chuyến | 0 |
| Đi qua cổng đóng | 11 chuyến | 4, cả 4 đều do điểm đi/đến nằm ngay sau cổng |
| Rẽ vào hướng bị cấm | 39 chuyến | 0 |
| Đến đúng đường trong địa chỉ (2.500 địa điểm) | 1.545 | 2.003 |
| Đến nhầm đường khác dù đúng đường ở trong vòng 150 m | 499 | 42 |
| Số lần rẽ mỗi km (xe máy) | 1,33 | 1,10 |

### Đổi – Chỉ đường nhanh hơn
- Tính tuyến nhanh hơn 3–7 lần: xe máy từ 104 ms xuống 13–22 ms, ô tô từ 138 ms xuống 32–49 ms (trung vị trên máy phát triển, cả 3 phương án). Tuyến chậm hơn tối ưu 0,5–1,6%.
- Không còn chờ TomTom nửa giây cho mỗi yêu cầu: chỉ dùng số đã có, phần trả lời sau được giữ cho lần tìm kế tiếp.
- Chuyến trong vùng đã nạp không còn dựng lại toàn bộ đồ thị đường (10–12 s, mọi người khác cũng phải chờ).

### Sửa – Dải tên đường trên /info
- **Tên đường không còn mất dấu** (THẮNG từng hiện thành THĂNG): mỗi hàng bị cắt theo phần đệm tính từ cỡ chữ 16 px thay vì cỡ chữ lớn, nên mất tới 19 px
  phía trên và 1,5 px phía dưới. Giờ cả 13 tên đủ dấu ở mọi cỡ màn hình.
- **Hai hàng cách nhau đủ rộng**: dấu của hàng trên và hàng dưới từng chồng lên nhau tới 21 px, giờ luôn tách nhau khi trôi ngược chiều. Chữ hoa vẫn nằm giữa dải.
- **Chữ viền sạch hơn**: hết các đường thừa bên trong chữ, viền mảnh hơn trên điện thoại.

### Sửa – Credits trên web
- Câu credits dài hơn từng bị cắt mất tên thành viên ngay cả ở màn 1440 px. Giờ chân trang theo độ rộng: từ 1600 px cả câu; 900–1599 px nhóm, trường và
  thành viên; điện thoại nhóm và trường. Rê chuột vào chân trang vẫn thấy đầy đủ.

## [1.0.40] – 2026-11-06

### Đổi – Bố cục và bo góc của app
- **Dính sát mép màn hình**: thanh trên, thanh tab, panel bản đồ, thẻ cảnh báo, các bảng trượt và hai dải khi dẫn đường không còn nổi tách khỏi
  mép. Phần chạm mép thì vuông ở phía đó và chỉ bo ở phía quay vào bản đồ, nên nhìn đúng trên cả máy góc vuông lẫn máy góc bo.
- **Một thang bo góc** (`Radii`, đúng với DESIGN.md): hàng 10, nút 12, ô nhập 14, cụm nút nổi 16, thẻ 18, bảng trượt 22. Trước đây thanh trên và
  cụm nút là viên thuốc, panel 18, thanh tab 16; lề lẫn lộn 8, 10, 12, giờ phần nổi trên bản đồ đều cách mép 12.
- **Sửa lỗi cắt chữ**: thẻ cắt bo góc bên trong phần đệm nên xén cả nội dung (tiêu đề Cài đặt mất góc chữ đầu, nút "Tối" bị mẻ góc).
- **Panel bản đồ gọn hơn**: khi đóng chỉ có ô tìm kiếm và số cảnh báo, không còn cắt ngang một hàng; chạm dòng đó để mở. Cụm nút nằm ngay trên panel
  và tự theo chiều cao của nó, không còn vị trí cố định. Chạm một cảnh báo thì panel đóng lại, chỉ còn bản đồ và thẻ của cảnh báo đó.
- **Chú giải giao thông** luôn một dòng, không rớt chữ thành hàng lệch.
- **Một màu nhấn**: nút chỉ đường và nút "Bắt đầu" dùng màu san hô thay cho vàng hổ phách; ô tìm kiếm theo đúng mẫu (nền xám, không viền, 14). Bảng
  lớp dùng icon thay cho emoji. Nhãn "Chờ xác nhận" ngắn lại để không mất con số đếm. Thông báo nổi nằm trên thanh tab, không che nó.
- Trên Android, thanh trạng thái và thanh điều hướng của hệ thống lấy màu theo app, icon hệ thống luôn đọc được.

### Đổi – Credits
- Thêm **Trường Đại học Khoa học tự nhiên, ĐHQG TP. HCM (University of Science, VNU-HCM)** vào credits trên app, web và đồng hồ. Web trên điện thoại
  hiện dòng ngắn "Nhóm 8 – Trường ĐH Khoa học tự nhiên, ĐHQG TP. HCM" thay vì một câu dài bị cắt giữa chừng.

## [1.0.39] – 2026-11-06

### Sửa – Đăng nhập Google trên Android
- **Không còn dừng im lặng**: mọi lỗi Google báo là "cancelled" trước đây đều bị coi như người dùng tự đóng bảng chọn, kể cả lỗi thật như
  `[16] Account reauth failed`, nên app đứng yên, không báo gì và không mở trang đăng nhập. Giờ chỉ khi người dùng thật sự đóng thì app mới
  dừng; lỗi khác chuyển sang trang đăng nhập web.
- **Luôn có lối ra**: nút "Đăng nhập trên trang web" nằm ngay dưới nút chính, bấm được cả khi bảng chọn của Google chưa trả lời.
- **Lý do lỗi nằm trên thẻ đăng nhập**, không còn thoáng qua rồi bị trang web che mất.
- Gửi token lên máy chủ bị lỗi mạng: app không còn hiện như đã đăng nhập.
- `/api/health` → `accounts.signIns.rejected`: số token máy chủ từ chối, để biết lỗi nằm ở phía Google hay phía máy chủ.

### Công cụ
- `scripts/release-local.sh` thử lại bước GitHub tối đa 4 lần và báo lỗi rõ nếu vẫn hỏng: bước này từng hỏng ở 1.0.37 và 1.0.38.

## [1.0.38] – 2026-11-06

### Bỏ – Lớp "Giao thông trực tiếp (HLSG)"
- Web và Android không còn vẽ các đường xanh / vàng / đỏ riêng của HLSG và công tắc của chúng; **giao thông trên bản đồ chỉ còn lớp TomTom**
  (bật / tắt trong bảng lớp). App nhẹ đi: không tải `/api/traffic` (60 KB), không nhận khung giao thông mỗi 3 giây, không vẽ hàng nghìn đường.
- Tốc độ từ GPS ẩn danh vẫn nuôi chỉ đường và màn `/mod`; máy chủ chỉ dựng khung giao thông khi có moderator đang xem. Đồng hồ Wear OS vẫn
  đọc `/api/traffic` (bản đồ đồng hồ không có lớp TomTom). App bản cũ mất các đường trực tiếp ngay, không lỗi.

### Đổi – Icon camera rõ ràng
- Camera giao thông là **icon máy ảnh** (trắng trên nền xám xanh, viền trắng) thay cho chấm, 26 px từ zoom 14, 17 px ở zoom 12–13, ẩn khi
  nhìn toàn vùng. Ở zoom 12–13 mỗi ô màn hình chỉ hiện một camera để không chồng lên tuyến metro; zoom 14 trở lên hiện đủ. Vẫn nhẹ:
  một ảnh icon vẽ sẵn, đóng dấu lên một canvas (web) hoặc một lệnh vẽ (Android), không có phần tử riêng cho từng camera.

### Nhanh hơn – bản đồ và camera
- **Web, bản đồ**: style, sprite, font và các tile của khung nhìn đầu tiên tải song song với thư viện bản đồ, thay vì chờ thư viện rồi chờ
  lần lượt từng thứ. Lần sau khởi động từ bản config đã lưu (`/api/config` làm mới phía sau), không còn màn hình chờ.
- **Mở lại trang**: request của trang đi ngay, không chờ service worker thức dậy (navigation preload).
- **Lớp TomTom**: kết nối tới TomTom được mở sẵn thay cho kết nối tới OSM vốn không dùng lúc khởi động. Riêng bắt tay kết nối từng mất 0,5–1,3 s;
  một tile TomTom mất ~1 s và TomTom cấm lưu (`no-store`), nên đây là phần còn lại không rút thêm được.
- **Sửa lỗi cũ**: bản sao trang cho offline được chép sau khi trang đã đọc response, nên có thể không ghi được; giờ chép ngay.
- **Sửa lỗi cũ**: mỗi lần làm mới config (10 phút một lần) bản đồ nền bị xoá và dựng lại; giờ chỉ dựng lại khi thực sự đổi bản đồ.
- **Danh sách camera** tải ngay khi có bản đồ, không chờ giai đoạn nhàn rỗi; máy chủ gửi bản nén sẵn (brotli), không tốn CPU cho mỗi lần
  gọi; trình duyệt giữ một ngày.
- **Android**: tile bản đồ nền lưu trên đĩa (tối đa 4.000 tile, mới trong 14 ngày, offline vẫn dùng bản cũ), mở lại vẽ từ máy; khởi động từ
  bản config và danh sách camera đã lưu, không còn chờ máy chủ mới biết tải tile từ đâu.
- **Popup camera** vẫn phụ thuộc trang của thành phố: 93 tệp, 3,3 MB lần đầu (3–9 s tuỳ lúc), các lần sau kiểm tra lại cả 93 tệp (1–3 s). Muốn
  gần như tức thì phải lấy thẳng ảnh, việc đó cần đơn vị quản lý cổng cho phép.

### Số đo trên production
Máy chủ 0,5 core, mỗi loại 3 lượt, đo sau khi máy chủ khởi động xong (ngay sau khi khởi động lại chậm hơn hẳn, có lượt tới 10 s). "Điện thoại" là
giả lập: CPU chậm 4 lần, 4G.

| | Điện thoại, lần đầu | Điện thoại, lần sau | Máy tính, lần đầu | Máy tính, lần sau |
|---|---|---|---|---|
| Bản đồ nền xong | 4,4–4,9 s | 1,9 s | 2,2–4,4 s | 1,0–1,2 s |
| Đủ cả màu TomTom (90% hình cuối) | 5,3–5,9 s | 2,7–2,8 s | 2,7–4,9 s | 1,8–2,5 s |

So với trước khi có navigation preload và kết nối mở sẵn: 8 tile TomTom trên điện thoại từ 1,7–2,0 s còn 0,7–1,0 s; điện thoại mở lại từ 2,9–5,8 s
còn 2,7–2,8 s. Số 90% của 1.0.37 (5,8–6,5 / 2,7–2,9 / 4,4–7,6 / 1,3–1,7 s) đo khi hình cuối còn đường HLSG, nên không so trực tiếp từng số được.

## [1.0.37] – 2026-11-05

### Đổi – Xem camera giao thông ngay trên bản đồ
- Bấm một chấm: hình hiện ngay trong popup (web) hoặc bảng (Android, ứng dụng web), không còn mở tab. Đó là chính trang player
  của Cổng thông tin giao thông TP.HCM trong khung nhúng (iframe, WebView trên Android), cắt gọn còn phần hình, tự làm mới theo
  nhịp của trang đó; đóng lại là dừng. Vẫn có nút **Mở riêng**.
- Máy người xem tự tải hình từ thành phố: máy chủ HLSG vẫn không gọi cổng, không nhận, không lưu hình, AI không đọc. Không dùng
  riêng các link ảnh của cổng. Khung nhúng bị giới hạn (`sandbox`, Android chỉ đi trong trang đó). Thành phố chặn nhúng thì khung
  không hiện và người xem dùng "Mở riêng". Đơn vị quản lý cổng chưa cho phép: họ yêu cầu thì tắt ngay trong `/mod`.
- Đo: mở lần đầu 2,9–6,5 s, các lần sau 1–1,4 s (trang của thành phố nặng, ~95 tệp, chỉ tải khi bấm). Trong lúc chờ có dòng "Đang
  tải hình từ thành phố…". Android thêm `webview_flutter`, chưa thử được trên máy thật.
- Thẻ "Cài HLSG" không còn che tên camera khi popup tự cuộn lên.

## [1.0.36] – 2026-11-05

### Nhanh hơn – đăng nhập Google
- **Trang đăng nhập web** (`/xep-hang/toi`, cũng là đường dự phòng của app và đường của đồng hồ): trước đây tải nối tiếp
  (JS → `maplibre-gl` 291 KB → GSAP → `/api/config` → `/api/account/me` → script Google). Giờ trang không có bản đồ thì không
  tải `maplibre`, tiêu đề không kéo GSAP, `/api/config` bắt đầu cùng lúc với trang (`link rel=preload`, nhanh hơn cả trang
  bản đồ), script Google tải song song, nút hiện ngay không chờ `/api/account/me` (có nút giữ chỗ cùng cỡ).
- Trình duyệt đã có phiên Google: hộp chọn tài khoản hiện ngay (One Tap), khỏi bấm nút rồi chờ cửa sổ. Từ app sang: xong tự
  quay lại app (`hlsg://linked`, nút vẫn còn nếu trình duyệt chặn). Có dòng "Đang đăng nhập…" trong lúc chờ máy chủ.
- Từ bản đồ sang Hồ sơ không tải lại trang (58 ms).
- Đo trên production, điện thoại giả lập CPU chậm 4 lần + 4G, không có cache: nút Google hiện sau 2,4–5,7 s (trước 4,3–6,3 s), dao
  động theo tải của host (đang 0,5 core). Phần máy chủ vốn không phải nút thắt: kiểm tra đăng nhập ~0,2 s cả trước và sau, kể cả TLS.
- **Máy chủ tự kiểm tra token** bằng khoá công khai của Google (tải lúc khởi động, làm mới nền; Google khuyên làm vậy, tokeninfo
  chỉ để gỡ lỗi): 0,05 ms một lần, không còn gọi Google ở mỗi lần đăng nhập, không còn gửi token đi đâu. Không chờ database khi
  trả lời đăng nhập và đọc tài khoản (ghi nền). `/api/health` có `accounts.signIns` (`app` / `web`) để biết đăng nhập trong app
  đã chạy thật chưa.
- **Android**: tab Hồ sơ hiện ngay từ bản lưu trên máy, không còn vòng xoay chờ máy chủ, nút đăng nhập có ngay; Android 14+
  chuẩn bị sẵn bảng tài khoản Google khi mở tab (lỗi thì đi đường thường); chọn tài khoản xong hồ sơ hiện ngay từ thông tin của
  Google, điểm và hạng cập nhật ngay sau; có vòng xoay khi đang chuyển sang trang web.

### Thêm – Lớp camera giao thông của thành phố
- **591 camera giao thông** thành chấm trên bản đồ (web, ứng dụng web, Android; bật / tắt trong bảng lớp). Danh sách do nhóm
  cung cấp (CSV), nhập bằng `npm run import:city-cameras -- file.csv`; cả 591 điểm nằm trong vùng phục vụ.
- Bấm một chấm: tên nút giao và nút **Xem hình trên trang thành phố**, mở trang player của Cổng thông tin giao thông TP.HCM
  (tab mới trên web, Custom Tab trên Android). Hình đi thẳng từ thành phố tới người xem: máy chủ HLSG không gọi cổng,
  không nhận, không lưu hình, AI không đọc hình. Thử 5 camera: 3 có hình, 2 báo "IMAGE NOT AVAILABLE" (phía thành phố); chưa
  thử cả 591 để không quét cổng. Link stream `:8007/Render/CameraHandler.ashx` trong file trả 403 nên không dùng.
- **Công tắc trong `/mod`** (Tuỳ chọn trang): tắt là lớp biến mất ngay khỏi web và ứng dụng, ví dụ khi đơn vị quản lý cổng
  yêu cầu (`config.cityCameras`, không cần phát hành lại).
- Nhẹ: danh sách 15,6 KB (gzip), tải một lần sau khi bản đồ đã lên; một canvas (web) / một lớp vẽ (Android) cho mọi chấm,
  không có phần tử riêng cho từng camera; ẩn khi nhìn toàn vùng (dưới zoom 12), nhỏ và dịu ở zoom 12–13, đủ cỡ từ zoom 14,
  không hiện khi dẫn đường. Đo kéo bản đồ với CPU chậm 4 lần, bật / tắt xen kẽ (sau lượt khởi động): 3 khung quá 50 ms trên
  ~640 khung khi bật, 3 trên ~840 khi tắt, chênh lệch nằm trong sai số đo. Camera thành phố không tính vào cảnh báo camera phạt
  nguội khi dẫn đường.

## [1.0.35] – 2026-11-05

### Sửa – Android: đăng nhập Google ngay trong ứng dụng, không mở trình duyệt
- Bấm **Đăng nhập Google** ở tab *Hồ sơ*: bảng chọn tài khoản Google của chính điện thoại hiện lên trên app (Credential
  Manager), chọn tài khoản là xong, hồ sơ hiện ngay. Máy chưa có tài khoản Google thì hiện màn "Sign in with Google" đầy đủ
  (thêm tài khoản được). App lấy ID token rồi gửi `POST /api/account/google` (đã có sẵn), máy chủ gắn thiết bị vào tài khoản.
- Máy không có Google Play services, hoặc bản cài có khoá ký chưa đăng ký với Google, mới mở trang đăng nhập web như
  trước (Custom Tab, mã liên kết một lần), có ghi lý do. Wear OS vẫn mở trang đăng nhập trên điện thoại.
- Cần làm một lần trong Google Cloud Console: OAuth client loại **Android** cho `vn.trackerrt.trackerrt` với SHA-1 của khoá
  ký (APK trên Releases và Google Play), xem `docs/DEPLOY.md`; không cần biến môi trường mới.
- **Xoá tài khoản ngay trong app** (tab *Hồ sơ* → *Xoá tài khoản*, `POST /api/account/device/delete-account`): tài khoản
  tạo được trong app thì xoá được trong app, như Google Play yêu cầu. `/privacy` và `/delete-data` ghi thêm cách đăng
  nhập trong app và cách xoá tài khoản.
- Đăng xuất trên điện thoại cũng xoá trạng thái đăng nhập Google của app. Một lượt tải hồ sơ cũ trả lời muộn không còn ghi
  đè trạng thái vừa đăng nhập. APK chỉ nặng thêm ~0,15 MB.

### Đổi – /info đầu tư chuyển động: "Giờ Bến Thành" và thế giới metro
- **Mở đầu "Giờ Bến Thành"** (mỗi phiên một lần, bấm / chạm / cuộn là bỏ qua, không có khi bật giảm chuyển động): chợ
  Bến Thành (đúng hình logo) dựng lên từ mặt đường – cánh, tháp, đèn lồng, chóp, cổng và cửa sổ –, mặt đồng hồ hiện ra và
  hai kim quay tới **giờ Sài Gòn hiện tại**; rồi mặt đồng hồ mở ra như ống kính máy ảnh vào Sài Gòn 3D về đêm, tháp lướt qua
  ống kính. Phần dưới trang chỉ dựng khi ống kính đã chạy trên compositor: đo trên điện thoại giả lập CPU chậm 4 lần,
  khung hình compositor lúc mở 58–60/giây.
- **Đổi chương** bằng vệt quét từ phía mục lục với một sợi sáng san hô dẫn đầu (thay cho mờ dần); tiêu đề hiện **từng chữ**
  trượt ra khỏi khe của mình; bỏ dòng nhãn nhỏ phía trên tiêu đề. Rời phần mở đầu, cảnh 3D lún chậm hơn trang và chữ bay
  lên (CSS scroll-driven, chạy trên compositor; Firefox / Safari trên máy tính dùng GSAP ScrollTrigger).
- **Dải tên đường Sài Gòn** (Lê Lợi, Hàm Nghi, Tôn Đức Thắng… / Cách Mạng Tháng 8, Trường Chinh…) chạy ngược chiều nhau,
  nhanh hơn và nghiêng theo tốc độ cuộn.
- **Số liệu trên bảng giờ tàu lật chữ** (split-flap như ở ga metro): mỗi ô lật qua vài số rồi dừng đúng chữ; **14 ga metro
  số 1** Bến Thành – Suối Tiên xoay quanh logo, một đoàn tàu chạy vòng ngược lại; logo nghiêng theo con trỏ trên máy tính.
- **Ứng dụng trên điện thoại**: máy nghiêng 3D rồi đặt phẳng khi tới; các bước thành **ga trên một đường tàu** (ga đang xem
  sáng san hô và nhấp nháy, đường tô màu tới đó), bỏ số 01–04; màn hình mới trượt lên, màn cũ lùi xuống, vệt sáng lướt qua mặt kính.
- **Tiến độ metro trên đường ray nhỏ** đúng kiểu bản đồ: đang chạy = tàu chạy đi chạy lại trên đường liền viền trắng; đang
  thi công = đèn công trình bò dọc đường đứt; chuẩn bị / quy hoạch = đường chấm tới một ga đang chờ.
- **Nhóm 8**: trên máy tính, thẻ chân dung thành viên bay theo con trỏ dọc các dòng, nghiêng theo tốc độ.
- **Thẻ cuối**: đồng hồ Bến Thành chạy đúng giờ Sài Gòn, câu khẩu hiệu trượt lên từng dòng, nền tuyến đêm trôi chậm; chân
  trang có "Giờ Sài Gòn". Nút gọi hành động "hút" theo con trỏ và bắn tia san hô khi bấm (React Bits ClickSpark); cuộn mượt
  bằng chuột trên máy tính (Lenis).
- **Xuất ra một file HTML**: `cd web && npm run export:info` → `exports/hlsg-info.html` (~2,8 MB, mở thẳng từ ổ đĩa, không
  gọi mạng; dữ liệu nhóm và metro chụp lúc xuất).
- Sửa: nền tuyến đêm của thẻ cuối chưa bao giờ hiện (đường dẫn ảnh trỏ vào `assets/`); nút "Tải trên Android" dạng viền ở
  thẻ cuối bị tô kín nên mất icon; trên điện thoại hàng thẻ cuộn ngang làm cả trang rộng ra.
- Hiệu năng (đo lại): cuộn 59,6 khung/giây trên điện thoại giả lập CPU chậm 4 lần, 59,9 trên máy tính, không khung nào quá
  50 ms; mỗi cảnh 3D được memo hoá nên đổi chương chỉ đổi class; mọi vòng lặp dừng khi ra khỏi màn hình.

### Nhanh hơn – chỉ đường chặng xa
- **Phân cấp đường** như các ứng dụng dẫn đường: chặng trên 8 km chỉ đi hẻm, đường nội bộ trong bán kính 2,5–6 km quanh
  điểm đi và điểm đến (chặng trên 24 km thu dần về 3 km), đoạn giữa đi đường từ cấp ba (tertiary) trở lên; không có đường lớn nối được thì tự tìm lại trên mọi con đường.
- Mỗi lần tính lưu sẵn thời gian đi của từng đoạn đường, dùng chung cho mọi phương án; chế độ "Ngắn nhất" dùng đúng
  heuristic theo mét (trước đó gần như quét cả bản đồ).
- Có tốc độ TomTom thì chỉ tìm lại tuyến nhanh nhất rồi chấm lại các phương án cũ, thay vì tính lại từ đầu.
- Toạ độ tuyến làm tròn ~1 m: phản hồi chặng xa nhẹ hơn.
- Dựng graph đường nhanh hơn ~40% (cùng kết quả từng phần tử): mã nút OSM tra một lần rồi dùng chỉ số liền, toạ độ chép
  thẳng vào mảng định sẵn.
- Hạn mức ô đường tính theo "trọng lượng" (ô trống = 0, ô chỉ đường lớn = 0,15): một chặng Vũng Tàu không còn đẩy ô
  nội thành ra rồi bắt chặng sau dựng lại graph. Các ô vùng nạp sẵn (`PRELOAD_BBOX`) được ghim, không tính vào hạn mức;
  `/api/health` cho thấy `load` / `maxLoad`.
- Chặng trên 40 km lấy vùng rộng ngay từ đầu (xe máy TP.HCM → Vũng Tàu đi vòng QL51 qua Biên Hòa): bớt một lần
  "không có đường" + dựng lại. Chờ TomTom tối đa 0,5 s (trước 0,8 s); phương án phụ không dài hơn tuyến chính quá 30%.
- A* và bộ nhớ đệm chi phí dùng lại mảng cũ, đánh dấu theo lượt thay vì xoá cả mảng cỡ graph: mỗi lần tìm tốn theo số
  nút thật sự mở (chặng 3 km nhanh ~2,6 lần trên graph lớn).
- Tuỳ chọn nạp sẵn cả vùng (`PREWARM_BBOX`, `PREWARM_MIN_HEAP_MB`), **tắt sẵn**: thử trên host 1,5 core, graph toàn vùng
  (~500k đoạn) làm mọi lần tìm và mỗi lần dựng lại chậm đi nhiều lần (dựng lại 12–15 s). `/api/health` có thêm `memory`.
- Header `Server-Timing` trên `/api/route` (graph, plan, tomtom, replan) để xem chặng chậm ở đâu.
- Đo trên cùng máy, Bến Thành → Thủ Đức (18 km): 1,15 s → 0,27 s tính toán (nhanh ~4 lần); tuyến nhanh nhất giữ nguyên ở
  4/5 chặng thử, chặng còn lại lệch 1 phút.

### Đổi – /info thiết kế mới: "Sài Gòn theo chương"
- Theo mẫu MotionSites "Stratum": phần mở đầu một màn hình trong khung viền mảnh vát góc, nền xanh đêm. Bốn chương – Bến
  Thành, Tuyến HLSG, Metro số 2, Thành phố – chọn ở mục lục bên trái (hàng ngang trên điện thoại) và tự chuyển mỗi 8 giây;
  đổi chương thì cảnh 3D mờ chéo, tiêu đề trượt ra rồi trượt lên lại trong khe, nhãn chữ "giải mã" từ chữ ngẫu nhiên.
  Nút vát góc (Mở bản đồ, Tải trên Android), thanh đáy: "Dự đoán · không phải camera", "Cuộn để xem thêm", Nhóm 8.
- Chữ Inter (tiêu đề, nội dung) và Chakra Petch (nhãn), tự host; phần số liệu và ứng dụng cùng nền xanh đêm.
- Hiệu năng: chuyển động chỉ transform / opacity, phần mở đầu và khuôn Bến Thành dừng khi ra khỏi màn hình; ~59 khung
  hình/giây trên máy tính, ~55 trên điện thoại giả lập CPU chậm 4 lần.

### Đổi – /info: phần mở đầu sinh động hơn
- Ga metro số 1 nhấp nháy lần lượt, hai đoàn tàu chạy ngược chiều; đốm sáng tím chạy dọc đoạn metro số 2 đang thi công;
  nhiều xe hơn trên tuyến HLSG và hai tuyến phụ (tốc độ khác nhau); một vệt sáng quét qua bản đồ theo chu kỳ; trên máy tính
  bản đồ nghiêng nhẹ theo con trỏ. Tất cả chỉ dùng transform / opacity, cảnh ẩn tạm dừng, điện thoại bớt bớt đốm sáng: vẫn
  ~56–59 khung hình/giây khi cuộn (điện thoại giả lập CPU chậm 4 lần / máy tính).

## [1.0.34] – 2026-11-02

### Thêm
- **Bảng tiến độ metro → bản đồ**: nút "Xem trên bản đồ" ở mỗi tuyến (web và Android) bật lớp metro, đưa bản đồ tới đúng tuyến
  và làm nó sáng lên vài giây; tuyến chưa có hướng tuyến trên bản đồ mở thì báo rõ.
- **Tải trên Android** ([Google Play](https://play.google.com/store/apps/details?id=vn.trackerrt.trackerrt)): nút có biểu tượng Android trên /info (thanh trên, đầu trang, ô cuối) và
  trong menu bản đồ; thẻ "Cài HLSG" trên điện thoại Android dẫn tới Google Play. Thiết bị khác: **Ứng dụng web (cho thiết bị
  khác)** thay cho mục iPhone.
- **Wear OS** tự liên kết với Google: nút "Đăng nhập Google" trên đồng hồ mở trang đăng nhập trên điện thoại đã ghép đôi (mã
  riêng của đồng hồ), đồng hồ tự cập nhật khi xong.

### Đổi
- **Đăng nhập Google trên Android** mở trong ứng dụng (Custom Tab) thay vì văng ra trình duyệt; xong bấm "Quay lại ứng dụng
  HLSG" (deep link `hlsg://linked`).
- Bỏ mục **Xếp hạng** khỏi thanh trên / chân trang của /info và menu bản đồ (hồ sơ vẫn ở "Hồ sơ của tôi"); phần sáng của
  /info chỉ còn tiến độ metro.
- /info: điện thoại có camera đục lỗ trong thanh trạng thái riêng, ảnh chụp không bị che; cảnh bản đồ trôi chậm, đèn chạy dọc
  tuyến HLSG, khuôn Bến Thành bồng bềnh với quầng sáng; chỉ cảnh đang xem mới chuyển động.
- **Nhanh hơn**: tìm kiếm trả lời ngay khi một nguồn đã có kết quả tốt (chờ thêm 0,2–0,45 s thay vì nguồn chậm nhất, tối đa
  2,5 s); chỉ đường chờ tốc độ TomTom tối đa 0,8 s (trước 1,5 s). Bỏ hiệu ứng chữ lấp lánh chạy bằng JavaScript mỗi khung hình
  trên bản đồ.

### Sửa
- Nút "Sign in with Google" có nền trắng bao quanh ở chế độ tối.
- Android: **Chế độ hiệu năng** bật không được (màn Cài đặt không vẽ lại) và chưa có tác dụng – giờ bật / tắt ngay, và làm bản
  đồ nhẹ hơn thật (ẩn màu giao thông cả khi kéo, ô bản đồ thường thay vì @2x, đường đơn giản hơn).
- /info: chip tên thành viên lệch (sót một lề cũ); bảng thông tin thành viên mất kiểu.

## [1.0.33] – 2026-10-30

### Thêm – các đoạn metro trên bản đồ, theo màu của bảng tiến độ
- Bản đồ web và Android vẽ các tuyến metro theo trạng thái: **đang chạy** nét liền (số 1), **đang thi công** nét đứt trên dải
  nhạt (số 2 Bến Thành – Tham Lương), **quy hoạch** nét chấm (số 2 Bến Thành – Thủ Thiêm). Bấm vào tuyến để xem trạng thái.
- Bảng màu metro mới, không trùng màu giao thông (xanh / vàng / đỏ), màu tuyến đường, màu HLSG và màu ghim cảnh báo: số 1
  hồng tím, số 2 tím, Cần Giờ xanh lục đậm, số 6 nâu, Thủ Thiêm – Long Thành xám đá. Một nguồn duy nhất
  (`server/src/metro-projects.ts`) cho bảng tiến độ, bản đồ và /info; có test kiểm tra màu không trùng.
- Lớp metro bật sẵn trên web (như Android); chú thích dưới bản đồ thêm "Metro" và "Đang thi công".

### Sửa
- Thanh chọn phương tiện (Xe máy / Ô tô / Xe đạp / Đi bộ) trên web: viên nền bị lệch khỏi mục đang chọn khi cỡ chữ lớn
  (CSS `zoom`); giờ đo theo đơn vị CSS.
- /info: chữ và ô số liệu được tách lớp và vẽ sẵn trước khi hiện, cảnh 3D dùng màu metro mới.

### Đổi – /info mượt 60 fps, không còn tải ô bản đồ
- Phần mở đầu không chạy bản đồ trực tiếp nữa: 4 cảnh bản đồ 3D Sài Gòn được dựng sẵn (`web/scripts/render-info-scenes.mjs`),
  mỗi cảnh một bản cho màn hình ngang và một bản cho điện thoại dọc. Cuộn trang chỉ phóng to / mờ dần ảnh bằng GPU; tuyến
  HLSG, tàu metro chạy, điểm rào chắn và nhãn địa danh vẽ chồng lên đúng toạ độ. /info bớt khoảng 1,6 MB JavaScript
  (MapLibre) và không gọi máy chủ ô bản đồ.
- Bỏ các hiệu ứng nặng khi cuộn: làm mờ nền thanh trên cùng, chữ gõ từng ký tự, bộ lọc phát sáng (khuôn Bến Thành giờ là
  ảnh dựng sẵn, `web/scripts/make-info-mark.mjs`); ảnh được giải mã trước khi hiện.
- Bố cục theo cỡ màn hình: điện thoại nhỏ (nút xếp dọc), điện thoại (thẻ ứng dụng vuốt ngang), điện thoại xoay ngang (chỉ
  tiêu đề trên bản đồ), tablet (bước + màn hình cạnh nhau), màn hình lớn (nội dung trong cột 1440 px).
- Đo với GPU thật, điện thoại giả lập CPU chậm 4 lần: khung chậm (>50 ms) khi cuộn hết trang từ 32 xuống 1–2, không còn tác
  vụ dài.

### Đổi – tiết kiệm phút GitLab CI
- Push lên `main` và gắn tag không còn chạy pipeline. Deploy bằng `bash scripts/deploy-local.sh`, phát hành APK bằng
  `bash scripts/release-local.sh vX.Y.Z` (APK ký cùng khoá với các bản trước, cờ Gradle `-Psideload=true`).
- Lịch cập nhật dữ liệu bản đồ (OSM + Overture) đổi từ hằng tuần sang hằng tháng; GitLab Pages chỉ chạy tay (`PAGES=1`).

## [1.0.32] – 2026-10-30

### Sửa – bản đồ Android mượt hơn
- Nền tối: một bộ lọc màu cho cả lớp ô bản đồ thay vì một lớp vẽ riêng cho từng ô ở mọi khung hình khi kéo / zoom.
- Khi chụm hai ngón, ghim báo cáo, camera và biển tốc độ tạm ẩn cùng các lớp màu giao thông (như bản web); vị trí của
  bạn, tuyến đường và ô bản đồ vẫn hiện.
- Kéo bản đồ nhiều lần liên tiếp chỉ tải lại cảnh báo một lần (chờ 250 ms), thay vì dựng lại màn hình sau mỗi lần kéo.

### Đổi – /info: bản đồ 3D Sài Gòn
- Mở đầu là **bản đồ 3D Sài Gòn về đêm** (nhà cao tầng dựng theo chiều cao thật, sông Sài Gòn, metro số 1 có tàu chạy,
  metro số 2 với các điểm rào chắn trên Cách Mạng Tháng 8). Cuộn trang thì camera bay từ chợ Bến Thành theo **tuyến thật do
  HLSG tính** (3 phương án) tới Landmark 81, qua công trường metro số 2 rồi bao quát cả thành phố.
- Phần **số liệu** (theo mẫu MotionSites "Arceage Stats"): tiêu đề tự gõ, số đếm lên, video thành phố trong khuôn hình logo
  Bến Thành.
- Phần **ứng dụng thật**: điện thoại đứng yên, ảnh chụp màn hình HLSG đổi theo từng bước khi cuộn (chỉ đường, dự đoán kẹt,
  báo cáo, tiến độ metro).
- Font Barlow / Barlow Condensed. Không có WebGL, bật giảm chuyển động hoặc tiết kiệm dữ liệu thì chỉ hiện ảnh tĩnh.
- Giãn dòng các tiêu đề: chữ hoa tiếng Việt có dấu (Ế, Ở, Ữ…) không còn chạm dòng trên.
- **Nhẹ hơn**: font tự host thay vì chờ Google Fonts (hiện chữ lần đầu từ ~3,8 s xuống ~0,8 s trên điện thoại giả lập
  CPU chậm 4 lần); bản đồ 3D khởi động khi trình duyệt rảnh, chỉ vẽ lại khi camera di chuyển, chữ theo cuộn không render
  lại React mỗi khung hình; máy yếu tự chuyển sang nhà phẳng, yếu nữa thì dừng bản đồ và giữ ảnh tĩnh. Cuộn trên điện thoại
  giả lập từ ~22 lên ~38 khung hình/giây.
- Sửa: hai bộ đếm số liệu (168 tuyến buýt, 5 phương án) có lúc đứng ở 0.

### Sửa – logo cũ vẫn hiện trên incident404.com
- Service worker từng giữ `/icon.svg` và `/ios/*` vĩnh viễn trong bộ nhớ đệm nên máy đã vào web trước đó vẫn thấy logo cũ.
  Giờ icon luôn lấy bản mới từ mạng (chỉ dùng bản lưu khi mất mạng), bộ nhớ đệm cũ bị xoá, link favicon có tham số phiên bản.

## [1.0.31] – 2026-10-29

### Đổi – logo mới
- **Tháp đồng hồ và cổng chợ Bến Thành** màu san hô – trái tim Sài Gòn, ga trung tâm metro số 1 – vẽ hình học phẳng, nét gọn
  từ file 1024 px tới favicon 16 px; thay logo vẽ tay. Áp dụng cho icon Android, Wear OS, web/PWA, iPhone (icon + màn chờ),
  favicon, bộ nhận diện `web/public/brand/` và ảnh xem trước link. Tạo lại bằng `node web/scripts/hlsg-mark.mjs`.

### Đổi – /info: thành phố về đêm và tuyến HLSG
- Đầu trang: video thành phố ven sông lúc chạng vạng (ảnh tĩnh cho điện thoại mạng chậm / tiết kiệm dữ liệu / giảm chuyển
  động), bản đồ vẽ chồng lên: dòng xe chạy trên đường, tuyến metro có tàu chạy, rào chắn nhấp nháy và đường vòng san hô vẽ
  quanh nó; dải chữ chạy các tính năng.
- **Tuyến HLSG**: cuộn trang để đoàn tàu đi qua 5 ga, mỗi ga một tính năng (ngang trên máy tính, dọc trên điện thoại).
- Ô slogan cuối trang và ảnh xem trước link dùng ảnh thành phố; bỏ CSS thừa của thiết kế cũ.

## [1.0.30] – 2026-10-29

### Đổi – /info làm lại: cảnh đoàn tàu chạy theo cuộn trang
- Mở đầu là video nhìn từ trên cao một đoàn tàu (MotionSites "freight scroll hero"), **tua theo thao tác cuộn**: máy quay bay
  lên dần, tiêu đề **"Biết đường trước khi đi, né cả rào chắn metro."** trượt lên dọc đường ray, 5 tính năng của HLSG xếp đối
  xứng hai bên, rồi bay vào mây và mở ra phần nền sáng kiểu tạp chí: tiến độ metro và bảng xếp hạng (dữ liệu thật), Nhóm 8 mỗi
  người một hàng, video prototype, **ảnh hoạt động** và **hoạt động thực hành / làm nhóm** (luôn hiện, chưa có thì ghi "nhóm sẽ
  cập nhật sau"), hợp đồng, ô slogan cuối giữ nguyên. Video tải từ CDN (1080p máy tính, 720p điện thoại; tiết kiệm dữ liệu /
  giảm chuyển động thì chỉ hiện ảnh tĩnh). Font Exo 2 + Public Sans.
- Ảnh xem trước link (og-image) làm lại theo cùng phong cách.

### Sửa – zoom mượt hơn trên app Android
- Trong lúc chụm hai ngón, các lớp nặng (hàng nghìn đường màu giao thông, lớp che ngoài ranh giới thành phố) tạm ẩn và hiện lại
  ngay khi dừng tay; ô bản đồ, tuyến đường và ghim vẫn hiện.

### Đổi – /info: trang giới thiệu và website nhóm gộp làm một
- **https://incident404.com/info** thay cho `/gioi-thieu` và `/nhom` (địa chỉ cũ và `/about` tự chuyển về; link cũ tới trang
  thành viên `#/thanh-vien/…` vẫn mở đúng). Bản sao trên GitLab Pages cũng là trang này.
- Slogan mới: **"Bỏ qua sự phức tạp – Đơn giản hoá."** (EN *"Cut through the clutter – simplify."*) – ô cuối trang, tiêu đề
  tab, ảnh xem trước link, PRODUCT/README. Tiêu đề đầu trang gọn hơn: **"Biết đường trước khi đi."** (*"Know the road before
  you go."*).
- **Ảnh xem trước link** (og-image) làm lại theo kiểu Bento: ô logo + slogan + 3 nhãn tính năng, ô điện thoại với tuyến vòng qua
  rào chắn và thẻ cảnh báo đã kiểm chứng; script riêng `web/scripts/make-og-image.mjs`.
- Ô biểu đồ giờ kẹt thay bằng ô **đồng hồ Wear OS**: đếm ngược tới chỗ rẽ rồi rung (lắc + vòng sóng). Tiêu đề hiện từng chữ từ
  mờ sang rõ; các ô nghiêng nhẹ theo con trỏ chuột (máy tính); các ô nhóm hiện lần lượt khi cuộn tới.
- Bỏ "Mã nguồn", "Gặp Nhóm 8" và link GitLab trên trang; thanh trên cùng: Sản phẩm · Nhóm 8 · Xếp hạng.
- `/api/leaderboard` và `/api/metro/projects` cho phép đọc từ bản GitLab Pages (CORS).

### Sửa – bản đồ web giật khi zoom
- Khi chụm hai ngón / zoom có hoạt ảnh, bản đồ nền vector không còn vẽ lại toàn bộ bằng WebGL ở mỗi khung hình: chỉ phóng ảnh đã
  vẽ bằng CSS transform rồi vẽ lại **một lần** khi dừng (ảnh cũ giữ tới khi ảnh mới xong nên không chớp); sửa lệch nền khi
  zoom tự căn về mức tròn sau khi chụm. Trên màn hình cảm ứng, ghim báo cáo tạm ẩn trong lúc chụm ngón.

## [1.0.29] – 2026-10-29

### Thêm – hồ sơ và xếp hạng trên mọi nền tảng
- **App Android**: tab mới **Hồ sơ** – đăng nhập Google (mở web với mã liên kết một lần, quay lại app là thấy hồ sơ), thẻ hồ sơ
  (ảnh, tên, hạng, điểm, số báo cáo / xác nhận / địa điểm), đăng xuất khỏi máy, bảng xếp hạng ngay bên dưới (dòng của bạn được
  đánh dấu). Tab "Đóng góp/Báo cáo" đổi gọn thành **Đóng góp**.
- **Wear OS**: màn **Xếp hạng** (top 10, điểm và hạng của đồng hồ khi đã liên kết).
- **Web**: nút **avatar hồ sơ** cạnh ô tìm kiếm (ảnh Google khi đã đăng nhập), menu có **Hồ sơ của tôi** và **Bảng xếp hạng**.
- Server: `GET /api/account/device`, `POST /api/account/device/unlink`; bảng xếp hạng và tiến độ metro vẫn xem được khi bảo trì.

### Đổi – nút tiến độ metro có icon riêng
- Icon mới (đầu tàu metro + thanh tiến độ), giống nhau trên web, Android và Wear; trên bản đồ nằm ở cột nút bên phải, **thay nút
  cúp xếp hạng cũ** (web) và thay mục trong bảng lớp bản đồ (Android) để không trùng với lớp metro 🚇.

### Đổi – thiết kế "Bento" cho /gioi-thieu và /nhom, slogan mới
- Slogan mới: **"Sài Gòn đang xây metro, bạn vẫn tới đúng giờ."** (EN *"Saigon is building its metro. You still get there on
  time."*) – trang giới thiệu, /nhom, ảnh xem trước link.
- **/gioi-thieu**: một khối Bento gồm các ô pastel, mỗi ô là một phần của HLSG có animation riêng – 2 màn hình điện thoại với tuyến
  tự vẽ vòng qua rào chắn, cảnh báo đã kiểm chứng trượt vào, biểu đồ giờ kẹt, ô tìm kiếm tự gõ, 4 nền tảng; bên dưới là tiến độ
  metro và bảng xếp hạng lấy từ API, 3 lớp kiểm chứng. Hiệu ứng mở trang một lần, các vòng lặp dừng khi khuất màn hình. Không
  video, ~52 kB JS gzip.
- **/nhom**: cùng phong cách – ô nhóm, mỗi thành viên một ô theo màu riêng, ô sản phẩm, video prototype, hợp đồng. Ảnh và hoạt
  động chỉ hiện khi nhóm đã thêm trong /mod. Bỏ Lenis và font Patrick Hand.
- **Bản đồ (web) và app Android**: bảng màu giấy ấm "Paper Atlas" thay xám kiểu Apple, font **Inter Tight** trên web (một file
  biến thiên thay 5 file Be Vietnam Pro). Bố cục và tính năng giữ nguyên.

### Tài liệu
- README viết lại gọn; bỏ các chỗ ghi "không cần đăng nhập" (đăng nhập Google là tuỳ chọn), bỏ hướng dẫn thêm key Vietmap
  (Vietmap đã chạy: tìm kiếm + tra địa chỉ theo phường mới); DESIGN.md, PRODUCT.md, chính sách quyền riêng tư cập nhật.

### Sửa – rà soát thiết kế bằng Impeccable (critique /gioi-thieu, audit /nhom)
- **/gioi-thieu**: thêm ảnh bản đồ HLSG thật (WebP 200 KB) ngay dưới tiêu đề phần tính năng; nút "Xem video prototype" chỉ hiện khi
  nhóm đã có video, chưa có thì là "Gặp Nhóm 8"; video hero không tải trên điện thoại; nội dung hiện nhanh hơn (~1,3 giây);
  bỏ nhãn "// Tính năng" và nhãn "Mới"; khẩu hiệu đúng thương hiệu; ghi rõ tên đầy đủ HLSG; logo san hô; nút "Mở bản đồ" trên
  điện thoại và lời kêu gọi cuối trang; dòng chữ dự phòng khi tắt JavaScript.
- **/nhom** (WCAG AA): chữ màu san hô, màu từng thành viên, chữ xám và nhãn "dự thảo" ở nền tối đều đủ độ tương phản; trên
  điện thoại menu có hàng riêng, vuốt ngang được, có hiệu ứng mờ dần báo còn mục; viền focus không bị cắt; nút EN/VI và nút
  sáng/tối có nhãn cho trình đọc màn hình; nhảy tới mục thì focus theo; không còn chớp nền sáng khi mở ở chế độ tối; icon vẽ
  bằng SVG thay ký tự ☀ ☾ ✓ ↗; bỏ nhãn trên tiêu đề, bóng đổ mềm; bớt một font.
- Thêm **DESIGN.md** (hệ thống thiết kế: app bản đồ + hai giao diện phụ /nhom và /gioi-thieu) và **PRODUCT.md** (bối cảnh sản phẩm).

### Thêm – trang giới thiệu HLSG `/gioi-thieu`
- Trang landing mới **https://incident404.com/gioi-thieu** kiểu điện ảnh tối (thiết kế từ MotionSites): video nền mờ dần vào /
  ra khi lặp, khung **liquid glass** (nền gần trong suốt + viền gradient bằng CSS mask), tiêu đề hiện dần từng chữ (blur-in).
  Hai phần: *Hero* (khẩu hiệu, 180k+ địa điểm, 5 phương án tuyến, chạy trên Web / Android / iPhone / Wear OS) và *Tính năng*
  (Dự đoán kẹt xe · Né rào chắn metro · Cảnh báo đã kiểm chứng). Có Tiếng Việt / English (`?lang=vi` / `?lang=en`, nhớ chung với /nhom).
- Nhẹ: CSS thuần + IntersectionObserver, không thêm Tailwind / framer-motion (gói 155 kB, gzip 51 kB). Video phần Tính năng (cảnh
  toà nhà thành phố, 24 MB) chỉ tải khi cuộn gần tới và **không tải trên điện thoại**; tắt video khi bật "giảm chuyển động"
  hoặc tiết kiệm dữ liệu. Font tiêu đề Playfair Display nghiêng (Instrument Serif không có dấu tiếng Việt).
- Xem được cả khi đang bảo trì (trang tĩnh, không gọi API).

### Thêm – /nhom: tối/sáng, Việt/Anh, khẩu hiệu mới
- **/nhom có nền sáng / tối và Tiếng Việt / English** (nút ở thanh trên, nhớ lựa chọn). Chế độ tối là "sổ tay ban đêm":
  nền giấy sẫm, mực san hô phấn, giữ nguyên nét vẽ tay. Bản tiếng Anh dịch toàn bộ giao diện và nội dung mặc định.
- **Khẩu hiệu mới gắn với đồ án**: "Tránh rào chắn metro, đi đâu cũng không lạc" – đổi ở /nhom, ảnh xem trước link và
  doodle trang chủ ("né rào chắn!").
- Bỏ cách gọi "thời gian thực" ở phần giới thiệu web/README/manifest/Play (không có camera thì là **dự đoán & cập nhật
  liên tục** từ mô hình giờ cao điểm + TomTom + GPS ẩn danh, nói đúng hơn).
- SQLite thêm chỉ mục cho votes(device_id) và feedback(status, device_id) cho khớp MongoDB – xoá dữ liệu thiết bị và
  lọc góp ý nhanh hơn.

### Đổi – website nhóm /nhom làm lại kiểu vẽ tay
- **/nhom thiết kế lại hoàn toàn** theo phong cách vẽ tay tối giản: nền giấy, một màu mực san hô, tiêu đề chữ viết tay
  (Patrick Hand, đủ dấu tiếng Việt), khung nét bút, gạch chân và vòng tròn tự "vẽ" khi cuộn tới; thẻ thành viên, trang chi
  tiết từng người, hợp đồng nhóm có dòng ký tên. Bỏ WebGL / GSAP / các hiệu ứng React Bits nặng: gói tải **363 → 182 kB**
  (gzip 129 → 58 kB).
- Mục **Hoạt động thực hành / làm nhóm** để trống (nhóm tự điền), thêm mục mới **Video prototype** (YouTube, Google Drive
  hoặc file .mp4; YouTube chỉ tải trình phát khi bấm xem).
- **Sửa nội dung /nhom ngay trong /mod** (mục *Website nhóm*, quyền mới "Sửa website nhóm"): giới thiệu, thành viên + MSSV
  + ảnh, video, ảnh hoạt động (tải nhiều ảnh, tự thu nhỏ, xoá EXIF/GPS), mốc hoạt động, quy tắc, kênh liên lạc. Lưu ở máy
  chủ (`/api/group`, vẫn đọc được khi bật bảo trì); bản GitLab Pages cũng đọc nội dung này.

### Đổi – logo vẽ tay tối giản
- **Logo mới kiểu vẽ tay**: con đường uốn thành chữ **S** (Sài Gòn) đi từ điểm xuất phát (vòng tròn rỗng) tới điểm đến
  (chấm đặc), một nét mực màu san hô trên nền giấy kem – bỏ hẳn gradient/neon. Thay ở web, icon iPhone / Android / Wear OS,
  màn hình chờ, ảnh xem trước link, thanh tiêu đề và logo trong app. **Logo Nhóm 8** là số **8** vẽ tay một nét cùng phong cách.

### Đổi – bản đồ mở gọn, nhẹ hơn
- Khi mở bản đồ: **tắt sẵn lớp metro và biển báo tốc độ** (vẫn bật một chạm trong nút lớp, lựa chọn được ghi nhớ) để trang mở
  nhanh và kéo/di mượt hơn trên mọi nền tảng. Lớp giao thông trực tiếp vẫn bật nhưng chỉ vẽ sau khi bản đồ hiện xong.
- **Bỏ hẳn thẻ "Đoạn đường"** (hiện khi chạm vào một con đường) cùng thao tác chạm-vào-đường, trên cả web và app Android –
  cho bản đồ gọn, nhẹ và kéo mượt hơn. Gỡ luôn API `/api/road` không còn dùng.

### Sửa
- Nút **"Bật bảo trì"** trong /mod bị chữ đỏ trên nền đỏ (không đọc được) do một quy tắc CSS của bảng xếp hạng lọt sang; nay
  chữ trắng rõ ràng (ảnh hưởng cả nút *Từ chối*, *Dừng chỉ đường*, *Xoá dữ liệu*).
- Website nhóm `/nhom`: mục **Ảnh hoạt động** để trống thật sự (chỉ còn một dòng ghi chú), bỏ 6 ô giữ chỗ cho tới khi nhóm thêm ảnh.

## [1.0.28] – 2026-10-28

### Đổi – giao diện tối giản
- **Giao diện tối giản**, bỏ phong cách biển báo / neon: nền trung tính (trắng – xám nhạt; chế độ tối là xám than), **một màu
  nhấn san hô** (#f0533c) lấy từ logo, bóng đổ nhẹ, bo góc mềm; chỉ còn một font (Be Vietnam Pro) nên trang tải nhẹ hơn. Áp
  dụng cho bản đồ, các tab, bảng xếp hạng, website nhóm và app Android (tab đang mở là một viên màu san hô nhạt; nút
  *Báo cáo* màu san hô).
- **Logo mới**: chữ **S** của Sài Gòn thành một con đường (hồng → cam → vàng) có vạch kẻ làn trắng, trên nền trời đêm. Thay ở
  web, icon iPhone / Android / Wear OS, màn hình chờ, ảnh xem trước link và website nhóm.
- Bản đồ: dưới tên app có dòng chữ đổi dần "Hết lạc ở Quận 1 / Thủ Đức / Bến Thành…"; nút *Báo cáo* có hiệu ứng tia nhỏ khi
  bấm (React Bits ClickSpark); chọn phương tiện khi chỉ đường và các tab bảng xếp hạng dùng GooeyNav (React Bits). Các hiệu
  ứng này tải sau bản đồ nên không làm chậm lúc mở.
- **Website nhóm** (`/nhom`): giao diện sáng tối giản; mục "Hình ảnh nhóm" đổi thành **"Ảnh hoạt động"** – 6 ô trống để nhóm
  thêm ảnh các buổi làm nhóm, thực hành, thuyết trình (không lặp lại ảnh đại diện thành viên). Thẻ thành viên màu pastel, không
  bị làm tối; bỏ font Barlow Condensed không còn dùng.

### Sửa
- Nút **lớp bản đồ** không bấm được (khung lớp bị cắt mất). Nay mở bình thường: trên điện thoại khung mở phía trên danh sách
  cảnh báo; trên máy tính khung luôn nằm gọn trong cửa sổ (kể cả khi chọn cỡ chữ lớn) và cuộn được.
- Lỗi bản đồ `_leaflet_pos` khi rời trang bản đồ quá nhanh (hẹn giờ chạy sau khi bản đồ đã bị gỡ).
- Màu thanh địa chỉ trình duyệt và màn hình chờ khi cài lên màn hình chính theo bảng màu mới.
- Trang bảo trì: tên và khẩu hiệu căn trái cạnh logo (trước bị căn giữa); biểu tượng không còn nền tròn (app Android: từ
  bản sau).

## [1.0.27] – 2026-10-28

### Đổi – thiết kế "Biển báo Sài Gòn"
- **Logo mới** kiểu biển báo: tấm biển vàng viền đen, con đường uốn khúc biến thành mũi tên chỉ hướng.
- **Giao diện bản đồ và các tab** làm lại theo bảng hiệu đường phố: vàng biển báo, đen nhựa đường, xanh bảng tên đường cho
  nút hành động; chữ in đậm hẹp ngang (Barlow Condensed); khung viền dày, bóng đổ cứng như tấm biển; thanh kéo sọc vàng–đen
  như băng rào chắn; nút *Báo cáo* và 🏆 là biển vàng. App Android: thanh tab và các khung cùng kiểu (tab đang chọn là biển vàng).
- **Website nhóm** và **bảng xếp hạng** cùng phong cách: tiêu đề trên biển vàng, ngày trên bảng tên đường xanh, dòng thời gian
  sọc vàng–đen; logo nhóm thành biển vàng có số 8 vẽ bằng hai vòng đường.

## [1.0.26] – 2026-10-28

### Đổi
- **Logo mới**: chữ **S** của Sài Gòn vẽ thành một tuyến metro có 3 ga (từ ga trắng tới ga đích xanh), nền vàng hổ phách –
  rõ ở cả cỡ 32 px. Thay ở web, icon iPhone / Android / Wear OS, màn hình chờ, ảnh xem trước link, website nhóm.
- Phát hành song song trên GitLab và GitHub (caodungVNA/TrackerRT).

## [1.0.25] – 2026-10-28 (máy chủ + web; app Android / Wear giữ 1.0.24)

### Đổi
- **Website nhóm làm lại có chuyển động thật** (`/nhom`, GitLab Pages): React + **Lenis** (cuộn mượt cả trang) + **GSAP
  ScrollTrigger** (chữ, thẻ, mốc thời gian chạy theo vị trí cuộn) + **React Bits** (nền Aurora, SplitText, GradientText,
  ScrollFloat, ScrollReveal, ChromaGrid cho thẻ thành viên, StarBorder + Magnet cho nút). Trang chi tiết từng thành viên và
  trang hợp đồng nhóm dùng `#/thanh-vien/<tên>` và `#/hop-dong`. Máy bật "giảm chuyển động" thì hiệu ứng tắt.
- Bảng xếp hạng: tiêu đề SplitText, điểm GradientText.
- Tên tiếng Anh viết đúng: **HCMC Line Smart Guide**.

## [1.0.24] – 2026-10-28

### Đổi tên
- **TrackerRT → HLSG – Hết Lạc Sài Gòn** (tiếng Anh: *HLSG: HCMC Line Smart Guide*) trên web, app Android, Wear OS, trang
  quyền riêng tư, ảnh xem trước link. **Logo mới**: ghim bản đồ với con đường chữ S từ điểm xuất phát (trắng) tới đích (xanh),
  nền vàng hổ phách – vẽ lại toàn bộ icon, màn hình chờ iPhone, icon Android/Wear. Mã gói và kho mã giữ nguyên (cập nhật đè
  lên bản cũ được). File cài trên Releases đổi thành `HLSG-android-universal.apk`, `HLSG-wearos.apk`.

### Thêm
- **Bảng xếp hạng đóng góp** (`/xep-hang`) với **đăng nhập Google** và **hồ sơ cá nhân** (`/xep-hang/toi`, hồ sơ công khai
  `/u/<id>`): điểm cho báo cáo được duyệt (+10), xác nhận "vẫn còn" (+2), địa điểm được duyệt (+15). Nút 🏆 trên bản đồ, mục
  trong menu, tab *Xếp hạng* trong app Android (đăng nhập qua web bằng mã liên kết một lần). Sửa tên hiển thị, đăng xuất,
  xoá tài khoản. Không lưu email.
- **Tiến độ các tuyến metro** (tuyến 1 đang khai thác, tuyến 2 đang thi công, Bến Thành – Cần Giờ, tuyến 6, Thủ Thiêm – Long
  Thành), mỗi mục kèm nguồn báo chí; web: menu ☰, app: nút lớp bản đồ.
- **Vietmap** làm thêm nguồn tìm kiếm và tra địa chỉ (bật bằng `VIETMAP_API_KEY`, có hạn mức lượt gọi mỗi ngày).
- **Website nhóm** (`/nhom` và GitLab Pages): thông tin chung, trang từng thành viên, hình ảnh, hoạt động, hợp đồng – quy tắc –
  kế hoạch giao tiếp (bản dự thảo), logo nhóm.

### Đổi
- **Khởi động nhẹ** (ý tưởng: Lâm Gia Phú): mở app là bản đồ chạy ngay; màu giao thông, metro, biển tốc độ, lớp TomTom bật sau
  khi bản đồ đã lên.
- **Zoom mượt hơn trên điện thoại và web**: bản đồ vector vẽ ít điểm ảnh hơn trên màn hình mật độ cao, màu giao thông không vẽ
  lại khi không đổi hoặc khi đang zoom, ghim ẩn trong lúc zoom, ô TomTom tải khi bản đồ dừng; app: giản lược nét đường.
- Màu thương hiệu vàng hổ phách theo logo; bo góc mềm hơn.

## [1.0.23] – 2026-10-28 (web; app Android / Wear giữ 1.0.21)

### Thêm
- **Hiệu ứng chuyển động với GSAP, Lenis và React Bits** (chỉ trên web):
  - **Lenis**: cuộn mượt bằng con lăn chuột / bàn di ở bảng bên trái (máy tính) và các trang `/mod`; điện thoại giữ cách
    cuộn gốc của máy.
  - **GSAP**: cảnh báo quanh đây trượt vào lần lượt (chỉ dòng mới, cập nhật trực tiếp không làm cả danh sách nhảy), thẻ
    chi tiết báo cáo nhô lên khi mở.
  - **React Bits**: `FadeContent` – mỗi mục trong `/mod` hiện dần khi mở; `SpotlightCard` – ô thống kê `/mod` có
    vệt sáng theo con trỏ; `ShinyText` – tiêu đề thẻ cài đặt, trang bảo trì và số báo cáo chờ duyệt có vệt sáng lướt qua.
- GSAP và Lenis tải riêng khi trình duyệt rảnh, lúc mở web chỉ thêm ~4 kB (gzip). Máy bật "giảm chuyển động" thì tắt hết hiệu ứng.

## [1.0.22] – 2026-10-26 (máy chủ + web; app Android / Wear giữ 1.0.21)

### Sửa
- **Bảng "Chất lượng AI" (`/mod/ai`) đứng yên**: trước đây chỉ đếm báo cáo moderator tự bấm duyệt / từ chối, nên gần như
  không tăng. Giờ học thêm từ cộng đồng cho báo cáo AI tự đăng: người khác xác nhận "vẫn còn" → AI đúng; bị cộng đồng gỡ
  trong 3 giờ đầu → AI sai; tồn tại hết hạn không ai bác → AI đúng. Quyết định của moderator luôn được ưu tiên và ghi đè.
- Bảng tự làm mới ngay khi có quyết định mới (trước: 30 giây/lần) và hiện thời gian trung bình của một lượt AI.

## [1.0.21] – 2026-10-26

### Sửa
- **Người gửi báo cáo giờ thấy kết quả AI ngay** (web và app): "đã duyệt, hiện trên bản đồ", "AI chưa chắc – đã chuyển
  người duyệt" hoặc "không được đăng: <lý do>". Trước đây app nói "kết quả sẽ hiện ngay khi có" nhưng không báo gì, nên trông
  như AI xác minh mãi không xong.

### Đổi
- **AI nhanh hơn khi Gemini quá tải**: model vừa báo bận (429 / 503) hoặc treo bị bỏ qua 10 phút – các lượt sau đi thẳng tới
  model dự phòng thay vì hỏi model bận trước. Mỗi lượt gọi chờ tối đa 30 s (trước 60 s), treo thì đổi model ngay.
- Server ghi thời gian mỗi lượt AI và mỗi lần duyệt (`[ai] 3.2 s …`, `[review] … in 4.1 s`); `/api/health` có `aiSpeed`.

## [1.0.20] – 2026-10-26

### Thêm
- **Thêm địa điểm còn thiếu**: giữ lâu trên bản đồ → *Thêm địa điểm ở đây* (hoặc menu ☰ → *Thêm địa điểm còn thiếu*) để gửi
  cửa hàng, chung cư, văn phòng, số nhà bản đồ chưa có. Web tự điền địa chỉ của điểm đã chọn. Người duyệt xem ở
  `/mod/places` (số chờ duyệt hiện trên menu), sửa tên / địa chỉ / vị trí nếu cần rồi duyệt – tìm kiếm thấy ngay trên web,
  app và đồng hồ. Gửi trùng bị chặn; tên đã có trên bản đồ trong 150 m được đánh dấu "có thể trùng".
- Có cả trên app Android (giữ lâu trên bản đồ).

### Đổi
- **AI xác minh nhanh hơn**: Gemini được yêu cầu "nghĩ ngắn" (`AI_REASONING=low`), tối đa 3 lượt gọi cùng lúc thay vì 2,
  giãn cách 0,8 s thay vì 2,5 s, model bận thì chuyển sang model dự phòng ngay lần đầu thay vì chờ.
- **Thanh kéo trên điện thoại**: vuốt lên để mở, vuốt xuống để thu; bảng chỉ mở tới **nửa màn hình** (không còn che hết bản
  đồ) và bám theo ngón tay khi kéo. Bấm vẫn được (cho trình đọc màn hình).
- **Khởi động web nhẹ hơn ~70 kB** (bỏ react-dom/server – biểu tượng trên bản đồ được tạo bằng hàm nhỏ riêng).
- Tab ẩn không còn tải lại báo cáo / màu giao thông định kỳ (đỡ pin, đỡ mạng).
- "Xoá dữ liệu của tôi" xoá cả địa điểm bạn gửi đang chờ duyệt.

## [1.0.19] – 2026-10-26

### Thêm
- **iPhone / iPad**: cài TrackerRT từ Safari (*Chia sẻ → Thêm vào MH chính*) – biểu tượng PNG, 10 cỡ màn hình chờ, chạy
  toàn màn hình. Thẻ "Cài TrackerRT" trên bản đồ: bấm vào là mở bảng Chia sẻ của iPhone (chọn *Thêm vào MH chính*), hoặc
  hộp cài đặt thật trên Android / Chrome máy tính.
- **Service worker**: mã web và ô bản đồ đã xem được lưu trên máy – mở lại nhanh hơn, đỡ tốn mạng; dữ liệu giao thông,
  báo cáo vẫn luôn lấy mới.
- **Xem trước khi gửi link** (Zalo, Messenger, Facebook, iMessage, Telegram…): tên *TrackerRT - Bản đồ số TP. HCM*, mô tả
  ngắn và ảnh logo căn giữa (không bị cắt mất khi app thu ảnh về hình vuông).

### Đổi
- Máy chủ nạp sẵn bản đồ đường cả khu nội đô (Thủ Đức, Bình Tân, Quận 7 cũ…) khi khởi động: tìm đường lần đầu nhanh hơn.

### Sửa
- Thẻ gợi ý cài đặt không còn đè lên ô tìm kiếm và danh sách cảnh báo.

## [1.0.18] – 2026-10-26

### Thêm
- Tiêu đề cảnh báo và kết quả AI song ngữ: hiện đúng ngôn ngữ người xem (web, app, trang mod: DUYỆT / TỪ CHỐI / CHƯA CHẮC).
- Trang **xoá dữ liệu** (/delete-data) và nút **Xoá dữ liệu của tôi** trong Cài đặt (xoá ngay trên máy chủ).
- Chốt chặn tự kiểm chứng: bỏ sự cố TomTom chưa chắc chắn và đường "cấm" mà GPS thực tế cho thấy vẫn chạy.

### Đổi
- AI duyệt nhanh hơn: lượt phản biện chạy song song với lượt đầu.
- App Android bật R8 (tối ưu, thu gọn, làm rối mã), bản đồ vẽ nhẹ hơn trên máy cấu hình thấp.
- Màn hình moderator trên điện thoại: hàng chuyển mục riêng, không chèn đè; /mod trên web giữ mục khi F5.
- Tên miền chính: **incident404.com** (app tự chuyển từ địa chỉ cũ).

### Sửa
- Mục từ nguồn ngoài (TomTom, nguồn chính thức) mà moderator đã từ chối không còn tự chuyển lại thành "đã duyệt".

### Gỡ bỏ
- Lớp camera giao thông, hình camera trực tiếp và AI đọc camera (thành phố không mở dữ liệu camera). Giữ báo cáo
  "Camera phạt nguội" và cảnh báo khi dẫn đường.

## [1.0.17] – 2026-10-25

### Thêm
- **Chính sách quyền riêng tư** (tiếng Việt và tiếng Anh) tại https://trackerrt.n1.tinhgon.xyz/privacy, có link ở chân
  trang website và trong Cài đặt của app – phục vụ đăng lên Google Play.
- Link sang trang camera trực tiếp chính thức của thành phố (web và app).
- File Android App Bundle (.aab) ký bằng khoá phát hành để đăng Google Play; bản đồng hồ dùng mã phiên bản
  1.000.000 + mã của app điện thoại.

## [1.0.16] – 2026-10-21

### Thêm
- **Tìm kiếm thêm ~137 nghìn địa điểm từ Overture Maps** (dữ liệu mở): cửa hàng, quán, chung cư, văn phòng, phòng khám…
  mà OpenStreetMap còn thiếu. Ví dụ "Hoàng Anh Gia Lai 3", "Vincom Đồng Khởi", "Highlands Coffee …" giờ ra ngay, không cần mạng.
  Tin rao vặt / số điện thoại trong tên bị lọc bỏ.
- **Camera**: nhận thêm camera giám sát công cộng ngoài đường trên OpenStreetMap; mã camera ổn định giữa các lần cập nhật.
- **CI/CD trên GitLab**: kiểm tra mỗi lần push, đóng gói bản deploy, build APK và tạo Release khi gắn tag.
- Tài liệu: Wiki trên GitLab, `source.md` (nguồn dữ liệu & tài liệu tham khảo cho báo cáo), file CHANGELOG này.

### Sửa
- **"Không tìm được tuyến đường"** ở các khu như Thủ Đức: khi một vùng bản đồ tạm tách khỏi phần còn lại, điểm đi / đến
  được gắn vào mạng đường lớn nhất có ở **cả hai đầu** chuyến đi.
- Chốt chặn TomTom: gọi bằng ngôn ngữ TomTom hỗ trợ (en-GB), tiêu đề tiếng Việt tự đặt theo loại sự cố.

### Đổi
- Mã nguồn chuyển sang GitLab (`gitlab.com/cttdung2620/TrackerRT`).
- Release chỉ còn APK Android + APK Wear OS (bỏ file web; website dùng trực tiếp).
- README bỏ cách mô tả theo ứng dụng khác.

## [1.0.15] – 2026-10-21

### Thêm
- Chốt chặn, đường cấm, công trình, đóng làn đang diễn ra từ **TomTom Traffic Incidents** (30 phút / lần, có ngày kết thúc);
  tìm đường tự tránh, tự gỡ khi hết.
- Icon trạm xe buýt (xanh) và ga metro (đỏ).

### Sửa
- "Không tìm được tuyến đường" khi điểm đi / đến bị gắn vào đường nội bộ không có lối ra (thường gặp với ô tô).
- Biển tốc độ không còn chồng lên nhau ở đường có hai chiều tách riêng.

## [1.0.14] – 2026-10-21

### Thêm
- Biển báo tốc độ trên bản đồ (mức đường phố), bấm để xem đường và tốc độ tối đa.
- Trạm xe buýt (bật lớp Xe buýt + phóng to); bấm tuyến / trạm để xem số tuyến, điểm đầu → điểm cuối, các tuyến dừng.
- `/mod`: dán danh sách camera dạng GeoJSON.

### Đổi
- Thông tin tuyến hiện khi bấm thay vì khi rê chuột (bản đồ mượt hơn).

## [1.0.13] – 2026-10-21

### Thêm
- Lớp **metro** (2 tuyến, 14 ga) và **xe buýt** (168 tuyến) từ OpenStreetMap.
- Bấm vào camera để xem; camera có nguồn ảnh hiện **hình mới mỗi 30 giây** (máy chủ lấy 1 lần / 30 s rồi chia cho mọi người).
- **AI đọc hình camera**: mức thông thoáng → đứng yên, ước tính các đường nối tới trong 500 m.

### Sửa
- `/mod` không còn giật: số liệu đẩy về mỗi 5 giây chỉ vẽ lại phần số liệu, không vẽ lại danh sách và bản đồ.

## [1.0.12] – 2026-10-20

### Thêm
- Nguồn tìm kiếm TomTom Search (dùng chung khoá TomTom giao thông); địa điểm tìm thấy được lưu lại.

### Sửa
- Địa chỉ cụ thể ("522 Dương Bá Trạc Chánh Hưng") ra đúng đoạn đường trong phường đã ghi; kết quả có số nhà đứng đầu.

### Đổi
- Chỉ còn một APK Android (universal) và APK Wear OS.

## [1.0.11] – 2026-10-20

### Thêm
- Kết quả tìm kiếm có sẵn hiện tức thì, nguồn trực tuyến bổ sung sau (tối đa ~2,5 s).
- Hiểu chữ viết tắt (hagl, pmh, vhcp, bxmđ…), đoán chữ viết tắt từ tên địa điểm.

### Sửa
- "Quận 1", "Phường 2"… (bỏ từ 1/7/2025) không còn làm hỏng kết quả.

### Gỡ bỏ
- Bản Windows.

## [1.0.10] – 2026-10-20

### Đổi
- Máy chủ chuyển sang trackerrt.n1.tinhgon.xyz.
- Lưu bộ đệm màu giao thông thường ngày theo khung nhìn (giảm tải CPU).

### Thêm
- Tìm kiếm trực tuyến cho địa điểm / địa chỉ cụ thể, tự học địa điểm, thêm chữ viết tắt.

## [1.0.9] – 2026-10-20

### Thêm
- Ảnh báo cáo lưu bền, báo cáo theo đoạn đường + GPS, xác thực 2 bước tuỳ chọn.

### Sửa
- App: màn hình trắng khi mở, bàn phím che bảng nhập; `/mod` không lặp thông báo, phím tắt duyệt / từ chối an toàn hơn.

## [1.0.8] – 2026-10-20

### Thêm
- Nhãn bản đồ theo ngôn ngữ, bấm vào đoạn đường được báo cáo, chống mở DevTools (bật trong `/mod`).
- Wear OS: giao diện sáng / tối, đồng hồ theo màu chủ đề.

### Sửa
- AI duyệt không bỏ cuộc khi nhà cung cấp quá tải.

## [1.0.7] – 2026-10-19

### Thêm
- Bản đồ vector sắc nét, thẻ thông tin đường (giờ hay kẹt), lớp camera + báo cáo "camera phạt nguội".
- Wear OS: bản đồ + dẫn đường từng bước (1.0.6); địa giới 2025, tìm theo cơ sở trường, moderator thêm địa điểm.

## [1.0.5] – 2026-10-19

### Thêm
- Chế độ bảo trì, tìm theo số nhà, hướng dẫn bật định vị, popup chọn ngôn ngữ (1.0.4).

## [1.0.3] – 2026-10-19

### Sửa
- Không còn thành phần đè lên nhau ở mọi kích thước màn hình; gợi ý tìm kiếm trải rộng hết khung.

## [1.0.2] – 2026-10-19

### Thêm
- Giao thông thực trên tuyến từ TomTom, chuyến xa bằng xe máy, phương án tuyến theo mục đích, dự đoán giờ cao điểm,
  nguồn công trình chính thức.

## [1.0.1] – 2026-10-19

### Thêm
- AI duyệt miễn phí (Gemini / API tương thích OpenAI), màu giao thông trực tiếp, ảnh vệ tinh, đồ thị đường dựng sẵn.

## [1.0.0] – 2026-10-17

### Thêm
- Bản đầu tiên: bản đồ giao thông thời gian thực, định tuyến A\* chia tách đám đông, báo cáo cộng đồng có AI duyệt,
  nhóm 1 owner + 4 moderator, chỉ phục vụ TP.HCM sau sáp nhập 2025.

[1.0.19]: https://gitlab.com/cttdung2620/TrackerRT/-/compare/v1.0.18...v1.0.19
[1.0.18]: https://gitlab.com/cttdung2620/TrackerRT/-/compare/v1.0.16...v1.0.18
[1.0.17]: https://gitlab.com/cttdung2620/TrackerRT/-/compare/v1.0.16...v1.0.18
[1.0.16]: https://gitlab.com/cttdung2620/TrackerRT/-/compare/v1.0.15...v1.0.16
[1.0.15]: https://gitlab.com/cttdung2620/TrackerRT/-/releases/v1.0.15
[1.0.14]: https://gitlab.com/cttdung2620/TrackerRT/-/releases/v1.0.14
[1.0.13]: https://gitlab.com/cttdung2620/TrackerRT/-/releases/v1.0.13
[1.0.12]: https://gitlab.com/cttdung2620/TrackerRT/-/releases/v1.0.12
[1.0.11]: https://gitlab.com/cttdung2620/TrackerRT/-/releases/v1.0.11
[1.0.10]: https://gitlab.com/cttdung2620/TrackerRT/-/tags/v1.0.10
[1.0.9]: https://gitlab.com/cttdung2620/TrackerRT/-/tags/v1.0.9
[1.0.8]: https://gitlab.com/cttdung2620/TrackerRT/-/tags/v1.0.8
[1.0.7]: https://gitlab.com/cttdung2620/TrackerRT/-/tags/v1.0.7
[1.0.5]: https://gitlab.com/cttdung2620/TrackerRT/-/tags/v1.0.5
[1.0.3]: https://gitlab.com/cttdung2620/TrackerRT/-/tags/v1.0.3
[1.0.2]: https://gitlab.com/cttdung2620/TrackerRT/-/tags/v1.0.2
[1.0.1]: https://gitlab.com/cttdung2620/TrackerRT/-/tags/v1.0.1
[1.0.0]: https://gitlab.com/cttdung2620/TrackerRT/-/tags/v1.0.0
