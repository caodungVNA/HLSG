// Content of the group website (/nhom). Moderators edit it in /mod → "Website nhóm" (stored on the server, read from
// /api/group); until someone saves, the site shows the defaults below. The defaults come in Vietnamese and English;
// once the group saves its own content it is shown as authored. Anything unknown is null / empty and shows as
// "(nhóm cập nhật)" – never made up.

import { DEFAULT_ACTIVITIES, DEFAULT_PHOTOS, DEFAULT_PROGRESS, DEFAULT_SESSIONS, type Progress, type Session } from './minutes';

export type Lang = 'vi' | 'en';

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
  /** the promotional video: YouTube / Google Drive link or a direct video file */
  video: { url: string | null; caption: string };
  /** the poster of the promotional video (a photo uploaded in /mod or one shipped with the page) */
  poster?: { src: string; caption: string } | null;
  photos: { src: string; caption: string }[];
  activities: { date: string; title: string; text: string; photo?: string | null }[];
  rules: string[];
  violations: string[];
  channels: { channel: string; known: boolean; use: string }[];
  /** the product page's own texts (empty = the built-in text) */
  page?: { stats: { v: string; label: string }[]; statsSub: string; endTitle: string };
  /** documents and links under the sessions */
  links?: { title: string; url: string }[];
  /** meeting minutes (/bbhn) and progress (/tiendo) */
  sessions?: Session[];
  progress?: Progress;
}

/** The product the group built (not editable: it is the project itself). */
export const PRODUCT = {
  name: 'HLSG – Hết Lạc Sài Gòn',
  en: 'HCMC Line Smart Guide',
  url: 'https://incident404.com',
  repo: 'https://gitlab.com/cttdung2620/TrackerRT',
};

const MEMBER_ACCENTS = ['#f0533c', '#2f9e5b', '#3478f6', '#9b51e0', '#e8890c'];

export const DEFAULT_CONTENT: GroupContent = {
  group: {
    name: 'Nhóm 8',
    course: 'Kỹ năng mềm · HK I, 2026/2027',
    school: 'ĐH Khoa học Tự nhiên – ĐHQG-HCM',
    lecturer: 'Thầy Đặng Hoài Thương, Thầy Bùi Thanh Lâm',
    motto: 'Bỏ qua sự phức tạp – Đơn giản hoá.',
    intro:
      'Nhóm 8 gồm 5 sinh viên làm đồ án cuối kỳ môn Kỹ năng mềm. Sản phẩm là HLSG – Hết Lạc Sài Gòn: bản đồ giao thông TP. HCM báo chỗ rào chắn do thi công metro và gợi ý đường né.',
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
        'Đề xuất các ý tưởng bổ sung ngoài mindmap: dùng ẩn danh, thuật toán A*, tìm kiếm viết tắt, Wear OS…',
      ],
      photo: null,
      studentId: '26127089',
      contact: 'caodungbrvt@gmail.com',
      strengths: null,
      accent: MEMBER_ACCENTS[0],
    },
    {
      slug: 'tran-le-diem-quynh',
      name: 'Trần Lê Diễm Quỳnh',
      role: 'Ý nghĩa · Tổng hợp & biên tập',
      part: 'Phần "Ý nghĩa": tác động với người dùng và với xã hội; tổng hợp, proofread, định dạng báo cáo.',
      did: ['Đề xuất cấu trúc báo cáo nhóm và phân công các phần.', 'Tổng hợp, rà soát và định dạng báo cáo cuối cùng.'],
      photo: null,
      studentId: '26127392',
      contact: 'tldquynh07@gmail.com',
      strengths: null,
      accent: MEMBER_ACCENTS[1],
    },
    {
      slug: 'lam-gia-phu',
      name: 'Lâm Gia Phú',
      role: 'Giải pháp',
      part: 'Phần "Giải pháp": tính năng chính, định hướng phát triển.',
      did: ['Xây dựng nhánh "Giải pháp" của mindmap.', 'Đề xuất "khởi động nhẹ": mở app là bản đồ chạy ngay, các lớp phụ bật sau (bản 1.0.24).'],
      photo: null,
      studentId: '26127357',
      contact: 'lamgiaphu1204@gmail.com',
      strengths: null,
      accent: MEMBER_ACCENTS[2],
    },
    {
      slug: 'nguyen-tran-trieu-loc',
      name: 'Nguyễn Trần Triệu Lộc',
      role: 'Tính sáng tạo & tính mới',
      part: 'Phần "Tính sáng tạo & tính mới": ưu điểm vượt trội, so sánh với Google Maps và Waze.',
      did: ['Xây dựng nhánh "Tính sáng tạo & tính mới" của mindmap.'],
      photo: null,
      studentId: '26127260',
      contact: 'kevinloc1811@gmail.com',
      strengths: null,
      accent: MEMBER_ACCENTS[3],
    },
    {
      slug: 'nguyen-cong-phuc-thinh',
      name: 'Nguyễn Công Phúc Thịnh',
      role: 'Đặt vấn đề',
      part: 'Phần "Đặt vấn đề": hệ thống metro, thực trạng, các giải pháp hiện có và nhược điểm.',
      did: ['Xây dựng nhánh "Đặt vấn đề" của mindmap: số liệu metro, trọng điểm thi công.'],
      photo: null,
      studentId: '26127435',
      contact: 'thinhphuc2k8@gmail.com',
      strengths: null,
      accent: MEMBER_ACCENTS[4],
    },
  ],
  video: { url: 'https://www.youtube.com/watch?v=yS0xhqTQFj4', caption: 'Phim ngắn "Nghìn giờ cô đơn" – video truyền thông sản phẩm HLSG của Nhóm 8 (lớp 26C09).' },
  poster: { src: './team/poster-nghin-gio-co-don.jpg', caption: 'Poster phim ngắn "Nghìn giờ cô đơn" – khởi chiếu chính thức 02/12/2026.' },
  photos: DEFAULT_PHOTOS,
  activities: DEFAULT_ACTIVITIES,
  sessions: DEFAULT_SESSIONS,
  progress: DEFAULT_PROGRESS,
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

