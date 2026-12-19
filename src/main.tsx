import '@fontsource/unbounded/700.css';
import '@fontsource-variable/manrope/wght.css';
import './index.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { createAppRouter } from './app/router';
import { createServices } from './app/services';
import { loadBackend } from './backend';

// No top-level await: the fake backend (test builds) is a chunk that imports from this
// file, and loaded while this file is still evaluating it would wait for it forever.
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
