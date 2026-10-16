import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { IconRefresh, IconTrash, ReportGlyph, TYPE_COLOR } from '../components/Icons';
import { MapView, type HeatCell, type MapViewHandle } from '../components/MapView';
import { ReportForm } from '../components/ReportForm';
import { Brand, Prefs } from '../components/TopBar';
import { Segmented, Spinner, useToast } from '../components/ui';
import { api, ApiError, API_BASE, type Feedback, type TypeQuality, type LatLng, type ModReport, type Report, type ReportType } from '../lib/api';
import { useApp } from '../lib/app';
import { fmtAgo } from '../lib/format';
import { useI18n, type DictKey } from '../lib/i18n';
import { closeModSocket, getModSocket, useConnectionState } from '../lib/socket';
import { BootScreen } from './LiveMap';

type View = 'queue' | 'live' | 'all' | 'feedback' | 'ai' | 'devices' | 'audit' | 'publish';
const TOKEN_KEY = 'trt.modToken';

export default function Mod() {
  const { t } = useI18n();
  const { config } = useApp();
  const [token, setToken] = useState<string | null>(() => sessionStorage.getItem(TOKEN_KEY));
  const [name, setName] = useState<string | null>(null);
  const [view, setView] = useState<View>('queue');
  const [stats, setStats] = useState<Record<string, number>>({});

  useEffect(() => {
    if (!token) return;
    api.mod
      .whoami(token)
      .then((r) => setName(r.name))
      .catch(() => {
        sessionStorage.removeItem(TOKEN_KEY);
        setToken(null);
      });
    api.mod.stats(token).then(setStats).catch(() => {});
    const s = getModSocket(token);
    const onStats = (st: Record<string, number>) => setStats(st);
    s.on('stats', onStats);
    return () => {
      s.off('stats', onStats);
    };
  }, [token]);

  if (!config) return <BootScreen />;
  if (!token || !name) return <ModLogin onToken={(tk) => setToken(tk)} pending={!!token && !name} />;

  const nav: { id: View; label: DictKey; badge?: number }[] = [
    { id: 'queue', label: 'queue', badge: (stats.reportsNeedsReview ?? 0) + (stats.reportsPending ?? 0) },
    { id: 'live', label: 'liveOps' },
    { id: 'all', label: 'allReports' },
    { id: 'feedback', label: 'feedback', badge: stats.feedbackOpen },
    { id: 'devices', label: 'devices' },
    { id: 'ai', label: 'aiQuality' },
    { id: 'audit', label: 'audit' },
    { id: 'publish', label: 'publish' },
  ];

  return (
    <div className="mod">
      <aside className="mod__side">
        <Brand />
        <nav className="mod__nav">
          {nav.map((n) => (
            <button key={n.id} className={`mod__link ${view === n.id ? 'is-on' : ''}`} onClick={() => setView(n.id)}>
              <span>{t(n.label)}</span>
              {!!n.badge && <span className="badge">{n.badge}</span>}
            </button>
          ))}
        </nav>
        <div className="mod__me">
          <ModConn token={token} />
          <span className="muted">{name}</span>
          <button
            className="btn btn--ghost btn--sm"
            onClick={() => {
              sessionStorage.removeItem(TOKEN_KEY);
              closeModSocket();
              setToken(null);
              setName(null);
            }}
          >
            {t('signOut')}
          </button>
          <Prefs />
        </div>
      </aside>
      <main className="mod__main">
        <StatsRow stats={stats} />
        {view === 'queue' && <ReviewList token={token} statuses="needs_review,pending" />}
        {view === 'all' && <ReviewList token={token} statuses="all" />}
        {view === 'live' && <LiveOps token={token} />}
        {view === 'feedback' && <FeedbackView token={token} />}
        {view === 'devices' && <DevicesView token={token} />}
        {view === 'audit' && <AuditView token={token} />}
        {view === 'ai' && <AiQualityView token={token} />}
        {view === 'publish' && <PublishView token={token} />}
      </main>
    </div>
  );
}

