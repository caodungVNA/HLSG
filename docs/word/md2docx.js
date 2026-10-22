// Markdown -> Word for the TrackerRT docs, with a house style: cover page, coloured headings, shaded tables,
// code boxes, header / footer with page numbers. source mode turns the reference tables into numbered entries.
// usage (needs `npm i docx` once):  node docs/word/md2docx.js <in.md> <out.docx> <title> <subtitle> [source]
const fs = require('fs');
const path = require('path');
const {
  Document, Packer, Paragraph, TextRun, ExternalHyperlink, AlignmentType, LevelFormat, Table, TableRow, TableCell,
  WidthType, BorderStyle, ShadingType, Header, Footer, PageNumber, PageBreak, TabStopType,
} = require('docx');

const [, , input, output, title, subtitle, mode] = process.argv;
const SOURCE = mode === 'source';
const md = fs.readFileSync(input, 'utf8').replace(/\r\n/g, '\n');
const REPO = 'https://gitlab.com/cttdung2620/TrackerRT/-/blob/main/';
const relDir = path.posix.dirname(path.relative(path.resolve(__dirname, '../..'), path.resolve(input)).replace(/\\/g, '/'));

// ---- theme ----
const FONT = 'Segoe UI';
const MONO = 'Consolas';
const C = { teal: '0F766E', tealSoft: 'E6F4F1', navy: '1E3A5F', grey: '6B7280', line: 'CBD5E1', zebra: 'F8FAFC', code: 'F3F4F6' };
const BODY = 21; // 10.5 pt
const W = 9638; // A4 width 11906 - 2 x 1134 margins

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
    else if (t.startsWith('`')) plain(t.slice(1, -1), { font: MONO, size: BODY - 2, color: C.navy, shading: { type: ShadingType.CLEAR, fill: C.code, color: 'auto' } });
    else if (t.startsWith('[')) {
      const mm = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(t);
      let url = mm[2];
      if (!/^(https?:|mailto:)/.test(url)) url = url.startsWith('#') ? '' : REPO + path.posix.normalize(path.posix.join(relDir, url));
      if (url) out.push(new ExternalHyperlink({ link: url, children: inline(mm[1], { ...base, color: C.teal, underline: {} }) }));
      else out.push(...inline(mm[1], base));
    } else out.push(...inline(t.slice(1, -1), { ...base, italics: true }));
    last = m.index + t.length;
  }
  plain(text.slice(last));
  return out;
}
const para = (text, o = {}) => new Paragraph({ children: inline(text, o.run), spacing: { after: 120, line: 300 }, ...o.p });

