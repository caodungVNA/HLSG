// Meeting minutes (/bbhn), progress (/tiendo) and the short activity list, as the group wrote them in its minutes and Gantt
// chart. These are the defaults: once the group saves its own content in /mod they are replaced by what it saved.

export interface Session {
  date: string;
  time: string;
  place: string;
  online: boolean;
  goal: string;
  results: string[];
  tasks: { who: string; what: string; when: string; result: string }[];
  photo: string | null;
  caption: string;
}

export type Status = 'done' | 'doing' | 'todo';
export interface ProgressItem {
  group: string;
  stt: string;
  name: string;
  owner: string;
  support: string;
  start: string;
  end: string;
  status: Status;
}
export interface Progress {
  asOf: string;
  note: string;
  items: ProgressItem[];
}

export const DEFAULT_SESSIONS: Session[] = [
  {
    date: '14/10/2026',
    time: '20:00 – 21:00',
    place: 'Online (Google Meet)',
    online: true,
    goal: 'Xác định ý tưởng sản phẩm đồ án.',
    results: [
      'Quỳnh định hướng: brainstorm vấn đề trước rồi mới đến sản phẩm; môn 3 tín chỉ nên đầu tư vừa phải; ưu tiên ý tưởng sáng tạo, giải quyết vấn đề thực tế; video có tỷ trọng điểm cao nhất nên chọn ý tưởng dễ làm video.',
      'Mỗi người nêu thực trạng giao thông: điểm mù xe tải, tân sinh viên ngợp luật giao thông, xe không nhường người đi bộ, đường xá thay đổi do xây metro, ngập lụt…',
      'Bỏ phiếu rút còn 4 thực trạng; đề xuất 7 hướng prototype (mini game, đèn LED qua đường, vạch giảm tốc, thiết bị "Vùng Mù", ứng dụng bản đồ realtime…).',
      'Chốt: thực trạng "đường xá thay đổi do xây dựng tuyến metro" và ứng dụng bản đồ realtime cảnh báo tuyến đang thi công, gợi ý đường khác và chia bớt người đi cùng một tuyến.',
    ],
    tasks: [],
    photo: null,
    caption: '',
  },
  {
    date: '16/10/2026',
    time: '09:00 – 10:45',
    place: 'Phòng học nhóm, thư viện ĐH Khoa học Tự nhiên (CS1)',
    online: false,
    goal: 'Phác thảo mind map; kiểm tra tính khả thi và bổ sung ý kiến về chủ đề đã chọn.',
    results: ['Mind map vẽ trên giấy chỉ xong khoảng 50% và chưa đẹp; mind map online xong khoảng 90%.', 'Chốt dùng mind map online.'],
    tasks: [
      { who: 'Quỳnh', what: 'Lên ý tưởng thiết kế, phác thảo mind map ra giấy', when: '9h15 – 10h30', result: 'Xong 70% mind map' },
      { who: 'Phú, Lộc', what: 'Phác thảo mind map ra giấy', when: '9h30 – 10h30', result: 'Xong 70% mind map' },
      { who: 'Thịnh, Dũng', what: 'Tìm hiểu và dùng thử các ứng dụng mind map online', when: '9h15 – 10h30', result: 'Phác thảo 80% mind map online' },
    ],
    photo: null,
    caption: '',
  },
  {
    date: '03/11/2026',
    time: '21:00 – 22:00',
    place: 'Online (Discord)',
    online: true,
    goal: 'Rà soát tiến độ theo Gantt (28/10 – 01/12), xác nhận phân công và mốc thời gian, thống nhất kế hoạch cho buổi báo cáo tiến độ 11/11.',
    results: ['Rà soát, góp ý Gantt chart; Lộc bổ sung phần khảo sát ban đầu của người dùng, chốt triển khai theo kế hoạch.', 'App HLSG: đã bổ sung được nguồn camera giao thông.'],
    tasks: [
      { who: 'Dũng', what: 'Lập trình prototype app HLSG', when: '30/10 – 9/11', result: 'Prototype hoàn thành, sẵn sàng báo cáo tiến độ' },
      { who: 'Dũng', what: 'Kiểm thử và hoàn thiện bản prototype', when: '8/11 – 10/11', result: 'Chạy ổn định, đã sửa lỗi khi kiểm thử' },
      { who: 'Dũng', what: 'Xây dựng website thông tin nhóm', when: '2/11 – 10/11', result: 'Website nhóm hoàn thiện bản đầu' },
      { who: 'Phú', what: 'Lên ý tưởng và kịch bản video', when: '28/10 – 10/11', result: 'Chốt kịch bản video (≤ 5 phút, tiếng Việt/phụ đề)' },
      { who: 'Lộc', what: 'Viết cuốn báo cáo', when: '3/11 – 15/11', result: 'Xong phần đầu của cuốn báo cáo' },
      { who: 'Cả nhóm', what: 'Chuẩn bị và tham gia báo cáo tiến độ', when: '3/11 – 11/11', result: 'Báo cáo tiến độ đúng hạn' },
      { who: 'Quỳnh', what: 'Quản lý nhóm, cập nhật Gantt, quản lý thư mục tài liệu chung (Drive)', when: '28/10 – 1/12', result: 'Gantt và Drive luôn được cập nhật' },
      { who: 'Thịnh', what: 'Họp nhóm hằng tuần và viết biên bản', when: '28/10 – 1/12', result: 'Có biên bản cho mỗi buổi họp' },
    ],
    photo: null,
    caption: '',
  },
  {
    date: '10/11/2026',
    time: '20:00 – 22:00',
    place: 'Online (Discord)',
    online: true,
    goal: 'Hoàn thiện các phần báo cáo cho ngày 11/11; rà soát và phân công thuyết trình.',
    results: [
      'Hoàn thiện thêm poster, cuốn báo cáo và video.',
      'Phân công việc cho buổi thuyết trình.',
      'Dũng hoàn thành slide PowerPoint như mong đợi.',
      'Gantt chart được bổ sung và hoàn thiện thêm.',
      'Hoàn thành video demo sản phẩm.',
    ],
    tasks: [
      { who: 'Dũng', what: 'Làm slide PowerPoint báo cáo tiến độ', when: '22h30 – 23h30', result: 'Hoàn thiện 100%' },
      { who: 'Phú', what: 'Phác thảo, demo video sản phẩm', when: '20h30 – 22h30', result: 'Ra video (≤ 5 phút, tiếng Việt/phụ đề)' },
      { who: 'Lộc', what: 'Rà soát, bổ sung, chỉnh sửa cuốn báo cáo', when: '20h30 – 22h45', result: 'Bổ sung chương 4.1 và 4.2' },
      { who: 'Quỳnh', what: 'Quản lý nhóm, cập nhật Gantt; báo cáo chương 3', when: '20h30 – 22h15', result: 'Cập nhật Gantt, bổ sung chương 3' },
      { who: 'Thịnh', what: 'Viết biên bản họp, lên ý tưởng poster', when: '21h30 – 23h45', result: 'Có biên bản và ý tưởng poster' },
    ],
    photo: null,
    caption: '',
  },
  {
    date: '11/11/2026',
    time: '',
    place: 'Phòng học nhóm, thư viện ĐH Khoa học Tự nhiên',
    online: false,
    goal: 'Họp nhóm trước buổi báo cáo tiến độ.',
    results: [],
    tasks: [],
    photo: './team/hop-5.jpg',
    caption: 'Buổi họp nhóm thứ 5, 11/11/2026, phòng học nhóm thư viện ĐH Khoa học Tự nhiên.',
  },
];

