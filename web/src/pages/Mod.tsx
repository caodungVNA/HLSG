import { createContext, lazy, memo, Suspense, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Avatar, AvatarEditor } from '../components/Avatar';
import { IconCheck, IconClose, IconRefresh, IconTrash, ReportGlyph, TYPE_COLOR } from '../components/Icons';
import { MapView, type HeatCell, type MapViewHandle } from '../components/MapView';
import { ReportForm } from '../components/ReportForm';
import { Brand, Prefs } from '../components/TopBar';
import { Segmented, Spinner, useToast } from '../components/ui';
import FadeContent from '../components/reactbits/FadeContent';
import ShinyText from '../components/reactbits/ShinyText';
import SpotlightCard from '../components/reactbits/SpotlightCard';
import { useSmoothScroll } from '../lib/motion';
import QRCode from 'qrcode';
import {
  api,
  ApiError,
  API_BASE,
  avatarUrl,
  PERMISSIONS,
  type AuthStep,
  type Camera,
  type CustomPlace,
  type EndOfLife,
  type PlaceSuggestion,
  type AvatarMeta,
  type AvatarQuota,
  type Feedback,
  type ModUser,
  type Permission,
  type LatLng,
  type ModReport,
  type Report,
  type ReportType,
  aiConcerns,
  aiReasons,
  reportText,
} from '../lib/api';
import { useApp } from '../lib/app';
import { fmtAgo } from '../lib/format';
import { useI18n, type DictKey } from '../lib/i18n';
import { closeModSocket, getModSocket, useConnectionState } from '../lib/socket';
import { BootScreen } from './LiveMap';

const ModGroup = lazy(() => import('./ModGroup'));

type View = 'queue' | 'live' | 'all' | 'feedback' | 'ai' | 'devices' | 'audit' | 'publish' | 'places' | 'maintenance' | 'group' | 'account' | 'team';
const VIEWS: View[] = ['queue', 'live', 'all', 'feedback', 'ai', 'devices', 'audit', 'publish', 'places', 'maintenance', 'group', 'account', 'team'];

/** Which permission each screen needs (the server enforces the same on every API route). */
const VIEW_PERM: Partial<Record<View, Permission>> = {
  queue: 'reports.review',
  all: 'reports.review',
  live: 'live.view',
  feedback: 'feedback.manage',
  devices: 'devices.manage',
  ai: 'ai.view',
  audit: 'audit.view',
  publish: 'reports.publish',
  maintenance: 'site.maintenance',
  places: 'places.manage',
  group: 'site.group',
};

const CanCtx = createContext<(p: Permission) => boolean>(() => false);
const useCan = () => useContext(CanCtx);
const permKey = (p: Permission) => `perm_${p.replace('.', '_')}` as DictKey;
const fmtBytes = (n: number) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

export default function Mod() {
  const { t } = useI18n();
  const { config, maintenance } = useApp();
  const [user, setUser] = useState<ModUser | null>(null);
  const mainRef = useRef<HTMLElement>(null);
  // smooth wheel scrolling of the moderator screens (Lenis); rendered only once signed in, so it follows the user
  useSmoothScroll(mainRef, !!user);
  const [checked, setChecked] = useState(false);
  const [setupRequired, setSetupRequired] = useState(false);
  // The open screen lives in the address (/mod/places …), so F5 or a bookmark comes back to it.
  const [view, setViewState] = useState<View>(() => {
    const v = window.location.pathname.replace(/^\/mod\/?/, '').split('/')[0] as View;
    return VIEWS.includes(v) ? v : 'queue';
  });
  const setView = useCallback((v: View) => {
    setViewState(v);
    const url = v === 'queue' ? '/mod' : `/mod/${v}`;
    if (window.location.pathname !== url) window.history.replaceState(null, '', url + window.location.search);
  }, []);
  const [stats, setStats] = useState<Record<string, number>>({});
  const can = useCallback((p: Permission) => !!user?.permissions.includes(p), [user]);

  const refreshState = useCallback(() => {
    api.auth
      .state()
      .then((s) => {
        // same user as before: keep the object, so the open screen does not re-render every minute
        setUser((prev) => (JSON.stringify(prev) === JSON.stringify(s.user) ? prev : s.user));
        setSetupRequired(s.setupRequired);
      })
      .catch(() => setUser(null))
      .finally(() => setChecked(true));
  }, []);
  useEffect(refreshState, [refreshState]);
  const signedOut = useCallback(() => setUser(null), []);

  const ready = !!user && !user.mustChangePassword;
  const canLive = can('live.view');
  useEffect(() => {
    if (!ready) return;
    if (canLive) api.mod.stats().then(setStats).catch(() => {});
    const s = getModSocket();
    const onStats = (st: Record<string, number>) => setStats(st);
    s.on('stats', onStats);
    // A revoked/expired session is refused by the server: drop back to the sign-in screen.
    const onError = () => refreshState();
    s.on('connect_error', onError);
    return () => {
      s.off('stats', onStats);
      s.off('connect_error', onError);
    };
  }, [ready, canLive, refreshState]);

  // Permissions can change while signed in: re-read them now and then so the menu follows the owner's edits.
  useEffect(() => {
    if (!ready) return;
    const id = setInterval(refreshState, 60_000);
    const onFocus = () => document.visibilityState === 'visible' && refreshState();
    document.addEventListener('visibilitychange', onFocus);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', onFocus);
    };
  }, [ready, refreshState]);

  if (!config || !checked) return <BootScreen />;
  if (!user) return <ModLogin setupRequired={setupRequired} onSignedIn={(u) => setUser(u)} />;
  if (user.mustChangePassword) return <ForcedPasswordChange onDone={refreshState} />;

  const signOut = async () => {
    await api.auth.logout().catch(() => {});
    closeModSocket();
    setUser(null);
  };

  const nav = (
    [
      { id: 'queue', label: 'queue', badge: (stats.reportsNeedsReview ?? 0) + (stats.reportsPending ?? 0) },
      { id: 'live', label: 'liveOps' },
      { id: 'all', label: 'allReports' },
      { id: 'feedback', label: 'feedback', badge: stats.feedbackOpen },
      { id: 'devices', label: 'devices' },
      { id: 'ai', label: 'aiQuality' },
      { id: 'audit', label: 'audit' },
      { id: 'publish', label: 'publish' },
      { id: 'places', label: 'places', badge: stats.placeSuggestions },
      { id: 'maintenance', label: 'maintenance', badge: maintenance?.on ? 1 : undefined },
      { id: 'group', label: 'groupSite' },
      { id: 'team', label: 'team' },
      { id: 'account', label: 'profile' },
    ] as { id: View; label: DictKey; badge?: number }[]
  ).filter((n) => !VIEW_PERM[n.id] || can(VIEW_PERM[n.id]!));
  // Fall back to the first screen this member may open (e.g. after the owner revoked a permission).
  const active: View = nav.some((n) => n.id === view) ? view : nav[0].id;

  return (
    <CanCtx.Provider value={can}>
      <div className="mod">
        <aside className="mod__side">
          <Brand />
          <nav className="mod__nav">
            {nav.map((n) => (
              <button key={n.id} className={`mod__link ${active === n.id ? 'is-on' : ''}`} onClick={() => setView(n.id)}>
                <span>{t(n.label)}</span>
                {!!n.badge && <span className="badge">{n.badge}</span>}
              </button>
            ))}
          </nav>
          <div className="mod__me">
            <ModConn />
            <button className="mod__who" onClick={() => setView('account')} title={t('profile')}>
              <Avatar name={user.displayName} seed={user.username} id={user.avatarId} size={32} />
              <span>
                <b>{user.displayName}</b>
                <small className="muted">{user.role === 'owner' ? t('owner') : t('roleModerator')}</small>
              </span>
            </button>
            <button className="btn btn--ghost btn--sm" onClick={signOut}>
              {t('signOut')}
            </button>
            <Prefs />
          </div>
        </aside>
        <main className="mod__main" ref={mainRef}>
          {maintenance?.on && (
            <button className="banner banner--warn mod__maint" onClick={() => can('site.maintenance') && setView('maintenance')}>
              {maintenance.endOfLife ? t('eolOnBanner') : t('maintenanceOnBanner')}
            </button>
          )}
          {canLive && <StatsRow stats={stats} />}
          {/* each screen fades in when opened (React Bits FadeContent, on GSAP) */}
          <FadeContent key={active} trigger="mount" duration={0.35} initialOpacity={0} className="mod__view">
            <ModViews active={active} user={user} onChanged={refreshState} onSignedOut={signedOut} />
          </FadeContent>
        </main>
      </div>
    </CanCtx.Provider>
  );
}

