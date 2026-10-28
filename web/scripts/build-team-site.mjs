// Builds the group website (Nhóm 8 – Kỹ năng mềm) as plain static pages into web/public/nhom/ :
// served at incident404.com/nhom and published on GitLab Pages. Edit the DATA block, then run:
//   node web/scripts/build-team-site.mjs
// Photos: put JPG/PNG files in web/public/nhom/anh/ and set `photo` below (e.g. 'anh/dung.jpg'); until then each person
// gets a drawn placeholder with their initials.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'nhom');
const TODO = '<span class="todo">(nhóm cập nhật)</span>';

// ============================ DATA ============================
const GROUP = {
  name: 'Nhóm 8',
  course: 'Kỹ năng mềm · Học kỳ I, năm học 2026/2027',
  school: 'Trường Đại học Khoa học Tự nhiên – ĐHQG-HCM',
  lecturer: 'Thầy Đặng Hoài Thương',
  product: { name: 'HLSG – Hết Lạc Sài Gòn', url: 'https://incident404.com', repo: 'https://gitlab.com/cttdung2620/TrackerRT' },
  motto: 'Đi đúng đường, đến đúng giờ – cùng nhau.',
  intro:
    'Nhóm 8 gồm 5 sinh viên cùng thực hiện đồ án cuối kỳ môn Kỹ năng mềm. Sản phẩm của nhóm là HLSG – Hết Lạc Sài Gòn: bản đồ giao thông thời gian thực cho TP. HCM, giúp người dân biết chỗ nào đang rào chắn do thi công metro, tìm đường né và tránh dồn vào cùng một tuyến.',
  groupPhoto: null, // e.g. 'anh/nhom.jpg'
};

const MEMBERS = [
  {
    slug: 'cao-tran-tien-dung',
    name: 'Cao Trần Tiến Dũng',
    role: 'Kỹ thuật & sản phẩm',
    part: 'Phần "Kỹ thuật": phương thức hoạt động, tìm đường né công trình, cập nhật và chia luồng.',
    did: [
      'Xây dựng sản phẩm: website, ứng dụng Android, đồng hồ Wear OS, máy chủ và dữ liệu (cùng công cụ AI Claude Code).',
      'Chịu trách nhiệm kiểm tra, vận hành và phát hành các phiên bản.',
      'Đề xuất các ý tưởng bổ sung ngoài mindmap (không cần đăng nhập, A*, tìm kiếm viết tắt, Wear OS…).',
    ],
    photo: null,
  },
  {
    slug: 'tran-le-diem-quynh',
    name: 'Trần Lê Diễm Quỳnh',
    role: 'Ý nghĩa · Tổng hợp & biên tập',
    part: 'Phần "Ý nghĩa": tác động với người dùng và với xã hội; tổng hợp, proofread, định dạng báo cáo.',
    did: ['Đề xuất cấu trúc báo cáo nhóm và phân công các phần.', 'Tổng hợp, rà soát và định dạng báo cáo cuối cùng.'],
    photo: null,
  },
  {
    slug: 'lam-gia-phu',
    name: 'Lâm Gia Phú',
    role: 'Giải pháp',
    part: 'Phần "Giải pháp": tính năng chính, định hướng phát triển.',
    did: ['Xây dựng nhánh "Giải pháp" của mindmap.', 'Đề xuất "khởi động nhẹ": mở app là bản đồ chạy ngay, các lớp phụ bật sau.'],
    photo: null,
  },
  {
    slug: 'nguyen-tran-trieu-loc',
    name: 'Nguyễn Trần Triệu Lộc',
    role: 'Tính sáng tạo & tính mới',
    part: 'Phần "Tính sáng tạo & tính mới": ưu điểm vượt trội, so sánh với Google Maps và Waze.',
    did: ['Xây dựng nhánh "Tính sáng tạo & tính mới" của mindmap.'],
    photo: null,
  },
  {
    slug: 'nguyen-cong-phuc-thinh',
    name: 'Nguyễn Công Phúc Thịnh',
    role: 'Đặt vấn đề',
    part: 'Phần "Đặt vấn đề": hệ thống metro, thực trạng, các giải pháp hiện có và nhược điểm.',
    did: ['Xây dựng nhánh "Đặt vấn đề" của mindmap: số liệu metro, trọng điểm thi công.'],
    photo: null,
  },
];

