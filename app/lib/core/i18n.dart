/// Lightweight bilingual strings (Vietnamese / English). Keys mirror the web app.
class S {
  S(this.lang);
  final String lang;
  bool get vi => lang == 'vi';

  String t(String key) => (_dict[key]?[lang]) ?? (_dict[key]?['en']) ?? key;

  static const Map<String, Map<String, String>> _dict = {
    'appTagline': {'vi': 'Hết Lạc Sài Gòn', 'en': 'HCMC Line Smart Guide'},
    'liveMap': {'vi': 'Bản đồ', 'en': 'Map'},
    'editor': {'vi': 'Đóng góp', 'en': 'Contribute'},
    'moderator': {'vi': 'Kiểm duyệt', 'en': 'Moderation'},
    'settings': {'vi': 'Cài đặt', 'en': 'Settings'},
    'search': {'vi': 'Tìm địa điểm, đường…', 'en': 'Search places, streets…'},
    'from': {'vi': 'Điểm đi', 'en': 'From'},
    'to': {'vi': 'Điểm đến', 'en': 'To'},
    'myLocation': {'vi': 'Vị trí của tôi', 'en': 'My location'},
    'directions': {'vi': 'Chỉ đường', 'en': 'Directions'},
    'start': {'vi': 'Bắt đầu', 'en': 'Start'},
    'end': {'vi': 'Kết thúc', 'en': 'End'},
    'close': {'vi': 'Đóng', 'en': 'Close'},
    'cancel': {'vi': 'Huỷ', 'en': 'Cancel'},
    'submit': {'vi': 'Gửi', 'en': 'Submit'},
    'motorbike': {'vi': 'Xe máy', 'en': 'Motorbike'},
    'car': {'vi': 'Ô tô', 'en': 'Car'},
    'bicycle': {'vi': 'Xe đạp', 'en': 'Bicycle'},
    'foot': {'vi': 'Đi bộ', 'en': 'Walk'},
    'suggested': {'vi': 'Đề xuất', 'en': 'Suggested'},
    'suggestedWhy': {
      'vi': 'Đề xuất để chia tải: nhiều người đang đi tuyến nhanh nhất.',
      'en': 'Suggested to spread traffic: many drivers are on the fastest route.'
    },
    'alertsOnRoute': {'vi': 'cảnh báo trên tuyến', 'en': 'alerts on route'},
    'othersOnRoute': {'vi': 'người đang đi tuyến này', 'en': 'drivers on this route'},
    'passesClosure': {'vi': 'Đi qua đoạn bị chặn', 'en': 'Passes a closed road'},
    'computing': {'vi': 'Đang tính đường…', 'en': 'Calculating…'},
    'then': {'vi': 'Sau đó', 'en': 'Then'},
    'arrive': {'vi': 'Đến lúc', 'en': 'Arrive'},
    'arrived': {'vi': 'Bạn đã đến nơi', 'en': 'You have arrived'},
    'offRoute': {'vi': 'Bạn đã đi lệch tuyến – đang tính lại…', 'en': 'Off route – recalculating…'},
    'rerouteHazard': {'vi': 'Có cảnh báo mới trên tuyến, đang tìm đường khác…', 'en': 'New alert ahead, finding a better route…'},
    'report': {'vi': 'Báo cáo', 'en': 'Report'},
    'reportTitle': {'vi': 'Báo cáo trên đường', 'en': 'Report on the road'},
    'type': {'vi': 'Loại sự việc', 'en': 'What is happening'},
    'title': {'vi': 'Tiêu đề', 'en': 'Title'},
    'description': {'vi': 'Mô tả', 'en': 'Description'},
    'descHint': {'vi': 'VD: rào chắn chiếm 2 làn, chỉ còn 1 làn xe máy', 'en': 'e.g. barriers take two lanes, one bike lane left'},
    'severity': {'vi': 'Mức độ', 'en': 'Severity'},
    'low': {'vi': 'Nhẹ', 'en': 'Low'},
    'medium': {'vi': 'Vừa', 'en': 'Medium'},
    'high': {'vi': 'Nặng', 'en': 'High'},
    'photos': {'vi': 'Ảnh hiện trường', 'en': 'Photos'},
    'photoRequired': {'vi': 'Bắt buộc có ảnh để AI xác minh', 'en': 'A photo is required for AI verification'},
    'camera': {'vi': 'Chụp ảnh', 'en': 'Camera'},
    'gallery': {'vi': 'Thư viện', 'en': 'Gallery'},
    'location': {'vi': 'Vị trí', 'en': 'Location'},
    'tapMap': {'vi': 'Chạm vào bản đồ để chọn vị trí', 'en': 'Tap the map to set the location'},
    'drawMap': {'vi': 'Chạm liên tiếp để vẽ đoạn đường', 'en': 'Tap repeatedly to draw the stretch'},
    'point': {'vi': 'Điểm', 'en': 'Point'},
    'line': {'vi': 'Đoạn đường', 'en': 'Road stretch'},
    'undo': {'vi': 'Hoàn tác', 'en': 'Undo'},
    'clear': {'vi': 'Xoá', 'en': 'Clear'},
    'sent': {'vi': 'Đã gửi! AI đang xác minh.', 'en': 'Sent! AI is verifying it.'},
    'merged': {'vi': 'Đã có báo cáo tương tự – tính là xác nhận của bạn.', 'en': 'Similar report exists – counted as your confirmation.'},
    'stillThere': {'vi': 'Vẫn còn', 'en': 'Still there'},
    'notThere': {'vi': 'Không còn', 'en': 'Not there'},
    'thanks': {'vi': 'Cảm ơn bạn đã xác nhận!', 'en': 'Thanks for confirming!'},
    'nearby': {'vi': 'Gần bạn', 'en': 'Near you'},
    'quickGo': {'vi': 'Đi nhanh', 'en': 'Quick trips'},
    'quickHome': {'vi': 'Nhà', 'en': 'Home'},
    'quickSchool': {'vi': 'Trường', 'en': 'School'},
    'quickAirport': {'vi': 'Sân bay', 'en': 'Airport'},
    'quickAirportName': {'vi': 'Sân bay Tân Sơn Nhất', 'en': 'Tan Son Nhat Airport'},
    'quickSaved': {'vi': 'Đã lưu', 'en': 'Saved'},
    'quickAdd': {'vi': 'Thêm địa chỉ', 'en': 'Add address'},
    'quickEdit': {'vi': 'Sửa', 'en': 'Edit'},
    'quickEditTitle': {'vi': 'Địa chỉ đi nhanh', 'en': 'Quick trip addresses'},
    'quickAddress': {'vi': 'Địa chỉ', 'en': 'Address'},
    'quickAddressPh': {'vi': 'Nhập số nhà, tên đường, toà nhà…', 'en': 'House number, street, building…'},
    'quickUseMap': {'vi': 'Chỗ bản đồ đang hiện', 'en': 'Where the map is'},
    'quickUseMe': {'vi': 'Vị trí của tôi', 'en': 'My location'},
    'quickName': {'vi': 'Tên hiển thị', 'en': 'Display name'},
    'quickEmpty': {'vi': 'Chưa có địa chỉ. Nhập ở trên hoặc chọn một chỗ.', 'en': 'No address yet. Type one above or pick a spot.'},
    'quickSave': {'vi': 'Lưu', 'en': 'Save'},
    'quickDelete': {'vi': 'Xoá', 'en': 'Delete'},
    'quickSavedMsg': {'vi': 'Đã lưu {p}. Bấm "Sửa" hoặc giữ lâu để đổi địa chỉ.', 'en': 'Saved {p}. Tap "Edit" or long-press to change the address.'},
    'quickForgot': {'vi': 'Đã xoá {p}', 'en': '{p} forgotten'},
    'quickReportSub': {'vi': 'Rào chắn', 'en': 'Barrier'},
    'noAlerts': {'vi': 'Không có cảnh báo nào.', 'en': 'No alerts here.'},
    'live': {'vi': 'Trực tiếp', 'en': 'Live'},
    'reconnecting': {'vi': 'Đang kết nối lại…', 'en': 'Reconnecting…'},
    'theme': {'vi': 'Giao diện', 'en': 'Theme'},
    'system': {'vi': 'Theo hệ thống', 'en': 'System'},
    'light': {'vi': 'Sáng', 'en': 'Light'},
    'dark': {'vi': 'Tối', 'en': 'Dark'},
    'language': {'vi': 'Ngôn ngữ', 'en': 'Language'},
    'glass': {'vi': 'Độ trong của kính', 'en': 'Glass transparency'},
    'glassClear': {'vi': 'Trong suốt', 'en': 'Clear'},
    'glassFrosted': {'vi': 'Mờ đục', 'en': 'Frosted'},
    'mapSource': {'vi': 'Nguồn bản đồ', 'en': 'Map source'},
    'mapTypeMap': {'vi': 'Bản đồ', 'en': 'Map'},
    'mapTypeSatellite': {'vi': 'Vệ tinh', 'en': 'Satellite'},
    'trafficLayers': {'vi': 'Giao thông', 'en': 'Traffic'},
    'trafficProvidersHint': {
      'vi': 'Thêm GOOGLE_MAPS_KEY hoặc TOMTOM_API_KEY trên máy chủ để bật lớp giao thông trực tiếp của Google / TomTom.',
      'en': 'Set GOOGLE_MAPS_KEY or TOMTOM_API_KEY on the server to add Google / TomTom live traffic.'
    },
    'flowGreen': {'vi': 'Thông thoáng', 'en': 'Flowing'},
    'flowYellow': {'vi': 'Đông hơn bình thường', 'en': 'Busier than usual'},
    'flowRed': {'vi': 'Kẹt xe', 'en': 'Congested'},
    'flowPredicted': {'vi': 'dự báo theo giờ', 'en': 'usual for this hour'},
    'trafficNow': {'vi': 'đo trực tiếp', 'en': 'live'},
    'textSize': {'vi': 'Cỡ chữ', 'en': 'Text size'},
    'textMd': {'vi': 'Vừa', 'en': 'Normal'},
    'textLg': {'vi': 'Lớn', 'en': 'Large'},
    'textXl': {'vi': 'Rất lớn', 'en': 'Extra large'},
    'textSizeHint': {'vi': 'Phóng to chữ và nút bấm; bản đồ giữ nguyên.', 'en': 'Enlarges text and buttons; the map is unchanged.'},
    'moderatorArea': {'vi': 'Khu vực kiểm duyệt', 'en': 'Moderator area'},
    'openModerator': {'vi': 'Đăng nhập kiểm duyệt', 'en': 'Moderator sign-in'},
    'openModeratorHint': {'vi': 'Dành cho owner và moderator của nhóm.', 'en': 'For the team owner and moderators.'},
    'about': {'vi': 'Giới thiệu', 'en': 'About'},
    'creditLine': {
      'vi': 'Dự án thuộc đồ án cuối kỳ I của Nhóm 8 – Trường Đại học Khoa học tự nhiên, ĐHQG TP. HCM (University of Science, VNU-HCM), bộ môn Kỹ năng mềm, năm học 2026/2027.',
      'en': 'A Semester I final project by Group 8 – University of Science, VNU-HCM, Soft Skills course, academic year 2026/2027.'
    },
    'creditMembers': {'vi': 'Thành viên:', 'en': 'Members:'},
    'server': {'vi': 'Máy chủ', 'en': 'Server'},
    'voice': {'vi': 'Hướng dẫn giọng nói', 'en': 'Voice guidance'},
    'trafficLayer': {'vi': 'Mật độ giao thông', 'en': 'Traffic density'},
    'feedback': {'vi': 'Góp ý / phản ánh', 'en': 'Feedback'},
    'message': {'vi': 'Nội dung', 'en': 'Message'},
    'contact': {'vi': 'Liên hệ (không bắt buộc)', 'en': 'Contact (optional)'},
    'feedbackSent': {'vi': 'Đã nhận góp ý, cảm ơn!', 'en': 'Feedback received, thanks!'},
    'geoHelpTitle': {'vi': 'Bật định vị', 'en': 'Turn on location'},
    'geoHelpServices': {
      'vi': 'Định vị của máy đang tắt. Hãy bật “Vị trí” (GPS) trong cài đặt rồi thử lại.',
      'en': 'Device location is off. Turn on “Location” (GPS) in settings, then try again.'
    },
    'geoHelpForever': {
      'vi': 'HLSG đã bị chặn quyền vị trí. Mở cài đặt ứng dụng → Quyền → Vị trí → “Cho phép khi dùng ứng dụng”.',
      'en': 'Location is blocked for HLSG. Open app settings → Permissions → Location → “Allow while using the app”.'
    },
    'geoHelpDeniedApp': {
      'vi': 'HLSG cần quyền vị trí để chỉ đường từ chỗ bạn và báo cáo đúng nơi. Bấm “Thử lại” rồi chọn “Cho phép”.',
      'en': 'HLSG needs location to route from where you are and to place reports. Tap “Try again”, then “Allow”.'
    },
    'geoHelpSignal': {'vi': 'Chưa bắt được GPS. Ra gần cửa sổ hoặc ngoài trời rồi thử lại.', 'en': 'No GPS fix yet. Move near a window or outdoors and try again.'},
    'geoOpenSettings': {'vi': 'Mở cài đặt', 'en': 'Open settings'},
    'geoTryAgain': {'vi': 'Thử lại', 'en': 'Try again'},
    'maintenance': {'vi': 'Bảo trì', 'en': 'Maintenance'},
    'maintenanceTitle': {'vi': 'HLSG đang bảo trì', 'en': 'HLSG is under maintenance'},
    'eolTitle': {'vi': 'HLSG tạm dừng hoạt động', 'en': 'HLSG has paused its service'},
    'eolDefault': {
      'vi': 'Bản đồ và ứng dụng HLSG hiện đã tạm dừng hoạt động. Cảm ơn bạn đã đồng hành cùng chúng tôi.',
      'en': 'The HLSG map and apps are paused for now. Thank you for travelling with us.',
    },
    'maintenanceDefault': {
      'vi': 'Chúng tôi đang nâng cấp hệ thống để bản đồ chạy nhanh và chính xác hơn. Vui lòng quay lại sau ít phút.',
      'en': 'We are upgrading the system to make the map faster and more accurate. Please check back in a few minutes.'
    },
    'maintenanceUntil': {'vi': 'Dự kiến hoạt động lại: {time}', 'en': 'Expected back: {time}'},
    'maintenanceAuto': {'vi': 'Ứng dụng sẽ tự mở lại bản đồ khi bảo trì xong.', 'en': 'The map comes back by itself when maintenance ends.'},
    'maintenanceRetry': {'vi': 'Kiểm tra lại', 'en': 'Check again'},
    'maintenanceHint': {
      'vi': 'Khi bật: website và app hiện màn hình bảo trì, API công khai tạm dừng. Khu vực kiểm duyệt vẫn dùng được.',
      'en': 'When on: the website and apps show the maintenance screen and the public API pauses. The moderator area keeps working.'
    },
    'maintenanceStateOn': {'vi': 'Đang bảo trì', 'en': 'Under maintenance'},
    'maintenanceStateOff': {'vi': 'Đang hoạt động bình thường', 'en': 'Running normally'},
    'maintenanceMessage': {'vi': 'Thông báo cho người dùng (tuỳ chọn)', 'en': 'Message for users (optional)'},
    'maintenanceEnd': {'vi': 'Dự kiến xong lúc (tuỳ chọn)', 'en': 'Expected end (optional)'},
    'perm_site_maintenance': {'vi': 'Bật / tắt bảo trì và tạm dừng hoạt động', 'en': 'Maintenance and stopping the service'},
    'roadUnnamed': {'vi': 'Đoạn đường', 'en': 'Road'},
    'roadMeasured': {'vi': 'đo trực tiếp', 'en': 'measured now'},
    'roadUsual': {'vi': 'thường lệ giờ này', 'en': 'usual at this hour'},
    'roadPeaks': {'vi': 'Thường kẹt nhất', 'en': 'Usually busiest'},
    'roadToday': {'vi': 'Trong ngày', 'en': 'Through the day'},
    'roadByDay': {'vi': 'Theo thứ trong tuần', 'en': 'By weekday'},
    'roadWeek': {'vi': 'TB 7 ngày', 'en': '7-day avg'},
    'roadMonth': {'vi': 'TB 30 ngày', 'en': '30-day avg'},
    'roadLearned': {'vi': 'Học từ GPS ẩn danh của người dùng HLSG trên đoạn đường này.', 'en': 'Learned from anonymous HLSG GPS on this road.'},
    'roadModel': {
      'vi': 'Chưa đủ dữ liệu đo cho đoạn này: dùng mô hình giờ cao điểm TP.HCM theo loại đường (sẽ tự chính xác dần).',
      'en': 'Not enough measurements here yet: Ho Chi Minh City rush-hour model for this road type (improves on its own).'
    },
    'camerasOnRoute': {'vi': 'camera trên tuyến', 'en': 'camera(s) on the route'},
    'camSpeed': {'vi': 'Camera tốc độ', 'en': 'Speed camera'},
    'camRedLight': {'vi': 'Camera đèn đỏ', 'en': 'Red-light camera'},
    'camTraffic': {'vi': 'Camera giao thông', 'en': 'Traffic camera'},
    'camAhead': {'vi': '{kind} phía trước {d}', 'en': '{kind} in {d}'},
    'camLimit': {'vi': 'giới hạn {n} km/h', 'en': 'limit {n} km/h'},
    'camFrameEvery': {'vi': 'Hình mới mỗi 30 giây', 'en': 'New frame every 30 s'},
    'camOffline': {'vi': 'Camera tạm mất tín hiệu', 'en': 'Camera offline for now'},
    'camNoLive': {'vi': 'Camera này chưa có hình trực tiếp.', 'en': 'No live image for this camera yet.'},
    'camAiTitle': {'vi': 'AI đọc hình camera', 'en': 'AI reading of the camera'},
    'camStandstill': {'vi': 'Đứng yên', 'en': 'Standstill'},
    'camVehicles': {'vi': 'xe', 'en': 'vehicles'},
    'camAgo': {'vi': '{n} phút trước', 'en': '{n} min ago'},
    'camRoads': {'vi': 'Các đường dẫn tới / đi ra', 'en': 'Roads it leads to'},
    'camHere': {'vi': 'tại camera', 'en': 'at the camera'},
    'deleteMyData': {'vi': 'Xoá dữ liệu của tôi', 'en': 'Delete my data'},
    'deleteMyDataAsk': {
      'vi': 'Xoá vĩnh viễn mọi báo cáo, ảnh, góp ý và xác nhận bạn đã gửi khỏi máy chủ? Không thể hoàn tác.',
      'en': 'Permanently delete every report, photo, feedback and confirmation you sent from the server? This cannot be undone.'
    },
    'deleteMyDataDone': {'vi': 'Đã xoá dữ liệu của bạn', 'en': 'Your data was deleted'},
    'delete': {'vi': 'Xoá', 'en': 'Delete'},
    'aiDecision_approve': {'vi': 'Duyệt', 'en': 'Approve'},
    'aiDecision_reject': {'vi': 'Từ chối', 'en': 'Reject'},
    'aiDecision_uncertain': {'vi': 'Chưa chắc', 'en': 'Uncertain'},
    'privacyPolicy': {'vi': 'Chính sách quyền riêng tư', 'en': 'Privacy policy'},
    'camOfficial': {'vi': 'Xem camera trực tiếp của Sở GTVT TP.HCM', 'en': 'Live cameras of the HCMC Department of Transport'},
    'transitTitle': {'vi': 'Giao thông công cộng', 'en': 'Public transport'},
    'transitMetro': {'vi': 'Metro', 'en': 'Metro'},
    'transitMetroHint': {'vi': 'Tuyến metro và nhà ga', 'en': 'Metro lines and stations'},
    'transitBus': {'vi': 'Xe buýt', 'en': 'Buses'},
    'transitBusHint': {'vi': 'Tuyến xe buýt và trạm (phóng to để thấy trạm); chạm để xem', 'en': 'Bus routes and stops (zoom in for stops); tap to see'},
    'transitStop': {'vi': 'Trạm xe buýt · các tuyến dừng', 'en': 'Bus stop · routes calling'},
    'transitStation': {'vi': 'Ga metro · các tuyến', 'en': 'Metro station · lines'},
    'transitLine': {'vi': 'Tuyến', 'en': 'Line'},
    'cityCamLayer': {'vi': 'Camera giao thông', 'en': 'Traffic cameras'},
    'cityCamLayerHint': {'vi': 'Chạm một camera để xem hình ngay trên bản đồ', 'en': 'Tap a camera to see the picture right on the map'},
    'cityCamWait': {'vi': 'Đang tải hình từ thành phố…', 'en': 'Loading the picture from the city…'},
    'cityCamFail': {'vi': 'Trang của thành phố chưa mở được ở đây. Thử "Mở riêng".', 'en': "The city's page did not open here. Try \"Open separately\"."},
    'cityCamOpen': {'vi': 'Mở riêng', 'en': 'Open separately'},
    'cityCamNote': {
      'vi': 'Hình từ Cổng thông tin giao thông TP.HCM, không qua HLSG; có lúc camera không có hình.',
      'en': 'Picture from the HCMC traffic information portal, not through HLSG; a camera is sometimes without a picture.'
    },
    'signsLayer': {'vi': 'Biển báo tốc độ', 'en': 'Speed-limit signs'},
    'signsLayerHint': {'vi': 'Hiện khi phóng to tới mức đường phố', 'en': 'Shown at street zoom'},
    'signLimit': {'vi': 'Tốc độ tối đa {n} km/h', 'en': 'Speed limit {n} km/h'},
    'signSource': {'vi': 'Theo dữ liệu OpenStreetMap, có thể khác biển thực tế', 'en': 'From OpenStreetMap data, may differ from the real sign'},
    'perm_places_manage': {'vi': 'Thêm địa điểm tìm kiếm', 'en': 'Manage search places'},
    'save': {'vi': 'Lưu', 'en': 'Save'},
    'geoDenied': {'vi': 'Không lấy được vị trí. Hãy cấp quyền vị trí.', 'en': 'Location unavailable. Please allow location access.'},
    'error': {'vi': 'Có lỗi xảy ra, thử lại nhé.', 'en': 'Something went wrong, please try again.'},
    'gpsHere': {'vi': 'GPS', 'en': 'GPS'},
    'addGpsShort': {'vi': 'Thêm vị trí GPS', 'en': 'Add my GPS spot'},
    'gpsHint': {'vi': 'Báo cáo đúng chỗ bạn đang đứng (theo GPS). Chạm bản đồ để chọn chỗ khác.', 'en': 'Reports exactly where you are (GPS). Tap the map to pick another spot.'},
    'waitingGps': {'vi': 'Đang lấy vị trí GPS…', 'en': 'Getting your GPS position…'},
    'addGpsPoint': {'vi': 'Thêm vị trí GPS hiện tại vào đoạn đường', 'en': 'Add my current GPS position to the stretch'},
    'drawMapGps': {'vi': 'Chạm bản đồ để vẽ đoạn đường, hoặc bấm “Thêm vị trí GPS” (đầu đoạn, đi tới cuối đoạn rồi bấm lại).', 'en': 'Tap the map to draw the stretch, or press “Add my GPS spot” (at the start, then again at the end).'},
    'networkError': {'vi': 'Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.', 'en': 'Can\'t reach the server. Check your connection and try again.'},
    'noRoute': {'vi': 'Không tìm được đường đi giữa hai điểm này.', 'en': 'No route found between these points.'},
    'pending': {'vi': 'Đang xác minh', 'en': 'Verifying'},
    'needs_review': {'vi': 'Chờ duyệt', 'en': 'Awaiting review'},
    'active': {'vi': 'Đang hiệu lực', 'en': 'Active'},
    'rejected': {'vi': 'Bị từ chối', 'en': 'Rejected'},
    'expired': {'vi': 'Hết hiệu lực', 'en': 'Expired'},
    'communityQueue': {'vi': 'Chờ xác nhận', 'en': 'Pending'},
    'editorIntro': {
      'vi': 'Đề xuất sửa bản đồ hoặc báo cáo công trình. AI và kiểm duyệt viên xác minh trước khi hiển thị.',
      'en': 'Suggest map fixes or report works. AI and moderators verify before anything goes live.'
    },
    'modLogin': {'vi': 'Đăng nhập kiểm duyệt', 'en': 'Moderator sign-in'},
    'performanceMode': {'vi': 'Chế độ hiệu năng', 'en': 'Performance mode'},
    'performanceModeHint': {
      'vi': 'Cho máy cấu hình yếu: bản đồ nhẹ hơn, màu giao thông tạm ẩn cả khi kéo, đường vẽ đơn giản hơn – mượt và đỡ hao pin.',
      'en': 'For low-end phones: a lighter map, traffic colours step aside while you drag too, simpler lines – smoother, easier on the battery.'
    },
    'username': {'vi': 'Tên đăng nhập', 'en': 'Username'},
    'password': {'vi': 'Mật khẩu', 'en': 'Password'},
    'continue': {'vi': 'Tiếp tục', 'en': 'Continue'},
    'otpCode': {'vi': 'Mã xác thực 6 số', 'en': '6-digit verification code'},
    'enrollIntro': {
      'vi':
          'Bật xác thực 2 bước: quét mã QR bằng Google Authenticator / Microsoft Authenticator (hoặc nhập khoá bên dưới), rồi nhập mã 6 số.',
      'en':
          'Turn on 2-step verification: scan the QR with Google / Microsoft Authenticator (or type the key below), then enter the 6-digit code.'
    },
    'changePassword': {'vi': 'Đổi mật khẩu', 'en': 'Change password'},
    'mustChangePassword': {'vi': 'Hãy đổi mật khẩu tạm trước khi tiếp tục.', 'en': 'Change the temporary password before continuing.'},
    'currentPassword': {'vi': 'Mật khẩu hiện tại', 'en': 'Current password'},
    'newPassword': {'vi': 'Mật khẩu mới', 'en': 'New password'},
    'passwordRules': {
      'vi': 'Tối thiểu 8 ký tự, có ít nhất 2 loại: chữ, số hoặc ký tự đặc biệt.',
      'en': 'At least 8 characters mixing 2 of: letters, digits, symbols.'
    },
    'signIn': {'vi': 'Vào bảng điều khiển', 'en': 'Open dashboard'},
    'signOut': {'vi': 'Thoát', 'en': 'Sign out'},
    'roleOwner': {'vi': 'Owner', 'en': 'Owner'},
    'roleModerator': {'vi': 'Moderator', 'en': 'Moderator'},
    'noPermissions': {
      'vi': 'Owner chưa cấp quyền nào cho tài khoản này. Liên hệ owner để được cấp quyền.',
      'en': 'The owner has not granted this account any permissions yet.'
    },
    'avatarOnWeb': {'vi': 'Đổi ảnh đại diện trong trang /mod trên web.', 'en': 'Change your avatar on the /mod web page.'},
    'queue': {'vi': 'Hàng chờ', 'en': 'Queue'},
    'liveOps': {'vi': 'Giám sát', 'en': 'Live ops'},
    'devices': {'vi': 'Thiết bị', 'en': 'Devices'},
    'approve': {'vi': 'Duyệt', 'en': 'Approve'},
    'reject': {'vi': 'Từ chối', 'en': 'Reject'},
    'reanalyze': {'vi': 'AI phân tích lại', 'en': 'Re-run AI'},
    'aiVerdict': {'vi': 'Đánh giá của AI', 'en': 'AI verdict'},
    'flags': {'vi': 'Cờ cảnh báo', 'en': 'Flags'},
    'reporter': {'vi': 'Người gửi', 'en': 'Reporter'},
    'trust': {'vi': 'Độ tin cậy', 'en': 'Trust'},
    'ban': {'vi': 'Khoá', 'en': 'Ban'},
    'unban': {'vi': 'Mở khoá', 'en': 'Unban'},
    'note': {'vi': 'Ghi chú', 'en': 'Note'},
    'emptyQueue': {'vi': 'Hàng chờ trống!', 'en': 'Queue is empty!'},
    'resolve': {'vi': 'Đã xử lý', 'en': 'Resolve'},
    'dismiss': {'vi': 'Bỏ qua', 'en': 'Dismiss'},
    'reply': {'vi': 'Phản hồi', 'en': 'Reply'},
    'statActive': {'vi': 'Đang hiệu lực', 'en': 'Active'},
    'statReview': {'vi': 'Chờ duyệt', 'en': 'To review'},
    'statOnline': {'vi': 'Trực tuyến', 'en': 'Online'},
    'statNav': {'vi': 'Đang dẫn đường', 'en': 'Navigating'},
    'updateRequired': {'vi': 'Có phiên bản mới, vui lòng cập nhật ứng dụng.', 'en': 'A new version is available, please update the app.'},
    'aiQuality': {'vi': 'Chất lượng AI', 'en': 'AI quality'},
    'aiQualityIntro': {
      'vi': 'AI học từ quyết định của moderator. Loại báo cáo nào AI hay sai sẽ tự nâng ngưỡng hoặc tắt tự duyệt.',
      'en': 'The AI learns from moderator decisions. Types where it errs get stricter thresholds or lose auto-decisions.'
    },
    'samples': {'vi': 'Mẫu', 'en': 'Samples'},
    'approvePrecision': {'vi': 'Đúng khi duyệt', 'en': 'Approval precision'},
    'rejectPrecision': {'vi': 'Đúng khi từ chối', 'en': 'Rejection precision'},
    'autoOff': {'vi': 'Tắt – cần người', 'en': 'Off – human only'},
    'aiVerifier': {'vi': 'AI kiểm tra lần 2', 'en': 'Second AI check'},
    'agrees': {'vi': 'đồng ý', 'en': 'agrees'},
    'disagrees': {'vi': 'phản đối', 'en': 'disagrees'},
    'myContrib': {'vi': 'Đóng góp của tôi', 'en': 'My contributions'},
    'aiOff': {'vi': 'AI duyệt đang tắt – báo cáo chờ moderator.', 'en': 'AI review is off – reports wait for moderators.'},
  };
}

