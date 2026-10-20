import { lazy, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { ToastProvider } from './components/ui';
import { UpdateBanner } from './components/UpdateBanner';
import { AppProvider } from './lib/app';
import { I18nProvider } from './lib/i18n';
import { preloadVectorMap } from './components/MapView';
import LiveMap, { BootScreen } from './pages/LiveMap';
import MaintenancePage, { MaintenanceGate } from './pages/Maintenance';
import './styles.css';

// the map library downloads while React starts (not after the first map render)
if (!location.pathname.startsWith('/maintenance')) preloadVectorMap();

const Editor = lazy(() => import('./pages/Editor'));
const Mod = lazy(() => import('./pages/Mod'));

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
                  <Route path="/maintenance" element={<MaintenancePage />} />
                  <Route path="*" element={<LiveMap />} />
                </Routes>
              </MaintenanceGate>
            </Suspense>
            <UpdateBanner />
          </BrowserRouter>
        </ToastProvider>
      </AppProvider>
    </I18nProvider>
  </StrictMode>,
);
