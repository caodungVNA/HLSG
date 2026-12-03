# Nguồn dữ liệu, công cụ và tài liệu tham khảo – HLSG (Hết Lạc Sài Gòn)

Danh sách này dùng cho mục **Tài liệu tham khảo** của báo cáo đồ án. Mỗi mục ghi rõ HLSG (tên cũ: TrackerRT) dùng nguồn
đó vào việc gì và theo điều khoản / giấy phép nào. Ngày truy cập: tháng 10 – 12/2026; cập nhật lần cuối 03/12/2026.

> Trước khi nộp, kiểm tra lại số hiệu và ngày ban hành của các văn bản pháp lý ở mục 7 trên Cổng thông tin điện tử Chính
> phủ (chinhphu.vn) / Thư viện pháp luật; danh sách này ghi theo hiểu biết của nhóm khi viết.

## 1. Dữ liệu bản đồ và địa điểm

| # | Nguồn | Dùng trong HLSG | Giấy phép / điều khoản |
|---|---|---|---|
| 1 | OpenStreetMap contributors. *OpenStreetMap*. https://www.openstreetmap.org | Mạng đường (đồ thị định tuyến), địa điểm, tên đường, camera phạt nguội, tuyến metro / xe buýt, biển tốc độ (`maxspeed`), ranh giới TP.HCM (relation 1973756) | Open Database License (ODbL) 1.0 – ghi công "© OpenStreetMap contributors" |
| 2 | Geofabrik GmbH. *Vietnam OpenStreetMap extract*. https://download.geofabrik.de/asia/vietnam.html | Bản trích OSM Việt Nam (.osm.pbf) để dựng dữ liệu hằng tháng | ODbL 1.0 (dữ liệu OSM) |
| 3 | Overture Maps Foundation. *Overture Maps – Places theme*. https://overturemaps.org · https://docs.overturemaps.org | ~137 nghìn địa điểm bổ sung cho tìm kiếm (cửa hàng, chung cư, văn phòng…) | CDLA-Permissive-2.0 (một phần ODbL) |
| 4 | Overpass API. https://wiki.openstreetmap.org/wiki/Overpass_API | Tải bổ sung các ô đường khi chưa có trong dữ liệu dựng sẵn | Dữ liệu ODbL; tuân thủ giới hạn sử dụng của máy chủ công cộng |
| 5 | OpenFreeMap. https://openfreemap.org | Bản đồ nền vector trên website | Dữ liệu OSM (ODbL); dịch vụ miễn phí, ghi công |
| 6 | OpenStreetMap Foundation. *Tile Usage Policy*. https://operations.osmfoundation.org/policies/tiles/ | Bản đồ nền raster trên app và đồng hồ | Theo chính sách sử dụng tile của OSMF |
| 7 | Esri. *World Imagery*; *World Geocoding Service*. https://www.esri.com | Ảnh vệ tinh; một nguồn tìm địa chỉ (kết quả không lưu lại) | Điều khoản sử dụng của Esri |
| 8 | Vietmap. *Vietmap Maps API* (autocomplete, place, reverse v4). https://maps.vietmap.vn/docs/map-api/overview/ | Nguồn tìm kiếm địa chỉ Việt Nam bổ sung (từ 1.0.24) | Dịch vụ có khoá API (gói theo đăng ký) |
| 9 | Mapbox. *Static Tiles API* (styles streets, navigation, satellite-streets). https://docs.mapbox.com/api/maps/static-tiles/ | Bản đồ nền và ảnh vệ tinh thay thế – chỉ dùng khi máy chủ được cấu hình khoá | Mapbox Terms of Service; ghi công © Mapbox © OpenStreetMap |
| 10 | Google. *Map Tiles API* (2D tiles). https://developers.google.com/maps/documentation/tile | Bản đồ nền và ảnh vệ tinh thay thế – chỉ dùng khi máy chủ được cấu hình khoá | Google Maps Platform Terms |