const ACTIVITIES = [
  ['16/10/2026', 'Chốt nội dung đồ án', 'Cả nhóm thống nhất ý tưởng: bản đồ theo dõi thời gian thực, cảnh báo đoạn thi công metro, chọn đường khác, chia tách đám đông. Ghim các nguồn bản đồ để cân nhắc.'],
  ['16/10/2026', 'Lập mindmap 5 nhánh', 'Đặt vấn đề – Giải pháp – Kỹ thuật – Tính sáng tạo & tính mới – Ý nghĩa; mỗi nhánh một người phụ trách.'],
  ['17/10/2026', 'Phiên bản đầu tiên', 'Bản đồ thời gian thực, báo cáo cộng đồng có AI duyệt, tìm đường chia luồng (v1.0.0).'],
  ['21/10/2026', 'Phản hồi của giảng viên', 'Thầy đồng ý chủ trương, yêu cầu minh chứng quy trình và minh bạch khi dùng AI → nhóm lập tài liệu minh chứng.'],
  ['21/10/2026', 'Chuyển sang GitLab', 'Mã nguồn, CI/CD, Wiki, CHANGELOG; mỗi thay đổi có thời gian và người chịu trách nhiệm.'],
  ['25–26/10/2026', 'Chuẩn bị phát hành', 'Bản ký số cho Google Play, chính sách quyền riêng tư, cài trên iPhone qua Safari.'],
  ['28/10/2026', 'Đổi tên HLSG', 'Tên mới "Hết Lạc Sài Gòn", logo mới, bảng xếp hạng đóng góp, tiến độ metro.'],
];
// ==============================================================

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const initials = (name) => name.split(/\s+/).slice(-2).map((w) => w[0]).join('').toUpperCase();
const COLORS = ['#ffb020', '#2ee6a6', '#5b8cff', '#f472b6', '#a78bfa'];
const placeholder = (name, i, size = 160) =>
  `<svg class="ph" viewBox="0 0 100 100" width="${size}" height="${size}" role="img" aria-label="Ảnh ${esc(name)} (chưa có)"><rect width="100" height="100" rx="50" fill="${COLORS[i % COLORS.length]}"/><text x="50" y="58" text-anchor="middle" font-size="34" font-weight="800" fill="#0b1220" font-family="Segoe UI, Arial, sans-serif">${initials(name)}</text></svg>`;
const photo = (m, i, size, prefix = '') => (m.photo ? `<img class="ph" src="${prefix}${esc(m.photo)}" alt="Ảnh ${esc(m.name)}" width="${size}" height="${size}">` : placeholder(m.name, i, size));

// Team logo: an "8" drawn as two road loops meeting at an interchange, in the product's amber and ink.
const LOGO = `<svg class="logo" viewBox="0 0 64 64" width="64" height="64" role="img" aria-label="Logo Nhóm 8"><rect width="64" height="64" rx="16" fill="#0b1220"/><circle cx="32" cy="21" r="10" fill="none" stroke="#ffb020" stroke-width="5"/><circle cx="32" cy="43" r="12" fill="none" stroke="#ffb020" stroke-width="5"/><circle cx="32" cy="31.5" r="3.4" fill="#2ee6a6"/></svg>`;

const page = (title, body, prefix = '') => `<!doctype html>
<html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(GROUP.name)} – ${esc(GROUP.course)}. ${esc(GROUP.product.name)}.">
<link rel="icon" href="${prefix}logo.svg" type="image/svg+xml"><link rel="stylesheet" href="${prefix}style.css"></head>
<body><header class="top"><a class="brand" href="${prefix}index.html">${LOGO}<span><b>${esc(GROUP.name)}</b><small>${esc(GROUP.course)}</small></span></a>
<nav><a href="${prefix}index.html#gioi-thieu">Giới thiệu</a><a href="${prefix}index.html#thanh-vien">Thành viên</a><a href="${prefix}index.html#hinh-anh">Hình ảnh</a><a href="${prefix}index.html#hoat-dong">Hoạt động</a><a href="${prefix}hop-dong.html">Hợp đồng &amp; quy tắc</a><a href="${prefix}index.html#logo">Logo</a></nav></header>
<main>${body}</main>
<footer><p>${esc(GROUP.name)} · ${esc(GROUP.school)} · Giảng viên: ${esc(GROUP.lecturer)}</p><p>Sản phẩm: <a href="${GROUP.product.url}">${esc(GROUP.product.name)}</a> · Mã nguồn: <a href="${GROUP.product.repo}">GitLab</a></p></footer>
</body></html>
`;