function ModConn({ token }: { token: string }) {
  const { t } = useI18n();
  const ok = useConnectionState(getModSocket(token));
  return (
    <span className={`live ${ok ? 'live--on' : 'live--off'}`}>
      <i />
      {ok ? t('live') : t('reconnecting')}
    </span>
  );
}

function ModLogin({ onToken, pending }: { onToken: (t: string) => void; pending: boolean }) {
  const { t } = useI18n();
  const toast = useToast();
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    try {
      await api.mod.whoami(value.trim());
      sessionStorage.setItem(TOKEN_KEY, value.trim());
      onToken(value.trim());
    } catch (e) {
      toast(e instanceof ApiError ? e.message : t('errorGeneric'), 'error');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="login">
      <div className="login__card">
        <Brand />
        <h1>{t('modLogin')}</h1>
        {pending ? (
          <Spinner size={22} />
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submit();
            }}
            className="form"
          >
            <div className="field">
              <label htmlFor="tk">{t('modToken')}</label>
              <input id="tk" type="password" autoComplete="current-password" value={value} onChange={(e) => setValue(e.target.value)} />
              <p className="hint">{t('modTokenHint')}</p>
            </div>
            <button className="btn btn--primary btn--block" disabled={!value.trim() || busy}>
              {busy && <Spinner />} {t('signIn')}
            </button>
          </form>
        )}
        <div className="login__foot">
          <Prefs />
        </div>
      </div>
    </div>
  );
}

function StatsRow({ stats }: { stats: Record<string, number> }) {
  const { t } = useI18n();
  const items: [DictKey, number | undefined, string?][] = [
    ['stats_review', (stats.reportsNeedsReview ?? 0) + (stats.reportsPending ?? 0), 'amber'],
    ['stats_active', stats.reportsActive],
    ['stats_online', stats.online, 'mint'],
    ['stats_nav', stats.navigating],
    ['stats_24h', stats.reports24h],
    ['stats_ai24h', stats.aiApproved24h],
    ['stats_feedback', stats.feedbackOpen],
  ];
  return (
    <div className="stats">
      {items.map(([k, v, tone]) => (
        <div key={k} className={`stat ${tone ? `stat--${tone}` : ''}`}>
          <b>{v ?? '—'}</b>
          <span>{t(k)}</span>
        </div>
      ))}
    </div>
  );
}