## 2. Giao thông, tìm kiếm và sự cố

| # | Nguồn | Dùng trong HLSG | Điều khoản |
|---|---|---|---|
| 11 | TomTom. *Traffic Flow API – Flow Segment Data*. https://developer.tomtom.com/traffic-api | Tốc độ thực tế trên các đoạn đường của tuyến đề xuất | TomTom Developer Terms (gói miễn phí, giới hạn lượt / ngày) |
| 12 | TomTom. *Traffic Incidents API – Incident Details v5*. https://developer.tomtom.com/traffic-api | Đường cấm, công trình, đóng làn, tai nạn đang diễn ra (kèm ngày kết thúc) | TomTom Developer Terms |
| 13 | TomTom. *Search API*. https://developer.tomtom.com/search-api | Tìm cửa hàng, toà nhà, số nhà | TomTom Developer Terms |
| 14 | Nominatim (OpenStreetMap). https://nominatim.org · *Usage Policy*: https://operations.osmfoundation.org/policies/nominatim/ | Tìm địa chỉ trực tuyến, đổi toạ độ → địa chỉ | Dữ liệu ODbL; ≤ 1 yêu cầu / giây, có User-Agent |
| 15 | Komoot. *Photon geocoder*. https://photon.komoot.io | Gợi ý địa điểm trực tuyến | Dữ liệu ODbL; dịch vụ công cộng |
| 16 | Sở Xây dựng TP.HCM (trước đây Sở GTVT). *Cổng thông tin giao thông* – danh sách camera. https://giaothong.hochiminhcity.gov.vn | 591 điểm camera giao thông trên bản đồ (từ 1.0.36) theo danh sách nhóm tổng hợp; bấm một điểm mở trang xem camera của cổng ngay trong popup (từ 1.0.37). Máy chủ HLSG không tải hình từ cổng | Trang công khai của thành phố; không có API / dữ liệu mở |

## 3. Trí tuệ nhân tạo và giọng nói

| # | Nguồn | Dùng trong HLSG |
|---|---|---|
| 17 | Google. *Gemini API – OpenAI compatibility*. https://ai.google.dev/gemini-api/docs/openai | Duyệt báo cáo kèm ảnh (2 lượt độc lập, chạy song song), dịch tiêu đề / lý do sang tiếng Anh |
| 18 | Anthropic. *Claude API*. https://docs.anthropic.com | Nhà cung cấp AI thay thế trong sản phẩm (khi không dùng Gemini) |
| 19 | Anthropic. *Claude Code*. https://docs.anthropic.com/en/docs/claude-code | Công cụ lập trình AI dùng để làm sản phẩm (xem [`docs/MINH-CHUNG-DO-AN.md`](docs/MINH-CHUNG-DO-AN.md), mục 4) |
| 20 | Google Dịch – chức năng đọc văn bản (text-to-speech) công khai, https://translate.google.com | Giọng đọc chỉ đường tiếng Việt cho máy không có sẵn giọng Việt (`/api/tts`, từ 1.0.44); máy có giọng Việt thì dùng giọng của máy. Dịch vụ công khai không có cam kết chính thức; khi không gọi được, app quay về giọng của máy |
| 21 | W3C Audio Community Group. *Web Speech API – SpeechSynthesis*. https://webaudio.github.io/web-speech-api/ (bản nháp cộng đồng) | Đọc chỉ đường bằng giọng có sẵn trên trình duyệt |

## 4. Nền tảng và thư viện phần mềm

