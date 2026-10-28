import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import TeamSite from './TeamSite';
import './team.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <TeamSite />
  </StrictMode>,
);