export const DEFAULT_ACTIVITIES: { date: string; title: string; text: string; photo?: string | null }[] = [
  { date: '14/10/2026', title: 'Họp online chọn ý tưởng', text: 'Mỗi người nêu thực trạng giao thông, bỏ phiếu và chốt đề tài: bản đồ cảnh báo thi công metro.' },
  { date: '16/10/2026', title: 'Họp trực tiếp ở thư viện, vẽ mind map', text: 'So sánh mind map giấy và online, chốt dùng bản online; chia nhau các nhánh Đặt vấn đề, Giải pháp, Kỹ thuật, Sáng tạo, Ý nghĩa.' },
  { date: '28/10/2026', title: 'Lập nhóm, nộp báo cáo ý tưởng', text: 'Quỳnh làm biên bản thành lập nhóm; cả nhóm nộp báo cáo ý tưởng đúng hạn và lập thư mục Drive chung.' },
  { date: '30/10 – 10/11', title: 'Làm prototype và website', text: 'Dũng lập trình app (web, Android, Wear OS), kiểm thử và làm website thông tin nhóm; cả nhóm thử app và báo lỗi.' },
  { date: '03/11/2026', title: 'Họp online duyệt Gantt', text: 'Rà soát tiến độ, Lộc thêm phần khảo sát người dùng; app có thêm nguồn camera giao thông.' },
  { date: '10/11/2026', title: 'Họp online phân công thuyết trình', text: 'Xong slide, video demo và Gantt; Lộc, Quỳnh viết thêm các chương báo cáo, Thịnh lên ý tưởng poster.' },
  { date: '11/11/2026', title: 'Báo cáo tiến độ', text: 'Cả nhóm họp ở phòng học nhóm thư viện rồi trình bày tiến độ trước giảng viên (10% điểm), kèm demo trực tiếp.' },
];

