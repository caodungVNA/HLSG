import { lazy, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { ToastProvider } from './components/ui';
import { UpdateBanner } from './components/UpdateBanner';
import { InstallHint } from './components/InstallHint';
import { AppProvider } from './lib/app';
import { preloadGsi } from './lib/gsi';
import { I18nProvider } from './lib/i18n';
import { preloadVectorMap } from './components/MapView';
import { preloadMotion } from './lib/motion';
import LiveMap, { BootScreen } from './pages/LiveMap';
import MaintenancePage, { EndOfLifePage, MaintenanceGate } from './pages/Maintenance';
import './styles.css';
import './theme.css';

// The web font stylesheet loads without blocking the first paint (media=print in index.html): switch it on now.
// (An inline onload handler would be blocked by the Content-Security-Policy.)
document.querySelectorAll<HTMLLinkElement>('link[data-async-font]').forEach((l) => (l.media = 'all'));

// Service worker: the built app and map tiles come from the device cache on the next visit (fast starts, also for the
// home-screen app on iPhone); pages, API and live data always come from the network.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => void navigator.serviceWorker.register('/sw.js').catch(() => {}));
}

// the map library downloads while React starts (not after the first map render); pages without a map do not pay for it
if (!/^\/(maintenance|tam-dung|xep-hang|u\/)/.test(location.pathname)) preloadVectorMap();
// the sign-in page: Google's script alongside the app, not after it
if (location.pathname.startsWith('/xep-hang/toi')) preloadGsi();
// GSAP for the small UI animations, fetched when the browser is idle after start-up
window.addEventListener('load', preloadMotion);

const Editor = lazy(() => import('./pages/Editor'));
const Mod = lazy(() => import('./pages/Mod'));
const Leaderboard = lazy(() => import('./pages/Leaderboard'));

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <I18nProvider>
      <AppProvider>
        <ToastProvider>
          <BrowserRouter>
            <Suspense fallback={<BootScreen />}>
              <MaintenanceGate>
                <Routes>
                  <Route path="/" element={<LiveMap />} />
                  <Route path="/editor" element={<Editor />} />
                  <Route path="/mod/*" element={<Mod />} />
                  <Route path="/xep-hang" element={<Leaderboard tab="board" />} />
                  <Route path="/xep-hang/toi" element={<Leaderboard tab="me" />} />
                  <Route path="/u/:id" element={<Leaderboard tab="user" />} />
                  <Route path="/maintenance" element={<MaintenancePage />} />
                  <Route path="/tam-dung" element={<EndOfLifePage />} />
                  <Route path="*" element={<LiveMap />} />
                </Routes>
              </MaintenanceGate>
            </Suspense>
            <UpdateBanner />
            <InstallHint />
          </BrowserRouter>
        </ToastProvider>
      </AppProvider>
    </I18nProvider>
  </StrictMode>,
);