/**
 * The open screen. Memoised: the live stats pushed every 5 s re-render only the stats row and the menu badges,
 * not the review list or the maps (that re-render was the jank in /mod).
 */
const ModViews = memo(function ModViews({ active, user, onChanged, onSignedOut }: { active: View; user: ModUser; onChanged: () => void; onSignedOut: () => void }) {
  return (
    <>
      {active === 'queue' && <ReviewList statuses="needs_review,pending" />}
      {active === 'all' && <ReviewList statuses="all" />}
      {active === 'live' && <LiveOps />}
      {active === 'feedback' && <FeedbackView />}
      {active === 'devices' && <DevicesView />}
      {active === 'audit' && <AuditView />}
      {active === 'ai' && <AiQualityView />}
      {active === 'publish' && <PublishView />}
      {active === 'maintenance' && <MaintenanceView />}
      {active === 'places' && <PlacesView />}
      {active === 'group' && (
        <Suspense fallback={<Spinner />}>
          <ModGroup />
        </Suspense>
      )}
      {active === 'team' && <TeamView me={user} />}
      {active === 'account' && <AccountView me={user} onChanged={onChanged} onSignedOut={onSignedOut} />}
    </>
  );
});

function ModConn() {
  const { t } = useI18n();
  const ok = useConnectionState(getModSocket());
  return (
    <span className={`live ${ok ? 'live--on' : 'live--off'}`}>
      <i />
      {ok ? t('live') : t('reconnecting')}
    </span>
  );
}