| # | Thành phần | Liên kết | Giấy phép |
|---|---|---|---|
| 22 | Node.js 24 (kèm `node:sqlite`) | https://nodejs.org | MIT |
| 23 | TypeScript | https://www.typescriptlang.org | Apache-2.0 |
| 24 | Express 4 (kèm body-parser) | https://expressjs.com | MIT |
| 25 | express-rate-limit | https://github.com/express-rate-limit/express-rate-limit | MIT |
| 26 | Multer 2 – nhận ảnh tải lên | https://github.com/expressjs/multer | MIT |
| 27 | compression, cors | https://github.com/expressjs/compression · https://github.com/expressjs/cors | MIT |
| 28 | Socket.IO (máy chủ, web, app) | https://socket.io | MIT |
| 29 | Zod | https://zod.dev | MIT |
| 30 | SQLite (cơ sở dữ liệu mặc định) | https://sqlite.org | Public domain |
| 31 | MongoDB Node.js driver (cơ sở dữ liệu tuỳ chọn) | https://www.mongodb.com/docs/drivers/node/ | Apache-2.0 |
| 32 | React, React Router | https://react.dev · https://reactrouter.com | MIT |
| 33 | Vite | https://vitejs.dev | MIT |
| 34 | Leaflet | https://leafletjs.com | BSD-2-Clause |
| 35 | MapLibre GL JS, maplibre-gl-leaflet | https://maplibre.org | BSD-3-Clause / ISC |
| 36 | GSAP 3 (GreenSock) – hiệu ứng chuyển động trên web | https://github.com/greensock/GSAP | Standard "no charge" license (miễn phí) |
| 37 | Lenis – cuộn mượt bằng con lăn chuột / bàn di | https://github.com/darkroomengineering/lenis | MIT |
| 38 | React Bits – component hiệu ứng (ClickSpark, GooeyNav, FadeContent…) | https://github.com/DavidHDev/react-bits | MIT + Commons Clause |
| 39 | node-qrcode – mã QR liên kết tài khoản | https://github.com/soldair/node-qrcode | MIT |
| 40 | Fontsource: Fraunces, Be Vietnam Pro (trang /info); Inter (bản đồ, qua Google Fonts) | https://fontsource.org · https://fonts.google.com | SIL Open Font License 1.1 |
| 41 | Flutter / Dart | https://flutter.dev | BSD-3-Clause |
| 42 | flutter_map | https://docs.fleaflet.dev | BSD-3-Clause |
| 43 | Gói Flutter: geolocator, image_picker, shared_preferences, url_launcher, webview_flutter, path_provider, package_info_plus, wakelock_plus, socket_io_client, http, uuid, qr_flutter | https://pub.dev | BSD-3-Clause / MIT |
| 44 | flutter_tts, audioplayers – đọc chỉ đường trong app | https://pub.dev/packages/flutter_tts · https://pub.dev/packages/audioplayers | MIT |
| 45 | Kotlin, Jetpack Compose for Wear OS | https://developer.android.com/training/wearables | Apache-2.0 |
| 46 | Osmium Tool | https://osmcode.org/osmium-tool/ | GPL-3.0 (công cụ dựng dữ liệu, không đóng gói vào sản phẩm) |
| 47 | osm-pbf-parser | https://www.npmjs.com/package/osm-pbf-parser | MIT |
| 48 | overturemaps-py | https://github.com/OvertureMaps/overturemaps-py | MIT |
| 49 | Playwright – chụp ảnh màn hình và đo hiệu năng khi phát triển | https://playwright.dev | Apache-2.0 (không đóng gói vào sản phẩm) |

## 5. Thuật toán và tiêu chuẩn

