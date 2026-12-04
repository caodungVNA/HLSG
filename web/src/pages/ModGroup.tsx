import { useEffect, useState, type ReactNode } from 'react';
import { Spinner, useToast } from '../components/ui';
import { api } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { DEFAULT_CONTENT, slugify, videoEmbed, type GroupContent, type Member } from '../team/data';

/**
 * /mod → "Website nhóm": edit everything the group part of /info shows. Saved on the server; /info reads it at once.
 * Photos are shrunk in the browser (≤ 1600 px JPEG) before upload, then stored like report photos (EXIF removed).
 */

async function shrink(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k);
  c.height = Math.round(bmp.height * k);
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  return new Promise((ok, bad) => c.toBlob((b) => (b ? ok(b) : bad(new Error('encode'))), 'image/jpeg', 0.85));
}

const lines = (s: string) => s.split('\n').map((x) => x.trim()).filter(Boolean);
/** Photos shipped with /info are stored as ./team/…, relative to /info/; this page lives at the site root. */
const shown = (src: string) => (src.startsWith('./') ? `/info/${src.slice(2)}` : src);
const move = <T,>(a: T[], i: number, d: -1 | 1) => {
  const j = i + d;
  if (j < 0 || j >= a.length) return a;
  const b = [...a];
  [b[i], b[j]] = [b[j], b[i]];
  return b;
};
const COLORS = ['#f0533c', '#2f9e5b', '#3478f6', '#9b51e0', '#e8890c', '#0e9aa7', '#d6336c', '#495057'];

