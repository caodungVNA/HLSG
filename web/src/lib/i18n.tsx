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
  setupCode: { vi: 'Mã thiết lập', en: 'Setup code' },
  setupCodeHint: { vi: 'Mã dùng 1 lần, in trong log server khi khởi động lần đầu (hết hạn sau 60 phút).', en: 'One-time code printed in the server log on first start (expires in 60 minutes).' },
  username: { vi: 'Tên đăng nhập', en: 'Username' },
  password: { vi: 'Mật khẩu', en: 'Password' },
  passwordRules: { vi: 'Tối thiểu 12 ký tự, gồm ít nhất 3 loại: chữ thường, chữ hoa, số, ký tự đặc biệt.', en: 'At least 12 characters with 3 of: lowercase, uppercase, digits, symbols.' },
  continue: { vi: 'Tiếp tục', en: 'Continue' },
  enrollIntro: { vi: 'Bật xác thực 2 bước: quét mã QR bằng Google Authenticator, Microsoft Authenticator hoặc ứng dụng tương tự, rồi nhập mã 6 số.', en: 'Turn on 2-step verification: scan the QR code with Google Authenticator, Microsoft Authenticator or similar, then enter the 6-digit code.' },
  enrollManual: { vi: 'Không quét được? Nhập khoá thủ công', en: "Can't scan? Enter the key manually" },
  otpCode: { vi: 'Mã xác thực 6 số', en: '6-digit verification code' },
  passwordMismatch: { vi: 'Mật khẩu nhập lại không khớp.', en: 'Passwords do not match.' },
  passwordChanged: { vi: 'Đã đổi mật khẩu. Các phiên khác đã bị đăng xuất.', en: 'Password changed. Other sessions were signed out.' },
  currentPassword: { vi: 'Mật khẩu hiện tại', en: 'Current password' },
  newPassword: { vi: 'Mật khẩu mới', en: 'New password' },
  repeatPassword: { vi: 'Nhập lại mật khẩu mới', en: 'Repeat new password' },
  changePassword: { vi: 'Đổi mật khẩu', en: 'Change password' },
  mustChangePassword: { vi: 'Tài khoản mới hoặc vừa được đặt lại: hãy đổi mật khẩu tạm trước khi tiếp tục.', en: 'New or reset account: change the temporary password before continuing.' },
  sessions: { vi: 'Phiên đăng nhập', en: 'Sessions' },
  logoutAllHint: { vi: 'Đăng xuất khỏi mọi thiết bị đang đăng nhập tài khoản này.', en: 'Sign this account out on every device.' },
  logoutAll: { vi: 'Đăng xuất mọi nơi', en: 'Sign out everywhere' },
  security: { vi: 'Bảo mật tài khoản', en: 'Account security' },
  accounts: { vi: 'Tài khoản moderator', en: 'Moderator accounts' },
  newAccount: { vi: 'Tạo tài khoản', en: 'New account' },
  displayName: { vi: 'Tên hiển thị', en: 'Display name' },
  tempPassword: { vi: 'Mật khẩu tạm', en: 'Temporary password' },
  tempPasswordHint: { vi: 'Gửi mật khẩu tạm qua kênh riêng. Lần đầu đăng nhập, người dùng phải đổi mật khẩu và bật 2FA.', en: 'Share the temporary password privately. On first sign-in the user must change it and enrol 2FA.' },
  role: { vi: 'Vai trò', en: 'Role' },
  createAccount: { vi: 'Tạo tài khoản', en: 'Create account' },
  lastLogin: { vi: 'Đăng nhập gần nhất', en: 'Last sign-in' },
  locked: { vi: 'Đang khoá', en: 'Locked' },
  unlock: { vi: 'Mở khoá', en: 'Unlock' },
  reset2fa: { vi: 'Đặt lại 2FA', en: 'Reset 2FA' },
  enable: { vi: 'Kích hoạt', en: 'Enable' },
  disable: { vi: 'Vô hiệu hoá', en: 'Disable' },
  firstOwner: { vi: 'Tạo tài khoản owner', en: 'Create the owner account' },
  team: { vi: 'Nhóm kiểm duyệt', en: 'Team' },
  owner: { vi: 'Owner', en: 'Owner' },
  roleModerator: { vi: 'Moderator', en: 'Moderator' },
  aiModerator: { vi: 'AI kiểm duyệt', en: 'AI moderator' },
  aiModeratorHint: { vi: 'Tự duyệt khi bằng chứng đủ mạnh, còn lại chuyển cho người.', en: 'Approves on strong evidence only, hands the rest to people.' },
  teamSlots: { vi: '{n}/{max} moderator', en: '{n}/{max} moderators' },
  teamFull: { vi: 'Nhóm đã đủ moderator. Vô hiệu hoá bớt không giải phóng chỗ – hãy liên hệ quản trị máy chủ để tăng MAX_MODERATORS.', en: 'The team is full. Disabling a member does not free a slot – raise MAX_MODERATORS on the server.' },
  addModerator: { vi: 'Thêm moderator', en: 'Add moderator' },
  permissions: { vi: 'Quyền', en: 'Permissions' },
  permissionsHint: { vi: 'Owner luôn có mọi quyền. Thay đổi có hiệu lực ngay ở yêu cầu tiếp theo của moderator.', en: 'The owner always has every permission. Changes apply on the moderator’s next request.' },
  perm_reports_review: { vi: 'Duyệt báo cáo', en: 'Review reports' },
  perm_reports_publish: { vi: 'Đăng thông báo chính thức', en: 'Publish notices' },
  perm_reports_delete: { vi: 'Xoá báo cáo', en: 'Delete reports' },
  perm_feedback_manage: { vi: 'Xử lý phản ánh', en: 'Handle feedback' },
  perm_devices_manage: { vi: 'Khoá thiết bị', en: 'Ban devices' },
  perm_live_view: { vi: 'Giám sát trực tiếp', en: 'Live ops' },
  perm_ai_view: { vi: 'Chất lượng AI', en: 'AI quality' },
  perm_audit_view: { vi: 'Xem nhật ký', en: 'Audit log' },
  savePermissions: { vi: 'Lưu quyền', en: 'Save permissions' },
  saved: { vi: 'Đã lưu', en: 'Saved' },
  you: { vi: 'Bạn', en: 'You' },
  disabledAccount: { vi: 'Đã vô hiệu hoá', en: 'Disabled' },
  no2fa: { vi: 'Chưa bật 2FA', en: '2FA not set up' },
  resetPassword: { vi: 'Đặt mật khẩu tạm', en: 'Set temporary password' },
  newTempPassword: { vi: 'Mật khẩu tạm mới', en: 'New temporary password' },
  confirmDisable: { vi: 'Vô hiệu hoá {name}? Mọi phiên đăng nhập của người này sẽ bị đăng xuất.', en: 'Disable {name}? All of their sessions will be signed out.' },
  confirmReset2fa: { vi: 'Đặt lại 2FA cho {name}? Họ phải quét mã QR mới ở lần đăng nhập tới.', en: 'Reset 2FA for {name}? They will scan a new QR code at next sign-in.' },
  confirmClearAvatars: { vi: 'Xoá mọi ảnh đại diện của {name}?', en: 'Remove all avatars of {name}?' },
  clearAvatars: { vi: 'Xoá ảnh', en: 'Remove photos' },
  profile: { vi: 'Hồ sơ', en: 'Profile' },
  avatar: { vi: 'Ảnh đại diện', en: 'Avatar' },
  uploadAvatar: { vi: 'Chọn ảnh…', en: 'Choose photo…' },
  removeAvatar: { vi: 'Bỏ ảnh', en: 'Remove photo' },
  avatarHistory: { vi: 'Ảnh đã lưu', en: 'Saved photos' },
  avatarHistoryHint: { vi: 'Lưu tối đa {n} ảnh gần nhất để dùng lại.', en: 'The latest {n} photos are kept for reuse.' },
  useThis: { vi: 'Dùng ảnh này', en: 'Use this' },
  cropTitle: { vi: 'Căn chỉnh ảnh đại diện', en: 'Adjust your avatar' },
  cropHint: { vi: 'Kéo để di chuyển, cuộn chuột / chụm 2 ngón hoặc thanh trượt để phóng to.', en: 'Drag to move; scroll, pinch or use the slider to zoom.' },
  zoom: { vi: 'Thu phóng', en: 'Zoom' },
  rotate: { vi: 'Xoay', en: 'Rotate' },
  reset: { vi: 'Đặt lại', en: 'Reset' },
  save: { vi: 'Lưu', en: 'Save' },
  imageUnreadable: { vi: 'Không đọc được ảnh này. Dùng JPEG, PNG hoặc WebP.', en: 'Could not read this image. Use JPEG, PNG or WebP.' },
  storage: { vi: 'Dung lượng ảnh đại diện', en: 'Avatar storage' },
  storageUsed: { vi: 'Đã dùng {used} / {total}', en: '{used} of {total} used' },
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
  t: (k: DictKey, vars?: Record<string, string | number>) => string;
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
  const value = useMemo<I18nCtx>(
    () => ({
      lang,
      setLang,
      t: (k, vars) => {
        const s: string = dict[k][lang];
        return vars ? s.replace(/\{(\w+)\}/g, (m, name: string) => (name in vars ? String(vars[name]) : m)) : s;
      },
    }),
    [lang, setLang],
  );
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
