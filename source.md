# Nguồn dữ liệu, công cụ và tài liệu tham khảo – TrackerRT

Danh sách này dùng cho mục **Tài liệu tham khảo** của báo cáo đồ án. Mỗi mục ghi rõ TrackerRT dùng nguồn đó vào việc gì
và theo điều khoản / giấy phép nào. Ngày truy cập: tháng 10/2026.

> Trước khi nộp, kiểm tra lại số hiệu và ngày ban hành của các văn bản pháp lý ở mục 6 trên Cổng thông tin điện tử Chính
> phủ (chinhphu.vn) / Thư viện pháp luật; danh sách này ghi theo hiểu biết của nhóm khi viết.

## 1. Dữ liệu bản đồ và địa điểm

| # | Nguồn | Dùng trong TrackerRT | Giấy phép / điều khoản |
|---|---|---|---|
| 1 | OpenStreetMap contributors. *OpenStreetMap*. https://www.openstreetmap.org | Mạng đường (đồ thị định tuyến), địa điểm, tên đường, camera, tuyến metro / xe buýt, biển tốc độ (`maxspeed`), ranh giới TP.HCM (relation 1973756) | Open Database License (ODbL) 1.0 – ghi công "© OpenStreetMap contributors" |
| 2 | Geofabrik GmbH. *Vietnam OpenStreetMap extract*. https://download.geofabrik.de/asia/vietnam.html | Bản trích OSM Việt Nam (.osm.pbf) để dựng dữ liệu hằng tuần | ODbL 1.0 (dữ liệu OSM) |
| 3 | Overture Maps Foundation. *Overture Maps – Places theme*. https://overturemaps.org · https://docs.overturemaps.org | ~137 nghìn địa điểm bổ sung cho tìm kiếm (cửa hàng, chung cư, văn phòng…) | CDLA-Permissive-2.0 (một phần ODbL) |
| 4 | Overpass API. https://wiki.openstreetmap.org/wiki/Overpass_API | Tải bổ sung các ô đường khi chưa có trong dữ liệu dựng sẵn | Dữ liệu ODbL; tuân thủ giới hạn sử dụng của máy chủ công cộng |
| 5 | OpenFreeMap. https://openfreemap.org | Bản đồ nền vector trên website | Dữ liệu OSM (ODbL); dịch vụ miễn phí, ghi công |
| 6 | OpenStreetMap Foundation. *Tile Usage Policy*. https://operations.osmfoundation.org/policies/tiles/ | Bản đồ nền raster trên app và đồng hồ | Theo chính sách sử dụng tile của OSMF |
| 7 | Esri. *World Imagery*; *World Geocoding Service*. https://www.esri.com | Ảnh vệ tinh; một nguồn tìm địa chỉ (kết quả không lưu lại) | Điều khoản sử dụng của Esri |

## 2. Giao thông, tìm kiếm và sự cố (dịch vụ có khoá API)

| # | Nguồn | Dùng trong TrackerRT | Điều khoản |
|---|---|---|---|
| 8 | TomTom. *Traffic Flow API – Flow Segment Data*. https://developer.tomtom.com/traffic-api | Tốc độ thực tế trên các đoạn đường của tuyến đề xuất | TomTom Developer Terms (gói miễn phí, giới hạn lượt / ngày) |
| 9 | TomTom. *Traffic Incidents API – Incident Details v5*. https://developer.tomtom.com/traffic-api | Đường cấm, công trình, đóng làn, tai nạn đang diễn ra (kèm ngày kết thúc) | TomTom Developer Terms |
| 10 | TomTom. *Search API*. https://developer.tomtom.com/search-api | Tìm cửa hàng, toà nhà, số nhà | TomTom Developer Terms |
| 11 | Nominatim (OpenStreetMap). https://nominatim.org · *Usage Policy*: https://operations.osmfoundation.org/policies/nominatim/ | Tìm địa chỉ trực tuyến, đổi toạ độ → địa chỉ | Dữ liệu ODbL; ≤ 1 yêu cầu / giây, có User-Agent |
| 12 | Komoot. *Photon geocoder*. https://photon.komoot.io | Gợi ý địa điểm trực tuyến | Dữ liệu ODbL; dịch vụ công cộng |

## 3. Trí tuệ nhân tạo

| # | Nguồn | Dùng trong TrackerRT |
|---|---|---|
| 13 | Google. *Gemini API – OpenAI compatibility*. https://ai.google.dev/gemini-api/docs/openai | Duyệt báo cáo kèm ảnh (2 lượt độc lập, chạy song song), dịch tiêu đề / lý do sang tiếng Anh |
| 14 | Anthropic. *Claude API*. https://docs.anthropic.com | Nhà cung cấp AI thay thế (khi không dùng Gemini) |

## 4. Nền tảng và thư viện phần mềm