export default function ModGroup() {
  const { lang } = useI18n();
  const L = (vi: string, en: string) => (lang === 'en' ? en : vi);
  const toast = useToast();
  const [c, setC] = useState<GroupContent | null>(null);
  const [saved, setSaved] = useState('');
  const [meta, setMeta] = useState<{ at: number; by: string | null }>({ at: 0, by: null });
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(0);
  const [exporting, setExporting] = useState(false);

  const load = () =>
    api.mod
      .group()
      .then((r) => {
        const base = r.content ?? DEFAULT_CONTENT;
        // content saved before the minutes and progress pages existed gets the built-in text to edit
        const v: GroupContent = {
          ...base,
          members: base.members.map((m) => {
            const dm = DEFAULT_CONTENT.members.find((x) => x.slug === m.slug);
            return dm ? { ...m, studentId: m.studentId ?? dm.studentId, contact: m.contact ?? dm.contact } : m;
          }),
          photos: base.photos.length ? base.photos : DEFAULT_CONTENT.photos,
          activities: base.activities.length ? base.activities : DEFAULT_CONTENT.activities,
          sessions: base.sessions ?? DEFAULT_CONTENT.sessions,
          progress: base.progress ?? DEFAULT_CONTENT.progress,
          poster: base.poster === undefined ? DEFAULT_CONTENT.poster : base.poster,
        };
        setC(v);
        setSaved(JSON.stringify(v));
        setMeta({ at: r.updatedAt, by: r.updatedBy });
      })
      .catch((e) => toast(String(e.message ?? e), 'error'));
  useEffect(() => {
    void load();
  }, []);
  if (!c) return <Spinner />;
  const dirty = JSON.stringify(c) !== saved;
  const set = (patch: Partial<GroupContent>) => setC({ ...c, ...patch });
  const sessions = c.sessions ?? [];
  const progress = c.progress ?? DEFAULT_CONTENT.progress!;
  const setSession = (i: number, patch: Partial<NonNullable<GroupContent['sessions']>[number]>) => set({ sessions: sessions.map((x, k) => (k === i ? { ...x, ...patch } : x)) });
  const setProgress = (patch: Partial<NonNullable<GroupContent['progress']>>) => set({ progress: { ...progress, ...patch } });
  const setGroup = (patch: Partial<GroupContent['group']>) => set({ group: { ...c.group, ...patch } });
  const setMember = (i: number, patch: Partial<Member>) => set({ members: c.members.map((m, k) => (k === i ? { ...m, ...patch } : m)) });

  const upload = async (files: FileList | File[] | null): Promise<string[]> => {
    const list = [...(files ?? [])].filter((f) => f.type.startsWith('image/'));
    const out: string[] = [];
    setUploading((n) => n + list.length);
    for (const f of list) {
      try {
        out.push((await api.mod.groupPhoto(await shrink(f))).url);
      } catch (e) {
        toast(`${f.name}: ${(e as Error).message}`, 'error');
      } finally {
        setUploading((n) => n - 1);
      }
    }
    return out;
  };

  const save = async () => {
    setBusy(true);
    try {
      // slugs follow the names and stay unique
      const used = new Set<string>();
      const members = c.members.map((m) => {
        let s = slugify(m.name);
        for (let k = 2; used.has(s); k++) s = `${slugify(m.name)}-${k}`;
        used.add(s);
        return { ...m, slug: s };
      });
      const r = await api.mod.setGroup({ ...c, members });
      setC(r.content);
      setSaved(JSON.stringify(r.content));
      setMeta({ at: r.updatedAt, by: r.updatedBy });
      toast(L('Đã lưu – /info cập nhật ngay.', 'Saved – /info updates at once.'), 'ok');
    } catch (e) {
      toast(String((e as Error).message), 'error');
    } finally {
      setBusy(false);
    }
  };

  const v = videoEmbed(c.video.url);
  const page = c.page ?? { stats: [], statsSub: '', endTitle: '' };
  const setPage = (p: Partial<NonNullable<GroupContent['page']>>) => set({ page: { ...page, ...p } });
  const links = c.links ?? [];
  const setLinks = (l: NonNullable<GroupContent['links']>) => set({ links: l });
  const download = async () => {
    setExporting(true);
    try {
      const blob = await api.mod.exportInfo();
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `hlsg-info-${new Date().toISOString().slice(0, 10)}.html`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
    } catch (e) {
      toast(String((e as Error).message), 'error');
    } finally {
      setExporting(false);
    }
  };
  return (
    <div className="mg" key={saved}>
      <div className="mg__bar">
        <div>
          <h2>{L('Website nhóm', 'Group website')}</h2>
          <p className="hint">
            {meta.at ? L(`Lưu lần cuối ${new Date(meta.at).toLocaleString('vi-VN')}${meta.by ? ` bởi ${meta.by}` : ''}`, `Last saved ${new Date(meta.at).toLocaleString('en-GB')}${meta.by ? ` by ${meta.by}` : ''}`) : L('Chưa lưu lần nào – đang hiện nội dung mặc định.', 'Never saved – showing the defaults.')}
          </p>
        </div>
        <a className="btn btn--ghost" href="/info/#nhom" target="_blank" rel="noreferrer">
          /info ↗
        </a>
        <button className="btn btn--ghost" disabled={exporting} onClick={() => void download()} title={L('Tải trang /info (bản đã lưu) thành một file HTML mở được khi không có mạng', 'Download the saved /info page as one HTML file that opens offline')}>
          {exporting && <Spinner />} {L('Xuất HTML', 'Export HTML')}
        </button>
        <button className="btn btn--ghost" disabled={!dirty || busy} onClick={() => void load()}>
          {L('Hoàn tác', 'Discard')}
        </button>
        <button className="btn btn--primary" disabled={!dirty || busy || uploading > 0} onClick={() => void save()}>
          {busy && <Spinner />} {L('Lưu', 'Save')}
        </button>
      </div>
      {uploading > 0 && (
        <p className="banner banner--warn">
          <Spinner /> {L(`Đang tải ${uploading} ảnh…`, `Uploading ${uploading} photo(s)…`)}
        </p>
      )}

      <Card title={L('Thông tin chung', 'General')}>
        <Field label={L('Tên nhóm', 'Group name')}>
          <input value={c.group.name} maxLength={80} onChange={(e) => setGroup({ name: e.target.value })} />
        </Field>
        <Field label={L('Môn học', 'Course')}>
          <input value={c.group.course} maxLength={160} onChange={(e) => setGroup({ course: e.target.value })} />
        </Field>
        <Field label={L('Trường', 'School')}>
          <input value={c.group.school} maxLength={160} onChange={(e) => setGroup({ school: e.target.value })} />
        </Field>
        <Field label={L('Giảng viên', 'Lecturer')}>
          <input value={c.group.lecturer} maxLength={120} onChange={(e) => setGroup({ lecturer: e.target.value })} />
        </Field>
        <Field label={L('Phương châm', 'Motto')}>
          <input value={c.group.motto} maxLength={200} onChange={(e) => setGroup({ motto: e.target.value })} />
        </Field>
        <Field label={L('Giới thiệu', 'Introduction')}>
          <textarea rows={4} value={c.group.intro} maxLength={2000} onChange={(e) => setGroup({ intro: e.target.value })} />
        </Field>
        <Field label={L('Ảnh cả nhóm', 'Group photo')}>
          <PhotoPick src={c.group.groupPhoto} onPick={async (f) => setGroup({ groupPhoto: (await upload(f))[0] ?? c.group.groupPhoto })} onClear={() => setGroup({ groupPhoto: null })} L={L} />
        </Field>
      </Card>

      <Card title={L('Trang /info (phần sản phẩm)', '/info page (product part)')}>
        <p className="hint">{L('Để trống thì dùng chữ có sẵn. Chữ nhập ở đây hiện cho cả hai ngôn ngữ.', 'Leave empty to keep the built-in text. Text entered here shows in both languages.')}</p>
        <Field label={L('Mô tả dưới "Một bản đồ cho mùa metro"', 'Text under "One map for the metro years"')}>
          <textarea rows={3} value={page.statsSub} maxLength={500} onChange={(e) => setPage({ statsSub: e.target.value })} />
        </Field>
        <Field label={L('Câu kết cuối trang (xuống dòng để tách hai dòng)', 'Closing line (a line break splits it in two)')}>
          <textarea rows={2} value={page.endTitle} maxLength={120} onChange={(e) => setPage({ endTitle: e.target.value })} />
        </Field>
        <p className="hint">{L(`Bảng số liệu (${page.stats.length}/8) – để trống thì dùng bảng có sẵn`, `Numbers board (${page.stats.length}/8) – empty keeps the built-in board`)}</p>
        {page.stats.map((s, i) => (
          <div key={i} className="mg__row">
            <input style={{ maxWidth: 110 }} placeholder="180K+" value={s.v} maxLength={12} onChange={(e) => setPage({ stats: page.stats.map((x, k) => (k === i ? { ...x, v: e.target.value } : x)) })} />
            <input placeholder={L('Ý nghĩa của con số', 'What the number counts')} value={s.label} maxLength={90} onChange={(e) => setPage({ stats: page.stats.map((x, k) => (k === i ? { ...x, label: e.target.value } : x)) })} />
            <button type="button" className="btn btn--ghost btn--sm" disabled={i === 0} onClick={() => setPage({ stats: move(page.stats, i, -1) })} aria-label={L('Lên', 'Up')}>↑</button>
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => setPage({ stats: page.stats.filter((_, k) => k !== i) })} aria-label="✕">✕</button>
          </div>
        ))}
        {page.stats.length < 8 && (
          <button className="btn btn--ghost" onClick={() => setPage({ stats: [...page.stats, { v: '', label: '' }] })}>
            + {L('Thêm số liệu', 'Add number')}
          </button>
        )}
      </Card>

      <Card title={L(`Tài liệu & liên kết (${links.length})`, `Documents & links (${links.length})`)}>
        <p className="hint">{L('Báo cáo, slide, thư mục Drive… (link https). Hiện dưới phần hoạt động trên /info; trống thì không hiện.', 'Report, slides, a Drive folder… (https links). Shown under the sessions on /info; hidden while empty.')}</p>
        {links.map((l, i) => (
          <div key={i} className="mg__row">
            <input placeholder={L('Tên', 'Title')} value={l.title} maxLength={100} onChange={(e) => setLinks(links.map((x, k) => (k === i ? { ...x, title: e.target.value } : x)))} />
            <input type="url" placeholder="https://…" value={l.url} maxLength={600} onChange={(e) => setLinks(links.map((x, k) => (k === i ? { ...x, url: e.target.value.trim() } : x)))} />
            <button type="button" className="btn btn--ghost btn--sm" disabled={i === 0} onClick={() => setLinks(move(links, i, -1))} aria-label={L('Lên', 'Up')}>↑</button>
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => setLinks(links.filter((_, k) => k !== i))} aria-label="✕">✕</button>
          </div>
        ))}
        {links.length < 12 && (
          <button className="btn btn--ghost" onClick={() => setLinks([...links, { title: '', url: '' }])}>
            + {L('Thêm liên kết', 'Add link')}
          </button>
        )}
      </Card>

      <Card title={L('Video truyền thông', 'Promotional video')}>
        <Field label={L('Link video (YouTube, Google Drive hoặc file .mp4)', 'Video link (YouTube, Google Drive or an .mp4 file)')}>
          <input type="url" placeholder="https://youtu.be/…" value={c.video.url ?? ''} maxLength={600} onChange={(e) => set({ video: { ...c.video, url: e.target.value.trim() || null } })} />
        </Field>
        {c.video.url && (
          <p className="hint">
            {!v ? L('Link không hợp lệ (phải bắt đầu bằng https://).', 'Invalid link (must start with https://).') : v.kind === 'youtube' ? '✓ YouTube' : v.kind === 'drive' ? '✓ Google Drive (nhớ bật "Bất kỳ ai có đường liên kết")' : v.kind === 'file' ? '✓ Video file' : L('Sẽ hiện thành nút mở link.', 'Shown as a link button.')}
          </p>
        )}
        {v?.thumb && <img className="mg__thumb" src={v.thumb} alt="" />}
        <Field label={L('Chú thích', 'Caption')}>
          <input value={c.video.caption} maxLength={300} onChange={(e) => set({ video: { ...c.video, caption: e.target.value } })} />
        </Field>
      </Card>

      <Card title={L('Poster', 'Poster')}>
        <PhotoPick
          src={c.poster?.src ?? null}
          onPick={async (f) => {
            const url = (await upload(f))[0];
            if (url) set({ poster: { src: url, caption: c.poster?.caption ?? '' } });
          }}
          onClear={() => set({ poster: null })}
          L={L}
        />
        {c.poster && (
          <Field label={L('Chú thích', 'Caption')}>
            <input value={c.poster.caption} maxLength={200} onChange={(e) => set({ poster: { ...c.poster!, caption: e.target.value } })} />
          </Field>
        )}
      </Card>

      <Card title={L(`Thành viên (${c.members.length})`, `Members (${c.members.length})`)}>
        {c.members.map((m, i) => (
          <fieldset key={i} className="mg__item" style={{ borderColor: m.accent }}>
            <legend>
              {m.name || L('Thành viên mới', 'New member')}
              <Tools n={c.members.length} i={i} min={1} onMove={(d) => set({ members: move(c.members, i, d) })} onRemove={() => set({ members: c.members.filter((_, k) => k !== i) })} L={L} />
            </legend>
            <div className="mg__grid">
              <Field label={L('Họ tên', 'Name')}>
                <input value={m.name} maxLength={80} onChange={(e) => setMember(i, { name: e.target.value })} />
              </Field>
              <Field label="MSSV">
                <input value={m.studentId ?? ''} maxLength={30} onChange={(e) => setMember(i, { studentId: e.target.value || null })} />
              </Field>
              <Field label={L('Vai trò', 'Role')}>
                <input value={m.role} maxLength={120} onChange={(e) => setMember(i, { role: e.target.value })} />
              </Field>
              <Field label={L('Liên hệ', 'Contact')}>
                <input value={m.contact ?? ''} maxLength={160} onChange={(e) => setMember(i, { contact: e.target.value || null })} />
              </Field>
            </div>
            <Field label={L('Phụ trách trong báo cáo', 'Part of the report')}>
              <input value={m.part} maxLength={400} onChange={(e) => setMember(i, { part: e.target.value })} />
            </Field>
            <Field label={L('Thế mạnh / sở thích', 'Strengths / interests')}>
              <input value={m.strengths ?? ''} maxLength={400} onChange={(e) => setMember(i, { strengths: e.target.value || null })} />
            </Field>
            <Field label={L('Đóng góp (mỗi dòng một ý)', 'Contributions (one per line)')}>
              <textarea rows={3} defaultValue={m.did.join('\n')} onBlur={(e) => setMember(i, { did: lines(e.target.value).slice(0, 12) })} />
            </Field>
            <div className="mg__grid">
              <Field label={L('Ảnh', 'Photo')}>
                <PhotoPick src={m.photo} onPick={async (f) => setMember(i, { photo: (await upload(f))[0] ?? m.photo })} onClear={() => setMember(i, { photo: null })} L={L} />
              </Field>
              <Field label={L('Màu', 'Colour')}>
                <div className="mg__colors">
                  {COLORS.map((col) => (
                    <button key={col} type="button" aria-label={col} className={m.accent === col ? 'is-on' : ''} style={{ background: col }} onClick={() => setMember(i, { accent: col })} />
                  ))}
                </div>
              </Field>
            </div>
          </fieldset>
        ))}
        {c.members.length < 8 && (
          <button className="btn btn--ghost" onClick={() => set({ members: [...c.members, { slug: 'thanh-vien', name: '', role: '', part: '', did: [], photo: null, studentId: null, contact: null, strengths: null, accent: COLORS[c.members.length % COLORS.length] }] })}>
            + {L('Thêm thành viên', 'Add member')}
          </button>
        )}
      </Card>

      <Card title={L(`Ảnh hoạt động (${c.photos.length})`, `Activity photos (${c.photos.length})`)}>
        <div className="mg__photos">
          {c.photos.map((p, i) => (
            <figure key={p.src + i}>
              <img src={shown(p.src)} alt="" loading="lazy" />
              <input placeholder={L('Chú thích', 'Caption')} value={p.caption} maxLength={200} onChange={(e) => set({ photos: c.photos.map((x, k) => (k === i ? { ...x, caption: e.target.value } : x)) })} />
              <Tools n={c.photos.length} i={i} min={0} onMove={(d) => set({ photos: move(c.photos, i, d) })} onRemove={() => set({ photos: c.photos.filter((_, k) => k !== i) })} L={L} />
            </figure>
          ))}
        </div>
        {c.photos.length < 24 && (
          <label className="btn btn--ghost">
            + {L('Tải ảnh lên (chọn nhiều được)', 'Upload photos (several at once)')}
            <input
              type="file"
              accept="image/*"
              multiple
              hidden
              onChange={async (e) => {
                const urls = await upload(e.target.files);
                e.target.value = '';
                setC((cur) => (cur ? { ...cur, photos: [...cur.photos, ...urls.map((src) => ({ src, caption: '' }))].slice(0, 24) } : cur));
              }}
            />
          </label>
        )}
      </Card>

      <Card title={L(`Hoạt động thực hành / làm nhóm (${c.activities.length})`, `Practice / team-work sessions (${c.activities.length})`)}>
        {c.activities.length === 0 && <p className="hint">{L('Đang trống – /info hiện "nhóm sẽ cập nhật sau".', 'Empty – /nhom shows "coming soon".')}</p>}
        {c.activities.map((a, i) => (
          <fieldset key={i} className="mg__item">
            <legend>
              #{i + 1}
              <Tools n={c.activities.length} i={i} min={0} onMove={(d) => set({ activities: move(c.activities, i, d) })} onRemove={() => set({ activities: c.activities.filter((_, k) => k !== i) })} L={L} />
            </legend>
            <div className="mg__grid">
              <Field label={L('Ngày', 'Date')}>
                <input placeholder="16/10/2026" value={a.date} maxLength={40} onChange={(e) => set({ activities: c.activities.map((x, k) => (k === i ? { ...x, date: e.target.value } : x)) })} />
              </Field>
              <Field label={L('Tiêu đề', 'Title')}>
                <input value={a.title} maxLength={140} onChange={(e) => set({ activities: c.activities.map((x, k) => (k === i ? { ...x, title: e.target.value } : x)) })} />
              </Field>
            </div>
            <Field label={L('Nội dung', 'Details')}>
              <textarea rows={2} value={a.text} maxLength={800} onChange={(e) => set({ activities: c.activities.map((x, k) => (k === i ? { ...x, text: e.target.value } : x)) })} />
            </Field>
            <Field label={L('Ảnh', 'Photo')}>
              <PhotoPick
                src={a.photo ?? null}
                onPick={async (f) => {
                  const url = (await upload(f))[0];
                  if (url) setC((cur) => (cur ? { ...cur, activities: cur.activities.map((x, k) => (k === i ? { ...x, photo: url } : x)) } : cur));
                }}
                onClear={() => set({ activities: c.activities.map((x, k) => (k === i ? { ...x, photo: null } : x)) })}
                L={L}
              />
            </Field>
          </fieldset>
        ))}
        {c.activities.length < 40 && (
          <button className="btn btn--ghost" onClick={() => set({ activities: [...c.activities, { date: '', title: '', text: '' }] })}>
            + {L('Thêm hoạt động', 'Add session')}
          </button>
        )}
      </Card>

      <Card title={L(`Biên bản họp – trang /bbhn (${sessions.length})`, `Meeting minutes – /bbhn (${sessions.length})`)}>
        {sessions.map((x, i) => (
          <fieldset key={i} className="mg__item">
            <legend>
              {L('Buổi', 'Meeting')} {i + 1} {x.date && `· ${x.date}`}
              <Tools n={sessions.length} i={i} min={0} onMove={(d) => set({ sessions: move(sessions, i, d) })} onRemove={() => set({ sessions: sessions.filter((_, k) => k !== i) })} L={L} />
            </legend>
            <div className="mg__grid">
              <Field label={L('Ngày', 'Date')}>
                <input placeholder="11/11/2026" value={x.date} maxLength={40} onChange={(e) => setSession(i, { date: e.target.value })} />
              </Field>
              <Field label={L('Giờ', 'Time')}>
                <input placeholder="20:00 – 21:00" value={x.time} maxLength={40} onChange={(e) => setSession(i, { time: e.target.value })} />
              </Field>
              <Field label={L('Địa điểm', 'Place')}>
                <input value={x.place} maxLength={160} onChange={(e) => setSession(i, { place: e.target.value })} />
              </Field>
              <Field label={L('Hình thức', 'Mode')}>
                <select value={x.online ? 'on' : 'off'} onChange={(e) => setSession(i, { online: e.target.value === 'on' })}>
                  <option value="on">Online</option>
                  <option value="off">{L('Trực tiếp', 'In person')}</option>
                </select>
              </Field>
            </div>
            <Field label={L('Mục tiêu', 'Goal')}>
              <input value={x.goal} maxLength={500} onChange={(e) => setSession(i, { goal: e.target.value })} />
            </Field>
            <Field label={L('Kết quả (mỗi dòng một ý)', 'Outcome (one per line)')}>
              <textarea rows={4} defaultValue={x.results.join('\n')} onBlur={(e) => setSession(i, { results: lines(e.target.value).slice(0, 12) })} />
            </Field>
            <Field label={L('Phân công (mỗi dòng: Người | Việc | Thời gian | Kết quả)', 'Tasks (one per line: Who | Task | Time | Result)')}>
              <textarea
                rows={4}
                defaultValue={x.tasks.map((t) => [t.who, t.what, t.when, t.result].join(' | ')).join('\n')}
                onBlur={(e) =>
                  setSession(i, {
                    tasks: lines(e.target.value)
                      .slice(0, 14)
                      .map((l) => {
                        const [who = '', what = '', when = '', result = ''] = l.split('|').map((p) => p.trim());
                        return { who, what, when, result };
                      }),
                  })
                }
              />
            </Field>
            <div className="mg__grid">
              <Field label={L('Ảnh buổi họp', 'Meeting photo')}>
                <PhotoPick src={x.photo} onPick={async (f) => setSession(i, { photo: (await upload(f))[0] ?? x.photo })} onClear={() => setSession(i, { photo: null })} L={L} />
              </Field>
              <Field label={L('Chú thích ảnh', 'Photo caption')}>
                <input value={x.caption} maxLength={200} onChange={(e) => setSession(i, { caption: e.target.value })} />
              </Field>
            </div>
          </fieldset>
        ))}
        {sessions.length < 24 && (
          <button className="btn btn--ghost" onClick={() => set({ sessions: [...sessions, { date: '', time: '', place: '', online: true, goal: '', results: [], tasks: [], photo: null, caption: '' }] })}>
            + {L('Thêm buổi họp', 'Add meeting')}
          </button>
        )}
      </Card>

      <Card title={L('Tiến độ – trang /tiendo', 'Progress – /tiendo')}>
        <div className="mg__grid">
          <Field label={L('Tính đến ngày', 'As of')}>
            <input value={progress.asOf} maxLength={40} onChange={(e) => setProgress({ asOf: e.target.value })} />
          </Field>
          <Field label={L('Ghi chú', 'Note')}>
            <input value={progress.note} maxLength={300} onChange={(e) => setProgress({ note: e.target.value })} />
          </Field>
        </div>
        <div className="table">
          <table>
            <tbody>
              {progress.items.map((x, i) => (
                <tr key={x.stt + x.name}>
                  <td>{x.stt}</td>
                  <td>{x.name}</td>
                  <td>{x.owner}</td>
                  <td>
                    <select
                      aria-label={x.name}
                      value={x.status}
                      onChange={(e) => setProgress({ items: progress.items.map((y, k) => (k === i ? { ...y, status: e.target.value as 'done' | 'doing' | 'todo' } : y)) })}
                    >
                      <option value="done">{L('Đã xong', 'Done')}</option>
                      <option value="doing">{L('Đang làm', 'In progress')}</option>
                      <option value="todo">{L('Chưa bắt đầu', 'Not started')}</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="hint">{L('Đổi trạng thái từng hạng mục; thanh tiến độ trên /info tự tính lại.', 'Change each task status; the bar on /info recalculates.')}</p>
      </Card>

      <Card title={L('Hợp đồng nhóm', 'Group contract')}>
        <Field label={L('Quy tắc làm việc (mỗi dòng một quy tắc)', 'Working rules (one per line)')}>
          <textarea rows={6} defaultValue={c.rules.join('\n')} onBlur={(e) => set({ rules: lines(e.target.value).slice(0, 20) })} />
        </Field>
        <Field label={L('Xử lý vi phạm (mỗi dòng một mức)', 'Handling violations (one per line)')}>
          <textarea rows={3} defaultValue={c.violations.join('\n')} onBlur={(e) => set({ violations: lines(e.target.value).slice(0, 10) })} />
        </Field>
        <p className="hint">{L('Kênh liên lạc', 'Channels')}</p>
        {c.channels.map((x, i) => (
          <div key={i} className="mg__row">
            <input value={x.channel} maxLength={80} onChange={(e) => set({ channels: c.channels.map((y, k) => (k === i ? { ...y, channel: e.target.value } : y)) })} />
            <input value={x.use} maxLength={200} onChange={(e) => set({ channels: c.channels.map((y, k) => (k === i ? { ...y, use: e.target.value } : y)) })} />
            <button className="btn btn--ghost btn--sm" onClick={() => set({ channels: c.channels.filter((_, k) => k !== i) })} aria-label="✕">
              ✕
            </button>
          </div>
        ))}
        {c.channels.length < 12 && (
          <button className="btn btn--ghost" onClick={() => set({ channels: [...c.channels, { channel: '', known: true, use: '' }] })}>
            + {L('Thêm kênh', 'Add channel')}
          </button>
        )}
      </Card>
    </div>
  );
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="card mg__card">
      <h3>{title}</h3>
      {children}
    </section>
  );
}
function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="field">
      <label>{label}</label>
      {children}
    </div>
  );
}
function Tools({ n, i, min, onMove, onRemove, L }: { n: number; i: number; min: number; onMove: (d: -1 | 1) => void; onRemove: () => void; L: (vi: string, en: string) => string }) {
  return (
    <span className="mg__tools">
      <button type="button" className="btn btn--ghost btn--sm" disabled={i === 0} onClick={() => onMove(-1)} aria-label={L('Lên', 'Up')}>
        ↑
      </button>
      <button type="button" className="btn btn--ghost btn--sm" disabled={i === n - 1} onClick={() => onMove(1)} aria-label={L('Xuống', 'Down')}>
        ↓
      </button>
      <button type="button" className="btn btn--ghost btn--danger btn--sm" disabled={n <= min} onClick={onRemove}>
        {L('Xoá', 'Remove')}
      </button>
    </span>
  );
}
function PhotoPick({ src, onPick, onClear, L }: { src: string | null; onPick: (f: FileList | null) => void; onClear: () => void; L: (vi: string, en: string) => string }) {
  return (
    <div className="mg__pick">
      {src && <img src={shown(src)} alt="" />}
      <label className="btn btn--ghost btn--sm">
        {src ? L('Đổi ảnh', 'Change') : L('Chọn ảnh', 'Choose photo')}
        <input type="file" accept="image/*" hidden onChange={(e) => onPick(e.target.files)} />
      </label>
      {src && (
        <button type="button" className="btn btn--ghost btn--danger btn--sm" onClick={onClear}>
          {L('Bỏ ảnh', 'Remove')}
        </button>
      )}
    </div>
  );
}
