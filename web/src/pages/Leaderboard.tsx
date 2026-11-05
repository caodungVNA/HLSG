import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Brand, Prefs } from '../components/TopBar';
import { Spinner, useToast } from '../components/ui';
import GooeyNav from '../components/reactbits/GooeyNav';
import { api, ApiError, type ContributorProfile } from '../lib/api';
import { accountHint, loadGsi } from '../lib/gsi';
import { useApp } from '../lib/app';
import { useI18n } from '../lib/i18n';
import { useStaggerIn } from '../lib/motion';
import GradientText from '../components/reactbits/GradientText';

// The title's animation brings GSAP: never something the sign-in has to wait for
const SplitText = lazy(() => import('../components/reactbits/SplitText'));

/** One-time code from the Android app ("?code=…"): signing in here also counts the app's contributions. */
const appLinkCode = () => new URLSearchParams(window.location.search).get('code') ?? undefined;

function Avatar({ p, size = 44 }: { p: ContributorProfile; size?: number }) {
  return p.picture ? (
    <img className="lb-avatar" src={p.picture} alt="" width={size} height={size} referrerPolicy="no-referrer" loading="lazy" />
  ) : (
    <span className="lb-avatar lb-avatar--letter" style={{ width: size, height: size }} aria-hidden="true">
      {p.name.slice(0, 1).toUpperCase()}
    </span>
  );
}

function Stats({ p }: { p: ContributorProfile }) {
  const { t } = useI18n();
  return (
    <div className="lb-stats">
      <div>
        <b>{p.stats.reports}</b>
        <span>{t('statReports')}</span>
      </div>
      <div>
        <b>{p.stats.confirms}</b>
        <span>{t('statConfirms')}</span>
      </div>
      <div>
        <b>{p.stats.places}</b>
        <span>{t('statPlaces')}</span>
      </div>
    </div>
  );
}

function ProfileCard({ p, mine }: { p: ContributorProfile; mine?: boolean }) {
  const { t, lang } = useI18n();
  return (
    <article className="lb-profile">
      <Avatar p={p} size={72} />
      <div className="lb-profile__head">
        <h2>
          {p.name} {mine && <span className="chip">{t('you')}</span>}
        </h2>
        <p className="muted">
          {p.rank ? t('rankNo', { n: p.rank }) : t('unranked')} · {t('joined', { date: new Date(p.joinedAt).toLocaleDateString(lang === 'vi' ? 'vi-VN' : 'en-GB') })}
        </p>
      </div>
      <div className="lb-profile__points">
        <b>
          <GradientText colors={['#ffb020', '#2ee6a6', '#ffb020']} animationSpeed={5}>
            {String(p.points)}
          </GradientText>
        </b>
        <span>{t('points')}</span>
      </div>
      <Stats p={p} />
    </article>
  );
}

/** Sign in with Google button, or a note when the server has no client id. */
function SignIn({ onSignedIn }: { onSignedIn: (p: ContributorProfile) => void }) {
  const { t, lang } = useI18n();
  const { config, theme } = useApp();
  const toast = useToast();
  const box = useRef<HTMLDivElement>(null);
  const prompted = useRef(false);
  const [busy, setBusy] = useState(false);
  const clientId = config?.googleClientId;
  useEffect(() => {
    if (!clientId || !box.current) return;
    let alive = true;
    loadGsi()
      .then((g) => {
        if (!alive || !box.current) return;
        g.accounts.id.initialize({
          client_id: clientId,
          callback: (r) => {
            setBusy(true);
            void api
              .googleSignIn(r.credential, appLinkCode())
              .then((res) => {
                accountHint.set(true);
                onSignedIn(res.account);
              })
              .catch((e) => {
                setBusy(false);
                toast(e instanceof ApiError ? e.message : t('errorGeneric'), 'error');
              });
          },
        });
        g.accounts.id.renderButton(box.current, { theme: theme === 'dark' ? 'filled_black' : 'outline', size: 'large', shape: 'pill', text: 'signin_with', locale: lang });
        // a Google session in this browser: its account dialog right away, one tap instead of the button and a window
        if (!prompted.current) {
          prompted.current = true;
          g.accounts.id.prompt();
        }
      })
      .catch(() => toast(t('errorGeneric'), 'error'));
    return () => {
      alive = false;
    };
  }, [clientId, theme, lang]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="lb-signin">
      <p>{t('signInWhy')}</p>
      {config && !clientId ? (
        <p className="hint hint--warn">{t('signInOff')}</p>
      ) : (
        <div ref={box} className="lb-signin__btn" data-label={t('signInButton')} aria-busy={busy} />
      )}
      {busy && <p className="hint">{t('signingIn')}</p>}
    </div>
  );
}

