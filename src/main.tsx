import '@fontsource/unbounded/700.css';
import '@fontsource-variable/manrope/wght.css';
import './index.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { bootstrapHistory } from './app/nav';
import { createServices } from './app/services';
import { loadBackend } from './backend';

// After a deploy, old lazy chunks are gone: load the new version.
window.addEventListener('vite:preloadError', () => location.reload());

bootstrapHistory(import.meta.env.BASE_URL);
const services = createServices(await loadBackend());
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App services={services} />
  </StrictMode>,
);

// TEMPORARY: palette switcher, dev server only (not in the build).
if (import.meta.env.DEV) void import('./dev/PaletteSwitcher').then((m) => m.mountPaletteSwitcher());