/** Password → (first time) 2FA enrollment with a locally generated QR → 6-digit code. */
function ModLogin({ setupRequired, onSignedIn }: { setupRequired: boolean; onSignedIn: (u: ModUser) => void }) {
  const { t } = useI18n();
  const toast = useToast();
  const [step, setStep] = useState<'password' | 'totp' | 'enroll'>('password');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [setupCode, setSetupCode] = useState('');
  const [code, setCode] = useState('');
  const [enroll, setEnroll] = useState<{ secret: string; qr: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const handleStep = async (s: AuthStep) => {
    if (s.next === 'done') {
      setPassword('');
      onSignedIn(s.user);
      return;
    }
    if (s.next === 'enroll') {
      const qr = await QRCode.toDataURL(s.otpauth, { margin: 1, width: 220, errorCorrectionLevel: 'M' });
      setEnroll({ secret: s.secret, qr });
      setStep('enroll');
    } else setStep('totp');
    setPassword('');
  };

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      toast(e instanceof ApiError ? e.message : t('errorGeneric'), 'error');
      if (e instanceof ApiError && e.code === 'AUTH_REQUIRED') setStep('password');
    } finally {
      setBusy(false);
    }
  };

  const digits = code.replace(/\s/g, '');

  return (
    <div className="login">
      <div className="login__card">
        <Brand />
        <h1>{setupRequired ? t('firstOwner') : t('modLogin')}</h1>
        {step === 'password' && (
          <form
            className="form"
            onSubmit={(e) => {
              e.preventDefault();
              void run(async () =>
                handleStep(
                  setupRequired
                    ? await api.auth.setup(setupCode.trim(), username.trim(), password)
                    : await api.auth.login(username.trim(), password),
                ),
              );
            }}
          >
            {setupRequired && (
              <div className="field">
                <label htmlFor="sc">{t('setupCode')}</label>
                <input id="sc" autoComplete="off" value={setupCode} onChange={(e) => setSetupCode(e.target.value)} />
                <p className="hint">{t('setupCodeHint')}</p>
              </div>
            )}
            <div className="field">
              <label htmlFor="un">{t('username')}</label>
              <input id="un" autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="pw">{t('password')}</label>
              <input
                id="pw"
                type="password"
                autoComplete={setupRequired ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              {setupRequired && <p className="hint">{t('passwordRules')}</p>}
            </div>
            <button className="btn btn--primary btn--block" disabled={!username.trim() || !password || busy}>
              {busy && <Spinner />} {t('continue')}
            </button>
          </form>
        )}
        {step !== 'password' && (
          <form
            className="form"
            onSubmit={(e) => {
              e.preventDefault();
              void run(async () => onSignedIn((await api.auth.twoFactor(digits)).user));
            }}
          >
            {step === 'enroll' && enroll && (
              <div className="enroll">
                <p>{t('enrollIntro')}</p>
                <img src={enroll.qr} alt="QR" width={220} height={220} />
                <details>
                  <summary>{t('enrollManual')}</summary>
                  <code className="secret">{enroll.secret.replace(/(.{4})/g, '$1 ').trim()}</code>
                </details>
              </div>
            )}
            <div className="field">
              <label htmlFor="otp">{t('otpCode')}</label>
              <input id="otp" inputMode="numeric" autoComplete="one-time-code" maxLength={7} value={code} onChange={(e) => setCode(e.target.value)} autoFocus />
            </div>
            <button className="btn btn--primary btn--block" disabled={digits.length !== 6 || busy}>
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

function PasswordForm({ onDone }: { onDone: () => void }) {
  const { t } = useI18n();
  const toast = useToast();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [repeat, setRepeat] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="form"
      onSubmit={async (e) => {
        e.preventDefault();
        if (next !== repeat) return toast(t('passwordMismatch'), 'error');
        setBusy(true);
        try {
          await api.auth.changePassword(current, next);
          toast(t('passwordChanged'), 'ok');
          setCurrent('');
          setNext('');
          setRepeat('');
          onDone();
        } catch (err) {
          toast(err instanceof ApiError ? err.message : t('errorGeneric'), 'error');
        } finally {
          setBusy(false);
        }
      }}
    >
      <div className="field">
        <label htmlFor="cur">{t('currentPassword')}</label>
        <input id="cur" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />
      </div>
      <div className="field">
        <label htmlFor="new">{t('newPassword')}</label>
        <input id="new" type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} />
        <p className="hint">{t('passwordRules')}</p>
      </div>
      <div className="field">
        <label htmlFor="rep">{t('repeatPassword')}</label>
        <input id="rep" type="password" autoComplete="new-password" value={repeat} onChange={(e) => setRepeat(e.target.value)} />
      </div>
      <button className="btn btn--primary" disabled={!current || !next || busy}>
        {busy && <Spinner />} {t('changePassword')}
      </button>
    </form>
  );
}

function ForcedPasswordChange({ onDone }: { onDone: () => void }) {
  const { t } = useI18n();
  return (
    <div className="login">
      <div className="login__card">
        <Brand />
        <h1>{t('changePassword')}</h1>
        <p className="hint">{t('mustChangePassword')}</p>
        <PasswordForm onDone={onDone} />
      </div>
    </div>
  );
}

function AccountView({ me, onChanged, onSignedOut }: { me: ModUser; onChanged: () => void; onSignedOut: () => void }) {
  const { t } = useI18n();
  return (
    <div className="cards">
      <ProfileCard me={me} onChanged={onChanged} />
      <article className="card">
        <h3>{t('changePassword')}</h3>
        <PasswordForm onDone={() => {}} />
      </article>
      <article className="card">
        <h3>{t('sessions')}</h3>
        <p className="muted">{t('logoutAllHint')}</p>
        <button
          className="btn btn--danger"
          onClick={async () => {
            await api.auth.logoutAll().catch(() => {});
            closeModSocket();
            onSignedOut();
          }}
        >
          {t('logoutAll')}
        </button>
      </article>
    </div>
  );
}

/** Display name + avatar: pick a photo → crop editor → upload; older photos stay available to switch back to. */
function ProfileCard({ me, onChanged }: { me: ModUser; onChanged: () => void }) {
  const { t, lang } = useI18n();
  const toast = useToast();
  const [name, setName] = useState(me.displayName);
  const [list, setList] = useState<{ avatars: AvatarMeta[]; current: string | null } & AvatarQuota>();
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const load = useCallback(() => api.auth.avatars().then(setList).catch(() => {}), []);
  useEffect(() => void load(), [load]);
  useEffect(() => setName(me.displayName), [me.displayName]);

  const run = async (fn: () => Promise<unknown>, okText?: string) => {
    setBusy(true);
    try {
      await fn();
      if (okText) toast(okText, 'ok');
      onChanged();
      void load();
    } catch (e) {
      toast(e instanceof ApiError ? e.message : t('errorGeneric'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const current = list?.current ?? me.avatarId;
  return (
    <article className="card profile">
      <h3>{t('profile')}</h3>
      <div className="profile__head">
        <Avatar name={name || me.username} seed={me.username} id={current} size={88} />
        <div className="profile__actions">
          <input
            ref={input}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = ''; // picking the same file again must re-open the editor
              if (f) setFile(f);
            }}
          />
          <button className="btn btn--primary btn--sm" disabled={busy} onClick={() => input.current?.click()}>
            {t('uploadAvatar')}
          </button>
          {current && (
            <button className="btn btn--ghost btn--sm" disabled={busy} onClick={() => run(() => api.auth.useAvatar(null))}>
              {t('removeAvatar')}
            </button>
          )}
          <span className="muted tiny">
            {me.username} · {me.role === 'owner' ? t('owner') : t('roleModerator')}
          </span>
        </div>
      </div>

      <form
        className="form profile__name"
        onSubmit={(e) => {
          e.preventDefault();
          void run(() => api.auth.updateProfile(name.trim()), t('saved'));
        }}
      >
        <div className="field">
          <label htmlFor="dn">{t('displayName')}</label>
          <input id="dn" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
        </div>
        <button className="btn btn--ghost btn--sm" disabled={busy || !name.trim() || name.trim() === me.displayName}>
          {t('save')}
        </button>
      </form>

      {list && list.avatars.length > 0 && (
        <section className="profile__history">
          <h4>{t('avatarHistory')}</h4>
          <p className="hint">{t('avatarHistoryHint', { n: list.keepPerUser })}</p>
          <ul>
            {list.avatars.map((a) => (
              <li key={a.id} className={a.id === current ? 'is-on' : ''}>
                <button className="profile__thumb" disabled={busy || a.id === current} onClick={() => run(() => api.auth.useAvatar(a.id))} title={t('useThis')}>
                  <Avatar name={me.displayName} seed={me.username} src={avatarUrl(a.id)} size={56} />
                </button>
                <small className="muted">{fmtAgo(a.createdAt, lang)}</small>
                <button className="icon-btn icon-btn--sm" disabled={busy} aria-label={t('delete')} onClick={() => run(() => api.auth.deleteAvatar(a.id))}>
                  <IconTrash size={14} />
                </button>
              </li>
            ))}
          </ul>
          <StorageBar used={list.quotaUsed} total={list.quotaTotal} />
        </section>
      )}

      {file && (
        <AvatarEditor
          file={file}
          maxBytes={list?.maxBytes ?? 300 * 1024}
          onCancel={() => setFile(null)}
          onSave={async (blob) => {
            try {
              await api.auth.uploadAvatar(blob);
              setFile(null);
              toast(t('saved'), 'ok');
              onChanged();
              void load();
            } catch (e) {
              toast(e instanceof ApiError ? e.message : t('errorGeneric'), 'error');
            }
          }}
        />
      )}
    </article>
  );
}

function StorageBar({ used, total }: { used: number; total: number }) {
  const { t } = useI18n();
  const pct = total ? Math.min(100, (used / total) * 100) : 0;
  return (
    <div className="storage">
      <div className="meter meter--sm">
        <i style={{ width: `${pct}%` }} className={pct > 90 ? 'is-full' : ''} />
      </div>
      <small className="muted">{t('storageUsed', { used: fmtBytes(used), total: fmtBytes(total) })}</small>
    </div>
  );
}

/** Team: everyone sees who is on it; only the owner (team.manage) creates moderators and edits their permissions. */
function TeamView({ me }: { me: ModUser }) {
  const { t } = useI18n();
  const { config } = useApp();
  const toast = useToast();
  const can = useCan();
  const isOwner = can('team.manage');
  const [data, setData] = useState<{ members: ModUser[]; maxModerators: number } | null>(null);
  const [storage, setStorage] = useState<Awaited<ReturnType<typeof api.team.storage>> | null>(null);
  const [form, setForm] = useState({ username: '', displayName: '', password: '' });
  const [newPerms, setNewPerms] = useState<Permission[]>(['reports.review', 'feedback.manage', 'live.view', 'ai.view']);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    api.team.members().then(setData).catch((e) => toast(e instanceof ApiError ? e.message : t('errorGeneric'), 'error'));
    if (isOwner) api.team.storage().then(setStorage).catch(() => {});
  }, [isOwner, toast, t]);
  useEffect(load, [load]);

  const act = async (fn: () => Promise<unknown>, okText = t('saved')) => {
    setBusy(true);
    try {
      await fn();
      toast(okText, 'ok');
      load();
    } catch (e) {
      toast(e instanceof ApiError ? e.message : t('errorGeneric'), 'error');
    } finally {
      setBusy(false);
    }
  };

  if (!data) return <Spinner size={22} />;
  const mods = data.members.filter((m) => m.role === 'mod');
  const full = mods.length >= data.maxModerators;

  return (
    <div className="team">
      <div className="team__grid">
        {data.members.map((m) => (
          <MemberCard
            key={m.id}
            m={m}
            me={me}
            isOwner={isOwner}
            busy={busy}
            usage={storage?.byUser[m.id]}
            act={act}
          />
        ))}
        <article className="card member member--ai">
          <header className="member__head">
            <span className="avatar avatar--ai" style={{ width: 44, height: 44 }} aria-hidden="true">
              <span className="avatar__txt">AI</span>
            </span>
            <div>
              <b>{t('aiModerator')}</b>
              <small className="muted">{config?.aiReview ? 'AI vision (Gemini)' : '—'}</small>
            </div>
          </header>
          <p className="muted tiny">{t('aiModeratorHint')}</p>
        </article>
      </div>

      {isOwner && (
        <div className="cards">
          <article className="card">
            <h3>
              {t('addModerator')} <span className="chip">{t('teamSlots', { n: mods.length, max: data.maxModerators })}</span>
            </h3>
            {full ? (
              <p className="hint">{t('teamFull')}</p>
            ) : (
              <form
                className="form"
                onSubmit={(e) => {
                  e.preventDefault();
                  void act(async () => {
                    await api.team.create({ ...form, displayName: form.displayName.trim() || undefined, permissions: newPerms });
                    setForm({ username: '', displayName: '', password: '' });
                  });
                }}
              >
                <div className="grid2">
                  <div className="field">
                    <label htmlFor="nu">{t('username')}</label>
                    <input id="nu" autoComplete="off" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} />
                  </div>
                  <div className="field">
                    <label htmlFor="nd">{t('displayName')}</label>
                    <input id="nd" value={form.displayName} maxLength={60} onChange={(e) => setForm({ ...form, displayName: e.target.value })} />
                  </div>
                </div>
                <div className="field">
                  <label htmlFor="np">{t('tempPassword')}</label>
                  <input id="np" type="password" autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
                  <p className="hint">
                    {t('passwordRules')} {t('tempPasswordHint')}
                  </p>
                </div>
                <PermissionPicker value={newPerms} onChange={setNewPerms} />
                <button className="btn btn--primary" disabled={busy || !form.username.trim() || !form.password}>
                  {busy && <Spinner />} {t('createAccount')}
                </button>
              </form>
            )}
          </article>
          {storage && (
            <article className="card">
              <h3>{t('storage')}</h3>
              <StorageBar used={storage.total} total={storage.quota} />
              <p className="hint">
                {t('avatarHistoryHint', { n: storage.keepPerUser })} · ≤ {fmtBytes(storage.maxBytes)}
              </p>
            </article>
          )}
        </div>
      )}
    </div>
  );
}

function PermissionPicker({ value, onChange, disabled }: { value: Permission[]; onChange: (p: Permission[]) => void; disabled?: boolean }) {
  const { t } = useI18n();
  return (
    <fieldset className="perms" disabled={disabled}>
      <legend>{t('permissions')}</legend>
      {PERMISSIONS.map((p) => (
        <label key={p} className="perms__item">
          <input
            type="checkbox"
            checked={value.includes(p)}
            onChange={(e) => onChange(e.target.checked ? [...value, p] : value.filter((x) => x !== p))}
          />
          <span>{t(permKey(p))}</span>
        </label>
      ))}
    </fieldset>
  );
}

function MemberCard({
  m,
  me,
  isOwner,
  busy,
  usage,
  act,
}: {
  m: ModUser;
  me: ModUser;
  isOwner: boolean;
  busy: boolean;
  usage?: number;
  act: (fn: () => Promise<unknown>, okText?: string) => Promise<void>;
}) {
  const { t, lang } = useI18n();
  const [perms, setPerms] = useState<Permission[]>(m.permissions);
  const [tempPw, setTempPw] = useState('');
  const [open, setOpen] = useState(false);
  useEffect(() => setPerms(m.permissions), [m.permissions]);
  const dirty = perms.length !== m.permissions.length || perms.some((p) => !m.permissions.includes(p));
  const manageable = isOwner && m.role === 'mod';
  const ask = (k: DictKey) => window.confirm(t(k, { name: m.displayName }));

  return (
    <article className={`card member ${m.disabled ? 'is-disabled' : ''}`}>
      <header className="member__head">
        <Avatar name={m.displayName} seed={m.username} id={m.avatarId} size={44} />
        <div>
          <b>
            {m.displayName} {m.id === me.id && <span className="muted">({t('you')})</span>}
          </b>
          <small className="muted">@{m.username}</small>
        </div>
        <span className={`chip ${m.role === 'owner' ? 'chip--active' : ''}`}>{m.role === 'owner' ? t('owner') : t('roleModerator')}</span>
      </header>
      <div className="member__meta">
        {m.disabled && <span className="chip chip--rejected">{t('disabledAccount')}</span>}
        {m.lockedUntil > 0 && <span className="chip chip--warn">{t('locked')}</span>}
        {!m.totpEnabled && <span className="chip chip--warn">{t('no2fa')}</span>}
        <small className="muted">
          {t('lastLogin')}: {m.lastLoginAt ? fmtAgo(m.lastLoginAt, lang) : '—'}
          {usage ? ` · ${fmtBytes(usage)}` : ''}
        </small>
      </div>
      {m.role === 'mod' && !manageable && (
        <div className="member__perms">
          {m.permissions.map((p) => (
            <span key={p} className="chip">
              {t(permKey(p))}
            </span>
          ))}
        </div>
      )}
      {manageable && (
        <>
          <PermissionPicker value={perms} onChange={setPerms} disabled={busy} />
          <div className="row-actions">
            <button className="btn btn--primary btn--sm" disabled={busy || !dirty} onClick={() => act(() => api.team.update(m.id, { permissions: perms }))}>
              {t('savePermissions')}
            </button>
            {m.lockedUntil > 0 && (
              <button className="btn btn--ghost btn--sm" disabled={busy} onClick={() => act(() => api.team.update(m.id, { unlock: true }))}>
                {t('unlock')}
              </button>
            )}
            <button className="btn btn--ghost btn--sm" disabled={busy} onClick={() => setOpen((o) => !o)} aria-expanded={open}>
              ⋯
            </button>
          </div>
          {open && (
            <div className="member__more">
              <form
                className="row-actions"
                onSubmit={(e) => {
                  e.preventDefault();
                  void act(async () => {
                    await api.team.update(m.id, { password: tempPw });
                    setTempPw('');
                  });
                }}
              >
                <input
                  type="password"
                  autoComplete="new-password"
                  placeholder={t('newTempPassword')}
                  value={tempPw}
                  onChange={(e) => setTempPw(e.target.value)}
                />
                <button className="btn btn--ghost btn--sm" disabled={busy || !tempPw}>
                  {t('resetPassword')}
                </button>
              </form>
              <div className="row-actions">
                <button className="btn btn--ghost btn--sm" disabled={busy} onClick={() => ask('confirmReset2fa') && act(() => api.team.update(m.id, { resetTotp: true }))}>
                  {t('reset2fa')}
                </button>
                <button className="btn btn--ghost btn--sm" disabled={busy} onClick={() => act(() => api.team.revokeSessions(m.id))}>
                  {t('logoutAll')}
                </button>
                {m.avatarId && (
                  <button className="btn btn--ghost btn--sm" disabled={busy} onClick={() => ask('confirmClearAvatars') && act(() => api.team.clearAvatars(m.id))}>
                    {t('clearAvatars')}
                  </button>
                )}
                <button
                  className={`btn btn--sm ${m.disabled ? 'btn--ok' : 'btn--danger'}`}
                  disabled={busy}
                  onClick={() => (m.disabled || ask('confirmDisable')) && act(() => api.team.update(m.id, { disabled: !m.disabled }))}
                >
                  {m.disabled ? t('enable') : t('disable')}
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </article>
  );
}


function StatsRow({ stats }: { stats: Record<string, number> }) {
  const { t } = useI18n();
  const { theme } = useApp();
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
        // React Bits SpotlightCard: a soft light follows the pointer over the tile (desktop)
        <SpotlightCard
          key={k}
          theme={theme}
          intensity={0.12}
          spotlightSize={180}
          className={`stat ${tone ? `stat--${tone}` : ''}`}
          style={
            {
              padding: '14px 16px',
              borderRadius: 16,
              border: 0,
              '--spotlight-card-surface': 'var(--surface)',
              '--spotlight-card-border': 'var(--line)',
              '--spotlight-card-shadow': 'none',
            } as React.CSSProperties
          }
        >
          <b>{k === 'stats_review' && (v ?? 0) > 0 ? <ShinyText color="#c98400" shineColor="#fff3c4" speed={2.5} delay={1.5}>{String(v)}</ShinyText> : (v ?? '—')}</b>
          <span>{t(k)}</span>
        </SpotlightCard>
      ))}
    </div>
  );
}

const LIST_WIDTH_KEY = 'trt.mod.listWidth';
const LIST_WIDTH = { min: 280, normal: 340, step: 24 };
/** What the detail beside the list needs, plus the grip: the same 484 px as .review in styles.css. */
const DETAIL_ROOM = 484;
/** The server returns at most this many search results. */
const SEARCH_MAX = 300;

/** The report list's width, dragged on the grip beside it (long names need room) and remembered on this device. */
function useListWidth() {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(() => {
    try {
      const saved = Number(localStorage.getItem(LIST_WIDTH_KEY));
      return saved >= LIST_WIDTH.min ? saved : LIST_WIDTH.normal;
    } catch {
      return LIST_WIDTH.normal; // private mode
    }
  });
  const dragging = useRef(false);
  const fit = (w: number) => Math.round(Math.max(LIST_WIDTH.min, Math.min(w, (box.current?.clientWidth ?? Infinity) - DETAIL_ROOM)));
  const keep = (w: number) => {
    const v = fit(w);
    setWidth(v);
    try {
      localStorage.setItem(LIST_WIDTH_KEY, String(v));
    } catch {
      /* private mode: it just will not be remembered */
    }
  };
  const under = (e: React.PointerEvent) => e.clientX - (box.current?.getBoundingClientRect().left ?? 0);
  const stop = (e: React.PointerEvent) => {
    if (!dragging.current) return;
    dragging.current = false;
    box.current?.classList.remove('is-resizing');
    keep(under(e));
  };
  const grip = {
    onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      dragging.current = true;
      box.current?.classList.add('is-resizing');
    },
    // straight on the element while dragging: no React render per mouse move, with a map in the detail
    onPointerMove: (e: React.PointerEvent) => {
      if (dragging.current) box.current?.style.setProperty('--list-w', `${fit(under(e))}px`);
    },
    onPointerUp: stop,
    onPointerCancel: stop,
    onDoubleClick: () => keep(LIST_WIDTH.normal),
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key === 'ArrowLeft') keep(width - LIST_WIDTH.step);
      else if (e.key === 'ArrowRight') keep(width + LIST_WIDTH.step);
      else if (e.key === 'Home') keep(LIST_WIDTH.normal);
      else return;
      e.preventDefault();
    },
  };
  return { box, width, grip };
}