/** Opened from the Android app (?code=…): once linked, straight back into the app; the button is there if the browser holds that back. */
function BackToApp() {
  const { t } = useI18n();
  useEffect(() => {
    if (appLinkCode() && new URLSearchParams(window.location.search).get('from') === 'app') window.location.href = 'hlsg://linked';
  }, []);
  if (!appLinkCode() || !/Android/i.test(navigator.userAgent)) return null;
  return (
    <div className="lb-back">
      <p>{t('linkedApp')}</p>
      <a className="btn btn--primary" href="hlsg://linked">
        {t('backToApp')}
      </a>
    </div>
  );
}

function MyProfile() {
  const { t } = useI18n();
  const toast = useToast();
  // not signed in last time: the button straight away, while the server confirms in the background
  const [me, setMe] = useState<ContributorProfile | null | undefined>(() => (accountHint.get() ? undefined : null));
  const [name, setName] = useState('');
  useEffect(() => {
    api
      .myAccount()
      .then(async (r) => {
        let acc = r.account;
        // already signed in on this browser and opened from the app: just link the app
        const code = appLinkCode();
        if (acc && code) acc = (await api.linkAppDevice(code).catch(() => null))?.account ?? acc;
        // (a sign-in that finished in the meantime stands)
        setMe((cur) => acc ?? cur ?? null);
        if (acc) setName(acc.name);
      })
      .catch(() => setMe((cur) => cur ?? null));
  }, []);
  if (me === undefined) return <Spinner size={24} />;
  if (!me)
    return (
      <SignIn
        onSignedIn={(p) => {
          setMe(p);
          setName(p.name);
        }}
      />
    );
  const fail = (e: unknown) => toast(e instanceof ApiError ? e.message : t('errorGeneric'), 'error');
  return (
    <>
      <BackToApp />
      <ProfileCard p={me} mine />
      <div className="form lb-settings">
        <div className="field">
          <label htmlFor="lb-name">{t('displayName')}</label>
          <div className="lb-row">
            <input id="lb-name" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
            <button
              className="btn btn--primary"
              disabled={name.trim().length < 2 || name.trim() === me.name}
              onClick={() =>
                void api
                  .renameAccount(name.trim())
                  .then((r) => setMe(r.account))
                  .catch(fail)
              }
            >
              {t('save')}
            </button>
          </div>
        </div>
        <div className="lb-row">
          <button
            className="btn btn--ghost"
            onClick={() =>
              void api
                .signOutAccount()
                .then(() => {
                  window.google?.accounts.id.disableAutoSelect();
                  setMe(null);
                })
                .catch(fail)
            }
          >
            {t('signOut')}
          </button>
          <button
            className="btn btn--ghost btn--danger"
            onClick={() =>
              confirm(t('deleteAccountConfirm')) &&
              void api
                .deleteAccount()
                .then(() => setMe(null))
                .catch(fail)
            }
          >
            {t('deleteAccount')}
          </button>
        </div>
      </div>
    </>
  );
}