const home = page(
  `${GROUP.name} – ${GROUP.product.name}`,
  `
<section class="hero" id="gioi-thieu"><div>${LOGO}<h1>${esc(GROUP.name)}</h1><p class="motto">${esc(GROUP.motto)}</p><p>${esc(GROUP.intro)}</p>
<p class="cta"><a class="btn" href="${GROUP.product.url}">Mở HLSG</a><a class="btn btn--ghost" href="${GROUP.product.repo}">Mã nguồn & quá trình</a></p></div></section>
<section><h2>Thông tin chung</h2><dl class="facts"><dt>Môn học</dt><dd>${esc(GROUP.course)}</dd><dt>Trường</dt><dd>${esc(GROUP.school)}</dd><dt>Giảng viên</dt><dd>${esc(GROUP.lecturer)}</dd><dt>Số thành viên</dt><dd>${MEMBERS.length}</dd><dt>Sản phẩm</dt><dd><a href="${GROUP.product.url}">${esc(GROUP.product.name)}</a> – bản đồ giao thông thời gian thực cho TP. HCM (web, Android, iPhone, Wear OS)</dd></dl></section>
<section id="thanh-vien"><h2>Thành viên</h2><div class="grid">${MEMBERS.map(
    (m, i) => `<a class="card member" href="thanh-vien/${m.slug}.html">${photo(m, i, 120)}<b>${esc(m.name)}</b><span>${esc(m.role)}</span></a>`,
  ).join('')}</div></section>
<section id="hinh-anh"><h2>Hình ảnh nhóm</h2><div class="gallery">${
    GROUP.groupPhoto ? `<img src="${esc(GROUP.groupPhoto)}" alt="Ảnh Nhóm 8">` : `<div class="ph-wide">Ảnh cả nhóm ${TODO}<small>Đặt file vào web/public/nhom/anh/ rồi sửa groupPhoto trong build-team-site.mjs</small></div>`
  }${MEMBERS.map((m, i) => `<figure>${photo(m, i, 140)}<figcaption>${esc(m.name)}</figcaption></figure>`).join('')}</div></section>
<section id="hoat-dong"><h2>Hoạt động thực hành / làm nhóm</h2><ol class="timeline">${ACTIVITIES.map(([d, t, x]) => `<li><time>${esc(d)}</time><b>${esc(t)}</b><p>${esc(x)}</p></li>`).join('')}</ol>
<p class="note">Toàn bộ lịch sử làm việc (thời gian, nội dung, người chịu trách nhiệm) xem trong <a href="${GROUP.product.repo}/-/commits/main">lịch sử commit</a> và <a href="${GROUP.product.repo}/-/blob/main/docs/MINH-CHUNG-DO-AN.md">tài liệu minh chứng</a>.</p></section>
<section><h2>Hợp đồng thành lập, quy tắc và kế hoạch giao tiếp</h2><p><a class="btn" href="hop-dong.html">Xem hợp đồng nhóm</a></p></section>
<section id="logo"><h2>Logo nhóm</h2><div class="logos"><div>${LOGO.replace('width="64" height="64"', 'width="160" height="160"')}<p><b>Logo Nhóm 8</b>: số 8 vẽ bằng hai vòng đường giao nhau như một nút giao thông; chấm xanh ở giữa là điểm gặp nhau của cả nhóm.</p></div><div><img src="hlsg.svg" width="160" height="160" alt="Logo HLSG"><p><b>Logo sản phẩm HLSG</b>: ghim bản đồ (không lạc) với con đường hình chữ S (Sài Gòn) từ điểm xuất phát đến đích.</p></div></div></section>`,
);

const memberPage = (m, i) =>
  page(
    `${m.name} – ${GROUP.name}`,
    `<p><a href="../index.html#thanh-vien">← Thành viên</a></p>
<article class="profile">${photo(m, i, 180, '../')}<div><h1>${esc(m.name)}</h1><p class="role">${esc(m.role)}</p>
<dl class="facts"><dt>MSSV</dt><dd>${TODO}</dd><dt>Phụ trách trong báo cáo</dt><dd>${esc(m.part)}</dd><dt>Liên hệ</dt><dd>${TODO}</dd><dt>Thế mạnh / sở thích</dt><dd>${TODO}</dd></dl></div></article>
<section><h2>Đóng góp</h2><ul>${m.did.map((d) => `<li>${esc(d)}</li>`).join('')}</ul></section>
<section><h2>Các thành viên khác</h2><div class="grid">${MEMBERS.filter((x) => x !== m)
      .map((x) => `<a class="card member" href="${x.slug}.html">${photo(x, MEMBERS.indexOf(x), 80, '../')}<b>${esc(x.name)}</b><span>${esc(x.role)}</span></a>`)
      .join('')}</div></section>`,
    '../',
  );

