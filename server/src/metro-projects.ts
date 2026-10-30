/**
 * Construction status of Ho Chi Minh City's metro lines, as reported by the press (no official open data exists).
 * Every item names its sources; where reports disagree the text says so. Update `updatedAt` with each revision.
 */
export interface MetroMilestone {
  date: string;
  vi: string;
  en: string;
}
export interface MetroProject {
  id: string;
  name: { vi: string; en: string };
  status: 'operating' | 'construction' | 'preparing' | 'planned';
  /** drawn on the maps and in the progress panel: kept clear of the traffic colours (green / amber / red), the routes,
   * HLSG coral and the report pin colours */
  colour: string;
  facts: { vi: string; en: string }[];
  milestones: MetroMilestone[];
  sources: { title: string; url: string }[];
}

export const METRO_UPDATED_AT = '2026-10-28';

export const METRO_PROJECTS: MetroProject[] = [
  {
    id: 'line-1',
    name: { vi: 'Tuyến số 1 Bến Thành – Suối Tiên', en: 'Line 1 Ben Thanh – Suoi Tien' },
    status: 'operating',
    colour: '#c026d3',
    facts: [
      { vi: 'Khai thác thương mại từ 22/12/2024.', en: 'In commercial service since 22 Dec 2024.' },
      { vi: 'Năm 2025: hơn 20,5 triệu lượt khách, vượt kế hoạch hơn 21%.', en: '2025: over 20.5 million riders, more than 21% above plan.' },
      { vi: 'Từ 1/2025 đến đầu 6/2026: hơn 30,35 triệu lượt khách.', en: 'Jan 2025 – early Jun 2026: over 30.35 million riders.' },
      { vi: 'Đang nghiên cứu kéo dài tuyến về sân bay Long Thành.', en: 'An extension to Long Thanh airport is being studied.' },
    ],
    milestones: [
      { date: '2024-12-22', vi: 'Bắt đầu khai thác thương mại', en: 'Commercial service starts' },
      { date: '2026-02', vi: '222.039 lượt khách trong 3 ngày cao điểm Tết Bính Ngọ', en: '222,039 riders over 3 peak Tet days' },
    ],
    sources: [
      { title: 'Nhân Dân – metro Bến Thành – Suối Tiên hơn 20,5 triệu lượt khách', url: 'https://nhandan.vn/tuyen-metro-ben-thanh-suoi-tien-thu-hut-hon-205-trieu-luot-hanh-khach-di-lai-post934653.html' },
      { title: 'VTC News – hơn 222.000 lượt khách đi metro trong 3 ngày Tết', url: 'https://vtcnews.vn/hon-222-000-luot-khach-di-metro-ben-thanh-suoi-tien-trong-3-ngay-tet-ar1003850.html' },
      { title: 'Wikipedia – HCMC Metro Line 1', url: 'https://en.wikipedia.org/wiki/HCMC_Metro_Line_1' },
    ],
  },
  {
    id: 'line-2',
    name: { vi: 'Tuyến số 2 Bến Thành – Tham Lương', en: 'Line 2 Ben Thanh – Tham Luong' },
    status: 'construction',
    colour: '#6d28d9',
    facts: [
      { vi: 'Dài khoảng 11,3 km, hơn 9 km đi ngầm; tổng mức đầu tư hơn 55.000 tỷ đồng.', en: 'About 11.3 km, over 9 km underground; over 55,000 billion VND.' },
      { vi: 'Tổng thầu: liên danh THACO – China Railway. Giải phóng mặt bằng đạt 100%.', en: 'General contractor: THACO – China Railway. Land clearance 100% done.' },
      {
        vi: 'Đang thi công đồng loạt các ga: Hòa Hưng, Lê Thị Riêng, Phạm Văn Hai, Bảy Hiền, Bà Quẹo, Phạm Văn Bạch – dọc Cách Mạng Tháng 8 và Trường Chinh có rào chắn.',
        en: 'Stations under construction: Hoa Hung, Le Thi Rieng, Pham Van Hai, Bay Hien, Ba Queo, Pham Van Bach – barriers along Cach Mang Thang 8 and Truong Chinh.',
      },
      { vi: 'Máy khoan hầm (TBM) dự kiến bắt đầu khoan quý III/2027 (tháng 8/2027).', en: 'Tunnel boring planned to start Q3 2027 (August 2027).' },
    ],
    milestones: [
      { date: '2026-01-15', vi: 'Khởi công', en: 'Groundbreaking' },
      { date: '2027-08', vi: 'Dự kiến bắt đầu khoan hầm', en: 'Tunnel boring planned to start' },
      { date: '2029-07-30', vi: 'Depot dự kiến đón đoàn tàu đầu tiên', en: 'Depot to receive the first train' },
      { date: '2030', vi: 'Mục tiêu đưa vào khai thác', en: 'Target opening' },
    ],
    sources: [
      { title: 'Hà Nội Online – khởi công tuyến metro số 2', url: 'https://hanoionline.vn/khoi-cong-tuyen-metro-so-2-ben-thanh-tham-luong-246381625.htm' },
      { title: 'Tuổi Trẻ – tổng thầu THACO – China Railway thi công metro số 2 ra sao?', url: 'https://tuoitre.vn/tong-thau-thaco-china-railway-dang-thi-cong-metro-so-2-ben-thanh-tham-luong-ra-sao-100260921165416114.htm' },
      { title: 'VOV Giao thông – tăng tốc hạng mục đầu tiên metro số 2', url: 'https://vovgiaothong.vn/newsaudio/tang-toc-thi-cong-hang-muc-dau-tien-tuyen-metro-so-2-ben-thanh-tham-luong-d52374.html' },
    ],
  },
  {
    id: 'can-gio',
    name: { vi: 'Tuyến Bến Thành – Cần Giờ', en: 'Ben Thanh – Can Gio line' },
    status: 'preparing',
    colour: '#0f766e',
    facts: [
      { vi: 'Nhà đầu tư VinSpeed (Vingroup), hình thức BOO.', en: 'Investor VinSpeed (Vingroup), BOO model.' },
      { vi: 'Thành phố yêu cầu bàn giao mặt bằng trước 2/9/2026.', en: 'The city required the land to be handed over before 2 Sep 2026.' },
      { vi: 'Mục tiêu khai thác cuối năm 2028; các nguồn báo chí chưa thống nhất về mốc khởi công và vốn đầu tư.', en: 'Target opening end of 2028; press reports differ on the start date and the cost.' },
    ],
    milestones: [
      { date: '2026-09-02', vi: 'Hạn bàn giao mặt bằng', en: 'Land handover deadline' },
      { date: '2028', vi: 'Mục tiêu khai thác', en: 'Target opening' },
    ],
    sources: [
      { title: 'VOV – chốt hạn bàn giao mặt bằng metro Bến Thành – Cần Giờ trước 2/9', url: 'https://vov.vn/kinh-te/tphcm-chot-han-ban-giao-mat-bang-metro-ben-thanh-can-gio-truoc-ngay-29-post1313724.vov' },
      { title: 'VnEconomy – phê duyệt tuyến và vị trí công trình metro Bến Thành – Cần Giờ', url: 'https://vneconomy.vn/tpho-chi-minh-phe-duyet-tuyen-va-vi-tri-cong-trinh-du-an-metro-ben-thanh-can-gio.htm' },
    ],
  },
  {
    id: 'line-6',
    name: { vi: 'Tuyến số 6 (giai đoạn 1) Tân Sơn Nhất – Phú Hữu', en: 'Line 6 (phase 1) Tan Son Nhat – Phu Huu' },
    status: 'planned',
    colour: '#854d0e',
    facts: [
      { vi: 'Dài 22,8 km, tổng mức đầu tư 86.529 tỷ đồng.', en: '22.8 km, 86,529 billion VND.' },
      { vi: 'Thành phố phấn đấu khởi công cuối năm 2026.', en: 'The city aims to break ground at the end of 2026.' },
    ],
    milestones: [{ date: '2026-12', vi: 'Phấn đấu khởi công', en: 'Target groundbreaking' }],
    sources: [
      { title: 'PLO – TP.HCM phấn đấu khởi công metro số 6 vào cuối năm 2026', url: 'https://plo.vn/tphcm-phan-dau-khoi-cong-metro-so-6-vao-cuoi-nam-2026-post911611.html' },
      { title: 'Tuổi Trẻ – tăng tốc thủ tục metro số 6 Tân Sơn Nhất – Phú Hữu', url: 'https://tuoitre.vn/tp-hcm-tang-toc-thu-tuc-lam-metro-so-6-doan-san-bay-tan-son-nhat-phu-huu-20260605072944188.htm' },
    ],
  },
  {
    id: 'thu-thiem-long-thanh',
    name: { vi: 'Tuyến Thủ Thiêm – Long Thành', en: 'Thu Thiem – Long Thanh line' },
    status: 'planned',
    colour: '#57534e',
    facts: [{ vi: 'Dài gần 46,5 km; dự kiến khởi công cuối 2026, hoàn thành 2030.', en: 'Almost 46.5 km; planned start end of 2026, completion 2030.' }],
    milestones: [
      { date: '2026-12', vi: 'Dự kiến khởi công', en: 'Planned groundbreaking' },
      { date: '2030', vi: 'Dự kiến hoàn thành', en: 'Planned completion' },
    ],
    sources: [{ title: 'VietnamNet – 7 tuyến metro trọng điểm', url: 'https://vietnamnet.vn/lo-dien-7-tuyen-metro-trong-diem-dua-tphcm-can-moc-200km-duong-sat-do-thi-2523188.html' }],
  },
];

export const METRO_VISION = {
  vi: 'Định hướng: 19 tuyến, khoảng 700 km đường sắt đô thị vào năm 2045.',
  en: 'Vision: 19 lines, about 700 km of urban rail by 2045.',
  source: { title: 'Znews – TP.HCM đặt mục tiêu 19 tuyến metro, 700 km vào năm 2045', url: 'https://znews.vn/tphcm-dat-muc-tieu-co-19-tuyen-metro-voi-700-km-vao-nam-2045-post1660889.html' },
};