/** Lower case without Vietnamese marks, for narrowing the loaded list while the server's search is on its way. */
const foldMarks = (s: string) =>
  s
    .toLowerCase()
    .replace(/đ/g, 'd')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');

function ReviewList({ statuses }: { statuses: string }) {
  const { t, lang } = useI18n();
  const { config, provider } = useApp();
  const can = useCan();
  const toast = useToast();
  const [items, setItems] = useState<ModReport[] | null>(null);
  const [sel, setSel] = useState<string | null>(null);
  const [filter, setFilter] = useState<ReportType | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState(statuses);
  const { box, width, grip } = useListWidth();
  // what is typed, what the server was asked (a moment later), and what the list on screen answers
  const [query, setQuery] = useState('');
  const [asked, setAsked] = useState('');
  const [answered, setAnswered] = useState('');
  useEffect(() => {
    const id = setTimeout(() => setAsked(query.trim()), 300);
    return () => clearTimeout(id);
  }, [query]);

  const inFlight = useRef<string | null>(null);
  const latest = useRef(0);
  const hasItems = useRef(false);
  hasItems.current = items !== null && items.length > 0;
  const load = useCallback(() => {
    const key = `${statusFilter}|${asked}`;
    if (inFlight.current === key) return; // this very reload is already on its way
    inFlight.current = key;
    const mine = ++latest.current;
    api.mod
      .reports(statusFilter, asked)
      .then((r) => {
        if (mine !== latest.current) return; // a slower answer to an older search must not replace a newer one
        setItems(r.reports);
        setAnswered(asked);
      })
      // keep showing the last list on a hiccup; only say something when there is nothing to show yet
      .catch((e) => {
        if (!hasItems.current) {
          toast(e.message, 'error');
          setItems([]);
        }
      })
      .finally(() => {
        if (inFlight.current === key) inFlight.current = null;
      });
  }, [statusFilter, asked, toast]);

  useEffect(load, [load]);
  useEffect(() => {
    const s = getModSocket();
    let timer: ReturnType<typeof setTimeout> | null = null;
    const onChange = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(load, 1200); // a burst of report events = one reload
    };
    s.on('queue:changed', onChange);
    s.on('report:upsert', onChange);
    return () => {
      // a reload still waiting here would run with the old filter and search, and replace the list just asked for
      if (timer) clearTimeout(timer);
      s.off('queue:changed', onChange);
      s.off('report:upsert', onChange);
    };
  }, [load]);

  const list = useMemo(() => {
    // Typed but not answered yet: narrow what is loaded at once. The server's answer then counts as it is: it looks further.
    const words = query.trim() === answered ? [] : foldMarks(query).split(/\s+/).filter(Boolean);
    return (items ?? []).filter((r) => {
      if (filter !== 'all' && r.type !== filter) return false;
      if (!words.length) return true;
      const hay = foldMarks(`${reportText(r, lang).title} ${r.title} ${r.description} ${r.id}`);
      return words.every((w) => hay.includes(w));
    });
  }, [items, filter, query, answered, lang]);
  const current = list.find((r) => r.id === sel) ?? list[0] ?? null;

  const removeReport = async (r: ModReport) => {
    if (!window.confirm(t('deleteReportAsk', { title: reportText(r, lang).title }))) return;
    try {
      await api.mod.remove(r.id);
      if (current?.id === r.id) {
        const at = list.findIndex((x) => x.id === r.id);
        setSel(list[at + 1]?.id ?? list[at - 1]?.id ?? null);
      }
      setItems((prev) => (prev ?? []).filter((x) => x.id !== r.id));
      toast(t('reportDeleted'), 'ok');
    } catch (e) {
      toast(e instanceof ApiError ? e.message : t('errorGeneric'), 'error');
    }
  };

  // Keyboard: J/K to move, A approve, R reject
  const actRef = useRef<(d: 'approve' | 'reject') => void>(() => {});
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).closest('input,textarea,select,[contenteditable="true"]')) return;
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
    <div className="review" ref={box} style={{ ['--list-w' as string]: `${width}px` }}>
      <div className="review__list">
        {statuses === 'all' && (
          <input
            className="review__search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('searchReports')}
            aria-label={t('searchReports')}
            maxLength={120}
          />
        )}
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
        {query.trim() && items && (
          <p className="review__count" aria-live="polite">
            {t(list.length >= SEARCH_MAX ? 'searchCountMax' : 'searchCount', { n: String(list.length) })}
          </p>
        )}
        {!items ? (
          <Spinner size={22} />
        ) : list.length === 0 ? (
          <p className="empty">{t('emptyQueue')}</p>
        ) : (
          <ul>
            {list.map((r) => {
              const name = reportText(r, lang).title;
              return (
                <li key={r.id} className="qrow">
                  <button className={`qitem ${current?.id === r.id ? 'is-on' : ''}`} onClick={() => setSel(r.id)} style={{ ['--c' as string]: TYPE_COLOR[r.type] }} title={name}>
                    <span className="qitem__icon">
                      <ReportGlyph type={r.type} size={18} />
                    </span>
                    <span className="qitem__text">
                      <b>{name}</b>
                      <span className="qitem__meta">
                        <span className={`chip chip--${r.status}`}>{t(`status_${r.status}` as DictKey)}</span>
                        <small>
                          {fmtAgo(r.createdAt, lang)} · {r.ai ? `AI ${t(`aiDecision_${r.ai.decision}` as DictKey)} ${Math.round(r.ai.confidence * 100)}%` : t('status_pending')}
                        </small>
                      </span>
                    </span>
                  </button>
                  {can('reports.delete') && (
                    <button className="icon-btn qrow__del" onClick={() => void removeReport(r)} aria-label={`${t('delete')}: ${name}`} title={t('delete')}>
                      <IconTrash size={16} />
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
      <div className="review__grip" role="separator" aria-orientation="vertical" aria-label={t('listResize')} aria-valuenow={width} aria-valuemin={LIST_WIDTH.min} tabIndex={0} title={t('listResize')} {...grip} />
      <div className="review__detail">
        {current ? (
          <ReviewDetail
            key={current.id}
            report={current}
           
            provider={provider}
            onDone={(next) => {
              setItems((prev) => (prev ?? []).map((x) => (x.id === next.id ? { ...x, ...next } : x)).filter((x) => statusFilter === 'all' || statusFilter.includes(x.status)));
              const idx = list.findIndex((x) => x.id === current.id);
              setSel(list[idx + 1]?.id ?? null);
            }}
            onRemove={() => void removeReport(current)}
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
  provider,
  onDone,
  onRemove,
  registerAct,
}: {
  report: ModReport;
  provider: ReturnType<typeof useApp>['provider'];
  onDone: (r: Report) => void;
  onRemove: () => void;
  registerAct: (fn: (d: 'approve' | 'reject') => void) => void;
}) {
  const { t, lang } = useI18n();
  const can = useCan();
  const { config } = useApp();
  const toast = useToast();
  const [type, setType] = useState<ReportType>(report.type);
  const [title, setTitle] = useState(report.title);
  const [severity, setSeverity] = useState(report.severity);
  const [note, setNote] = useState('');
  const [hours, setHours] = useState('');
  const [noExpiry, setNoExpiry] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const mapRef = useRef<MapViewHandle>(null);
  useEffect(() => setErr(null), [report.id]);

  const busyRef = useRef(false);
  const decide = useCallback(
    async (decision: 'approve' | 'reject') => {
      if (busyRef.current) return; // one decision at a time (held keys, double clicks)
      busyRef.current = true;
      setBusy(true);
      try {
        const patch: Record<string, unknown> = {};
        if (type !== report.type) patch.type = type;
        if (title !== report.title) patch.title = title;
        if (severity !== report.severity) patch.severity = severity;
        if (noExpiry) patch.expiresInHours = null;
        else if (hours && Number(hours) > 0) patch.expiresInHours = Number(hours);
        const send = () => api.mod.decide(report.id, decision, note || undefined, Object.keys(patch).length ? patch : undefined);
        // one quiet retry for a request lost / mangled on the way (network blip) before telling anyone
        const res = await send().catch((e) => (e instanceof ApiError && (e.status === 0 || e.status === 400 || e.status >= 502) ? send() : Promise.reject(e)));
        setErr(null);
        toast(`${decision === 'approve' ? t('approve') : t('reject')} ✓`, 'ok');
        onDone(res.report);
      } catch (e) {
        // shown under the buttons (stays until the next try) instead of a popup over the page
        setErr(e instanceof ApiError ? e.message : t('errorGeneric'));
      } finally {
        busyRef.current = false;
        setBusy(false);
      }
    },
    [type, title, severity, note, hours, noExpiry, report, onDone, toast, t],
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
              <img src={API_BASE + p} alt="" decoding="async" />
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
                <b className="verdict__decision">{t(`aiDecision_${ai.decision}` as DictKey).toUpperCase()}</b>
                <div className="meter">
                  <i style={{ width: `${Math.round(ai.confidence * 100)}%` }} />
                </div>
                <span>{Math.round(ai.confidence * 100)}%</span>
              </div>
              <ul className="verdict__reasons">
                {aiReasons(ai, lang).map((r, i) => (
                  <li key={i}>{r}</li>
                ))}
              </ul>
              {ai.verifier && (
                <p className={`verifier `}>
                  {t('aiVerifier')}: <b>{ai.verifier.agree ? t('agrees') : t('disagrees')}</b> ({Math.round(ai.verifier.confidence * 100)}%)
                  {ai.verifier.concerns.length > 0 && <> — {aiConcerns(ai.verifier, lang).join('; ')}</>}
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
              <span className="muted">
                ✓{report.reporter.ok} ✗{report.reporter.bad}
              </span>
              {can('devices.manage') && (
                <button
                  className="btn btn--ghost btn--sm"
                  onClick={async () => {
                    try {
                      await api.mod.ban(report.deviceId, !report.reporter!.banned);
                      toast(report.reporter!.banned ? t('unban') : t('ban'), 'ok');
                    } catch (e) {
                      toast(e instanceof ApiError ? e.message : t('errorGeneric'), 'error');
                    }
                  }}
                >
                  {report.reporter.banned ? t('unban') : t('ban')}
                </button>
              )}
            </div>
          ) : (
            <span className="muted">—</span>
          )}
          <p className="muted tiny">▲ {report.upvotes} · ▼ {report.downvotes} · score {report.score}</p>
        </section>

        {report.description && <p className="rd__desc">“{report.description}”</p>}
        {report.reviewNote && <p className="rd__note">{report.reviewNote}</p>}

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
                const r = await api.mod.reanalyze(report.id);
                if (r.report) onDone(r.report);
              } catch (e) {
                setErr((e as Error).message);
              } finally {
                setBusy(false);
              }
            }}
          >
            <IconRefresh size={16} /> {t('reanalyze')}
          </button>
          {can('reports.delete') && (
            <button className="btn btn--ghost" disabled={busy} onClick={onRemove}>
              <IconTrash size={16} /> {t('delete')}
            </button>
          )}
        </div>
        {err && (
          <p className="rd__err" role="alert">
            {err}
          </p>
        )}
      </div>
    </div>
  );
}

function LiveOps() {
  const { config, provider } = useApp();
  const [cells, setCells] = useState<HeatCell[]>([]);
  const [reports, setReports] = useState<Report[]>([]);
  useEffect(() => {
    const s = getModSocket();
    const onTraffic = (m: { cells: HeatCell[] }) => setCells(m.cells);
    const fetchAll = () => api.mod.reports('active').then((r) => setReports(r.reports)).catch(() => {});
    let timer: ReturnType<typeof setTimeout> | null = null;
    const reload = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(fetchAll, 1200);
    };
    fetchAll();
    s.on('traffic:all', onTraffic);
    s.on('report:upsert', reload);
    s.on('report:remove', reload);
    return () => {
      if (timer) clearTimeout(timer);
      s.off('traffic:all', onTraffic);
      s.off('report:upsert', reload);
      s.off('report:remove', reload);
    };
  }, []);
  if (!config) return null;
  return (
    <div className="liveops">
      <MapView provider={provider} initial={config.defaultCenter} heat={cells} reports={reports} />
    </div>
  );
}

function FeedbackView() {
  const { t, lang } = useI18n();
  const toast = useToast();
  const [items, setItems] = useState<(Feedback & { deviceId: string })[] | null>(null);
  const [replies, setReplies] = useState<Record<string, string>>({});
  const load = useCallback(() => api.mod.feedback().then((r) => setItems(r.feedback)).catch(() => {}), []);
  useEffect(() => {
    void load();
    const s = getModSocket();
    s.on('feedback:new', load);
    return () => {
      s.off('feedback:new', load);
    };
  }, [load]);
  const update = async (id: string, status: string) => {
    await api.mod.updateFeedback(id, { status, response: replies[id] || undefined });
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

function DevicesView() {
  const { t, lang } = useI18n();
  const [items, setItems] = useState<Awaited<ReturnType<typeof api.mod.devices>>['devices'] | null>(null);
  const load = useCallback(() => api.mod.devices().then((r) => setItems(r.devices)).catch(() => {}), []);
  useEffect(() => void load(), [load]);
  if (!items) return <Spinner size={22} />;
  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            <th>ID</th>
            <th>Platform</th>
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
                {d.reportsOk} / {d.reportsBad}
              </td>
              <td>{fmtAgo(d.lastSeen, lang)}</td>
              <td>
                <button
                  className="btn btn--ghost btn--sm"
                  onClick={async () => {
                    await api.mod.ban(d.id, !d.banned);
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
function AiQualityView() {
  const { t, lang } = useI18n();
  const { config } = useApp();
  const [data, setData] = useState<Awaited<ReturnType<typeof api.mod.aiQuality>> | null>(null);
  useEffect(() => {
    const load = () => api.mod.aiQuality().then(setData).catch(() => {});
    load();
    // a decision anywhere (this page, the app, another moderator) moves the numbers: reload a moment later
    let timer: ReturnType<typeof setTimeout> | undefined;
    const soon = () => {
      clearTimeout(timer);
      timer = setTimeout(load, 1500);
    };
    const s = getModSocket();
    s.on('queue:changed', soon);
    const id = setInterval(load, 30_000);
    return () => {
      clearInterval(id);
      clearTimeout(timer);
      s.off('queue:changed', soon);
    };
  }, []);
  if (!data || !config) return <Spinner size={22} />;
  const pct = (v: number | null) => (v === null ? '—' : `${Math.round(v * 100)}%`);
  return (
    <div className="ai-quality">
      <p className="lead">{t('aiQualityIntro')}</p>
      {!data.aiEnabled && <p className="hint hint--warn">{t('aiOff')}</p>}
      {data.status && (
        <p className="hint">
          {t('aiStatusLine', { model: data.status.model || '—', ok: data.status.ok, failed: data.status.failed, fb: data.status.fallbacks, queue: data.status.retryQueue })}
          {!!data.status.avgMs && (
            <>
              <br />
              {t('aiSpeedLine', { last: ((data.status.lastMs ?? 0) / 1000).toFixed(1), avg: (data.status.avgMs / 1000).toFixed(1) })}
            </>
          )}
          {data.status.lastError && data.status.lastErrorAt > data.status.lastOk && (
            <>
              <br />
              {t('aiLastError', { ago: fmtAgo(data.status.lastErrorAt, lang), msg: data.status.lastError })}
            </>
          )}
        </p>
      )}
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

/** Site options (same permission as maintenance): DevTools guard on the public website. */
function SiteOptions() {
  const { t } = useI18n();
  const toast = useToast();
  const [guard, setGuard] = useState<boolean | null>(null);
  const [cityCams, setCityCams] = useState(true);
  useEffect(() => {
    api.mod
      .site()
      .then((s) => {
        setGuard(s.devtoolsGuard);
        setCityCams(s.cityCameras);
      })
      .catch(() => setGuard(null));
  }, []);
  if (guard === null) return null;
  return (
    <article className="card">
      <label className="switch-row">
        <input
          type="checkbox"
          checked={guard}
          onChange={(e) => {
            const on = e.target.checked;
            setGuard(on);
            api.mod.setSite({ devtoolsGuard: on }).catch((err) => {
              setGuard(!on);
              toast(err instanceof ApiError ? err.message : t('errorGeneric'), 'error');
            });
          }}
        />
        <span>
          <b>{t('devtoolsGuard')}</b>
          <small>{t('devtoolsGuardHint')}</small>
        </span>
      </label>
      <label className="switch-row">
        <input
          type="checkbox"
          checked={cityCams}
          onChange={(e) => {
            const on = e.target.checked;
            setCityCams(on);
            api.mod.setSite({ cityCameras: on }).catch((err) => {
              setCityCams(!on);
              toast(err instanceof ApiError ? err.message : t('errorGeneric'), 'error');
            });
          }}
        />
        <span>
          <b>{t('cityCamsSwitch')}</b>
          <small>{t('cityCamsSwitchHint')}</small>
        </span>
      </label>
    </article>
  );
}

/** Maintenance mode: users see /maintenance, the public API pauses; moderators keep working here. */
function MaintenanceView() {
  const { t, lang } = useI18n();
  const toast = useToast();
  const [state, setState] = useState<Awaited<ReturnType<typeof api.mod.maintenance>> | null>(null);
  const [message, setMessage] = useState('');
  const [until, setUntil] = useState('');
  const [busy, setBusy] = useState(false);
  // <input type="datetime-local"> works in local time without a zone
  const toLocal = (ms: number | null) => (ms ? new Date(ms - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 16) : '');
  useEffect(() => {
    api.mod
      .maintenance()
      .then((s) => {
        setState(s);
        setMessage(s.message ?? '');
        setUntil(toLocal(s.until));
      })
      .catch((e) => toast(e instanceof ApiError ? e.message : t('errorGeneric'), 'error'));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (!state) return <Spinner size={22} />;
  const save = async (on: boolean) => {
    if (on && !state.on && !confirm(t('maintenanceConfirm'))) return;
    setBusy(true);
    try {
      const s = await api.mod.setMaintenance({ on, message: message.trim() || null, until: on && until ? new Date(until).getTime() : null });
      setState(s);
      if (!on) setUntil('');
      toast(on ? t('maintenanceStateOn') : t('maintenanceStateOff'), on ? 'warn' : 'ok');
    } catch (e) {
      toast(e instanceof ApiError ? e.message : t('errorGeneric'), 'error');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="cards">
      <SiteOptions />
      <article className={`card maint ${state.on ? 'maint--on' : ''}`}>
        <h3>
          {t('maintenance')}{' '}
          <span className={`chip ${state.on ? 'chip--needs_review' : 'chip--active'}`}>{state.on ? t('maintenanceStateOn') : t('maintenanceStateOff')}</span>
        </h3>
        <p className="hint">{t('maintenanceHint')}</p>
        {state.by && state.at > 0 && <p className="muted tiny">{t('maintenanceBy', { who: state.by, ago: fmtAgo(state.at, lang) })}</p>}
        <div className="form">
          <div className="field">
            <label htmlFor="mm">{t('maintenanceMessage')}</label>
            <textarea id="mm" rows={3} maxLength={500} placeholder={t('maintenanceDefault')} value={message} onChange={(e) => setMessage(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="mu">{t('maintenanceEnd')}</label>
            <input id="mu" type="datetime-local" value={until} onChange={(e) => setUntil(e.target.value)} />
          </div>
          <div className="maint__actions">
            {state.on ? (
              <>
                <button className="btn btn--primary" disabled={busy} onClick={() => void save(false)}>
                  {busy && <Spinner />} {t('maintenanceTurnOff')}
                </button>
                <button className="btn btn--ghost" disabled={busy} onClick={() => void save(true)}>
                  {t('maintenanceUpdate')}
                </button>
              </>
            ) : (
              <button className="btn btn--danger" disabled={busy} onClick={() => void save(true)}>
                {busy && <Spinner />} {t('maintenanceTurnOn')}
              </button>
            )}
            <a className="btn btn--ghost" href="/maintenance?preview=1" target="_blank" rel="noreferrer">
              /maintenance ↗
            </a>
          </div>
        </div>
      </article>
      <EndOfLifeCard />
    </div>
  );
}

/** End of life: every page goes to the notice at /tam-dung until it is turned off here. Off by default, and asks before going on. */
function EndOfLifeCard() {
  const { t, lang } = useI18n();
  const toast = useToast();
  const [state, setState] = useState<EndOfLife | null>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    api.mod
      .endOfLife()
      .then((s) => {
        setState(s);
        // written out, not left empty: apps already installed only know their own "under maintenance" text otherwise
        setMessage(s.message ?? t('eolDefault'));
      })
      .catch((e) => toast(e instanceof ApiError ? e.message : t('errorGeneric'), 'error'));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (!state) return <Spinner size={22} />;
  const save = async (on: boolean) => {
    if (on && !state.on && !confirm(t('eolConfirm'))) return;
    setBusy(true);
    try {
      setState(await api.mod.setEndOfLife({ on, message: message.trim() || null }));
      toast(on ? t('eolStateOn') : t('eolStateOff'), on ? 'warn' : 'ok');
    } catch (e) {
      toast(e instanceof ApiError ? e.message : t('errorGeneric'), 'error');
    } finally {
      setBusy(false);
    }
  };
  return (
    <article className={`card maint ${state.on ? 'maint--on' : ''}`}>
      <h3>
        {t('eolCard')} <span className={`chip ${state.on ? 'chip--needs_review' : 'chip--active'}`}>{state.on ? t('eolStateOn') : t('eolStateOff')}</span>
      </h3>
      <p className="hint">{t('eolHint')}</p>
      {state.by && state.at > 0 && <p className="muted tiny">{t('maintenanceBy', { who: state.by, ago: fmtAgo(state.at, lang) })}</p>}
      <div className="form">
        <div className="field">
          <label htmlFor="eol-msg">{t('maintenanceMessage')}</label>
          <textarea id="eol-msg" rows={3} maxLength={500} placeholder={t('eolDefault')} value={message} onChange={(e) => setMessage(e.target.value)} />
        </div>
        <div className="maint__actions">
          {state.on ? (
            <>
              <button className="btn btn--primary" disabled={busy} onClick={() => void save(false)}>
                {busy && <Spinner />} {t('eolTurnOff')}
              </button>
              <button className="btn btn--ghost" disabled={busy} onClick={() => void save(true)}>
                {t('maintenanceUpdate')}
              </button>
            </>
          ) : (
            <button className="btn btn--danger" disabled={busy} onClick={() => void save(true)}>
              {busy && <Spinner />} {t('eolTurnOn')}
            </button>
          )}
          <a className="btn btn--ghost" href="/tam-dung?preview=1" target="_blank" rel="noreferrer">
            /tam-dung ↗
          </a>
        </div>
      </div>
    </article>
  );
}

/** Places for search that OpenStreetMap lacks: name + other names + a point picked on the map. */
function PlacesView() {
  const { t, lang } = useI18n();
  const { config, provider } = useApp();
  const toast = useToast();
  const [list, setList] = useState<CustomPlace[] | null>(null);
  const [point, setPoint] = useState<LatLng | null>(null);
  const [form, setForm] = useState({ name: '', alt: '', address: '' });
  const [busy, setBusy] = useState(false);
  const [cams, setCams] = useState<Camera[] | null>(null);
  const [cam, setCam] = useState<{ kind: Camera['kind']; maxspeed: string; name: string }>({ kind: 'speed', maxspeed: '', name: '' });
  const [bulk, setBulk] = useState('');
  const [sugg, setSugg] = useState<PlaceSuggestion[] | null>(null);
  /** the user suggestion being edited in the form (approving then sends the corrected name / address / point) */
  const [editing, setEditing] = useState<PlaceSuggestion | null>(null);
  const placesMap = useRef<MapViewHandle>(null);
  const draft = useMemo(() => ({ point, line: [] as [number, number][] }), [point]);
  const loadSugg = () =>
    api.mod
      .placeSuggestions()
      .then((r) => setSugg(r.suggestions))
      .catch(() => setSugg([]));
  useEffect(() => void loadSugg(), []); // eslint-disable-line react-hooks/exhaustive-deps
  const decidePlace = async (s: PlaceSuggestion, decision: 'approve' | 'reject', patch?: Parameters<typeof api.mod.decidePlace>[2]) => {
    setBusy(true);
    try {
      await api.mod.decidePlace(s.id, decision, patch);
      toast(decision === 'approve' ? t('placeAdded') : t('placeRejected'), 'ok');
      setSugg((l) => l?.filter((x) => x.id !== s.id) ?? null);
      if (editing?.id === s.id) {
        setEditing(null);
        setForm({ name: '', alt: '', address: '' });
        setPoint(null);
      }
      if (decision === 'approve') await load();
    } catch (e) {
      toast(e instanceof ApiError ? e.message : t('errorGeneric'), 'error');
    } finally {
      setBusy(false);
    }
  };
  const edit = (s: PlaceSuggestion) => {
    setEditing(s);
    setForm({ name: s.name, alt: '', address: s.address });
    setPoint({ lat: s.lat, lng: s.lng });
    placesMap.current?.flyTo({ lat: s.lat, lng: s.lng }, 17);
  };
  const loadCams = () =>
    api.mod
      .cameras()
      .then((r) => setCams(r.cameras))
      .catch(() => {});
  useEffect(() => void loadCams(), []); // eslint-disable-line react-hooks/exhaustive-deps
  const addCams = async (list: Omit<Camera, 'id' | 'source'>[]) => {
    if (!list.length) return;
    setBusy(true);
    try {
      const r = await api.mod.addCameras(list);
      toast(t('camerasAdded').replace('{n}', String(r.added)), 'ok');
      await loadCams();
    } catch (e) {
      toast(e instanceof ApiError ? e.message : t('errorGeneric'), 'error');
    } finally {
      setBusy(false);
    }
  };
  /** "lat, lng, kind, maxspeed, name" per line (kind and the rest optional) */
  const parseBulk = (text: string) => (text.trim().startsWith('{') ? parseGeoJson(text) : parseLines(text));
  /** a GeoJSON FeatureCollection of points (properties: kind / maxspeed / name) */
  const parseGeoJson = (text: string) => {
    try {
      const fc = JSON.parse(text) as { features?: { geometry?: { type?: string; coordinates?: number[] }; properties?: Record<string, unknown> }[] };
      return (fc.features ?? [])
        .filter((f) => f.geometry?.type === 'Point' && f.geometry.coordinates?.length === 2)
        .map((f) => {
          const p = f.properties ?? {};
          const kind = String(p.kind ?? p.type ?? '');
          const max = Number(p.maxspeed);
          return {
            lat: f.geometry!.coordinates![1],
            lng: f.geometry!.coordinates![0],
            kind: (['speed', 'red_light', 'traffic'].includes(kind) ? kind : 'traffic') as Camera['kind'],
            maxspeed: Number.isFinite(max) && max > 0 ? Math.round(max) : null,
            name: typeof p.name === 'string' ? p.name.slice(0, 120) : undefined,
          };
        });
    } catch {
      return [];
    }
  };
  const parseLines = (text: string) =>
    text
      .split(/\r?\n/)
      .map((l) => l.split(/[,;\t]/).map((x) => x.trim()))
      .filter((p) => p.length >= 2 && Number.isFinite(+p[0]) && Number.isFinite(+p[1]))
      .map((p) => ({
        lat: +p[0],
        lng: +p[1],
        kind: (['speed', 'red_light', 'traffic'].includes(p[2]) ? p[2] : 'traffic') as Camera['kind'],
        maxspeed: p[3] && Number.isFinite(+p[3]) ? Math.round(+p[3]) : null,
        name: p.slice(4).join(', ') || undefined,
      }));
  const load = () =>
    api.mod
      .places()
      .then((r) => setList(r.places))
      .catch((e) => toast(e instanceof ApiError ? e.message : t('errorGeneric'), 'error'));
  useEffect(() => void load(), []); // eslint-disable-line react-hooks/exhaustive-deps
  if (!config) return null;
  const add = async () => {
    if (!point) return toast(t('placePick'), 'warn');
    if (editing)
      return decidePlace(editing, 'approve', {
        name: form.name.trim(),
        alt: form.alt.split(',').map((x) => x.trim()).filter(Boolean),
        address: form.address.trim(),
        lat: point.lat,
        lng: point.lng,
      });
    setBusy(true);
    try {
      await api.mod.addPlace({
        name: form.name.trim(),
        alt: form.alt.split(',').map((x) => x.trim()).filter(Boolean),
        address: form.address.trim() || undefined,
        lat: point.lat,
        lng: point.lng,
      });
      setForm({ name: '', alt: '', address: '' });
      setPoint(null);
      toast(t('placeAdded'), 'ok');
      await load();
    } catch (e) {
      toast(e instanceof ApiError ? e.message : t('errorGeneric'), 'error');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="publish">
      <div className="publish__map">
        <MapView ref={placesMap} provider={provider} initial={config.defaultCenter} draft={draft} onMapClick={setPoint} />
      </div>
      <div className="publish__form">
        <h3>{t('placeSuggestions')}</h3>
        {!sugg ? (
          <Spinner size={20} />
        ) : sugg.length === 0 ? (
          <p className="muted">{t('placeSuggestionsEmpty')}</p>
        ) : (
          <ul className="place-list place-list--suggest">
            {sugg.map((s) => (
              <li key={s.id} className={editing?.id === s.id ? 'is-on' : ''}>
                <button className="place-list__main" onClick={() => edit(s)}>
                  <b>{s.name}</b>
                  <small className="muted">{[s.address, fmtAgo(s.createdAt, lang), `#${s.deviceId}`].filter(Boolean).join(' · ')}</small>
                  {s.note && <small>“{s.note}”</small>}
                  {s.duplicateOf && <small className="warn">⚠ {t('placeDuplicate').replace('{name}', s.duplicateOf)}</small>}
                </button>
                <span className="place-list__actions">
                  <button className="icon-btn" disabled={busy} aria-label={t('approve')} title={t('approve')} onClick={() => void decidePlace(s, 'approve')}>
                    <IconCheck size={18} />
                  </button>
                  <button className="icon-btn" disabled={busy} aria-label={t('reject')} title={t('reject')} onClick={() => void decidePlace(s, 'reject')}>
                    <IconClose size={18} />
                  </button>
                </span>
              </li>
            ))}
          </ul>
        )}
        <p className="hint">{t('placesHint')}</p>
        <div className="form">
          <div className="field">
            <label htmlFor="pn">{t('placeName')}</label>
            <input id="pn" maxLength={160} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="pa">{t('placeAlt')}</label>
            <input id="pa" maxLength={400} placeholder="HCMUE, ĐHSP cơ sở 3" value={form.alt} onChange={(e) => setForm({ ...form, alt: e.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="pd">{t('placeAddress')}</label>
            <input id="pd" maxLength={200} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
          </div>
          <p className="hint">{point ? `${point.lat.toFixed(5)}, ${point.lng.toFixed(5)}` : t('placePick')}</p>
          <button className="btn btn--primary" disabled={busy || form.name.trim().length < 2 || !point} onClick={() => void add()}>
            {busy && <Spinner />} {editing ? t('placeApproveEdited') : t('placeAdd')}
          </button>
          {editing && (
            <button
              className="btn btn--ghost"
              onClick={() => {
                setEditing(null);
                setForm({ name: '', alt: '', address: '' });
                setPoint(null);
              }}
            >
              {t('cancel')}
            </button>
          )}
        </div>
        <h3>📷 {t('cameras')}</h3>
        <p className="hint">{t('camerasManage')}</p>
        <div className="form">
          <div className="grid2">
            <div className="field">
              <select value={cam.kind} onChange={(e) => setCam({ ...cam, kind: e.target.value as Camera['kind'] })} aria-label={t('cameras')}>
                <option value="speed">{t('camSpeed')}</option>
                <option value="red_light">{t('camRedLight')}</option>
                <option value="traffic">{t('camTraffic')}</option>
              </select>
            </div>
            <div className="field">
              <input inputMode="numeric" placeholder="km/h" value={cam.maxspeed} onChange={(e) => setCam({ ...cam, maxspeed: e.target.value.replace(/\D/g, '') })} />
            </div>
          </div>
          <input placeholder={t('placeName')} maxLength={120} value={cam.name} onChange={(e) => setCam({ ...cam, name: e.target.value })} />
          <button
            className="btn btn--ghost"
            disabled={busy || !point}
            onClick={() =>
              point &&
              void addCams([{ lat: point.lat, lng: point.lng, kind: cam.kind, maxspeed: cam.maxspeed ? +cam.maxspeed : null, name: cam.name.trim() || undefined }])
            }
          >
            📷 {t('cameraAdd')}
          </button>
          <textarea rows={3} placeholder={t('camerasPaste') + ': 10.7769, 106.7009, speed, 50, Nguyễn Huệ'} value={bulk} onChange={(e) => setBulk(e.target.value)} />
          <button className="btn btn--ghost" disabled={busy || !parseBulk(bulk).length} onClick={() => void addCams(parseBulk(bulk)).then(() => setBulk(''))}>
            {t('camerasImport')} ({parseBulk(bulk).length})
          </button>
        </div>
        {cams && cams.length > 0 && (
          <ul className="place-list">
            {cams.map((c) => (
              <li key={c.id}>
                <span>
                  <b>
                    {c.kind === 'speed' ? t('camSpeed') : c.kind === 'red_light' ? t('camRedLight') : t('camTraffic')}
                    {c.maxspeed ? ` · ${c.maxspeed} km/h` : ''}
                  </b>
                  <small className="muted">{[c.name, `${c.lat.toFixed(5)}, ${c.lng.toFixed(5)}`].filter(Boolean).join(' · ')}</small>
                </span>
                <button className="icon-btn" aria-label="Delete" onClick={() => void api.mod.removeCamera(c.id).then(loadCams)}>
                  <IconTrash size={18} />
                </button>
              </li>
            ))}
          </ul>
        )}
        <h3>{t('places')}</h3>
        {!list ? (
          <Spinner size={20} />
        ) : list.length === 0 ? (
          <p className="muted">{t('placesEmpty')}</p>
        ) : (
          <ul className="place-list">
            {list.map((p) => (
              <li key={p.id}>
                <span>
                  <b>{p.name}</b>
                  <small className="muted">{[p.alt?.join(', '), p.address].filter(Boolean).join(' · ')}</small>
                </span>
                <button
                  className="icon-btn"
                  aria-label="Delete"
                  onClick={() =>
                    void api.mod
                      .removePlace(p.id)
                      .then(load)
                      .catch((e) => toast(e instanceof ApiError ? e.message : t('errorGeneric'), 'error'))
                  }
                >
                  <IconTrash size={18} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function AuditView() {
  const { lang } = useI18n();
  const [items, setItems] = useState<Awaited<ReturnType<typeof api.mod.audit>>['entries'] | null>(null);
  useEffect(() => void api.mod.audit().then((r) => setItems(r.entries)), []);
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

function PublishView() {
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
          submitOverride={async (data, photos) => ({ merged: false, report: (await api.mod.publish(data, photos)).report })}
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
