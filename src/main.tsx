import '@fontsource/unbounded/700.css';
import '@fontsource/golos-text/400.css';
import '@fontsource/golos-text/500.css';
import '@fontsource/golos-text/600.css';
import './index.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { createAppRouter } from './app/router';
import { loadMemory } from './app/firstScreen';
import { createServices } from './app/services';
import { loadBackend } from './backend';

// Без await на верхнем уровне: фейковый бэкенд (тестовые сборки) — кусок, который импортирует
// из этого файла, и, загруженный, пока файл ещё выполняется, ждал бы его вечно.
async function start() {
  const services = createServices(await loadBackend());
  const router = createAppRouter(services);
  // До первой отрисовки: ни память, ни каталог не ждут, пока React нарисует страницу. AuthGate
  // потом спросит каталог сам и получит этот же запрос.
  if (services.config.get().gh !== '') {
    void loadMemory(services);
    void services.catalog.refresh();
  }
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App services={services} router={router} />
    </StrictMode>,
  );
}

void start();
