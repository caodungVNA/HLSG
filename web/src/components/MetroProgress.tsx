import { useEffect, useState } from 'react';
import { api, type MetroProjects } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { Spinner } from './ui';

const STATUS_TONE: Record<string, string> = { operating: 'active', construction: 'pending', preparing: 'pending', planned: 'expired' };

/** Construction status of the city's metro lines (press sources, each item linked). */
export function MetroProgress() {
  const { t, lang } = useI18n();
  const [data, setData] = useState<MetroProjects | null>(null);
  const [err, setErr] = useState(false);
  useEffect(() => {
    api
      .metroProjects()
      .then(setData)
      .catch(() => setErr(true));
  }, []);
  if (err) return <p className="empty">{t('errorGeneric')}</p>;
  if (!data) return <Spinner size={22} />;
  const L = lang === 'vi' ? 'vi' : 'en';
  return (
    <div className="metro">
      <p className="hint">{t('metroIntro', { date: new Date(data.updatedAt).toLocaleDateString(lang === 'vi' ? 'vi-VN' : 'en-GB') })}</p>
      {data.projects.map((p) => (
        <article key={p.id} className="metro__line" style={{ ['--c' as string]: p.colour }}>
          <header>
            <span className="metro__dot" aria-hidden="true" />
            <h3>{p.name[L]}</h3>
            <span className={`chip chip--${STATUS_TONE[p.status] ?? 'expired'}`}>{t(`metro_${p.status}` as never)}</span>
          </header>
          <ul className="metro__facts">
            {p.facts.map((f, i) => (
              <li key={i}>{f[L]}</li>
            ))}
          </ul>
          {p.milestones.length > 0 && (
            <ol className="metro__timeline">
              {p.milestones.map((m) => (
                <li key={m.date + m.vi}>
                  <b>{m.date}</b> {m[L]}
                </li>
              ))}
            </ol>
          )}
          <details>
            <summary>{t('sources')}</summary>
            <ul>
              {p.sources.map((s) => (
                <li key={s.url}>
                  <a href={s.url} target="_blank" rel="noopener noreferrer">
                    {s.title}
                  </a>
                </li>
              ))}
            </ul>
          </details>
        </article>
      ))}
      <p className="hint">
        {data.vision[L]}{' '}
        <a href={data.vision.source.url} target="_blank" rel="noopener noreferrer">
          ({data.vision.source.title})
        </a>
      </p>
    </div>
  );
}
