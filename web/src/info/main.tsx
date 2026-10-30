import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import Info from './Info';
// Barlow and Barlow Condensed served from this site (no render-blocking request to Google Fonts); each weight ships
// Latin and Vietnamese subsets, and the browser fetches only those it needs
import '@fontsource/barlow/300.css';
import '@fontsource/barlow/400.css';
import '@fontsource/barlow/500.css';
import '@fontsource/barlow/600.css';
import '@fontsource/barlow/700.css';
import '@fontsource/barlow-condensed/700.css';
import '@fontsource/barlow-condensed/800.css';
import './info.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Info />
  </StrictMode>,
);
