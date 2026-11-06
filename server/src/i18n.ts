import type { Request } from 'express';

export type Lang = 'vi' | 'en';
export type Msg = { vi: string; en: string };

export const t = (lang: Lang, vi: string, en: string) => (lang === 'en' ? en : vi);
export const pick = (lang: Lang, m: Msg) => m[lang];

/** Language from ?lang=, X-Lang header or Accept-Language (Vietnamese by default). */
export function langOf(req: Request): Lang {
  const q = String(req.query.lang ?? req.header('x-lang') ?? '').toLowerCase();
  if (q === 'en' || q === 'vi') return q;
  const al = (req.header('accept-language') ?? '').toLowerCase();
  if (al.startsWith('en')) return 'en';
  return 'vi';
}

export const MSG = {
  deviceBanned: { vi: 'Thiết bị này đã bị khoá đóng góp do vi phạm.', en: 'This device has been blocked from contributing.' },
  badType: { vi: 'Loại báo cáo không hợp lệ', en: 'Invalid report type' },
  notFound: { vi: 'Không tìm thấy', en: 'Not found' },
  reportNotFound: { vi: 'Không tìm thấy báo cáo', en: 'Report not found' },
  selfVote: { vi: 'Không thể tự bình chọn báo cáo của mình', en: 'You cannot vote on your own report' },
  reportInactive: { vi: 'Báo cáo không còn hiệu lực', en: 'This report is no longer active' },
  badDevice: { vi: 'Thiếu hoặc sai header X-Device-Id', en: 'Missing or invalid X-Device-Id header' },
  needMod: { vi: 'Cần mod token hợp lệ', en: 'A valid moderator token is required' },
  badLatLng: { vi: 'lat/lng không hợp lệ', en: 'Invalid lat/lng' },
  badData: { vi: 'Dữ liệu không hợp lệ', en: 'Invalid data' },
  badJson: { vi: 'JSON không hợp lệ', en: 'Invalid JSON' },
  server: { vi: 'Lỗi máy chủ', en: 'Server error' },
  graphUnavailable: {
    vi: 'Không tải được dữ liệu bản đồ khu vực này, thử lại sau ít phút.',
    en: 'Road data for this area could not be loaded. Please try again in a few minutes.',
  },
  tooManyPhotos: { vi: 'Tối đa 4 ảnh', en: 'At most 4 photos' },
  photoTooBig: { vi: 'Ảnh vượt quá 8MB', en: 'Photo is larger than 8 MB' },
  photoType: { vi: 'Chỉ chấp nhận ảnh JPEG, PNG hoặc WebP', en: 'Only JPEG, PNG or WebP photos are accepted' },
  noRoadStart: { vi: 'Không tìm thấy đường phù hợp gần điểm xuất phát', en: 'No suitable road near the start point' },
  noRoadEnd: { vi: 'Không tìm thấy đường phù hợp gần điểm đến', en: 'No suitable road near the destination' },
  noRoute: { vi: 'Không tìm được tuyến đường giữa hai điểm', en: 'No route found between these points' },
  tooFar: { vi: 'Khoảng cách quá xa để tính đường', en: 'The trip is too long to route' },
  outsideRegion: {
    vi: 'HLSG hiện chỉ phục vụ khu vực TP. Hồ Chí Minh (gồm Bình Dương và Bà Rịa – Vũng Tàu cũ).',
    en: 'HLSG currently serves Ho Chi Minh City only (incl. former Binh Duong and Ba Ria – Vung Tau).',
  },
  maintenance: { vi: 'HLSG đang bảo trì, vui lòng quay lại sau.', en: 'HLSG is under maintenance, please come back later.' },
  endOfLife: { vi: 'HLSG đã tạm dừng hoạt động.', en: 'HLSG has paused its service.' },
  placeAlreadySuggested: { vi: 'Địa điểm này đã được gửi và đang chờ duyệt.', en: 'This place was already suggested and is waiting for review.' },
  rateLimited: { vi: 'Bạn thao tác quá nhanh, thử lại sau.', en: 'Too many requests, please try again later.' },
} satisfies Record<string, Msg>;

export const hourlyLimitMsg = (n: number): Msg => ({
  vi: `Bạn đã gửi quá ${n} báo cáo trong 1 giờ. Vui lòng thử lại sau.`,
  en: `You have sent more than ${n} reports in the last hour. Please try again later.`,
});