| # | Tài liệu | Dùng trong HLSG |
|---|---|---|
| 50 | Hart, P. E., Nilsson, N. J., & Raphael, B. (1968). A Formal Basis for the Heuristic Determination of Minimum Cost Paths. *IEEE Transactions on Systems Science and Cybernetics*, 4(2), 100–107. | Thuật toán A\* tìm đường |
| 51 | Dijkstra, E. W. (1959). A note on two problems in connexion with graphs. *Numerische Mathematik*, 1, 269–271. | Nền tảng của A\* (heuristic bằng 0) |
| 52 | Bureau of Public Roads (1964). *Traffic Assignment Manual*. U.S. Department of Commerce. | Hàm tắc nghẽn BPR: t = t₀·(1 + 0,15·(v/c)⁴) để chia tách đám đông |
| 53 | Wardrop, J. G. (1952). Some theoretical aspects of road traffic research. *Proceedings of the Institution of Civil Engineers*, 1(3), 325–378. | Nguyên lý cân bằng người dùng – cơ sở cho việc không dồn mọi người vào một tuyến |
| 54 | Braess, D. (1968). Über ein Paradoxon aus der Verkehrsplanung. *Unternehmensforschung*, 12, 258–268. | Vì sao chỉ gợi ý đường khác cho một phần người đi (né kẹt mà không tạo kẹt mới) |
| 55 | Douglas, D. H., & Peucker, T. K. (1973). Algorithms for the reduction of the number of points required to represent a digitized line or its caricature. *Cartographica*, 10(2), 112–122. | Rút gọn đường tuyến metro / xe buýt |
| 56 | Tarjan, R. E. (1975). Efficiency of a Good But Not Linear Set Union Algorithm. *Journal of the ACM*, 22(2), 215–225. | Union-find tìm mạng đường liên thông (tránh lỗi "không tìm được tuyến") |
| 57 | Sinnott, R. W. (1984). Virtues of the Haversine. *Sky and Telescope*, 68(2), 159. | Khoảng cách trên mặt cầu |
| 58 | Percival, C., & Josefsson, S. (2016). *RFC 7914 – The scrypt Password-Based Key Derivation Function*. IETF. | Băm mật khẩu tài khoản kiểm duyệt |
| 59 | M'Raihi, D., Machani, S., Pei, M., & Rydell, J. (2011). *RFC 6238 – TOTP: Time-Based One-Time Password Algorithm*. IETF. | Xác thực 2 bước tuỳ chọn |
| 60 | OWASP Foundation. *OWASP Top 10* và *Server-Side Request Forgery Prevention Cheat Sheet*. https://owasp.org | CSRF, CSP, phiên đăng nhập an toàn |
| 61 | Aqua Security. *Trivy*. https://trivy.dev · cơ sở dữ liệu CVE. https://www.cve.org | Kết quả quét lỗ hổng ảnh Docker đã vá ở 1.0.45 (multer, body-parser, OpenSSL, zlib) |
| 62 | Keep a Changelog. https://keepachangelog.com · Semantic Versioning 2.0.0. https://semver.org | Cách ghi CHANGELOG và đánh số phiên bản |

## 6. Hạ tầng phát triển, phát hành và thiết kế

| # | Dịch vụ | Dùng cho |
|---|---|---|
| 63 | GitLab. https://gitlab.com/cttdung2620/TrackerRT | Kho mã chính, Release, Wiki (CI/CD chỉ còn chạy việc dựng dữ liệu hằng tháng từ 30/10/2026) |
| 64 | GitHub. https://github.com/caodungVNA/HLSG | Bản sao kho mã và trang Release (APK Android, APK Wear OS) |
| 65 | Vibe Host (tinhgon.xyz) – tên miền https://incident404.com, địa chỉ phụ https://trackerrt.n1.tinhgon.xyz | Máy chủ chạy website, API và bản web của app (`/app`) |
| 66 | Google Play Console. https://play.google.com/store/apps/details?id=vn.trackerrt.trackerrt | Phát hành app Android và Wear OS |
| 67 | Android SDK, Gradle, Eclipse Temurin JDK 21. https://developer.android.com · https://adoptium.net | Dựng APK / AAB (máy phát triển không chạy giả lập Android) |
| 68 | Beautiful.ai – bộ theme dựng sẵn. https://www.beautiful.ai | Cảm hứng cho 50 mẫu thiết kế trang /info; nhóm chọn mẫu "Daybreak × Tách đôi" (11/2026) |

## 7. Bối cảnh, pháp lý và tin tức