| # | Thành phần | Liên kết | Giấy phép |
|---|---|---|---|
| 15 | Node.js 24 | https://nodejs.org | MIT |
| 16 | TypeScript | https://www.typescriptlang.org | Apache-2.0 |
| 17 | Express | https://expressjs.com | MIT |
| 18 | Socket.IO | https://socket.io | MIT |
| 19 | Zod | https://zod.dev | MIT |
| 20 | MongoDB (Node.js driver) | https://www.mongodb.com/docs/drivers/node/ | Apache-2.0 |
| 21 | React | https://react.dev | MIT |
| 22 | Vite | https://vitejs.dev | MIT |
| 23 | Leaflet | https://leafletjs.com | BSD-2-Clause |
| 24 | MapLibre GL JS | https://maplibre.org | BSD-3-Clause |
| 25 | Flutter / Dart | https://flutter.dev | BSD-3-Clause |
| 26 | flutter_map | https://docs.fleaflet.dev | BSD-3-Clause |
| 27 | Kotlin, Jetpack Compose for Wear OS | https://developer.android.com/training/wearables | Apache-2.0 |
| 28 | Osmium Tool | https://osmcode.org/osmium-tool/ | GPL-3.0 (công cụ dựng dữ liệu, không đóng gói vào sản phẩm) |
| 29 | osm-pbf-parser | https://github.com/substack/osm-pbf-parser | MIT |
| 30 | overturemaps-py | https://github.com/OvertureMaps/overturemaps-py | MIT |
| 51 | GSAP 3 (GreenSock) – hiệu ứng chuyển động trên web | https://github.com/greensock/GSAP | Standard "no charge" license (miễn phí) |
| 52 | Lenis – cuộn mượt bằng con lăn chuột / bàn di | https://github.com/darkroomengineering/lenis | MIT |
| 54 | Vietmap Maps API (autocomplete, place, reverse v4) – nguồn tìm kiếm bổ sung | https://maps.vietmap.vn/docs/map-api/overview/ | Dịch vụ có khoá API (gói theo đăng ký) |
| 55 | Google Identity Services (Sign in with Google) – tài khoản bảng xếp hạng | https://developers.google.com/identity/gsi/web | Điều khoản Google APIs |
| 53 | React Bits – component hiệu ứng (FadeContent, SpotlightCard, ShinyText) | https://github.com/DavidHDev/react-bits | MIT + Commons Clause |

## 5. Thuật toán và tiêu chuẩn

| # | Tài liệu | Dùng trong TrackerRT |
|---|---|---|
| 31 | Hart, P. E., Nilsson, N. J., & Raphael, B. (1968). A Formal Basis for the Heuristic Determination of Minimum Cost Paths. *IEEE Transactions on Systems Science and Cybernetics*, 4(2), 100–107. | Thuật toán A\* tìm đường |
| 32 | Dijkstra, E. W. (1959). A note on two problems in connexion with graphs. *Numerische Mathematik*, 1, 269–271. | Nền tảng của A\* (heuristic bằng 0) |
| 33 | Bureau of Public Roads (1964). *Traffic Assignment Manual*. U.S. Department of Commerce. | Hàm tắc nghẽn BPR: t = t₀·(1 + 0,15·(v/c)⁴) để chia tách đám đông |
| 34 | Wardrop, J. G. (1952). Some theoretical aspects of road traffic research. *Proceedings of the Institution of Civil Engineers*, 1(3), 325–378. | Nguyên lý cân bằng người dùng – cơ sở cho việc không dồn mọi người vào một tuyến |
| 35 | Douglas, D. H., & Peucker, T. K. (1973). Algorithms for the reduction of the number of points required to represent a digitized line or its caricature. *Cartographica*, 10(2), 112–122. | Rút gọn đường tuyến metro / xe buýt |
| 36 | Tarjan, R. E. (1975). Efficiency of a Good But Not Linear Set Union Algorithm. *Journal of the ACM*, 22(2), 215–225. | Union-find tìm mạng đường liên thông (tránh lỗi "không tìm được tuyến") |
| 37 | Sinnott, R. W. (1984). Virtues of the Haversine. *Sky and Telescope*, 68(2), 159. | Khoảng cách trên mặt cầu |
| 38 | Percival, C., & Josefsson, S. (2016). *RFC 7914 – The scrypt Password-Based Key Derivation Function*. IETF. | Băm mật khẩu tài khoản moderator |
| 39 | M'Raihi, D., Machani, S., Pei, M., & Rydell, J. (2011). *RFC 6238 – TOTP: Time-Based One-Time Password Algorithm*. IETF. | Xác thực 2 bước tuỳ chọn |
| 40 | OWASP Foundation. *OWASP Top 10* và *Server-Side Request Forgery Prevention Cheat Sheet*. https://owasp.org | CSRF, CSP, phiên đăng nhập an toàn |
| 41 | Keep a Changelog. https://keepachangelog.com · Semantic Versioning 2.0.0. https://semver.org | Cách ghi CHANGELOG và đánh số phiên bản |

## 6. Bối cảnh, pháp lý và tin tức

