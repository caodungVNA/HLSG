// Content of the group website. Edit here; photos go in web/team/public/anh/ (e.g. 'anh/dung.jpg' in `photo`).
// Anything we do not know yet is null and shows as "(nhóm cập nhật)" – never made up.

export interface Member {
  slug: string;
  name: string;
  role: string;
  part: string;
  did: string[];
  photo: string | null;
  studentId: string | null;
  contact: string | null;
  strengths: string | null;
  accent: string;
}

export const GROUP = {
  name: 'Nhóm 8',
  course: 'Kỹ năng mềm · Học kỳ I, năm học 2026/2027',
  school: 'Trường Đại học Khoa học Tự nhiên – ĐHQG-HCM',
  lecturer: 'Thầy Đặng Hoài Thương',
  product: { name: 'HLSG – Hết Lạc Sài Gòn', en: 'HCMC Line Smart Guide', url: 'https://incident404.com', repo: 'https://gitlab.com/cttdung2620/TrackerRT' },
  motto: 'Đi đúng đường, đến đúng giờ – cùng nhau.',
  intro:
    'Nhóm 8 gồm 5 sinh viên cùng thực hiện đồ án cuối kỳ môn Kỹ năng mềm. Sản phẩm của nhóm là HLSG – Hết Lạc Sài Gòn: bản đồ giao thông thời gian thực cho TP. HCM, giúp người dân biết chỗ nào đang rào chắn do thi công metro, tìm đường né và tránh dồn vào cùng một tuyến.',
  groupPhoto: null as string | null,
};

export const MEMBERS: Member[] = [
  {
    slug: 'cao-tran-tien-dung',
    name: 'Cao Trần Tiến Dũng',
    role: 'Kỹ thuật & sản phẩm',
    part: 'Phần "Kỹ thuật": phương thức hoạt động, tìm đường né công trình, cập nhật và chia luồng.',
    did: [
      'Xây dựng sản phẩm: website, ứng dụng Android, đồng hồ Wear OS, máy chủ và dữ liệu (cùng công cụ AI Claude Code).',
      'Chịu trách nhiệm kiểm tra, vận hành và phát hành các phiên bản.',
      'Đề xuất các ý tưởng bổ sung ngoài mindmap: không cần đăng nhập, thuật toán A*, tìm kiếm viết tắt, Wear OS…',
    ],
    photo: null,
    studentId: null,
    contact: null,
    strengths: null,
    accent: '#f0533c',
  },
  {
    slug: 'tran-le-diem-quynh',
    name: 'Trần Lê Diễm Quỳnh',
    role: 'Ý nghĩa · Tổng hợp & biên tập',
    part: 'Phần "Ý nghĩa": tác động với người dùng và với xã hội; tổng hợp, proofread, định dạng báo cáo.',
    did: ['Đề xuất cấu trúc báo cáo nhóm và phân công các phần.', 'Tổng hợp, rà soát và định dạng báo cáo cuối cùng.'],
    photo: null,
    studentId: null,
    contact: null,
    strengths: null,
    accent: '#34a853',
  },
  {
    slug: 'lam-gia-phu',
    name: 'Lâm Gia Phú',
    role: 'Giải pháp',
    part: 'Phần "Giải pháp": tính năng chính, định hướng phát triển.',
    did: ['Xây dựng nhánh "Giải pháp" của mindmap.', 'Đề xuất "khởi động nhẹ": mở app là bản đồ chạy ngay, các lớp phụ bật sau (bản 1.0.24).'],
    photo: null,
    studentId: null,
    contact: null,
    strengths: null,
    accent: '#3478f6',
  },
  {
    slug: 'nguyen-tran-trieu-loc',
    name: 'Nguyễn Trần Triệu Lộc',
    role: 'Tính sáng tạo & tính mới',
    part: 'Phần "Tính sáng tạo & tính mới": ưu điểm vượt trội, so sánh với Google Maps và Waze.',
    did: ['Xây dựng nhánh "Tính sáng tạo & tính mới" của mindmap.'],
    photo: null,
    studentId: null,
    contact: null,
    strengths: null,
    accent: '#af52de',
  },
  {
    slug: 'nguyen-cong-phuc-thinh',
    name: 'Nguyễn Công Phúc Thịnh',
    role: 'Đặt vấn đề',
    part: 'Phần "Đặt vấn đề": hệ thống metro, thực trạng, các giải pháp hiện có và nhược điểm.',
    did: ['Xây dựng nhánh "Đặt vấn đề" của mindmap: số liệu metro, trọng điểm thi công.'],
    photo: null,
    studentId: null,
    contact: null,
    strengths: null,
    accent: '#ff9f0a',
  },
];

