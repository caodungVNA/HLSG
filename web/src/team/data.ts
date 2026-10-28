// Content of the group website (/nhom). Moderators edit it in /mod → "Website nhóm" (stored on the server, read from
// /api/group); until someone saves, the site shows the defaults below. Anything we do not know yet is null / empty
// and shows as "(nhóm cập nhật)" – never made up.

export interface Member {
  slug: string;
  name: string;
  role: string;
  part: string;
  did: string[];
  /** uploaded photo (/uploads/…) or an https link */
  photo: string | null;
  studentId: string | null;
  contact: string | null;
  strengths: string | null;
  accent: string;
}

export interface GroupContent {
  group: { name: string; course: string; school: string; lecturer: string; motto: string; intro: string; groupPhoto: string | null };
  members: Member[];
  /** prototype video: YouTube / Google Drive link or a direct video file */
  video: { url: string | null; caption: string };
  photos: { src: string; caption: string }[];
  activities: { date: string; title: string; text: string }[];
  rules: string[];
  violations: string[];
  channels: { channel: string; known: boolean; use: string }[];
}

/** The product the group built (not editable: it is the project itself). */
export const PRODUCT = {
  name: 'HLSG – Hết Lạc Sài Gòn',
  en: 'HCMC Line Smart Guide',
  url: 'https://incident404.com',
  repo: 'https://gitlab.com/cttdung2620/TrackerRT',
};

export const DEFAULT_CONTENT: GroupContent = {
  group: {
    name: 'Nhóm 8',
    course: 'Kỹ năng mềm · Học kỳ I, năm học 2026/2027',
    school: 'Trường Đại học Khoa học Tự nhiên – ĐHQG-HCM',
    lecturer: 'Thầy Đặng Hoài Thương',
    motto: 'Đi đúng đường, đến đúng giờ – cùng nhau.',
    intro:
      'Nhóm 8 gồm 5 sinh viên cùng thực hiện đồ án cuối kỳ môn Kỹ năng mềm. Sản phẩm của nhóm là HLSG – Hết Lạc Sài Gòn: bản đồ giao thông thời gian thực cho TP. HCM, giúp người dân biết chỗ nào đang rào chắn do thi công metro, tìm đường né và tránh dồn vào cùng một tuyến.',
    groupPhoto: null,
  },
  members: [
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
      accent: '#2f9e5b',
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
      accent: '#9b51e0',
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
      accent: '#e8890c',
    },
  ],
  video: { url: null, caption: '' },
  photos: [],
  // left empty on purpose: the group fills in its own practice / team-work sessions in /mod
  activities: [],
  rules: [
    'Hoàn thành phần việc được giao đúng hạn nhóm đã thống nhất; nếu trễ, báo trước ít nhất 24 giờ và đề xuất cách bù.',
    'Trả lời tin nhắn của nhóm trong vòng 24 giờ (trừ trường hợp đã báo bận).',
    'Tôn trọng ý kiến của nhau; góp ý vào việc, không vào người.',
    'Quyết định chung theo đa số; khi hoà, người phụ trách phần đó quyết định.',
    'Minh bạch khi dùng AI: ghi rõ công cụ và phần đã dùng (xem tài liệu minh chứng).',
    'Không sao chép nội dung của người khác mà không ghi nguồn.',
  ],
  violations: ['Lần 1: nhắc nhở trong nhóm.', 'Lần 2: điều chỉnh lại phân công và ghi nhận vào bảng đánh giá đóng góp.', 'Nghiêm trọng hoặc lặp lại: báo giảng viên.'],
  channels: [
    { channel: 'Nhóm chat chung', known: false, use: 'Trao đổi hằng ngày, phân công, nhắc hạn' },
    { channel: 'Họp nhóm', known: false, use: 'Chốt nội dung, rà tiến độ, chuẩn bị thuyết trình' },
    { channel: 'GitLab (Wiki, CHANGELOG, commit)', known: true, use: 'Lưu mã nguồn, tài liệu, lịch sử thay đổi' },
    { channel: 'Email giảng viên', known: true, use: 'Báo cáo tiến độ, hỏi ý kiến (đại diện nhóm gửi)' },
  ],
};

/** Last two words' initials ("Cao Trần Tiến Dũng" → "TD"). */
export const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(-2)
    .map((w) => w[0] ?? '')
    .join('')
    .toUpperCase();

/** URL-safe slug from a Vietnamese name ("Lâm Gia Phú" → "lam-gia-phu"). */
export const slugify = (name: string) =>
  name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'thanh-vien';

/** How to show the prototype video link: YouTube (privacy mode), Google Drive player, a video file, or just a link. */
export function videoEmbed(url: string | null): { kind: 'youtube' | 'drive' | 'file' | 'link'; src: string; thumb?: string } | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\.|^m\./, '');
    let yt: string | null = null;
    if (host === 'youtu.be') yt = u.pathname.slice(1);
    else if (host === 'youtube.com') yt = u.searchParams.get('v') ?? (u.pathname.match(/^\/(?:shorts|embed|live)\/([\w-]+)/)?.[1] ?? null);
    if (yt && /^[\w-]{6,20}$/.test(yt)) return { kind: 'youtube', src: `https://www.youtube-nocookie.com/embed/${yt}?rel=0`, thumb: `https://i.ytimg.com/vi/${yt}/hqdefault.jpg` };
    const drive = host === 'drive.google.com' ? u.pathname.match(/\/file\/d\/([\w-]+)/)?.[1] : null;
    if (drive) return { kind: 'drive', src: `https://drive.google.com/file/d/${drive}/preview` };
    if (/\.(mp4|webm|mov)$/i.test(u.pathname)) return { kind: 'file', src: url };
    return { kind: 'link', src: url };
  } catch {
    return null;
  }
}