// ---- blocks ----
const lines = md.split('\n');
const blocks = [];
const headings = [];
let i = 0;
let docTitle = null;
while (i < lines.length) {
  const l = lines[i];
  if (!l.trim()) { i++; continue; }
  let m;
  if ((m = /^(#{1,4})\s+(.*)$/.exec(l))) {
    const level = m[1].length;
    const text = m[2].replace(/\\\*/g, '*');
    if (level === 1 && docTitle === null) { docTitle = text; i++; continue; } // the cover shows it
    blocks.push({ type: 'h', level, text });
    if (level === 2) headings.push(text);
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
const border = { style: BorderStyle.SINGLE, size: 4, color: C.line };
const borders = { top: border, bottom: border, left: border, right: border };
let numberedList = 0;
let refNo = 0;

function table(rows) {
  const n = Math.max(...rows.map((r) => r.length));
  // column widths from content length (header counts double), min 9 %
  const len = Array.from({ length: n }, (_, c) => Math.max(...rows.map((r, ri) => (r[c] ?? '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').length * (ri === 0 ? 2 : 1))));
  const capped = len.map((x) => Math.min(Math.max(x, 6), 90));
  const sum = capped.reduce((a, b) => a + b, 0);
  let widths = capped.map((x) => Math.max(Math.round((x / sum) * W), Math.round(W * 0.09)));
  const k = W / widths.reduce((a, b) => a + b, 0);
  widths = widths.map((x) => Math.floor(x * k));
  widths[widths.length - 1] += W - widths.reduce((a, b) => a + b, 0);
  return new Table({
    width: { size: W, type: WidthType.DXA },
    columnWidths: widths,
    rows: rows.map(
      (r, ri) =>
        new TableRow({
          tableHeader: ri === 0,
          children: widths.map(
            (w, c) =>
              new TableCell({
                width: { size: w, type: WidthType.DXA },
                borders,
                margins: { top: 60, bottom: 60, left: 100, right: 100 },
                shading: ri === 0 ? { type: ShadingType.CLEAR, fill: C.teal, color: 'auto' } : ri % 2 === 0 ? { type: ShadingType.CLEAR, fill: C.zebra, color: 'auto' } : undefined,
                children: [new Paragraph({ spacing: { after: 0 }, children: inline(r[c] ?? '', ri === 0 ? { bold: true, color: 'FFFFFF', size: BODY - 1 } : { size: BODY - 1 }) })],
              }),
          ),
        }),
    ),
  });
}

/** source.md: every reference row as a numbered entry (name, then "label: value" lines) instead of a table. */
function references(rows) {
  const [head, ...body] = rows;
  const out = [];
  for (const r of body) {
    refNo++;
    const nameCol = head.findIndex((h) => /nguồn|tài liệu|thành phần|dịch vụ/i.test(h));
    const name = r[nameCol >= 0 ? nameCol : 1];
    out.push(
      new Paragraph({
        keepNext: true,
        spacing: { before: 100, after: 20 },
        indent: { left: 680, hanging: 680 },
        tabStops: [{ type: TabStopType.LEFT, position: 680 }],
        children: [new TextRun({ text: `[${refNo}]\t`, font: FONT, size: BODY, bold: true, color: C.teal }), ...inline(name, { bold: false })],
      }),
    );
    head.forEach((h, c) => {
      if (c === 0 || c === nameCol || !r[c] || /^#$/.test(h)) return;
      out.push(new Paragraph({ spacing: { after: 20 }, indent: { left: 680 }, children: [new TextRun({ text: `${h}: `, font: FONT, size: BODY - 2, color: C.grey }), ...inline(r[c], { size: BODY - 2 })] }));
    });
  }
  return out;
}

const children = [];
for (const b of blocks) {
  if (b.type === 'h') {
    if (b.level === 2) {
      children.push(
        new Paragraph({
          keepNext: true,
          spacing: { before: 360, after: 140 },
          border: { bottom: { style: BorderStyle.SINGLE, size: 12, color: C.teal, space: 4 } },
          children: inline(b.text, { bold: true, size: 30, color: C.teal }),
        }),
      );
    } else {
      children.push(new Paragraph({ keepNext: true, spacing: { before: 220, after: 100 }, children: inline(b.text, { bold: true, size: b.level === 3 ? 25 : 22, color: C.navy }) }));
    }
  } else if (b.type === 'p') children.push(para(b.text));
  else if (b.type === 'quote')
    children.push(
      new Paragraph({
        spacing: { after: 160 },
        indent: { left: 240 },
        border: { left: { style: BorderStyle.SINGLE, size: 24, color: C.teal, space: 10 } },
        shading: { type: ShadingType.CLEAR, fill: C.tealSoft, color: 'auto' },
        children: inline(b.text, { italics: true }),
      }),
    );
  else if (b.type === 'hr') children.push(new Paragraph({ border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: C.line, space: 1 } }, spacing: { after: 160 } }));
  else if (b.type === 'code')
    b.code.forEach((line, k) =>
      children.push(
        new Paragraph({
          spacing: { after: 0, before: k === 0 ? 80 : 0, line: 240 },
          shading: { type: ShadingType.CLEAR, fill: C.code, color: 'auto' },
          border: { left: { style: BorderStyle.SINGLE, size: 18, color: C.teal, space: 8 } },
          indent: { left: 160 },
          children: [new TextRun({ text: line.replace(/ /g, '\u00a0') || '\u00a0', font: MONO, size: 14 })],
        }),
      ),
    );
  else if (b.type === 'list') {
    const ref = b.items.some((x) => x.ordered) ? `num${numberedList++}` : 'bullets';
    for (const it of b.items)
      children.push(new Paragraph({ numbering: { reference: it.ordered ? ref : 'bullets', level: it.level }, spacing: { after: 60, line: 290 }, children: inline(it.text) }));
    children.push(new Paragraph({ spacing: { after: 60 } }));
  } else if (b.type === 'table') {
    if (SOURCE && b.rows[0].length >= 3) children.push(...references(b.rows));
    else children.push(table(b.rows), new Paragraph({ spacing: { after: 160 } }));
  }
}

// ---- cover ----
const date = new Date(Date.now() + 7 * 3_600_000).toISOString().slice(0, 10).split('-').reverse().join('/');
const cover = [
  new Paragraph({ spacing: { before: 2400, after: 0 }, children: [new TextRun({ text: 'TRACKERRT', font: FONT, size: 22, bold: true, color: C.teal, characterSpacing: 60 })] }),
  new Paragraph({ spacing: { after: 200 }, children: [new TextRun({ text: 'Bản đồ số cho công dân TP. Hồ Chí Minh', font: FONT, size: 22, color: C.grey })] }),
  new Paragraph({ spacing: { after: 240 }, border: { bottom: { style: BorderStyle.SINGLE, size: 24, color: C.teal, space: 12 } }, children: [new TextRun({ text: title, font: FONT, size: 56, bold: true, color: C.navy })] }),
  new Paragraph({ spacing: { after: 600 }, children: [new TextRun({ text: subtitle, font: FONT, size: 26, color: C.grey })] }),
  ...(headings.length
    ? [
        new Paragraph({ spacing: { after: 100 }, children: [new TextRun({ text: 'NỘI DUNG', font: FONT, size: 20, bold: true, color: C.teal, characterSpacing: 40 })] }),
        ...headings.map((h) => new Paragraph({ spacing: { after: 40 }, indent: { left: 240 }, children: inline(h, { size: 21, color: C.navy }) })),
      ]
    : []),
  new Paragraph({ spacing: { before: 900, after: 40 }, children: [new TextRun({ text: 'Nhóm 8 · Kỹ năng mềm · Năm học 2026–2027', font: FONT, size: 20, color: C.grey })] }),
  new Paragraph({ spacing: { after: 40 }, children: [new TextRun({ text: 'Mã nguồn: gitlab.com/cttdung2620/TrackerRT · Website: trackerrt.n1.tinhgon.xyz', font: FONT, size: 20, color: C.grey })] }),
  new Paragraph({ children: [new TextRun({ text: `Cập nhật ${date}`, font: FONT, size: 20, color: C.grey }), new PageBreak()] }),
];

const bulletLevels = [0, 1].map((level) => ({
  level,
  format: LevelFormat.BULLET,
  text: level ? '–' : '•',
  alignment: AlignmentType.LEFT,
  style: { paragraph: { indent: { left: 360 + level * 360, hanging: 240 } }, run: { color: C.teal } },
}));
const numLevels = [0, 1].map((level) => ({ level, format: level ? LevelFormat.LOWER_LETTER : LevelFormat.DECIMAL, text: level ? '%2)' : '%1.', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 360 + level * 360, hanging: 300 } } } }));

