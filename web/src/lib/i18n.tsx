import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

export type Lang = 'vi' | 'en';

const dict = {
  appTagline: { vi: 'Giao thông thời gian thực', en: 'Live traffic' },
  liveMap: { vi: 'Bản đồ', en: 'Live map' },
  editor: { vi: 'Đóng góp', en: 'Contribute' },
  moderator: { vi: 'Kiểm duyệt', en: 'Moderation' },
  searchPlaceholder: { vi: 'Tìm địa điểm, đường…', en: 'Search places, streets…' },
  from: { vi: 'Điểm đi', en: 'From' },
  to: { vi: 'Điểm đến', en: 'To' },
  myLocation: { vi: 'Vị trí của tôi', en: 'My location' },
  directions: { vi: 'Chỉ đường', en: 'Directions' },
  findRoute: { vi: 'Tìm đường', en: 'Get route' },
  startNav: { vi: 'Bắt đầu', en: 'Start' },
  stopNav: { vi: 'Kết thúc', en: 'End' },
  swap: { vi: 'Đổi chiều', en: 'Swap' },
  profile_motorbike: { vi: 'Xe máy', en: 'Motorbike' },
  profile_car: { vi: 'Ô tô', en: 'Car' },
  profile_bicycle: { vi: 'Xe đạp', en: 'Bicycle' },
  profile_foot: { vi: 'Đi bộ', en: 'Walk' },
  recommended: { vi: 'Đề xuất', en: 'Suggested' },
  recommendedWhy: {
    vi: 'Đề xuất để chia tải: nhiều người đang đi tuyến nhanh nhất.',
    en: 'Suggested to spread traffic: many drivers are on the fastest route.',
  },
  othersOnRoute: { vi: 'người dùng TrackerRT đang đi tuyến này', en: 'TrackerRT drivers on this route' },
  hazardsOnRoute: { vi: 'cảnh báo trên tuyến', en: 'alerts on route' },
  passesClosure: { vi: 'Đi qua đoạn đang bị chặn', en: 'Passes a closed road' },
  min: { vi: 'phút', en: 'min' },
  km: { vi: 'km', en: 'km' },
  m: { vi: 'm', en: 'm' },
  arriveAt: { vi: 'Đến lúc', en: 'Arrive' },
  thenStep: { vi: 'Sau đó', en: 'Then' },
  offRoute: { vi: 'Bạn đã đi lệch tuyến – đang tính lại…', en: 'Off route – recalculating…' },
  rerouteHazard: { vi: 'Có cảnh báo mới trên tuyến, đang tìm đường khác…', en: 'New alert ahead, finding a better route…' },
  arrived: { vi: 'Bạn đã đến nơi', en: 'You have arrived' },
  voiceOn: { vi: 'Bật giọng nói', en: 'Voice on' },
  voiceOff: { vi: 'Tắt giọng nói', en: 'Voice off' },
  report: { vi: 'Báo cáo', en: 'Report' },
  reportTitle: { vi: 'Báo cáo trên đường', en: 'Report on the road' },
  reportType: { vi: 'Loại sự việc', en: 'What is happening' },
  title: { vi: 'Tiêu đề', en: 'Title' },
  description: { vi: 'Mô tả', en: 'Description' },
  descriptionHint: { vi: 'Ví dụ: rào chắn chiếm 2 làn, chỉ còn 1 làn xe máy', en: 'e.g. barriers take two lanes, one bike lane left' },
  severity: { vi: 'Mức độ', en: 'Severity' },
  sev_low: { vi: 'Nhẹ', en: 'Low' },
  sev_medium: { vi: 'Vừa', en: 'Medium' },
  sev_high: { vi: 'Nặng', en: 'High' },
  photos: { vi: 'Ảnh hiện trường', en: 'Photos' },
  photosRequired: { vi: 'Bắt buộc có ảnh để AI xác minh', en: 'A photo is required for AI verification' },
  addPhoto: { vi: 'Thêm ảnh', en: 'Add photo' },
  location: { vi: 'Vị trí', en: 'Location' },
  pickOnMap: { vi: 'Chạm vào bản đồ để chọn vị trí', en: 'Tap the map to set the location' },
  drawOnMap: { vi: 'Chạm liên tiếp để vẽ đoạn đường bị ảnh hưởng', en: 'Tap repeatedly to draw the affected stretch' },
  clearLine: { vi: 'Xoá nét vẽ', en: 'Clear drawing' },
  undo: { vi: 'Hoàn tác', en: 'Undo' },
  submit: { vi: 'Gửi', en: 'Submit' },
  sending: { vi: 'Đang gửi…', en: 'Sending…' },
  cancel: { vi: 'Huỷ', en: 'Cancel' },
  close: { vi: 'Đóng', en: 'Close' },
  submitted: { vi: 'Đã gửi! AI đang xác minh, kết quả sẽ hiện ngay khi có.', en: 'Sent! AI is verifying it; you will see the result shortly.' },
  merged: { vi: 'Đã có báo cáo tương tự gần đó – đã tính là xác nhận của bạn.', en: 'A similar report exists nearby – counted as your confirmation.' },
  stillThere: { vi: 'Vẫn còn', en: 'Still there' },
  notThere: { vi: 'Không còn', en: 'Not there' },
  thanksVote: { vi: 'Cảm ơn bạn đã xác nhận!', en: 'Thanks for confirming!' },
  verifiedBy_ai: { vi: 'AI xác minh', en: 'AI verified' },
  verifiedBy_mod: { vi: 'Moderator duyệt', en: 'Moderator approved' },
  verifiedBy_community: { vi: 'Cộng đồng xác nhận', en: 'Community confirmed' },
  status_pending: { vi: 'Đang xác minh', en: 'Verifying' },
  status_needs_review: { vi: 'Chờ duyệt', en: 'Awaiting review' },
  status_active: { vi: 'Đang hiệu lực', en: 'Active' },
  status_rejected: { vi: 'Bị từ chối', en: 'Rejected' },
  status_expired: { vi: 'Hết hiệu lực', en: 'Expired' },
  ago: { vi: 'trước', en: 'ago' },
  justNow: { vi: 'vừa xong', en: 'just now' },
  layers: { vi: 'Lớp bản đồ', en: 'Map layers' },
  trafficLayer: { vi: 'Mật độ giao thông', en: 'Traffic density' },
  reportsLayer: { vi: 'Cảnh báo', en: 'Alerts' },
  live: { vi: 'Trực tiếp', en: 'Live' },
  reconnecting: { vi: 'Đang kết nối lại…', en: 'Reconnecting…' },
  online: { vi: 'đang trực tuyến', en: 'online' },
  nearbyAlerts: { vi: 'Cảnh báo quanh đây', en: 'Nearby alerts' },
  noAlerts: { vi: 'Không có cảnh báo nào trong khu vực.', en: 'No alerts in this area.' },
  feedback: { vi: 'Góp ý', en: 'Feedback' },
  feedbackTitle: { vi: 'Gửi góp ý / phản ánh', en: 'Send feedback' },
  fb_bug: { vi: 'Lỗi ứng dụng', en: 'App bug' },
  fb_feature: { vi: 'Đề xuất tính năng', en: 'Feature request' },
  fb_complaint: { vi: 'Phản ánh', en: 'Complaint' },
  fb_map_issue: { vi: 'Bản đồ sai', en: 'Map issue' },
  fb_other: { vi: 'Khác', en: 'Other' },
  contactOptional: { vi: 'Liên hệ (không bắt buộc)', en: 'Contact (optional)' },
  message: { vi: 'Nội dung', en: 'Message' },
  feedbackSent: { vi: 'Đã nhận góp ý, cảm ơn bạn!', en: 'Feedback received, thank you!' },
  myContrib: { vi: 'Đóng góp của tôi', en: 'My contributions' },
  trust: { vi: 'Độ tin cậy', en: 'Trust' },
  editorIntro: {
    vi: 'Đề xuất sửa bản đồ hoặc báo cáo công trình. Không cần đăng nhập – AI và moderator sẽ xác minh trước khi hiển thị.',
    en: 'Suggest map fixes or report works. No sign-in needed – AI and moderators verify before anything goes live.',
  },
  communityQueue: { vi: 'Đang chờ cộng đồng xác nhận', en: 'Waiting for community confirmation' },
  locate: { vi: 'Định vị', en: 'Locate me' },
  geoDenied: { vi: 'Không lấy được vị trí. Hãy cho phép quyền vị trí.', en: 'Could not get your location. Please allow location access.' },
  errorGeneric: { vi: 'Có lỗi xảy ra, thử lại nhé.', en: 'Something went wrong, please try again.' },
  modLogin: { vi: 'Đăng nhập kiểm duyệt', en: 'Moderator sign-in' },
  modToken: { vi: 'Mod token', en: 'Moderator token' },
  modTokenHint: { vi: 'Token do quản trị cấp (biến MOD_TOKENS trên server).', en: 'Issued by the admin (MOD_TOKENS on the server).' },
  signIn: { vi: 'Vào bảng điều khiển', en: 'Open dashboard' },
  signOut: { vi: 'Thoát', en: 'Sign out' },
  queue: { vi: 'Hàng chờ duyệt', en: 'Review queue' },
  liveOps: { vi: 'Giám sát trực tiếp', en: 'Live ops' },
  allReports: { vi: 'Tất cả báo cáo', en: 'All reports' },
  devices: { vi: 'Thiết bị', en: 'Devices' },
  audit: { vi: 'Nhật ký', en: 'Audit log' },
  publish: { vi: 'Đăng thông báo', en: 'Publish notice' },
  approve: { vi: 'Duyệt', en: 'Approve' },
  reject: { vi: 'Từ chối', en: 'Reject' },
  reanalyze: { vi: 'AI phân tích lại', en: 'Re-run AI' },
  delete: { vi: 'Xoá', en: 'Delete' },
  note: { vi: 'Ghi chú', en: 'Note' },
  aiVerdict: { vi: 'Đánh giá của AI', en: 'AI verdict' },
  confidence: { vi: 'Độ tin cậy', en: 'Confidence' },
  flags: { vi: 'Cờ cảnh báo', en: 'Flags' },
  reporter: { vi: 'Người gửi', en: 'Reporter' },
  ban: { vi: 'Khoá', en: 'Ban' },
  unban: { vi: 'Mở khoá', en: 'Unban' },
  emptyQueue: { vi: 'Hàng chờ trống. Mọi thứ đã được xử lý!', en: 'Queue is empty. All caught up!' },
  stats_active: { vi: 'Cảnh báo đang hiệu lực', en: 'Active alerts' },
  stats_review: { vi: 'Chờ duyệt', en: 'Awaiting review' },
  stats_online: { vi: 'Đang trực tuyến', en: 'Online now' },
  stats_nav: { vi: 'Đang dẫn đường', en: 'Navigating' },
  stats_24h: { vi: 'Báo cáo 24h', en: 'Reports (24h)' },
  stats_ai24h: { vi: 'AI tự duyệt 24h', en: 'AI auto-approved (24h)' },
  stats_feedback: { vi: 'Góp ý mở', en: 'Open feedback' },
  resolve: { vi: 'Đã xử lý', en: 'Resolve' },
  inProgress: { vi: 'Đang xử lý', en: 'In progress' },
  dismiss: { vi: 'Bỏ qua', en: 'Dismiss' },
  reply: { vi: 'Phản hồi', en: 'Reply' },
  expiresIn: { vi: 'Hiệu lực (giờ, để trống = mặc định)', en: 'Valid for (hours, blank = default)' },
  noExpiry: { vi: 'Không hết hạn', en: 'No expiry' },
  published: { vi: 'Đã đăng thông báo', en: 'Notice published' },
  aiOff: { vi: 'AI duyệt đang tắt – mọi báo cáo cần moderator.', en: 'AI review is off – every report needs a moderator.' },
  typeFilter: { vi: 'Lọc loại', en: 'Filter type' },
  all: { vi: 'Tất cả', en: 'All' },
  mapProvider: { vi: 'Nguồn bản đồ', en: 'Map source' },
  theme: { vi: 'Giao diện', en: 'Theme' },
  language: { vi: 'Ngôn ngữ', en: 'Language' },
  routeFailed: { vi: 'Không tìm được đường', en: 'Could not find a route' },
  computing: { vi: 'Đang tính đường…', en: 'Calculating…' },
  routeComputed: { vi: 'Tính trong', en: 'Computed in' },
  setAsFrom: { vi: 'Đi từ đây', en: 'Directions from here' },
  setAsTo: { vi: 'Đi đến đây', en: 'Directions to here' },
  reportHere: { vi: 'Báo cáo tại đây', en: 'Report here' },
  settings: { vi: 'Cài đặt', en: 'Settings' },
  aiQuality: { vi: 'Chất lượng AI', en: 'AI quality' },
  aiQualityIntro: {
    vi: 'AI học từ quyết định của moderator: độ chính xác đo theo từng loại báo cáo; loại nào AI hay sai sẽ tự nâng ngưỡng hoặc tắt tự duyệt.',
    en: 'The AI learns from moderator decisions: precision is measured per report type; types where it errs get stricter thresholds or lose auto-decisions.',
  },
  samples: { vi: 'Mẫu', en: 'Samples' },
  approvePrecision: { vi: 'Đúng khi AI duyệt', en: 'Approval precision' },
  rejectPrecision: { vi: 'Đúng khi AI từ chối', en: 'Rejection precision' },
  deferred: { vi: 'Chuyển người', en: 'Deferred' },
  autoMode: { vi: 'Tự động', en: 'Automation' },
  autoOff: { vi: 'Tắt – cần người', en: 'Off – human only' },
  aiVerifier: { vi: 'AI kiểm tra lần 2', en: 'Second AI check' },
  agrees: { vi: 'đồng ý', en: 'agrees' },
  disagrees: { vi: 'phản đối', en: 'disagrees' },
  glassLevel: { vi: 'Độ trong của kính', en: 'Glass transparency' },
  glassClear: { vi: 'Trong suốt', en: 'Clear' },
  glassFrosted: { vi: 'Mờ đục', en: 'Frosted' },
  themeSystem: { vi: 'Theo hệ thống', en: 'System' },
  themeLight: { vi: 'Sáng', en: 'Light' },
  themeDark: { vi: 'Tối', en: 'Dark' },
  preview: { vi: 'Xem trước', en: 'Preview' },
  updateAvailable: { vi: 'Đã có phiên bản mới – tải lại để cập nhật', en: 'A new version is available – reload to update' },
  reload: { vi: 'Tải lại', en: 'Reload' },
  dataFresh: { vi: 'Dữ liệu bản đồ cập nhật theo thời gian thực', en: 'Map data updates in real time' },
} as const;

export type DictKey = keyof typeof dict;

interface I18nCtx {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (k: DictKey) => string;
}

const Ctx = createContext<I18nCtx | null>(null);

function initialLang(): Lang {
  try {
    const saved = localStorage.getItem('trt.lang');
    if (saved === 'vi' || saved === 'en') return saved;
  } catch {
    /* storage unavailable */
  }
  return navigator.language?.toLowerCase().startsWith('vi') ? 'vi' : navigator.language ? 'en' : 'vi';
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(initialLang);
  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    document.documentElement.lang = l;
    try {
      localStorage.setItem('trt.lang', l);
    } catch {
      /* ignore */
    }
  }, []);
  const value = useMemo<I18nCtx>(() => ({ lang, setLang, t: (k) => dict[k][lang] }), [lang, setLang]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useI18n() {
  const v = useContext(Ctx);
  if (!v) throw new Error('I18nProvider missing');
  return v;
}

export function currentLang(): Lang {
  try {
    const saved = localStorage.getItem('trt.lang');
    if (saved === 'en' || saved === 'vi') return saved;
  } catch {
    /* ignore */
  }
  return navigator.language?.toLowerCase().startsWith('vi') ? 'vi' : 'en';
}
