import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import Info from './Info';
import './info.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Info />
  </StrictMode>,
);