function ReviewList({ token, statuses }: { token: string; statuses: string }) {
  const { t, lang } = useI18n();
  const { config, provider } = useApp();
  const toast = useToast();
  const [items, setItems] = useState<ModReport[] | null>(null);
  const [sel, setSel] = useState<string | null>(null);
  const [filter, setFilter] = useState<ReportType | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState(statuses);

  const load = useCallback(() => {
    api.mod
      .reports(token, statusFilter)
      .then((r) => setItems(r.reports))
      .catch((e) => toast(e.message, 'error'));
  }, [token, statusFilter, toast]);

  useEffect(load, [load]);
  useEffect(() => {
    const s = getModSocket(token);
    let timer: ReturnType<typeof setTimeout> | null = null;
    const onChange = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(load, 400);
    };
    s.on('queue:changed', onChange);
    s.on('report:upsert', onChange);
    return () => {
      s.off('queue:changed', onChange);
      s.off('report:upsert', onChange);
    };
  }, [token, load]);

  const list = useMemo(() => (items ?? []).filter((r) => filter === 'all' || r.type === filter), [items, filter]);
  const current = list.find((r) => r.id === sel) ?? list[0] ?? null;

  // Keyboard: J/K to move, A approve, R reject
  const actRef = useRef<(d: 'approve' | 'reject') => void>(() => {});
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input,textarea,select')) return;
      const idx = current ? list.indexOf(current) : -1;
      if (e.key === 'j' && idx < list.length - 1) setSel(list[idx + 1].id);
      else if (e.key === 'k' && idx > 0) setSel(list[idx - 1].id);
      else if (e.key === 'a') actRef.current('approve');
      else if (e.key === 'r') actRef.current('reject');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [list, current]);

  if (!config) return null;

  return (
    <div className="review">
      <div className="review__list">
        <div className="review__filters">
          {statuses === 'all' && (
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="all">{t('all')}</option>
              {(['active', 'needs_review', 'pending', 'rejected', 'expired'] as const).map((s) => (
                <option key={s} value={s}>
                  {t(`status_${s}`)}
                </option>
              ))}
            </select>
          )}
          <select value={filter} onChange={(e) => setFilter(e.target.value as ReportType | 'all')} aria-label={t('typeFilter')}>
            <option value="all">{t('all')}</option>
            {(Object.keys(config.reportTypes) as ReportType[]).map((k) => (
              <option key={k} value={k}>
                {lang === 'vi' ? config.reportTypes[k].label : config.reportTypes[k].labelEn}
              </option>
            ))}
          </select>
          <button className="icon-btn" onClick={load} aria-label="Refresh">
            <IconRefresh size={18} />
          </button>
        </div>
        {!items ? (
          <Spinner size={22} />
        ) : list.length === 0 ? (
          <p className="empty">{t('emptyQueue')}</p>
        ) : (
          <ul>
            {list.map((r) => (
              <li key={r.id}>
                <button className={`qitem ${current?.id === r.id ? 'is-on' : ''}`} onClick={() => setSel(r.id)} style={{ ['--c' as string]: TYPE_COLOR[r.type] }}>
                  <span className="qitem__icon">
                    <ReportGlyph type={r.type} size={18} />
                  </span>
                  <span className="qitem__text">
                    <b>{r.title}</b>
                    <small>
                      {fmtAgo(r.createdAt, lang)} · {r.ai ? `AI ${r.ai.decision} ${Math.round(r.ai.confidence * 100)}%` : t('status_pending')}
                    </small>
                  </span>
                  <span className={`chip chip--${r.status}`}>{t(`status_${r.status}` as DictKey)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="review__detail">
        {current ? (
          <ReviewDetail
            key={current.id}
            report={current}
            token={token}
            provider={provider}
            onDone={(next) => {
              setItems((prev) => (prev ?? []).map((x) => (x.id === next.id ? { ...x, ...next } : x)).filter((x) => statusFilter === 'all' || statusFilter.includes(x.status)));
              const idx = list.findIndex((x) => x.id === current.id);
              setSel(list[idx + 1]?.id ?? null);
            }}
            registerAct={(fn) => (actRef.current = fn)}
          />
        ) : (
          <p className="empty">{t('emptyQueue')}</p>
        )}
      </div>
    </div>
  );
}

function ReviewDetail({
  report,
  token,
  provider,
  onDone,
  registerAct,
}: {
  report: ModReport;
  token: string;
  provider: ReturnType<typeof useApp>['provider'];
  onDone: (r: Report) => void;
  registerAct: (fn: (d: 'approve' | 'reject') => void) => void;
}) {
  const { t, lang } = useI18n();
  const { config } = useApp();
  const toast = useToast();
  const [type, setType] = useState<ReportType>(report.type);
  const [title, setTitle] = useState(report.title);
  const [severity, setSeverity] = useState(report.severity);
  const [note, setNote] = useState('');
  const [hours, setHours] = useState('');
  const [noExpiry, setNoExpiry] = useState(false);
  const [busy, setBusy] = useState(false);
  const mapRef = useRef<MapViewHandle>(null);

  const decide = useCallback(
    async (decision: 'approve' | 'reject') => {
      setBusy(true);
      try {
        const patch: Record<string, unknown> = {};
        if (type !== report.type) patch.type = type;
        if (title !== report.title) patch.title = title;
        if (severity !== report.severity) patch.severity = severity;
        if (noExpiry) patch.expiresInHours = null;
        else if (hours) patch.expiresInHours = Number(hours);
        const res = await api.mod.decide(token, report.id, decision, note || undefined, Object.keys(patch).length ? patch : undefined);
        toast(`${decision === 'approve' ? t('approve') : t('reject')} ✓`, 'ok');
        onDone(res.report);
      } catch (e) {
        toast(e instanceof ApiError ? e.message : t('errorGeneric'), 'error');
      } finally {
        setBusy(false);
      }
    },
    [type, title, severity, note, hours, noExpiry, token, report, onDone, toast, t],
  );
  useEffect(() => registerAct((d) => void decide(d)), [decide, registerAct]);

  const ai = report.ai;
  const reporterPos = report.reporterLat !== null && report.reporterLng !== null ? { lat: report.reporterLat, lng: report.reporterLng } : null;

  return (
    <div className="rd">
      <div className="rd__media">
        {report.photos.length ? (
          report.photos.map((p) => (
            <a key={p} href={API_BASE + p} target="_blank" rel="noreferrer">
              <img src={API_BASE + p} alt="" />
            </a>
          ))
        ) : (
          <div className="rd__nophoto">{lang === 'vi' ? 'Không có ảnh' : 'No photo'}</div>
        )}
      </div>
      <div className="rd__map">
        <MapView
          ref={mapRef}
          provider={provider}
          initial={{ lat: report.lat, lng: report.lng, zoom: 16 }}
          reports={[report]}
          user={reporterPos ? { ...reporterPos, heading: null, accuracy: 0 } : null}
        />
      </div>
      <div className="rd__body">
        <section className={`verdict verdict--${ai?.decision ?? 'none'}`}>
          <h4>{t('aiVerdict')}</h4>
          {ai ? (
            <>
              <div className="verdict__row">
                <b className="verdict__decision">{ai.decision.toUpperCase()}</b>
                <div className="meter">
                  <i style={{ width: `${Math.round(ai.confidence * 100)}%` }} />
                </div>
                <span>{Math.round(ai.confidence * 100)}%</span>
              </div>
              <ul className="verdict__reasons">
                {ai.reasons.map((r, i) => (
                  <li key={i}>{r}</li>
                ))}
              </ul>
              {ai.verifier && (
                <p className={`verifier `}>
                  {t('aiVerifier')}: <b>{ai.verifier.agree ? t('agrees') : t('disagrees')}</b> ({Math.round(ai.verifier.confidence * 100)}%)
                  {ai.verifier.concerns.length > 0 && <> — {ai.verifier.concerns.join('; ')}</>}
                </p>
              )}
              {ai.suspicious_signals.length > 0 && (
                <div className="flags">
                  {ai.suspicious_signals.map((s) => (
                    <span key={s} className="chip chip--danger">
                      {s}
                    </span>
                  ))}
                </div>
              )}
              <p className="muted tiny">
                detected: {ai.detected_type} · {ai.model ?? ''}
              </p>
            </>
          ) : (
            <p className="muted">{report.status === 'pending' ? t('status_pending') : t('aiOff')}</p>
          )}
        </section>

        {report.flags.length > 0 && (
          <section>
            <h4>{t('flags')}</h4>
            <div className="flags">
              {report.flags.map((f) => (
                <span key={f} className="chip chip--warn">
                  {f}
                </span>
              ))}
            </div>
          </section>
        )}

        <section className="reporter">
          <h4>{t('reporter')}</h4>
          {report.reporter ? (
            <div className="reporter__row">
              <code>{report.reporter.id}</code>
              <span>
                {t('trust')} {Math.round(report.reporter.trust * 100)}%
              </span>
              <span className="muted">
                ✓{report.reporter.ok} ✗{report.reporter.bad}
              </span>
              <button
                className="btn btn--ghost btn--sm"
                onClick={async () => {
                  await api.mod.ban(token, report.deviceId, !report.reporter!.banned);
                  toast(report.reporter!.banned ? t('unban') : t('ban'), 'ok');
                }}
              >
                {report.reporter.banned ? t('unban') : t('ban')}
              </button>
            </div>
          ) : (
            <span className="muted">—</span>
          )}
          <p className="muted tiny">▲ {report.upvotes} · ▼ {report.downvotes} · score {report.score}</p>
        </section>

        {report.description && <p className="rd__desc">“{report.description}”</p>}

        <section className="form">
          <div className="grid2">
            <div className="field">
              <label>{t('reportType')}</label>
              <select value={type} onChange={(e) => setType(e.target.value as ReportType)}>
                {config &&
                  (Object.keys(config.reportTypes) as ReportType[]).map((k) => (
                    <option key={k} value={k}>
                      {lang === 'vi' ? config.reportTypes[k].label : config.reportTypes[k].labelEn}
                    </option>
                  ))}
              </select>
            </div>
            <div className="field">
              <label>{t('severity')}</label>
              <Segmented
                size="sm"
                value={severity}
                onChange={setSeverity}
                options={[
                  { value: 'low', label: t('sev_low') },
                  { value: 'medium', label: t('sev_medium') },
                  { value: 'high', label: t('sev_high') },
                ]}
              />
            </div>
          </div>
          <div className="field">
            <label>{t('title')}</label>
            <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} />
          </div>
          <div className="grid2">
            <div className="field">
              <label>{t('expiresIn')}</label>
              <input type="number" min={1} value={hours} disabled={noExpiry} onChange={(e) => setHours(e.target.value)} />
            </div>
            <label className="radio-row">
              <input type="checkbox" checked={noExpiry} onChange={(e) => setNoExpiry(e.target.checked)} />
              <span>{t('noExpiry')}</span>
            </label>
          </div>
          <div className="field">
            <label>{t('note')}</label>
            <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} />
          </div>
        </section>

        <div className="rd__actions">
          <button className="btn btn--ok btn--lg" disabled={busy} onClick={() => decide('approve')} title="A">
            {t('approve')} <kbd>A</kbd>
          </button>
          <button className="btn btn--danger btn--lg" disabled={busy} onClick={() => decide('reject')} title="R">
            {t('reject')} <kbd>R</kbd>
          </button>
          <button
            className="btn btn--ghost"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                const r = await api.mod.reanalyze(token, report.id);
                if (r.report) onDone(r.report);
              } catch (e) {
                toast((e as Error).message, 'error');
              } finally {
                setBusy(false);
              }
            }}
          >
            <IconRefresh size={16} /> {t('reanalyze')}
          </button>
          <button
            className="btn btn--ghost"
            disabled={busy}
            onClick={async () => {
              await api.mod.remove(token, report.id);
              onDone({ ...report, status: 'rejected' });
            }}
          >
            <IconTrash size={16} /> {t('delete')}
          </button>
        </div>
      </div>
    </div>
  );
}

