import '@fontsource/unbounded/700.css';
import '@fontsource-variable/manrope/wght.css';
import './index.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Logo } from './app/Logo';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Logo />
  </StrictMode>,
);
