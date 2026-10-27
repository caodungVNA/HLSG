# TrackerRT – thuyết trình prototype kỹ thuật (dàn ý 11 slide)

Bản PowerPoint tổng quan mới nhất (14 slide, có ghi chú lời nói): [TrackerRT-TongQuan.pptx](TrackerRT-TongQuan.pptx).

Bản trình chiếu: Claude Artifact "TrackerRT – Prototype kỹ thuật". Chi tiết so sánh: [DIEM-KHAC-BIET.md](DIEM-KHAC-BIET.md).

| # | Slide | Nội dung chính | Lời nói gợi ý |
|---|---|---|---|
| 1 | **TrackerRT** | Bản đồ giao thông thời gian thực cho TP.HCM; Android, Wear OS, Web | Hôm nay: bài toán, khác gì Google/Apple/Waze, kỹ thuật bên dưới |
| 2 | **Bài toán** | Rào metro thay đổi theo tuần · địa giới mới 1/7/2025 · ai cũng đi "đường tắt" | Ba vấn đề thực tế mà bản đồ lớn chưa xử lý sâu |
| 3 | **So sánh** | Bảng: cảnh báo công trình, chọn tuyến, giờ kẹt thường ngày, địa giới 2025, đăng nhập, độ phủ | Thẳng thắn: Google/Apple mạnh hơn hẳn về độ phủ dữ liệu |
| 4 | **Đột phá 1 – báo cáo đã kiểm chứng** | Đầu vào sạch → AI lượt 1 (≥ 0,9) → AI phản biện độc lập (≥ 0,8) → đối chiếu GPS / người thứ hai; AI lỗi thì không tự đăng; học từ moderator | Khác Waze: không đăng chỉ vì số đông bình chọn |
| 5 | **Đột phá 2 – chia tách đám đông** | Chi phí × (1 + 0,15·(v/c)⁴), v = người dùng đang dẫn đường trên đoạn; 5 phương án; đề xuất xác suất trong nhóm chậm hơn ≤ 15% | Tối ưu cho cả dòng xe, không chỉ từng người |
| 6 | **Đột phá 3 – tìm kiếm kiểu Việt** | Viết tắt (hcmue, cmt8, hagl), không dấu, "sĩ = sỹ", quận cũ thành gợi ý vị trí, phường trong địa chỉ; gợi ý ~0,15 s; 5 nguồn song song; tự học địa điểm | Đo trên máy chủ thật |
| 7 | **Kiến trúc** | Flutter (Android/Web), Kotlin (Wear OS), React (+/mod) → Node 24 (đồ thị, giao thông RAM, AI, tìm kiếm) → OSM, MongoDB, Gemini, TomTom, Esri | Một máy chủ, ba ứng dụng |
| 7b | **Dữ liệu mở & kiểm chứng** | Metro 2 tuyến, 168 tuyến buýt, ~137 nghìn địa điểm Overture; chốt chặn TomTom tự đối chiếu GPS thực | Nhiều nguồn mở, tự kiểm chứng |
| 8 | **Định tuyến** | A* trên đồ thị nén; thời gian = độ dài / min(tốc độ đường, GPS thực) × cảnh báo × BPR; ~26 ms một lộ trình; rào metro ×6; luật xe máy | Heuristic chấp nhận được nên tối ưu như Dijkstra |
| 9 | **Vận hành** | 1 vCPU / 1–2 GB; CI chỉ build phần đổi; riêng tư mặc định; 86 test, /api/health | Chi phí thấp, có thể nhân rộng |
| 10 | **Giới hạn** | Độ phủ địa điểm, mật độ dữ liệu thực, một thành phố, thành phố chưa mở dữ liệu camera, quy mô chưa kiểm chứng → hướng phát triển | Nói rõ giới hạn để tăng độ tin |
| 11 | **Tóm lại** | Biết chỗ nào thật sự chặn, đi đường không dồn, tìm theo cách mình gọi · demo incident404.com | Mời demo, hỏi đáp |

Số liệu đo trên máy chủ thật (10/2026): gợi ý tìm kiếm ~0,15 s; tính lộ trình ~26 ms; 86 test tự động.