/** English defaults (shown when the language is English and the group has not saved its own content yet). */
export const DEFAULT_CONTENT_EN: GroupContent = {
  group: {
    name: 'Group 8',
    course: 'Soft Skills · Semester I, 2026/2027',
    school: 'University of Science – VNU-HCM',
    lecturer: 'Mr. Đặng Hoài Thương, Mr. Bùi Thanh Lâm',
    motto: 'Cut through the clutter – simplify.',
    intro:
      'Group 8 is five students doing the Soft Skills final project. Our product is HLSG – HCMC Line Smart Guide: a traffic map of Ho Chi Minh City that shows where metro works block roads and suggests detours.',
    groupPhoto: null,
  },
  members: DEFAULT_CONTENT.members.map((m, i) => ({
    ...m,
    role: ['Engineering & product', 'Significance · Editing', 'Solution', 'Creativity & novelty', 'Problem statement'][i],
    part: [
      '"Engineering": how it works, routing around construction, updates and traffic splitting.',
      '"Significance": impact on users and society; compiling, proofreading and formatting the report.',
      '"Solution": the main features and the direction for future work.',
      '"Creativity & novelty": the edge over Google Maps and Waze.',
      '"Problem statement": the metro system, the situation, existing solutions and their drawbacks.',
    ][i],
    did: [
      ['Built the product: website, Android app, Wear OS watch, server and data (with the AI tool Claude Code).', 'Owned testing, operations and releasing the versions.', 'Proposed ideas beyond the mindmap: anonymous use, A* routing, abbreviation search, Wear OS…'],
      ['Proposed the report structure and split the sections.', 'Compiled, reviewed and formatted the final report.'],
      ['Built the "Solution" branch of the mindmap.', 'Proposed the "light start": the map runs the moment you open the app, extra layers load after (v1.0.24).'],
      ['Built the "Creativity & novelty" branch of the mindmap.'],
      ['Built the "Problem statement" branch of the mindmap: metro figures, construction hotspots.'],
    ][i],
  })),
  video: { url: 'https://www.youtube.com/watch?v=yS0xhqTQFj4', caption: 'Short film "Nghìn giờ cô đơn" (A Thousand Lonely Hours) – Group 8\'s promotional video for HLSG.' },
  poster: { src: './team/poster-nghin-gio-co-don.jpg', caption: 'Poster of the short film "Nghìn giờ cô đơn" – premiered on 02/12/2026.' },
  photos: DEFAULT_PHOTOS,
  activities: DEFAULT_ACTIVITIES,
  sessions: DEFAULT_SESSIONS,
  progress: DEFAULT_PROGRESS,
  rules: [
    'Finish your assigned work by the deadline the group agreed on; if late, warn at least 24 hours ahead and propose how to make up for it.',
    'Reply to group messages within 24 hours (unless you said you were busy).',
    'Respect each other; critique the work, not the person.',
    'Decide by majority; on a tie, the person in charge of that part decides.',
    'Be transparent about AI: state the tool and the part it was used for (see the evidence document).',
    'Do not copy anyone else’s content without crediting the source.',
  ],
  violations: ['1st time: a reminder within the group.', '2nd time: reassign the work and note it in the contribution review.', 'Serious or repeated: report to the lecturer.'],
  channels: [
    { channel: 'Group chat', known: false, use: 'Day-to-day talk, assignments, deadline reminders' },
    { channel: 'Group meetings', known: false, use: 'Agree on content, review progress, prepare the presentation' },
    { channel: 'GitLab (Wiki, CHANGELOG, commits)', known: true, use: 'Source code, documents, change history' },
    { channel: 'Lecturer email', known: true, use: 'Progress reports, questions (sent by the group representative)' },
  ],
};

