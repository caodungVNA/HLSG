# HLSG – Hết Lạc Sài Gòn

> **Bỏ qua sự phức tạp – Đơn giản hoá.** · *HLSG – HCMC Line Smart Guide* (tên cũ: TrackerRT)

Bản đồ giao thông TP. HCM cho những năm thi công metro: biết đoạn nào đang **rào chắn**, **dự đoán** đoạn nào sắp kẹt,
gợi ý **đường né** và **chia luồng** để không ai bị dồn vào cùng một tuyến. Cảnh báo do cộng đồng gửi kèm ảnh, được AI
kiểm tra và kiểm duyệt viên xác nhận. Đăng nhập Google để có **hồ sơ** và lên **bảng xếp hạng đóng góp**.
Tiếng Việt / English, sáng / tối.

| | |
|---|---|
| Bản đồ | **https://incident404.com** (phiên bản: `/api/version`) |
| Giới thiệu + Nhóm 8 | https://incident404.com/info (biên bản họp: /bbhn, tiến độ: /tiendo; bản sao: https://trackerrt-ffdf91.gitlab.io; một file HTML độc lập: `cd web && npm run export:info` → `exports/hlsg-info.html`; hoặc nút "Xuất HTML" trong /mod → Website nhóm) |
| Mã nguồn | https://gitlab.com/cttdung2620/TrackerRT (bản sao trên GitHub) |
| Tải app | **Android**: [Google Play](https://play.google.com/store/apps/details?id=vn.trackerrt.trackerrt) (hoặc APK trên [GitHub Releases](https://github.com/caodungVNA/HLSG/releases)) + APK Wear OS · **Thiết bị khác**: ứng dụng web – mở incident404.com rồi *Thêm vào MH chính* / *Cài đặt* |

Tài liệu: [CHANGELOG](CHANGELOG.md) · [Kiến trúc](docs/ARCHITECTURE.md) · [Triển khai](docs/DEPLOY.md) ·
[Build](docs/BUILD.md) · [Bảo mật](docs/SECURITY.md) · [Phát hành store](docs/PUBLISHING.md) ·
[Minh chứng đồ án](docs/MINH-CHUNG-DO-AN.md) · [Nguồn dữ liệu](source.md) · [Wiki](https://gitlab.com/cttdung2620/TrackerRT/-/wikis/home) ·
[Thiết kế](DESIGN.md) · [Sản phẩm](PRODUCT.md)

## Tính năng

- **Giao thông**: lớp TomTom xanh – cam – đỏ trên bản đồ. Chỉ đường dự đoán tốc độ từng đoạn từ lịch sử, TomTom và GPS ẩn danh
  (không đọc hình camera).
- **Chỉ đường A\*** tới 5 phương án (nhanh nhất, ít kẹt, đường lớn, ngắn nhất, tuyến khác), phân cấp đường cho chặng xa
  (hẻm chỉ gần điểm đi / đến, giữa đi đường lớn), tự tránh đoạn rào chắn, chia luồng khi một tuyến sắp đông, dẫn đường
  bằng giọng nói, cảnh báo camera phạt nguội phía trước.
- **Cảnh báo đã kiểm chứng**: báo cáo kèm ảnh → AI kiểm tra hai lượt + đối chiếu tốc độ thực tế → cộng đồng xác nhận →
  kiểm duyệt viên quyết ca chưa chắc. Rào chắn / công trình từ TomTom tự cập nhật mỗi 30 phút.
- **Tìm kiếm kiểu Việt**: không dấu, viết tắt (`HCMUE`, `hagl`), số nhà, phường mới sau 1/7/2025; hơn 180 nghìn địa điểm
  có sẵn + Vietmap, TomTom, Nominatim chạy song song.
- **Hồ sơ & xếp hạng**: đăng nhập Google trên web và ngay trong app Android (tab **Hồ sơ**: bảng tài khoản Google của máy,
  không mở trình duyệt; xoá tài khoản ngay trong app); đồng hồ có màn **Xếp hạng**.
- **Tiến độ các tuyến metro** (nút bên phải bản đồ), lớp metro / xe buýt / biển báo tốc độ (tắt sẵn để mở nhanh).
- **Camera giao thông**: 591 camera của thành phố có icon trên bản đồ; bấm một camera là xem hình ngay trong popup (trang của
  Cổng thông tin giao thông TP.HCM, máy bạn tải trực tiếp, không đi qua HLSG).
- **Bảo trì**: kiểm duyệt viên bật / tắt trong `/mod`, mọi nền tảng chuyển sang trang bảo trì.
- **Tạm dừng hoạt động (end of life)**: công tắc riêng trong `/mod`, mọi trang tự chuyển tới thông báo `/tam-dung`; xoá dữ liệu vẫn dùng được.
- **Quyền riêng tư** theo Nghị định 13/2023: ảnh xoá EXIF/GPS, [chính sách](https://incident404.com/privacy),
  [xoá dữ liệu](https://incident404.com/delete-data).

Phạm vi: TP. HCM sau sáp nhập (gồm Bình Dương, Bà Rịa – Vũng Tàu); server từ chối yêu cầu ngoài ranh giới.

Ảnh chụp màn hình web và app: [docs/screenshots/](docs/screenshots/).

## Thành phần

| Thư mục | Nội dung |
|---|---|
| [`server/`](server/) | Node.js 24: API, Socket.IO, A\*, giao thông, tìm kiếm, AI duyệt, tài khoản, MongoDB / SQLite |
| [`web/`](web/) | React: bản đồ `/`, đóng góp `/editor`, xếp hạng `/xep-hang`, kiểm duyệt `/mod`, trang giới thiệu + website nhóm `/info` |
| [`app/`](app/) | Flutter (Android): bản đồ, chỉ đường, đóng góp, hồ sơ & xếp hạng, kiểm duyệt |
| [`wear/`](wear/) | Kotlin (Wear OS 3+): bản đồ, dẫn đường rung trước chỗ rẽ, báo cáo nhanh, xếp hạng |

## Chạy trên máy

```bash
cd server && npm install && cp ../.env.example ../.env && npm run dev   # cổng 8080
cd web && npm install && npm run dev                                    # cổng 5173
cd app && flutter pub get && flutter run
```

Kiểm thử: `cd server && npm test` · `cd app && flutter test`. Deploy và phát hành chạy trên máy (tiết kiệm phút CI):
`bash scripts/deploy-local.sh` (build + nhánh `deploy` + Vibe Host deploy lại) · `bash scripts/release-local.sh vX.Y.Z`
(APK Android + Wear OS, GitLab và GitHub Release). GitLab CI chỉ còn lịch dữ liệu bản đồ hằng tháng và chạy tay khi cần.

## Nhóm thực hiện

Đồ án cuối kỳ môn **Kỹ năng mềm**, **Nhóm 8**, Trường ĐH Khoa học Tự nhiên – ĐHQG-HCM, học kỳ I 2026/2027:
Cao Trần Tiến Dũng, Trần Lê Diễm Quỳnh, Lâm Gia Phú, Nguyễn Trần Triệu Lộc, Nguyễn Công Phúc Thịnh.
