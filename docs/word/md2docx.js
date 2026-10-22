// Markdown -> Word for the TrackerRT docs, in a report style: Times New Roman 13 pt, framed cover page with the school
// and the team, a table of contents (filled in by Word), numbered headings in navy, tables with horizontal rules only,
// boxed code, header / footer with page numbers. `source` mode turns the reference tables into a numbered list.
// usage (needs `npm i docx` once):  node docs/word/md2docx.js <in.md> <out.docx> <title> <subtitle> [source]
// The table of contents is a Word field: fill it with  powershell -File docs/word/update-toc.ps1 <file.docx>  (or F9 in Word).
const fs = require('fs');
const path = require('path');
const {
  Document, Packer, Paragraph, TextRun, ExternalHyperlink, AlignmentType, LevelFormat, Table, TableRow, TableCell,
  WidthType, BorderStyle, Header, Footer, PageNumber, HeadingLevel, TableOfContents, TabStopType, TabStopPosition,
  SectionType, PageNumberSeparator,
} = require('docx');

const [, , input, output, title, subtitle, mode] = process.argv;
const SOURCE = mode === 'source';
const md = fs.readFileSync(input, 'utf8').replace(/\r\n/g, '\n');
const REPO = 'https://gitlab.com/cttdung2620/TrackerRT/-/blob/main/';
const relDir = path.posix.dirname(path.relative(path.resolve(__dirname, '../..'), path.resolve(input)).replace(/\\/g, '/'));

// ---- theme ----
const FONT = 'Times New Roman';
const MONO = 'Courier New';
const C = { navy: '1F3864', ink: '000000', grey: '595959', rule: '000000', light: 'A6A6A6' };
const BODY = 26; // 13 pt
const LINE = 312; // 1.3 line spacing
// A4, margins: left 3 cm, right 2 cm, top / bottom 2 cm
const MARGIN = { top: 1134, bottom: 1134, left: 1701, right: 1134, header: 567, footer: 567 };
const W = 11906 - MARGIN.left - MARGIN.right; // 9071