function LiveOps({ token }: { token: string }) {
  const { config, provider } = useApp();
  const [cells, setCells] = useState<HeatCell[]>([]);
  const [reports, setReports] = useState<Report[]>([]);
  useEffect(() => {
    const s = getModSocket(token);
    const onTraffic = (m: { cells: HeatCell[] }) => setCells(m.cells);
    const reload = () => api.mod.reports(token, 'active').then((r) => setReports(r.reports)).catch(() => {});
    reload();
    s.on('traffic:all', onTraffic);
    s.on('report:upsert', reload);
    s.on('report:remove', reload);
    return () => {
      s.off('traffic:all', onTraffic);
      s.off('report:upsert', reload);
      s.off('report:remove', reload);
    };
  }, [token]);
  if (!config) return null;
  return (
    <div className="liveops">
      <MapView provider={provider} initial={config.defaultCenter} heat={cells} reports={reports} />
    </div>
  );
}

function FeedbackView({ token }: { token: string }) {
  const { t, lang } = useI18n();
  const toast = useToast();
  const [items, setItems] = useState<(Feedback & { deviceId: string })[] | null>(null);
  const [replies, setReplies] = useState<Record<string, string>>({});
  const load = useCallback(() => api.mod.feedback(token).then((r) => setItems(r.feedback)).catch(() => {}), [token]);
  useEffect(() => {
    void load();
    const s = getModSocket(token);
    s.on('feedback:new', load);
    return () => {
      s.off('feedback:new', load);
    };
  }, [token, load]);
  const update = async (id: string, status: string) => {
    await api.mod.updateFeedback(token, id, { status, response: replies[id] || undefined });
    toast('✓', 'ok');
    void load();
  };
  if (!items) return <Spinner size={22} />;
  return (
    <div className="cards">
      {items.length === 0 && <p className="empty">{t('emptyQueue')}</p>}
      {items.map((f) => (
        <article key={f.id} className={`card fb fb--${f.status}`}>
          <header>
            <span className="chip">{t(`fb_${f.kind}` as DictKey)}</span>
            <span className={`chip chip--${f.status === 'resolved' ? 'active' : f.status === 'dismissed' ? 'expired' : 'needs_review'}`}>{f.status}</span>
            <span className="muted">{fmtAgo(f.createdAt, lang)}</span>
          </header>
          <p>{f.message}</p>
          {f.contact && <p className="muted">✉ {f.contact}</p>}
          {f.response && <p className="fb__resp">↳ {f.response}</p>}
          <div className="fb__actions">
            <input placeholder={t('reply')} value={replies[f.id] ?? ''} onChange={(e) => setReplies((r) => ({ ...r, [f.id]: e.target.value }))} />
            <button className="btn btn--ghost btn--sm" onClick={() => update(f.id, 'in_progress')}>
              {t('inProgress')}
            </button>
            <button className="btn btn--ok btn--sm" onClick={() => update(f.id, 'resolved')}>
              {t('resolve')}
            </button>
            <button className="btn btn--ghost btn--sm" onClick={() => update(f.id, 'dismissed')}>
              {t('dismiss')}
            </button>
          </div>
        </article>
      ))}
    </div>
  );
}