| # | Tài liệu | Dùng cho |
|---|---|---|
| 42 | Quốc hội (2025). *Nghị quyết số 202/2025/QH15 về việc sắp xếp đơn vị hành chính cấp tỉnh* (hiệu lực 01/7/2025). | Phạm vi TP.HCM mới (TP.HCM + Bình Dương + Bà Rịa – Vũng Tàu) |
| 43 | Ủy ban Thường vụ Quốc hội (2025). *Nghị quyết số 1685/NQ-UBTVQH15 về việc sắp xếp các đơn vị hành chính cấp xã của Thành phố Hồ Chí Minh năm 2025*. | Tên phường / xã mới trong tìm kiếm và địa chỉ |
| 44 | Ban Quản lý Đường sắt đô thị TP.HCM (MAUR). https://maur.hochiminhcity.gov.vn | Thông tin tuyến metro số 1, số 2 và công trường thi công |
| 45 | Sở Giao thông vận tải TP.HCM. *Cổng thông tin giao thông*. https://giaothong.hochiminhcity.gov.vn | Bối cảnh: hệ thống camera giao thông của thành phố (không có API / dữ liệu mở công khai, máy chủ HLSG không gọi cổng). Từ 1.0.36: bản đồ có 591 điểm camera theo danh sách nhóm cung cấp; từ 1.0.37 bấm một điểm hiện trang player của cổng ngay trong popup |
| 46 | Tuổi Trẻ Online (19/01/2025). *Người dân TP.HCM có thể xem camera giao thông và hỏi đáp trực tuyến*. https://tuoitre.vn/nguoi-dan-tp-hcm-co-the-xem-camera-giao-thong-va-hoi-dap-truc-tuyen-20250119152331947.htm | Bối cảnh camera giao thông công khai của thành phố |
| 47 | UBND TP.HCM. *Cổng dữ liệu mở TP.HCM*. https://data.hochiminhcity.gov.vn | Đã tra cứu: chưa có bộ dữ liệu camera giao thông |

## 7. Hạ tầng phát triển và vận hành

| # | Dịch vụ | Dùng cho |
|---|---|---|
| 48 | GitLab. https://gitlab.com | Lưu mã nguồn, CI/CD, Release, Wiki |
| 49 | Vibe Host (tinhgon.xyz) | Máy chủ chạy website và API |
| 50 | Android Studio, Android SDK, Wear OS emulator. https://developer.android.com/studio | Build và thử ứng dụng điện thoại, đồng hồ |

## 8. Tiến độ xây dựng metro (dữ liệu trong ứng dụng, cập nhật 28/10/2026)

| # | Nguồn | Dùng cho |
|---|---|---|
| 56 | Nhân Dân – metro Bến Thành – Suối Tiên hơn 20,5 triệu lượt khách. https://nhandan.vn/tuyen-metro-ben-thanh-suoi-tien-thu-hut-hon-205-trieu-luot-hanh-khach-di-lai-post934653.html | Tuyến 1 |
| 57 | VTC News – hơn 222.000 lượt khách trong 3 ngày Tết. https://vtcnews.vn/hon-222-000-luot-khach-di-metro-ben-thanh-suoi-tien-trong-3-ngay-tet-ar1003850.html | Tuyến 1 |
| 58 | Hà Nội Online – khởi công tuyến metro số 2. https://hanoionline.vn/khoi-cong-tuyen-metro-so-2-ben-thanh-tham-luong-246381625.htm | Tuyến 2 |
| 59 | Tuổi Trẻ – tổng thầu THACO – China Railway thi công metro số 2. https://tuoitre.vn/tong-thau-thaco-china-railway-dang-thi-cong-metro-so-2-ben-thanh-tham-luong-ra-sao-100260921165416114.htm | Tuyến 2 |
| 60 | VOV Giao thông – tăng tốc hạng mục đầu tiên metro số 2. https://vovgiaothong.vn/newsaudio/tang-toc-thi-cong-hang-muc-dau-tien-tuyen-metro-so-2-ben-thanh-tham-luong-d52374.html | Tuyến 2 |
| 61 | VOV – hạn bàn giao mặt bằng metro Bến Thành – Cần Giờ. https://vov.vn/kinh-te/tphcm-chot-han-ban-giao-mat-bang-metro-ben-thanh-can-gio-truoc-ngay-29-post1313724.vov | Bến Thành – Cần Giờ |
| 62 | PLO – khởi công metro số 6 cuối năm 2026. https://plo.vn/tphcm-phan-dau-khoi-cong-metro-so-6-vao-cuoi-nam-2026-post911611.html | Tuyến 6 |
| 63 | VietnamNet – 7 tuyến metro trọng điểm. https://vietnamnet.vn/lo-dien-7-tuyen-metro-trong-diem-dua-tphcm-can-moc-200km-duong-sat-do-thi-2523188.html | Thủ Thiêm – Long Thành |
| 64 | Znews – 19 tuyến metro, 700 km vào năm 2045. https://znews.vn/tphcm-dat-muc-tieu-co-19-tuyen-metro-voi-700-km-vao-nam-2045-post1660889.html | Định hướng |