// ---- inline markdown ----
function inline(text, base = {}) {
  const out = [];
  // escaped markdown characters become private-use placeholders, restored when the text is written
  text = text.replace(/<br\s*\/?>/gi, ' ').replace(/\\([*_`|#\\-])/g, (_, ch) => String.fromCharCode(0xe000 + ch.charCodeAt(0)));
  const re = /(\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\)|`[^`]+`|\*[^*\s][^*]*\*|_[^_\s][^_]*_)/g;
  let last = 0;
  let m;
  const restore = (t) => t.replace(/[-]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xe000));
  const plain = (t, o = {}) => t && out.push(new TextRun({ text: restore(t), font: FONT, size: BODY, ...base, ...o }));
  while ((m = re.exec(text))) {
    plain(text.slice(last, m.index));
    const t = m[0];
    if (t.startsWith('**')) out.push(...inline(t.slice(2, -2), { ...base, bold: true }));
    else if (t.startsWith('`')) plain(t.slice(1, -1)); // Word versions are for readers: code names read as plain text
    else if (t.startsWith('[')) {
      const mm = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(t);
      let url = mm[2];
      if (!/^(https?:|mailto:)/.test(url)) url = url.startsWith('#') ? '' : REPO + path.posix.normalize(path.posix.join(relDir, url));
      if (url) out.push(new ExternalHyperlink({ link: url, children: inline(mm[1], { ...base, color: C.navy, underline: {} }) }));
      else out.push(...inline(mm[1], base));
    } else out.push(...inline(t.slice(1, -1), { ...base, italics: true }));
    last = m.index + t.length;
  }
  plain(text.slice(last));
  return out;
}
const body = (children, o = {}) => new Paragraph({ children, alignment: AlignmentType.JUSTIFIED, spacing: { after: 120, line: LINE }, indent: { firstLine: 0 }, ...o });

// ---- blocks ----
const lines = md.split('\n');
const blocks = [];
let i = 0;
let docTitle = null;
while (i < lines.length) {
  const l = lines[i];
  if (!l.trim()) { i++; continue; }
  let m;
  if ((m = /^(#{1,4})\s+(.*)$/.exec(l))) {
    const level = m[1].length;
    if (level === 1 && docTitle === null) { docTitle = m[2]; i++; continue; } // the cover shows the title
    blocks.push({ type: 'h', level, text: m[2] });
    i++;
  } else if (l.startsWith('```')) {
    const code = [];
    i++;
    while (i < lines.length && !lines[i].startsWith('```')) code.push(lines[i++]);
    i++;
    blocks.push({ type: 'code', code });
  } else if (l.trim().startsWith('|')) {
    const rows = [];
    while (i < lines.length && lines[i].trim().startsWith('|')) {
      const cells = lines[i].trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((c) => c.trim());
      if (!cells.every((c) => /^:?-{2,}:?$/.test(c))) rows.push(cells);
      i++;
    }
    blocks.push({ type: 'table', rows });
  } else if (/^\s*([-*]|\d+\.)\s+/.test(l)) {
    const items = [];
    while (i < lines.length && (/^\s*([-*]|\d+\.)\s+/.test(lines[i]) || (/^\s{2,}\S/.test(lines[i]) && items.length))) {
      const mm = /^(\s*)([-*]|\d+\.)\s+(.*)$/.exec(lines[i]);
      if (mm) items.push({ level: mm[1].length >= 2 ? 1 : 0, ordered: /\d/.test(mm[2]), text: mm[3] });
      else items[items.length - 1].text += ' ' + lines[i].trim();
      i++;
    }
    blocks.push({ type: 'list', items });
  } else if (l.startsWith('>')) {
    const q = [];
    while (i < lines.length && lines[i].startsWith('>')) q.push(lines[i++].replace(/^>\s?/, ''));
    blocks.push({ type: 'quote', text: q.join(' ') });
  } else if (/^-{3,}$/.test(l.trim())) {
    blocks.push({ type: 'hr' });
    i++;
  } else {
    const p = [];
    while (i < lines.length && lines[i].trim() && !/^(#{1,4}\s|```|\s*\||\s*([-*]|\d+\.)\s+|>|-{3,}$)/.test(lines[i])) p.push(lines[i++].trim());
    blocks.push({ type: 'p', text: p.join(' ') });
  }
}

// ---- rendering ----
const thick = { style: BorderStyle.SINGLE, size: 12, color: C.rule };
const thin = { style: BorderStyle.SINGLE, size: 4, color: C.rule };
const none = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
let numberedList = 0;
let refNo = 0;
let tableNo = 0;

/** Tables with horizontal rules only: thick above and below, thin under the header. */
function table(rows) {
  const n = Math.max(...rows.map((r) => r.length));
  const len = Array.from({ length: n }, (_, c) => Math.max(...rows.map((r, ri) => (r[c] ?? '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').length * (ri === 0 ? 2 : 1))));
  const capped = len.map((x) => Math.min(Math.max(x, 6), 90));
  const sum = capped.reduce((a, b) => a + b, 0);
  let widths = capped.map((x) => Math.max(Math.round((x / sum) * W), Math.round(W * 0.1)));
  const k = W / widths.reduce((a, b) => a + b, 0);
  widths = widths.map((x) => Math.floor(x * k));
  widths[widths.length - 1] += W - widths.reduce((a, b) => a + b, 0);
  const last = rows.length - 1;
  return new Table({
    width: { size: W, type: WidthType.DXA },
    columnWidths: widths,
    borders: { top: none, bottom: none, left: none, right: none, insideHorizontal: none, insideVertical: none },
    rows: rows.map(
      (r, ri) =>
        new TableRow({
          tableHeader: ri === 0,
          cantSplit: true,
          children: widths.map(
            (w, c) =>
              new TableCell({
                width: { size: w, type: WidthType.DXA },
                borders: { top: ri === 0 ? thick : none, bottom: ri === 0 ? thin : ri === last ? thick : none, left: none, right: none },
                margins: { top: 50, bottom: 50, left: 90, right: 90 },
                children: [new Paragraph({ spacing: { after: 0, line: 276 }, children: inline(r[c] ?? '', ri === 0 ? { bold: true, size: BODY - 2 } : { size: BODY - 2 }) })],
              }),
          ),
        }),
    ),
  });
}

/** source.md: each reference row as a numbered entry with a hanging indent, then its details in italics. */
function references(rows) {
  const [head, ...rest] = rows;
  const nameCol = head.findIndex((h) => /nguồn|tài liệu|thành phần|dịch vụ/i.test(h));
  const out = [];
  for (const r of rest) {
    refNo++;
    out.push(
      new Paragraph({
        keepNext: true,
        alignment: AlignmentType.LEFT, // long URLs would stretch the words of a justified line
        spacing: { before: 80, after: 0, line: LINE },
        indent: { left: 567, hanging: 567 },
        tabStops: [{ type: TabStopType.LEFT, position: 567 }],
        children: [new TextRun({ text: `[${refNo}]\t`, font: FONT, size: BODY }), ...inline(r[nameCol >= 0 ? nameCol : 1])],
      }),
    );
    const details = head
      .map((h, c) => (c === 0 || c === nameCol || !r[c] || /^#$/.test(h) ? null : { h, v: r[c] }))
      .filter(Boolean);
    details.forEach((d, k) =>
      out.push(
        new Paragraph({
          keepNext: k < details.length - 1,
          spacing: { after: k === details.length - 1 ? 60 : 0, line: 276 },
          indent: { left: 567 },
          children: [new TextRun({ text: `${d.h}: `, font: FONT, size: BODY - 3, italics: true, color: C.grey }), ...inline(d.v, { size: BODY - 3, color: C.grey })],
        }),
      ),
    );
  }
  return out;
}

const children = [];
for (const b of blocks) {
  if (b.type === 'h') {
    const heading = b.level === 2 ? HeadingLevel.HEADING_1 : b.level === 3 ? HeadingLevel.HEADING_2 : HeadingLevel.HEADING_3;
    children.push(new Paragraph({ heading, keepNext: true, children: inline(b.text.replace(/\\\*/g, '*'), { bold: true, color: C.navy, size: b.level === 2 ? 30 : b.level === 3 ? 27 : BODY, ...(b.level === 3 ? { italics: true } : {}) }) }));
  } else if (b.type === 'p') children.push(body(inline(b.text)));
  else if (b.type === 'quote')
    children.push(new Paragraph({ alignment: AlignmentType.JUSTIFIED, spacing: { after: 160, line: LINE }, indent: { left: 567, right: 567 }, children: inline(b.text, { italics: true, color: C.grey }) }));
  else if (b.type === 'hr') children.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 120, after: 120 }, children: [new TextRun({ text: '*   *   *', font: FONT, size: BODY, color: C.light })] }));
  else if (b.type === 'code') {
    const box = { style: BorderStyle.SINGLE, size: 4, color: C.light, space: 4 };
    b.code.forEach((line, k) =>
      children.push(
        new Paragraph({
          spacing: { after: k === b.code.length - 1 ? 160 : 0, before: k === 0 ? 80 : 0, line: 220 },
          border: { left: box, right: box, ...(k === 0 ? { top: box } : {}), ...(k === b.code.length - 1 ? { bottom: box } : {}) },
          indent: { left: 113, right: 113 },
          children: [new TextRun({ text: line.replace(/ /g, ' ') || ' ', font: 'Consolas', size: 13 })],
        }),
      ),
    );
  } else if (b.type === 'list') {
    const ref = `num${numberedList++}`;
    for (const it of b.items)
      children.push(new Paragraph({ alignment: AlignmentType.JUSTIFIED, numbering: { reference: it.ordered ? ref : 'bullets', level: it.level }, spacing: { after: 60, line: LINE }, children: inline(it.text) }));
    children.push(new Paragraph({ spacing: { after: 40 } }));
  } else if (b.type === 'table') {
    if (SOURCE && b.rows[0].length >= 3) children.push(...references(b.rows));
    else {
      tableNo++;
      children.push(table(b.rows), new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 60, after: 200 }, children: [new TextRun({ text: `Bảng ${tableNo}`, font: FONT, size: BODY - 4, italics: true, color: C.grey })] }));
    }
  }
}

// ---- cover (own section, framed, no header / footer) ----
const center = (text, o = {}, p = {}) => new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 0 }, ...p, children: [new TextRun({ text, font: FONT, size: BODY, ...o })] });
const cover = [
  center('ĐẠI HỌC QUỐC GIA THÀNH PHỐ HỒ CHÍ MINH', { size: 26 }),
  center('TRƯỜNG ĐẠI HỌC KHOA HỌC TỰ NHIÊN', { size: 26, bold: true }),
  center('──────────────', { color: C.navy }, { spacing: { after: 1200 } }),
  center('ĐỒ ÁN CUỐI KỲ I · MÔN KỸ NĂNG MỀM', { size: 26, bold: true, color: C.navy }, { spacing: { after: 600 } }),
  center('TRACKERRT', { size: 64, bold: true, color: C.navy }, { spacing: { after: 120 } }),
  center('Bản đồ số cho công dân TP. Hồ Chí Minh', { size: 30, italics: true }, { spacing: { after: 900 } }),
  center(title.toUpperCase(), { size: 34, bold: true }, { spacing: { after: 160 } }),
  center(subtitle, { size: 26, italics: true, color: C.grey }, { spacing: { after: 1300 } }),
  new Paragraph({
    spacing: { after: 60 },
    indent: { left: 2268 },
    children: [new TextRun({ text: 'Nhóm thực hiện: ', font: FONT, size: BODY, bold: true }), new TextRun({ text: 'Nhóm 8', font: FONT, size: BODY })],
  }),
  ...['Cao Trần Tiến Dũng', 'Trần Lê Diễm Quỳnh', 'Lâm Gia Phú', 'Nguyễn Trần Triệu Lộc', 'Nguyễn Công Phúc Thịnh'].map(
    (n) => new Paragraph({ spacing: { after: 0 }, indent: { left: 2835 }, children: [new TextRun({ text: `–  ${n}`, font: FONT, size: BODY })] }),
  ),
  new Paragraph({ spacing: { before: 120, after: 0 }, indent: { left: 2268 }, children: [new TextRun({ text: 'Giảng viên hướng dẫn: ', font: FONT, size: BODY, bold: true }), new TextRun({ text: 'Thầy Đặng Hoài Thương', font: FONT, size: BODY })] }),
  center(`TP. Hồ Chí Minh, tháng ${Number(new Date().getMonth()) + 1} năm ${new Date().getFullYear()}`, { size: 26, italics: true }, { spacing: { before: 1400 } }),
];

