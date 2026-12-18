import '@fontsource/unbounded/700.css';
import '@fontsource-variable/manrope/wght.css';
import './index.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { createAppRouter } from './app/router';
import { createServices } from './app/services';
import { loadBackend } from './backend';

// After a deploy, old lazy chunks are gone: load the new version.
window.addEventListener('vite:preloadError', () => location.reload());

// No top-level await: the first screen's code is one file (vite.config.ts), and a chunk
// it loads while still evaluating (the fake backend imports from it) would wait for it
// forever.
async function start() {
  const services = createServices(await loadBackend());
  const router = createAppRouter(services);
  // Cards show their scores from the first frame; a slow disk waits no longer than a second.
  await Promise.race([
    services.restoreCache(),
    new Promise((resolve) => setTimeout(resolve, 1000)),
  ]);
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App services={services} router={router} />
    </StrictMode>,
  );
}

void start();
