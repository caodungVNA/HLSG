import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import Info from './Info';
// Fraunces (headlines) and Be Vietnam Pro (text), served from this site (no render-blocking request to Google Fonts);
// each weight ships Latin and Vietnamese subsets, and the browser fetches only those it needs
import '@fontsource/fraunces/600.css';
import '@fontsource/fraunces/600-italic.css';
import '@fontsource/be-vietnam-pro/400.css';
import '@fontsource/be-vietnam-pro/600.css';
import '@fontsource/be-vietnam-pro/800.css';
import './info.css';
import './daybreak.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Info />
  </StrictMode>,
);