const doc = new Document({
  creator: 'Nhóm 8 – TrackerRT',
  title,
  styles: { default: { document: { run: { font: FONT, size: BODY } } } },
  numbering: {
    config: [
      { reference: 'bullets', levels: bulletLevels },
      ...Array.from({ length: Math.max(numberedList, 1) }, (_, k) => ({ reference: `num${k}`, levels: numLevels })),
    ],
  },
  sections: [
    {
      properties: { titlePage: true, page: { size: { width: 11906, height: 16838 }, margin: { top: 1134, bottom: 1134, left: 1134, right: 1134, header: 567, footer: 567 } } },
      headers: {
        default: new Header({ children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text: `TrackerRT  ·  ${title}`, font: FONT, size: 16, color: C.grey })] })] }),
        first: new Header({ children: [new Paragraph({})] }),
      },
      footers: {
        default: new Footer({
          children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ children: ['Trang ', PageNumber.CURRENT, ' / ', PageNumber.TOTAL_PAGES], font: FONT, size: 16, color: C.grey })] })],
        }),
        first: new Footer({ children: [new Paragraph({})] }),
      },
      children: [...cover, ...children],
    },
  ],
});

Packer.toBuffer(doc).then((buf) => {
  fs.writeFileSync(output, buf);
  console.log(`${output}: ${blocks.length} blocks, ${refNo} references, ${Math.round(buf.length / 1024)} KB`);
});