| # | Tài liệu | Dùng cho |
|---|---|---|
| 69 | Quốc hội (2025). *Nghị quyết số 202/2025/QH15 về việc sắp xếp đơn vị hành chính cấp tỉnh* (hiệu lực 01/7/2025). | Phạm vi TP.HCM mới (TP.HCM + Bình Dương + Bà Rịa – Vũng Tàu) |
| 70 | Ủy ban Thường vụ Quốc hội (2025). *Nghị quyết số 1685/NQ-UBTVQH15 về việc sắp xếp các đơn vị hành chính cấp xã của Thành phố Hồ Chí Minh năm 2025*. | Tên phường / xã mới trong tìm kiếm và địa chỉ |
| 71 | Ban Quản lý Đường sắt đô thị TP.HCM (MAUR). https://maur.hochiminhcity.gov.vn | Thông tin tuyến metro số 1, số 2 và công trường thi công |
| 72 | Tuổi Trẻ Online (19/01/2025). *Người dân TP.HCM có thể xem camera giao thông và hỏi đáp trực tuyến*. https://tuoitre.vn/nguoi-dan-tp-hcm-co-the-xem-camera-giao-thong-va-hoi-dap-truc-tuyen-20250119152331947.htm | Bối cảnh camera giao thông công khai của thành phố |
| 73 | UBND TP.HCM. *Cổng dữ liệu mở TP.HCM*. https://data.hochiminhcity.gov.vn | Đã tra cứu: chưa có bộ dữ liệu camera giao thông |

## 8. Tiến độ xây dựng metro (dữ liệu trong ứng dụng, cập nhật 28/10/2026)

| # | Nguồn | Dùng cho |
|---|---|---|
| 74 | Nhân Dân – metro Bến Thành – Suối Tiên hơn 20,5 triệu lượt khách. https://nhandan.vn/tuyen-metro-ben-thanh-suoi-tien-thu-hut-hon-205-trieu-luot-hanh-khach-di-lai-post934653.html | Tuyến 1 |
| 75 | VTC News – hơn 222.000 lượt khách trong 3 ngày Tết. https://vtcnews.vn/hon-222-000-luot-khach-di-metro-ben-thanh-suoi-tien-trong-3-ngay-tet-ar1003850.html | Tuyến 1 |
| 76 | Hà Nội Online – khởi công tuyến metro số 2. https://hanoionline.vn/khoi-cong-tuyen-metro-so-2-ben-thanh-tham-luong-246381625.htm | Tuyến 2 |
| 77 | Tuổi Trẻ – tổng thầu THACO – China Railway thi công metro số 2. https://tuoitre.vn/tong-thau-thaco-china-railway-dang-thi-cong-metro-so-2-ben-thanh-tham-luong-ra-sao-100260921165416114.htm | Tuyến 2 |
| 78 | VOV Giao thông – tăng tốc hạng mục đầu tiên metro số 2. https://vovgiaothong.vn/newsaudio/tang-toc-thi-cong-hang-muc-dau-tien-tuyen-metro-so-2-ben-thanh-tham-luong-d52374.html | Tuyến 2 |
| 79 | VOV – hạn bàn giao mặt bằng metro Bến Thành – Cần Giờ. https://vov.vn/kinh-te/tphcm-chot-han-ban-giao-mat-bang-metro-ben-thanh-can-gio-truoc-ngay-29-post1313724.vov | Bến Thành – Cần Giờ |
| 80 | PLO – khởi công metro số 6 cuối năm 2026. https://plo.vn/tphcm-phan-dau-khoi-cong-metro-so-6-vao-cuoi-nam-2026-post911611.html | Tuyến 6 |
| 81 | VietnamNet – 7 tuyến metro trọng điểm. https://vietnamnet.vn/lo-dien-7-tuyen-metro-trong-diem-dua-tphcm-can-moc-200km-duong-sat-do-thi-2523188.html | Thủ Thiêm – Long Thành |
| 82 | Znews – 19 tuyến metro, 700 km vào năm 2045. https://znews.vn/tphcm-dat-muc-tieu-co-19-tuyen-metro-voi-700-km-vao-nam-2045-post1660889.html | Định hướng |
