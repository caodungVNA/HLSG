import { lazy, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { ToastProvider } from './components/ui';
import { UpdateBanner } from './components/UpdateBanner';
import { AppProvider } from './lib/app';
import { I18nProvider } from './lib/i18n';
import LiveMap, { BootScreen } from './pages/LiveMap';
import './styles.css';

const Editor = lazy(() => import('./pages/Editor'));
const Mod = lazy(() => import('./pages/Mod'));

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <I18nProvider>
      <AppProvider>
        <ToastProvider>
          <BrowserRouter>
            <Suspense fallback={<BootScreen />}>
              <Routes>
                <Route path="/" element={<LiveMap />} />
                <Route path="/editor" element={<Editor />} />
                <Route path="/mod/*" element={<Mod />} />
                <Route path="*" element={<LiveMap />} />
              </Routes>
            </Suspense>
            <UpdateBanner />
          </BrowserRouter>
        </ToastProvider>
      </AppProvider>
    </I18nProvider>
  </StrictMode>,
);