const contract = page(
  `Hợp đồng nhóm – ${GROUP.name}`,
  `<h1>Hợp đồng thành lập nhóm, quy tắc và kế hoạch giao tiếp</h1>
<p class="draft">BẢN DỰ THẢO – các thành viên đọc, chỉnh sửa và ký xác nhận trước khi nộp.</p>
<section><h2>1. Thành lập</h2><p>Nhóm 8 được thành lập để thực hiện đồ án cuối kỳ môn ${esc(GROUP.course)}, ${esc(GROUP.school)}. Mục tiêu: hoàn thành sản phẩm ${esc(GROUP.product.name)} và báo cáo đúng hạn, đúng yêu cầu của giảng viên.</p></section>
<section><h2>2. Thành viên và vai trò</h2><table><thead><tr><th>Thành viên</th><th>Vai trò</th><th>Phụ trách</th></tr></thead><tbody>${MEMBERS.map((m) => `<tr><td>${esc(m.name)}</td><td>${esc(m.role)}</td><td>${esc(m.part)}</td></tr>`).join('')}</tbody></table></section>
<section><h2>3. Quy tắc làm việc</h2><ol>
<li>Hoàn thành phần việc được giao đúng hạn nhóm đã thống nhất; nếu trễ, báo trước ít nhất 24 giờ và đề xuất cách bù.</li>
<li>Trả lời tin nhắn của nhóm trong vòng 24 giờ (trừ trường hợp đã báo bận).</li>
<li>Tôn trọng ý kiến của nhau; góp ý vào việc, không vào người.</li>
<li>Quyết định chung theo đa số; khi hoà, người phụ trách phần đó quyết định.</li>
<li>Minh bạch khi dùng AI: ghi rõ công cụ và phần đã dùng (xem tài liệu minh chứng).</li>
<li>Không sao chép nội dung của người khác mà không ghi nguồn.</li>
</ol></section>
<section><h2>4. Xử lý khi vi phạm</h2><ol><li>Lần 1: nhắc nhở trong nhóm.</li><li>Lần 2: điều chỉnh lại phân công và ghi nhận vào bảng đánh giá đóng góp.</li><li>Nghiêm trọng hoặc lặp lại: báo giảng viên.</li></ol></section>
<section><h2>5. Kế hoạch giao tiếp</h2><table><thead><tr><th>Kênh</th><th>Dùng cho</th></tr></thead><tbody>
<tr><td>Nhóm chat chung ${TODO}</td><td>Trao đổi hằng ngày, phân công, nhắc hạn</td></tr>
<tr><td>Họp nhóm ${TODO}</td><td>Chốt nội dung, rà tiến độ, chuẩn bị thuyết trình</td></tr>
<tr><td>GitLab (Wiki, CHANGELOG, commit)</td><td>Lưu mã nguồn, tài liệu, lịch sử thay đổi</td></tr>
<tr><td>Email giảng viên</td><td>Báo cáo tiến độ, hỏi ý kiến (đại diện nhóm gửi)</td></tr>
</tbody></table></section>
<section><h2>6. Ký xác nhận</h2><table class="sign"><thead><tr><th>Thành viên</th><th>Ngày</th><th>Chữ ký</th></tr></thead><tbody>${MEMBERS.map((m) => `<tr><td>${esc(m.name)}</td><td></td><td></td></tr>`).join('')}</tbody></table></section>`,
);