/**
 * Activity photos (group work, practice sessions, presentations). Empty slots for now – the group adds them later:
 * put the files in web/team/public/anh/ and set src (e.g. 'anh/hop-nhom-1.jpg') and a short caption.
 */
export const ACTIVITY_PHOTOS: { src: string | null; caption: string }[] = Array.from({ length: 6 }, () => ({ src: null, caption: '' }));

export const ACTIVITIES: { date: string; title: string; text: string }[] = [
  { date: '16/10/2026', title: 'Chốt nội dung đồ án', text: 'Cả nhóm thống nhất ý tưởng: bản đồ theo dõi thời gian thực, cảnh báo đoạn thi công metro, chọn đường khác, chia tách đám đông. Ghim các nguồn bản đồ để cân nhắc.' },
  { date: '16/10/2026', title: 'Lập mindmap 5 nhánh', text: 'Đặt vấn đề – Giải pháp – Kỹ thuật – Tính sáng tạo & tính mới – Ý nghĩa; mỗi nhánh một người phụ trách.' },
  { date: '17/10/2026', title: 'Phiên bản đầu tiên', text: 'Bản đồ thời gian thực, báo cáo cộng đồng có AI duyệt, tìm đường chia luồng (v1.0.0).' },
  { date: '21/10/2026', title: 'Phản hồi của giảng viên', text: 'Thầy đồng ý chủ trương, yêu cầu minh chứng quy trình và minh bạch khi dùng AI → nhóm lập tài liệu minh chứng.' },
  { date: '21/10/2026', title: 'Chuyển sang GitLab', text: 'Mã nguồn, CI/CD, Wiki, CHANGELOG; mỗi thay đổi có thời gian và người chịu trách nhiệm.' },
  { date: '25–26/10/2026', title: 'Chuẩn bị phát hành', text: 'Bản ký số cho Google Play, chính sách quyền riêng tư, cài trên iPhone qua Safari.' },
  { date: '28/10/2026', title: 'Đổi tên HLSG', text: 'Tên mới "Hết Lạc Sài Gòn", logo mới, bảng xếp hạng đóng góp, tiến độ metro, website nhóm.' },
];

export const RULES = [
  'Hoàn thành phần việc được giao đúng hạn nhóm đã thống nhất; nếu trễ, báo trước ít nhất 24 giờ và đề xuất cách bù.',
  'Trả lời tin nhắn của nhóm trong vòng 24 giờ (trừ trường hợp đã báo bận).',
  'Tôn trọng ý kiến của nhau; góp ý vào việc, không vào người.',
  'Quyết định chung theo đa số; khi hoà, người phụ trách phần đó quyết định.',
  'Minh bạch khi dùng AI: ghi rõ công cụ và phần đã dùng (xem tài liệu minh chứng).',
  'Không sao chép nội dung của người khác mà không ghi nguồn.',
];

export const VIOLATIONS = ['Lần 1: nhắc nhở trong nhóm.', 'Lần 2: điều chỉnh lại phân công và ghi nhận vào bảng đánh giá đóng góp.', 'Nghiêm trọng hoặc lặp lại: báo giảng viên.'];

export const CHANNELS: { channel: string; known: boolean; use: string }[] = [
  { channel: 'Nhóm chat chung', known: false, use: 'Trao đổi hằng ngày, phân công, nhắc hạn' },
  { channel: 'Họp nhóm', known: false, use: 'Chốt nội dung, rà tiến độ, chuẩn bị thuyết trình' },
  { channel: 'GitLab (Wiki, CHANGELOG, commit)', known: true, use: 'Lưu mã nguồn, tài liệu, lịch sử thay đổi' },
  { channel: 'Email giảng viên', known: true, use: 'Báo cáo tiến độ, hỏi ý kiến (đại diện nhóm gửi)' },
];

/** Initials portrait (until the group adds real photos), as an SVG data URL for <img> and ChromaGrid. */
export function portrait(m: Member): string {
  if (m.photo) return m.photo;
  const ini = m.name
    .split(/\s+/)
    .slice(-2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();
  // calm pastel tile with the initials in the member's colour (minimal look)
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300"><rect width="300" height="300" fill="#ffffff"/><rect width="300" height="300" fill="${m.accent}" fill-opacity=".13"/><text x="150" y="178" text-anchor="middle" font-family="Be Vietnam Pro, Segoe UI, Arial" font-size="104" font-weight="800" fill="${m.accent}">${ini}</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
