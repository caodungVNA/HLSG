import type { CSSProperties } from 'react';
import { media } from '../team/content';
import { count, type Status } from '../team/minutes';
import type { Ctx } from './Group';

/* The meeting minutes (#/bbhn) and the progress page (#/tiendo), plus the two short summary rows on the group section. */

const Arrow = () => (
  <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
);
const Back = ({ lang }: { lang: 'vi' | 'en' }) => (
  <a className="back" href="#nhom">
    <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M19 12H5M11 6l-6 6 6 6" />
    </svg>{' '}
    {lang === 'en' ? 'Group page' : 'Trang nhóm'}
  </a>
);

const STATUS: Record<Status, { vi: string; en: string }> = {
  done: { vi: 'Đã xong', en: 'Done' },
  doing: { vi: 'Đang làm', en: 'In progress' },
  todo: { vi: 'Chưa bắt đầu', en: 'Not started' },
};

/** "Họp nhóm" and "Tiến độ" rows under the member list on /info. */
export function MinutesRows({ c, lang }: Ctx) {
  const s = c.sessions ?? [];
  const p = c.progress;
  const n = p ? count(p.items) : null;
  const pct = n ? Math.round((n.done / Math.max(1, n.total)) * 100) : 0;
  return (
    <div className="ed__pair" data-reveal>
      <a className="ed__card" href="#/bbhn">
        <small>{lang === 'en' ? 'Meetings' : 'Họp nhóm'}</small>
        <b>{lang === 'en' ? `${s.length} meetings, minutes for each` : `${s.length} buổi họp, có biên bản từng buổi`}</b>
        <span>{s.length ? `${s[s.length - 1].date} · ${s[s.length - 1].place}` : ''}</span>
        <span className="ed__go">
          {lang === 'en' ? 'Open the minutes' : 'Xem biên bản'} <Arrow />
        </span>
      </a>
      {n && (
        <a className="ed__card" href="#/tiendo">
          <small>{lang === 'en' ? 'Progress' : 'Tiến độ'}</small>
          <b>{lang === 'en' ? `${n.done}/${n.total} tasks done · ${pct}%` : `Xong ${n.done}/${n.total} hạng mục · ${pct}%`}</b>
          <span className="bar" aria-hidden="true">
            <i style={{ width: `${pct}%` }} />
          </span>
          <span className="ed__go">
            {lang === 'en' ? 'Open the Gantt list' : 'Xem tiến độ'} <Arrow />
          </span>
        </a>
      )}
    </div>
  );
}

export function BbhnPage({ c, lang }: Ctx) {
  const sessions = c.sessions ?? [];
  const en = lang === 'en';
  const note = <span className="todo">{en ? '(to be added)' : '(nhóm cập nhật)'}</span>;
  return (
    <section className="doc minutes">
      <Back lang={lang} />
      <h1 className="doc__title">{en ? 'Meeting minutes' : 'Biên bản họp nhóm'}</h1>
      <p className="doc__lede">
        {en
          ? `${c.group.name} · ${sessions.length} meetings. All ${c.members.length} members attended each one.`
          : `${c.group.name} · ${sessions.length} buổi họp. Cả ${c.members.length} thành viên đều tham dự.`}
      </p>
      <ol className="sess">
        {sessions.map((s, i) => (
          <li key={s.date + i} className="sess__item" data-reveal style={{ '--d': `${Math.min(i, 3) * 60}ms` } as CSSProperties}>
            <header className="sess__head">
              <span className="sess__n">{i + 1}</span>
              <div>
                <h2>{s.date}</h2>
                <p>
                  {[s.time, s.place].filter(Boolean).join(' · ')}
                  <span className={`tag ${s.online ? '' : 'tag--on'}`}>{s.online ? 'Online' : en ? 'In person' : 'Trực tiếp'}</span>
                </p>
              </div>
            </header>
            {s.photo && (
              <figure className="sess__photo">
                <img src={media(s.photo)} alt={s.caption || `${en ? 'Meeting' : 'Buổi họp'} ${s.date}`} data-zoom="bbhn" data-caption={s.caption || `${s.date} · ${s.place}`} loading="lazy" decoding="async" />
                {s.caption && <figcaption>{s.caption}</figcaption>}
              </figure>
            )}
            <h3>{en ? 'Goal' : 'Mục tiêu'}</h3>
            <p>{s.goal || note}</p>
            <h3>{en ? 'Outcome' : 'Kết quả'}</h3>
            {s.results.length ? (
              <ul className="did">
                {s.results.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            ) : (
              <p>{note}</p>
            )}
            {s.tasks.length > 0 && (
              <>
                <h3>{en ? 'Who does what' : 'Phân công'}</h3>
                <div className="table">
                  <table>
                    <thead>
                      <tr>
                        <th>{en ? 'Who' : 'Người làm'}</th>
                        <th>{en ? 'Task' : 'Việc'}</th>
                        <th>{en ? 'Time' : 'Thời gian'}</th>
                        <th>{en ? 'Expected result' : 'Kết quả mong đợi'}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {s.tasks.map((x) => (
                        <tr key={x.who + x.what}>
                          <td>{x.who}</td>
                          <td>{x.what}</td>
                          <td>{x.when}</td>
                          <td>{x.result}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}

export function TiendoPage({ c, lang }: Ctx) {
  const p = c.progress;
  const en = lang === 'en';
  if (!p) return null;
  const n = count(p.items);
  const groups = [...new Set(p.items.map((x) => x.group))];
  return (
    <section className="doc progress">
      <Back lang={lang} />
      <h1 className="doc__title">{en ? 'Progress' : 'Tiến độ đồ án'}</h1>
      <p className="doc__lede">
        {en ? 'As of ' : 'Tính đến '}
        {p.asOf}. {p.note}
      </p>
      <div className="pstats" data-reveal>
        {(['done', 'doing', 'todo'] as const).map((k) => (
          <div key={k} className={`pstat pstat--${k}`}>
            <b>{n[k]}</b>
            <span>{STATUS[k][lang]}</span>
          </div>
        ))}
        <div className="pstat">
          <b>{n.total}</b>
          <span>{en ? 'Tasks' : 'Hạng mục'}</span>
        </div>
      </div>
      <div className="pbar" data-reveal aria-hidden="true">
        <i className="pbar--done" style={{ flexGrow: n.done }} />
        <i className="pbar--doing" style={{ flexGrow: n.doing }} />
        <i className="pbar--todo" style={{ flexGrow: n.todo }} />
      </div>
      {groups.map((g) => (
        <div className="clause" key={g} data-reveal>
          <h2>{g}</h2>
          <div className="table">
            <table>
              <thead>
                <tr>
                  <th>{en ? 'Task' : 'Hạng mục'}</th>
                  <th>{en ? 'Lead' : 'Phụ trách'}</th>
                  <th>{en ? 'Support' : 'Hỗ trợ'}</th>
                  <th>{en ? 'When' : 'Thời gian'}</th>
                  <th>{en ? 'Status' : 'Trạng thái'}</th>
                </tr>
              </thead>
              <tbody>
                {p.items
                  .filter((x) => x.group === g)
                  .map((x) => (
                    <tr key={x.stt + x.name}>
                      <td>
                        <span className="stt">{x.stt}</span> {x.name}
                      </td>
                      <td>{x.owner}</td>
                      <td>{x.support || '–'}</td>
                      <td>{x.start === x.end ? x.start : `${x.start} – ${x.end}`}</td>
                      <td>
                        <span className={`st st--${x.status}`}>{STATUS[x.status][lang]}</span>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      ))}
    </section>
  );
}
