import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import Info from './Info';
// Inter (headlines, text) and Chakra Petch (labels), served from this site (no render-blocking request to Google Fonts);
// each weight ships Latin and Vietnamese subsets, and the browser fetches only those it needs
import '@fontsource/inter/400.css';
import '@fontsource/inter/700.css';
import '@fontsource/chakra-petch/600.css';
import '@fontsource/chakra-petch/700.css';
import './info.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Info />
  </StrictMode>,
);