export const defaultContent = (lang: Lang) => (lang === 'en' ? DEFAULT_CONTENT_EN : DEFAULT_CONTENT);

/** UI chrome strings for the two languages. */
export const UI = {
  nav: {
    gioiThieu: { vi: 'Giới thiệu', en: 'About' },
    thanhVien: { vi: 'Thành viên', en: 'Members' },
    video: { vi: 'Video', en: 'Video' },
    anh: { vi: 'Ảnh', en: 'Photos' },
    hoatDong: { vi: 'Hoạt động', en: 'Activities' },
    hopDong: { vi: 'Hợp đồng', en: 'Contract' },
    logo: { vi: 'Logo', en: 'Logo' },
  },
  navLabel: { vi: 'Mục lục trang', en: 'Page sections' },
  productPage: { vi: 'Trang giới thiệu', en: 'Product page' },
  courseLine: { vi: 'Đồ án cuối kỳ · {course}', en: 'Final project · {course}' },
  openApp: { vi: 'Mở HLSG', en: 'Open HLSG' },
  meetMembers: { vi: 'Gặp các thành viên ↓', en: 'Meet the members ↓' },
  doodle: { vi: 'né rào chắn!', en: 'dodge the works!' },
  about: { vi: 'Giới thiệu', en: 'About the group' },
  factCourse: { vi: 'Môn học', en: 'Course' },
  factSchool: { vi: 'Trường', en: 'University' },
  factLecturer: { vi: 'Giảng viên', en: 'Lecturer' },
  factMembers: { vi: 'Thành viên', en: 'Members' },
  factProduct: { vi: 'Sản phẩm', en: 'Product' },
  membersCount: { vi: '{n} sinh viên', en: '{n} students' },
  productPlatforms: { vi: '{name} – web, Android, iPhone, Wear OS', en: '{name} – web, Android, iPhone, Wear OS' },
  members: { vi: 'Thành viên', en: 'Members' },
  membersNote: { vi: 'Bấm vào từng người để xem trang chi tiết.', en: 'Tap a person to open their page.' },
  seeDetail: { vi: 'Xem chi tiết →', en: 'See details →' },
  videoTitle: { vi: 'Video truyền thông', en: 'Promotional video' },
  posterTitle: { vi: 'Poster', en: 'Poster' },
  videoEmpty: { vi: 'Video truyền thông của HLSG – nhóm sẽ cập nhật sau.', en: 'HLSG promotional video – coming soon.' },
  videoPlay: { vi: 'Phát video truyền thông', en: 'Play the promotional video' },
  videoOpen: { vi: 'Xem video truyền thông ↗', en: 'Watch the promotional video ↗' },
  photos: { vi: 'Ảnh hoạt động', en: 'Activity photos' },
  links: { vi: 'Tài liệu & liên kết', en: 'Documents & links' },
  photosEmpty: { vi: 'Ảnh các buổi làm nhóm, thực hành và thuyết trình – nhóm sẽ cập nhật sau.', en: 'Photos from team work, practice and presentations – coming soon.' },
  activities: { vi: 'Hoạt động thực hành / làm nhóm', en: 'Practice / team-work sessions' },
  activitiesEmpty: { vi: 'Các buổi họp, thực hành và làm việc nhóm – nhóm sẽ cập nhật sau.', en: 'Meetings, practice and team work – coming soon.' },
  contract: { vi: 'Hợp đồng nhóm', en: 'Group contract' },
  contractAgree: { vi: 'Cả nhóm thống nhất:', en: 'The group agrees:' },
  contractMore: { vi: '… cùng {n} quy tắc, cách xử lý vi phạm và kế hoạch giao tiếp ({ch}).', en: '… plus {n} rules, how violations are handled, and a communication plan ({ch}).' },
  contractRead: { vi: 'Đọc hợp đồng đầy đủ →', en: 'Read the full contract →' },
  logo: { vi: 'Logo', en: 'Logo' },
  logoGroup: { vi: 'Logo {name}', en: '{name} logo' },
  logoGroupDesc: {
    vi: 'Số 8 vẽ tay bằng một nét liền, không nhấc bút – như năm thành viên cùng đi một đường, vòng nào rồi cũng gặp lại nhau.',
    en: 'A figure 8 drawn in one unbroken hand stroke – like five members on one road, every loop meeting again.',
  },
  logoProduct: { vi: 'Logo sản phẩm HLSG', en: 'HLSG product logo' },
  logoProductDesc: {
    vi: 'Chữ S của Sài Gòn vẽ thành một lộ trình: từ điểm xuất phát (vòng tròn rỗng) tới điểm đến (chấm đặc) – đi đâu cũng không lạc.',
    en: 'The "S" of Sài Gòn drawn as a route: from a hollow start to a filled destination – never lose your way.',
  },
  back: { vi: '← Trang nhóm', en: '← Group page' },
  mssv: { vi: 'MSSV', en: 'Student ID' },
  contact: { vi: 'Liên hệ', en: 'Contact' },
  strengths: { vi: 'Thế mạnh / sở thích', en: 'Strengths / interests' },
  partInReport: { vi: 'Phụ trách trong báo cáo', en: 'Part of the report' },
  contributions: { vi: 'Đóng góp', en: 'Contributions' },
  contributionsEmpty: { vi: 'Phần đóng góp – nhóm sẽ cập nhật sau.', en: 'Contributions – coming soon.' },
  otherMembers: { vi: 'Các thành viên khác', en: 'Other members' },
  todo: { vi: '(nhóm cập nhật)', en: '(to be added)' },
  contractTitle: { vi: 'Hợp đồng thành lập nhóm', en: 'Group founding contract' },
  cl1: { vi: '1. Thành lập', en: '1. Formation' },
  cl1Body: {
    vi: '{name} được thành lập để thực hiện đồ án cuối kỳ môn {course}, {school}. Mục tiêu: hoàn thành sản phẩm {product} và báo cáo đúng hạn, đúng yêu cầu của giảng viên.',
    en: '{name} was formed to carry out the final project of {course}, {school}. Goal: finish the product {product} and the report on time and to the lecturer’s requirements.',
  },
  cl2: { vi: '2. Thành viên và vai trò', en: '2. Members and roles' },
  cl3: { vi: '3. Quy tắc làm việc', en: '3. Working rules' },
  cl4: { vi: '4. Xử lý khi vi phạm', en: '4. Handling violations' },
  cl5: { vi: '5. Kế hoạch giao tiếp', en: '5. Communication plan' },
  thMember: { vi: 'Thành viên', en: 'Member' },
  thRole: { vi: 'Vai trò', en: 'Role' },
  thPart: { vi: 'Phụ trách', en: 'Responsible for' },
  thChannel: { vi: 'Kênh', en: 'Channel' },
  thUse: { vi: 'Dùng cho', en: 'Used for' },
  themeToggle: { vi: 'Nền tối', en: 'Dark theme' },
  langToggle: { vi: 'English', en: 'Tiếng Việt' },
  heroTitle: { vi: '{name}: {n} sinh viên, một bản đồ cho mùa thi công metro.', en: '{name}: {n} students, one map for the metro years.' },
  pickMember: { vi: 'Chọn thành viên', en: 'Choose a member' },
  showMember: { vi: 'Xem {name}', en: 'Show {name}' },
  seeProfile: { vi: 'Xem hồ sơ', en: 'See profile' },
  productTitle: { vi: 'Sản phẩm của nhóm', en: 'What we built' },
  contractRow: { vi: '{n} quy tắc làm việc, cách xử lý vi phạm và kế hoạch giao tiếp của nhóm.', en: '{n} working rules, how violations are handled, and the group’s communication plan.' },
  contractOpen: { vi: 'Đọc hợp đồng', en: 'Read the contract' },
  videoSoon: { vi: 'Video truyền thông HLSG sẽ được nhóm đăng tại đây.', en: 'The HLSG promotional video will be posted here.' },
} as const;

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