export const DEFAULT_PHOTOS: { src: string; caption: string }[] = [
  {
    src: './team/hop-5.jpg',
    caption: 'Buổi họp nhóm thứ 5 · 11/11/2026 · phòng học nhóm, thư viện ĐH Khoa học Tự nhiên. Đủ 5 thành viên (Dũng, Quỳnh, Phú, Lộc, Thịnh) trước buổi báo cáo tiến độ.',
  },
];

const G = {
  I: 'Các mốc thời gian & quản lý nhóm',
  II: 'Sản phẩm app HLSG',
  III: 'Website nhóm',
  IV: 'Video',
  V: 'Poster',
  VI: 'Slide báo cáo cuối cùng',
  VII: 'Cuốn báo cáo',
  VIII: 'Tổng duyệt & nộp bài',
};
const it = (group: string, stt: string, name: string, owner: string, support: string, start: string, end: string, status: Status): ProgressItem => ({
  group,
  stt,
  name,
  owner,
  support,
  start,
  end,
  status,
});

export const DEFAULT_PROGRESS: Progress = {
  asOf: '11/11/2026',
  note: 'Theo Gantt chart của nhóm (kỳ 28/10 – 01/12/2026), cập nhật ngày báo cáo tiến độ.',
  items: [
    it(G.I, '1.1', 'Báo cáo ý tưởng', 'Cả nhóm', '', '28/10', '28/10', 'done'),
    it(G.I, '1.2', 'Báo cáo tiến độ', 'Cả nhóm', '', '11/11', '11/11', 'doing'),
    it(G.I, '1.3', 'Hạn nộp sản phẩm cuối', 'Cả nhóm', '', '01/12', '01/12', 'todo'),
    it(G.I, '1.4', 'Biên bản / hợp đồng thành lập nhóm', 'Quỳnh', 'Cả nhóm', '28/10', '29/10', 'done'),
    it(G.I, '1.5', 'Quản lý nhóm, theo dõi tiến độ, cập nhật Gantt', 'Quỳnh', 'Cả nhóm', '28/10', '01/12', 'doing'),
    it(G.I, '1.6', 'Họp nhóm hằng tuần và viết biên bản', 'Thịnh', 'Quỳnh', '28/10', '01/12', 'doing'),
    it(G.I, '1.7', 'Quản lý thư mục tài liệu chung (Drive)', 'Quỳnh', 'Cả nhóm', '28/10', '01/12', 'doing'),
    it(G.II, '2.1', 'Phân tích yêu cầu, thiết kế tính năng và giao diện', 'Dũng', 'Phú, Quỳnh', '28/10', '02/11', 'done'),
    it(G.II, '2.2', 'Lập trình prototype app', 'Dũng', '', '30/10', '09/11', 'done'),
    it(G.II, '2.3', 'Kiểm thử và hoàn thiện bản prototype', 'Dũng', 'Cả nhóm', '08/11', '10/11', 'done'),
    it(G.II, '2.4', 'Bảo trì, chỉnh sửa app theo góp ý', 'Dũng', '', '12/11', '01/12', 'doing'),
    it(G.III, '3.1', 'Xây dựng website thông tin nhóm', 'Dũng', 'Cả nhóm', '02/11', '10/11', 'done'),
    it(G.III, '3.2', 'Bảo trì, cập nhật website theo góp ý', 'Dũng', 'Thịnh', '12/11', '01/12', 'doing'),
    it(G.IV, '4.1', 'Lên ý tưởng và kịch bản video', 'Phú', 'Quỳnh', '28/10', '10/11', 'doing'),
    it(G.IV, '4.2', 'Chuẩn bị: storyboard, phân cảnh, tài nguyên', 'Phú', 'Cả nhóm', '12/11', '15/11', 'todo'),
    it(G.IV, '4.3', 'Quay cảnh / hoạt hình, quay demo app', 'Phú', 'Dũng, Lộc', '14/11', '21/11', 'todo'),
    it(G.IV, '4.4', 'Lồng tiếng, dựng, hậu kỳ, phụ đề tiếng Việt', 'Phú', 'Thịnh', '20/11', '25/11', 'todo'),
    it(G.IV, '4.5', 'Duyệt nội bộ, chỉnh sửa, đăng YouTube', 'Quỳnh', 'Cả nhóm', '25/11', '27/11', 'todo'),
    it(G.V, '5.1', 'Thiết kế poster quảng cáo video', 'Thịnh', 'Phú', '13/11', '20/11', 'todo'),
    it(G.V, '5.2', 'Góp ý, chỉnh sửa và chốt poster', 'Thịnh', 'Quỳnh', '21/11', '24/11', 'todo'),
    it(G.VI, '6.1', 'Soạn slide báo cáo cuối cùng', 'Quỳnh', 'Lộc', '24/11', '28/11', 'todo'),
    it(G.VI, '6.2', 'Tập dượt trình bày và chỉnh sửa slide', 'Cả nhóm', 'Quỳnh', '29/11', '30/11', 'todo'),
    it(G.VII, '7.1', 'Thực hiện các khảo sát', 'Lộc, Quỳnh', 'Cả nhóm', '05/11', '11/11', 'todo'),
    it(G.VII, '7.2', 'Đặt vấn đề → Sản phẩm (website, thư mục chia sẻ)', 'Lộc, Quỳnh', 'Phú, Thịnh', '05/11', '15/11', 'doing'),
    it(G.VII, '7.3', 'Sản phẩm (video, poster) → Kết luận', 'Lộc, Quỳnh', 'Phú, Thịnh', '16/11', '28/11', 'todo'),
    it(G.VII, '7.4', 'Hoàn thiện định dạng và các phần phụ của cuốn báo cáo', 'Lộc, Quỳnh', 'Thịnh', '26/11', '30/11', 'todo'),
    it(G.VIII, '8.1', 'Tổng duyệt sản phẩm, đối chiếu yêu cầu đề bài', 'Quỳnh', 'Cả nhóm', '30/11', '01/12', 'todo'),
  ],
};

export const count = (items: ProgressItem[]) => ({
  done: items.filter((x) => x.status === 'done').length,
  doing: items.filter((x) => x.status === 'doing').length,
  todo: items.filter((x) => x.status === 'todo').length,
  total: items.length,
});