String fmtDistance(double m, String lang) {
  if (m < 950) return '${(m / 10).round() * 10 < 10 ? 10 : (m / 10).round() * 10} m';
  final km = m / 1000;
  final s = km < 10 ? km.toStringAsFixed(1) : km.round().toString();
  return '${lang == 'vi' ? s.replaceAll('.', ',') : s} km';
}

String fmtDuration(double sec, String lang) {
  final min = (sec / 60).round().clamp(1, 100000);
  if (min < 60) return '$min ${lang == 'vi' ? 'phút' : 'min'}';
  final h = min ~/ 60;
  final mm = min % 60;
  return lang == 'vi' ? '$h giờ${mm > 0 ? ' $mm phút' : ''}' : '$h h${mm > 0 ? ' $mm min' : ''}';
}

String fmtAgo(int ts, String lang) {
  final s = (DateTime.now().millisecondsSinceEpoch - ts) / 1000;
  if (s < 45) return lang == 'vi' ? 'vừa xong' : 'just now';
  if (s < 3600) return lang == 'vi' ? '${(s / 60).round()} phút trước' : '${(s / 60).round()} min ago';
  if (s < 86400) return lang == 'vi' ? '${(s / 3600).round()} giờ trước' : '${(s / 3600).round()} h ago';
  return lang == 'vi' ? '${(s / 86400).round()} ngày trước' : '${(s / 86400).round()} d ago';
}

String fmtClock(DateTime t) => '${t.hour.toString().padLeft(2, '0')}:${t.minute.toString().padLeft(2, '0')}';
