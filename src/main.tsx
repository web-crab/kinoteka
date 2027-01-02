import '@fontsource/unbounded/700.css';
import '@fontsource/golos-text/400.css';
import '@fontsource/golos-text/500.css';
import '@fontsource/golos-text/600.css';
import './index.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { createAppRouter } from './app/router';
import { loadFiles } from './app/firstScreen';
import { createServices } from './app/services';
import { followUpdates } from './app/updates';
import { loadBackend } from './backend';
import { isTv } from './shared/lib/isTv';

// Для `on-tv:` в стилях.
document.documentElement.toggleAttribute('data-tv', isTv(navigator.userAgent));

// Без await на верхнем уровне: фейковый бэкенд (тестовые сборки) — кусок, который импортирует
// из этого файла, и, загруженный, пока файл ещё выполняется, ждал бы его вечно.
async function start() {
  const services = createServices(await loadBackend());
  const router = createAppRouter(services);
  const { catalog } = services;
  followUpdates(() => catalog.busy() || catalog.get().unsaved > 0);
  // Когда место кончается, браузер стирает сайт целиком, с входом и неотправленными правками:
  // просим не стирать. Chrome и Safari решают молча, а Firefox спросил бы человека — его не просим.
  if (!navigator.userAgent.includes('Firefox')) {
    void navigator.storage?.persist?.();
  }
  void loadFiles(services);
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App services={services} router={router} />
    </StrictMode>,
  );
}

void start();