function Board() {
  const { t } = useI18n();
  const [data, setData] = useState<Awaited<ReturnType<typeof api.leaderboard>> | null>(null);
  const [meId, setMeId] = useState<string | null>(null);
  const list = useRef<HTMLOListElement>(null);
  useEffect(() => {
    api
      .leaderboard()
      .then(setData)
      .catch(() => setData({ total: 0, top: [], points: { reports: 10, confirms: 2, places: 15 } }));
    api
      .myAccount()
      .then((r) => setMeId(r.account?.id ?? null))
      .catch(() => {});
  }, []);
  useStaggerIn(list, [data]);
  if (!data) return <Spinner size={24} />;
  return (
    <>
      <p className="hint">{t('pointsRule', { r: data.points.reports, c: data.points.confirms, p: data.points.places })}</p>
      {data.top.length === 0 ? (
        <p className="empty">{t('leaderboardEmpty')}</p>
      ) : (
        <ol className="lb-list" ref={list}>
          {data.top.map((p) => (
            <li key={p.id} className={`${p.rank && p.rank <= 3 ? `lb-top lb-top--${p.rank}` : ''} ${p.id === meId ? 'is-me' : ''}`}>
              <Link to={`/u/${p.id}`} className="lb-item">
                <span className="lb-rank">{p.rank}</span>
                <Avatar p={p} />
                <span className="lb-name">
                  <b>{p.name}</b>
                  <small>
                    {p.stats.reports} {t('statReports').toLowerCase()} · {p.stats.confirms} {t('statConfirms').toLowerCase()}
                  </small>
                </span>
                <span className="lb-points">
                  <b>{p.points}</b>
                  <small>{t('points')}</small>
                </span>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </>
  );
}

/** /xep-hang (leaderboard), /xep-hang/toi (my profile), /u/:id (someone's public profile). */
export default function Leaderboard({ tab = 'board' }: { tab?: 'board' | 'me' | 'user' }) {
  const { t } = useI18n();
  const { theme } = useApp();
  const nav = useNavigate();
  const { id } = useParams();
  const [other, setOther] = useState<ContributorProfile | null | undefined>(undefined);
  useEffect(() => {
    if (tab !== 'user' || !id) return;
    setOther(undefined);
    api
      .contributor(id)
      .then((r) => setOther(r.profile))
      .catch(() => setOther(null));
  }, [tab, id]);
  useEffect(() => {
    document.title = `${t('leaderboard')} · HLSG`;
    return () => {
      document.title = 'HLSG – Hết Lạc Sài Gòn · Bản đồ số TP. HCM';
    };
  }, [t]);
  return (
    <div className="lb-page">
      <header className="topbar lb-topbar">
        <Brand />
        <div className="topbar__right">
          <Link className="btn btn--ghost btn--sm" to="/">
            {t('backToMap')}
          </Link>
          <Prefs />
        </div>
      </header>
      <main className="lb-main">
        <section className="lb-hero">
          <div className="lb-head">
            <span aria-hidden="true">🏆</span>
            {tab === 'me' ? (
              <h1>{t('leaderboard')}</h1>
            ) : (
              <Suspense fallback={<h1 style={{ visibility: 'hidden' }}>{t('leaderboard')}</h1>}>
                <SplitText key={t('leaderboard')} text={t('leaderboard')} tag="h1" splitType="chars" effect="rise" trigger="load" delay={35} duration={0.7} />
              </Suspense>
            )}
          </div>
          <p className="lead">{t('leaderboardIntro')}</p>
        </section>
        {tab !== 'user' && (
          // React Bits GooeyNav: the two tabs
          <GooeyNav
            theme={theme}
            colors={['#f0533c', '#ff8a70']}
            activeIndex={tab === 'me' ? 1 : 0}
            onChange={(i) => nav(i === 1 ? '/xep-hang/toi' : '/xep-hang')}
            items={[{ label: t('leaderboard') }, { label: t('myProfile') }]}
          />
        )}
        {tab === 'board' && <Board />}
        {tab === 'me' && <MyProfile />}
        {tab === 'user' && (other === undefined ? <Spinner size={24} /> : other ? <ProfileCard p={other} /> : <p className="empty">404</p>)}
        {tab === 'user' && (
          <p>
            <Link to="/xep-hang">← {t('leaderboard')}</Link>
          </p>
        )}
      </main>
    </div>
  );
}