const tocPage = [
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 240 }, children: [new TextRun({ text: 'MỤC LỤC', font: FONT, size: 32, bold: true, color: C.navy })] }),
  new TableOfContents('Mục lục', { hyperlink: true, headingStyleRange: '1-2' }),
  new Paragraph({ pageBreakBefore: true, spacing: { after: 0 }, children: [] }),
];

const bulletLevels = [
  { level: 0, format: LevelFormat.BULLET, text: '–', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 567, hanging: 283 } } } },
  { level: 1, format: LevelFormat.BULLET, text: '+', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 1021, hanging: 283 } } } },
];
const numLevels = [
  { level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 567, hanging: 340 } } } },
  { level: 1, format: LevelFormat.LOWER_LETTER, text: '%2)', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 1021, hanging: 340 } } } },
];
const frame = { style: BorderStyle.DOUBLE, size: 6, color: C.navy, space: 24 };

const doc = new Document({
  creator: 'Nhóm 8 – TrackerRT',
  title,
  styles: {
    default: { document: { run: { font: FONT, size: BODY } } },
    paragraphStyles: [
      { id: 'Heading1', name: 'Heading 1', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { font: FONT, size: 30, bold: true, color: C.navy }, paragraph: { spacing: { before: 360, after: 160 }, keepNext: true, outlineLevel: 0 } },
      { id: 'Heading2', name: 'Heading 2', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { font: FONT, size: 27, bold: true, italics: true, color: C.navy }, paragraph: { spacing: { before: 240, after: 120 }, keepNext: true, outlineLevel: 1 } },
      { id: 'Heading3', name: 'Heading 3', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { font: FONT, size: BODY, bold: true, color: C.navy }, paragraph: { spacing: { before: 200, after: 100 }, keepNext: true, outlineLevel: 2 } },
    ],
  },
  numbering: {
    config: [
      { reference: 'bullets', levels: bulletLevels },
      ...Array.from({ length: Math.max(numberedList, 1) }, (_, k) => ({ reference: `num${k}`, levels: numLevels })),
    ],
  },
  sections: [
    {
      properties: {
        page: {
          size: { width: 11906, height: 16838 },
          margin: MARGIN,
          borders: { pageBorderTop: frame, pageBorderBottom: frame, pageBorderLeft: frame, pageBorderRight: frame, pageBorders: { display: 'allPages', offsetFrom: 'text', zOrder: 'front' } },
        },
        verticalAlign: 'center',
      },
      children: cover,
    },
    {
      properties: { type: SectionType.NEXT_PAGE, page: { size: { width: 11906, height: 16838 }, margin: MARGIN, pageNumbers: { start: 1, separator: PageNumberSeparator.HYPHEN } } },
      headers: {
        default: new Header({
          children: [
            new Paragraph({
              tabStops: [{ type: TabStopType.RIGHT, position: TabStopPosition.MAX }],
              border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: C.light, space: 4 } },
              children: [new TextRun({ text: 'TrackerRT – Nhóm 8', font: FONT, size: 20, italics: true, color: C.grey }), new TextRun({ text: `\t${title}`, font: FONT, size: 20, italics: true, color: C.grey })],
            }),
          ],
        }),
      },
      footers: {
        default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ children: [PageNumber.CURRENT], font: FONT, size: 22 })] })] }),
      },
      children: [...tocPage, ...children],
    },
  ],
});

Packer.toBuffer(doc).then((buf) => {
  fs.writeFileSync(output, buf);
  console.log(`${output}: ${blocks.length} blocks, ${refNo} references, ${tableNo} tables, ${Math.round(buf.length / 1024)} KB`);
});