function DevicesView({ token }: { token: string }) {
  const { t, lang } = useI18n();
  const [items, setItems] = useState<Awaited<ReturnType<typeof api.mod.devices>>['devices'] | null>(null);
  const load = useCallback(() => api.mod.devices(token).then((r) => setItems(r.devices)).catch(() => {}), [token]);
  useEffect(() => void load(), [load]);
  if (!items) return <Spinner size={22} />;
  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            <th>ID</th>
            <th>Platform</th>
            <th>{t('trust')}</th>
            <th>✓ / ✗</th>
            <th>Last seen</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {items.map((d) => (
            <tr key={d.id} className={d.banned ? 'is-banned' : ''}>
              <td>
                <code>{d.id.slice(0, 10)}</code>
              </td>
              <td>{d.platform ?? '—'}</td>
              <td>
                <div className="meter meter--sm">
                  <i style={{ width: `${Math.round(d.trust * 100)}%` }} />
                </div>
              </td>
              <td>
                {d.reportsOk} / {d.reportsBad}
              </td>
              <td>{fmtAgo(d.lastSeen, lang)}</td>
              <td>
                <button
                  className="btn btn--ghost btn--sm"
                  onClick={async () => {
                    await api.mod.ban(token, d.id, !d.banned);
                    void load();
                  }}
                >
                  {d.banned ? t('unban') : t('ban')}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}


/** How closely the AI matches moderator decisions per report type, and the thresholds learned from that. */
function AiQualityView({ token }: { token: string }) {
  const { t, lang } = useI18n();
  const { config } = useApp();
  const [data, setData] = useState<{ minSamples: number; aiEnabled: boolean; types: TypeQuality[] } | null>(null);
  useEffect(() => {
    api.mod.aiQuality(token).then(setData).catch(() => {});
  }, [token]);
  if (!data || !config) return <Spinner size={22} />;
  const pct = (v: number | null) => (v === null ? '—' : `${Math.round(v * 100)}%`);
  return (
    <div className="ai-quality">
      <p className="lead">{t('aiQualityIntro')}</p>
      {!data.aiEnabled && <p className="hint hint--warn">{t('aiOff')}</p>}
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>{t('reportType')}</th>
              <th>{t('samples')}</th>
              <th>{t('approvePrecision')}</th>
              <th>{t('rejectPrecision')}</th>
              <th>{t('deferred')}</th>
              <th>{t('autoMode')}</th>
            </tr>
          </thead>
          <tbody>
            {data.types.map((q) => (
              <tr key={q.type}>
                <td>{lang === 'vi' ? config.reportTypes[q.type].label : config.reportTypes[q.type].labelEn}</td>
                <td>
                  {q.samples}
                  {q.samples < data.minSamples && <span className="muted tiny"> / {data.minSamples}</span>}
                </td>
                <td>
                  {pct(q.approvePrecision)} <span className="muted tiny">({q.aiApprovals})</span>
                </td>
                <td>
                  {pct(q.rejectPrecision)} <span className="muted tiny">({q.aiRejections})</span>
                </td>
                <td>{q.deferred}</td>
                <td>
                  <span className={`chip ${q.autoApprove ? 'chip--active' : 'chip--rejected'}`}>
                    {q.autoApprove ? `${t('approve')} ≥ ${Math.round(q.approveThreshold * 100)}%` : t('autoOff')}
                  </span>{' '}
                  <span className={`chip ${q.autoReject ? 'chip--active' : 'chip--rejected'}`}>
                    {q.autoReject ? `${t('reject')} ≥ ${Math.round(q.rejectThreshold * 100)}%` : t('autoOff')}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function AuditView({ token }: { token: string }) {
  const { lang } = useI18n();
  const [items, setItems] = useState<Awaited<ReturnType<typeof api.mod.audit>>['entries'] | null>(null);
  useEffect(() => void api.mod.audit(token).then((r) => setItems(r.entries)), [token]);
  if (!items) return <Spinner size={22} />;
  return (
    <div className="table-wrap">
      <table className="table">
        <tbody>
          {items.map((e) => (
            <tr key={e.id}>
              <td className="muted">{fmtAgo(e.createdAt, lang)}</td>
              <td>
                <b>{e.actor}</b>
              </td>
              <td>
                <code>{e.action}</code>
              </td>
              <td className="muted">
                <code>{e.target?.slice(0, 8)}</code>
              </td>
              <td className="muted tiny">{e.data ? JSON.stringify(e.data).slice(0, 120) : ''}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function PublishView({ token }: { token: string }) {
  const { t } = useI18n();
  const { config, provider } = useApp();
  const [point, setPoint] = useState<LatLng | null>(null);
  const [line, setLine] = useState<[number, number][]>([]);
  const [tool, setTool] = useState<'point' | 'line'>('line');
  const [k, setK] = useState(0);
  if (!config) return null;
  const location = tool === 'line' && line.length >= 2 ? { lat: line[Math.floor(line.length / 2)][0], lng: line[Math.floor(line.length / 2)][1] } : point;
  return (
    <div className="publish">
      <div className="publish__map">
        <MapView
          provider={provider}
          initial={config.defaultCenter}
          draft={{ point: tool === 'point' ? point : null, line: tool === 'line' ? line : [] }}
          onMapClick={(p) => (tool === 'point' ? setPoint(p) : setLine((l) => [...l, [p.lat, p.lng]]))}
        />
      </div>
      <div className="publish__form">
        <Segmented
          size="sm"
          value={tool}
          onChange={setTool}
          options={[
            { value: 'point', label: 'Point' },
            { value: 'line', label: 'Line' },
          ]}
        />
        <button className="btn btn--ghost btn--sm" onClick={() => setLine([])}>
          {t('clearLine')}
        </button>
        <ReportForm
          key={k}
          config={config}
          location={location}
          line={tool === 'line' ? line : []}
          reporterPos={null}
          pickHint
          initialType="metro_works"
          submitOverride={async (data, photos) => ({ merged: false, report: (await api.mod.publish(token, data, photos)).report })}
          onDone={() => {
            setPoint(null);
            setLine([]);
            setK((x) => x + 1);
          }}
        />
      </div>
    </div>
  );
}