const css = `:root{--ink:#0b1220;--amber:#ffb020;--mint:#2ee6a6;--bg:#f5f7fb;--card:#fff;--line:#e2e7ee;--muted:#5b6577;--text:#0f172a}
@media (prefers-color-scheme:dark){:root{--bg:#0b111b;--card:#141c28;--line:#263244;--muted:#93a0b4;--text:#e8edf4}}
*{box-sizing:border-box}body{margin:0;font-family:"Segoe UI",system-ui,-apple-system,Roboto,Arial,sans-serif;background:var(--bg);color:var(--text);line-height:1.6}
a{color:#3b6fe0}.top{position:sticky;top:0;z-index:5;display:flex;flex-wrap:wrap;gap:10px 24px;align-items:center;justify-content:space-between;padding:10px 20px;background:var(--ink);color:#fff}
.top .brand{display:flex;gap:10px;align-items:center;color:#fff;text-decoration:none}.top .brand .logo{width:40px;height:40px}.top .brand span{display:grid;line-height:1.2}.top small{color:#aeb9cc}
.top nav{display:flex;flex-wrap:wrap;gap:4px 16px}.top nav a{color:#dce3ee;text-decoration:none;font-weight:600}.top nav a:hover{color:var(--amber)}
main{max-width:1000px;margin:0 auto;padding:24px 16px 40px}section{margin:36px 0}h1{font-size:34px;line-height:1.2;margin:8px 0}h2{font-size:24px;border:0;margin:0 0 14px}
.hero{background:var(--ink);color:#fff;border-radius:24px;padding:32px}.hero .logo{width:72px;height:72px}.motto{color:var(--amber);font-weight:700;font-size:18px}
.btn{display:inline-block;background:var(--amber);color:var(--ink);padding:10px 18px;border-radius:999px;font-weight:700;text-decoration:none;margin:4px 8px 4px 0}.btn--ghost{background:transparent;color:#fff;border:1px solid #fff6}
section:not(.hero) .btn--ghost{color:var(--text);border-color:var(--line)}
.facts{display:grid;grid-template-columns:max-content 1fr;gap:6px 18px;margin:0}.facts dt{font-weight:700;color:var(--muted)}.facts dd{margin:0}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:12px}.card{background:var(--card);border:1px solid var(--line);border-radius:18px;padding:16px;text-decoration:none;color:inherit;display:grid;justify-items:center;text-align:center;gap:6px;transition:transform .15s}.card:hover{transform:translateY(-2px)}.card span{color:var(--muted);font-size:14px}
.ph{border-radius:50%;object-fit:cover;display:block}.gallery{display:flex;flex-wrap:wrap;gap:14px;align-items:flex-start}.gallery figure{margin:0;display:grid;justify-items:center;gap:6px;font-size:14px}.gallery img{max-width:100%;border-radius:18px}
.ph-wide{flex:1 1 100%;min-height:180px;border:2px dashed var(--line);border-radius:18px;display:grid;place-content:center;text-align:center;color:var(--muted);padding:16px}.ph-wide small{display:block}
.todo{color:#c98400;font-style:italic}.timeline{list-style:none;padding:0 0 0 18px;border-left:3px solid var(--amber);margin:0}.timeline li{margin:0 0 16px;position:relative}.timeline li::before{content:"";position:absolute;left:-26px;top:6px;width:13px;height:13px;border-radius:50%;background:var(--mint)}
.timeline time{display:block;color:var(--muted);font-weight:700;font-size:14px}.timeline p{margin:2px 0 0}.note{color:var(--muted)}
.logos{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:16px}.logos>div{background:var(--card);border:1px solid var(--line);border-radius:18px;padding:18px}
table{width:100%;border-collapse:collapse;background:var(--card);border-radius:12px;overflow:hidden}th,td{border:1px solid var(--line);padding:8px 10px;text-align:left;vertical-align:top}th{background:var(--bg)}.sign td{height:44px}
.draft{background:#fff4d6;color:#7a5200;border-radius:12px;padding:10px 14px;font-weight:700}.profile{display:flex;flex-wrap:wrap;gap:24px;align-items:center}.role{color:var(--amber);font-weight:700;margin:0 0 10px}
footer{border-top:1px solid var(--line);padding:18px 16px;text-align:center;color:var(--muted);font-size:14px}footer p{margin:4px 0}
@media (max-width:600px){h1{font-size:28px}.hero{padding:22px}.facts{grid-template-columns:1fr}}`;

fs.mkdirSync(path.join(OUT, 'thanh-vien'), { recursive: true });
fs.mkdirSync(path.join(OUT, 'anh'), { recursive: true });
fs.writeFileSync(path.join(OUT, 'index.html'), home);
fs.writeFileSync(path.join(OUT, 'hop-dong.html'), contract);
fs.writeFileSync(path.join(OUT, 'style.css'), css);
fs.copyFileSync(path.join(OUT, '..', 'icon.svg'), path.join(OUT, 'hlsg.svg'));
fs.writeFileSync(path.join(OUT, 'logo.svg'), LOGO.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '));
if (!fs.existsSync(path.join(OUT, 'anh', 'README.txt')))
  fs.writeFileSync(path.join(OUT, 'anh', 'README.txt'), 'Ảnh nhóm và thành viên đặt ở đây (JPG/PNG, vuông, ~600x600), rồi sửa `photo` / `groupPhoto` trong web/scripts/build-team-site.mjs và chạy lại script.\n');
MEMBERS.forEach((m, i) => fs.writeFileSync(path.join(OUT, 'thanh-vien', `${m.slug}.html`), memberPage(m, i)));
console.log('team site written to', path.relative(process.cwd(), OUT), `(${MEMBERS.length} member pages)`);
