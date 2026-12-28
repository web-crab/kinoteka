import '@fontsource/unbounded/700.css';
import '@fontsource/golos-text/400.css';
import '@fontsource/golos-text/500.css';
import '@fontsource/golos-text/600.css';
import './index.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { createAppRouter } from './app/router';
import { DEV } from './app/dev';
import { createServices } from './app/services';
import { slowed, watchPages } from './app/slowPages';
import { firstScreen } from './app/firstScreen';
import { hideLoader } from './app/loader';
import { loadBackend } from './backend';

// Без await на верхнем уровне: фейковый бэкенд тестовой сборки — отдельный кусок, который
// импортирует из этого файла; загруженный, пока файл ещё выполняется, он ждал бы его вечно.
async function start() {
  const backend = await loadBackend();
  const services = createServices(DEV ? slowed(backend) : backend);
  const router = createAppRouter(services);
  if (DEV) watchPages(router, services.queryClient);
  // Загрузка из index.html стоит, пока у карточек нет жанров и не пришёл каталог.
  const ready = firstScreen(services);
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App services={services} router={router} />
    </StrictMode>,
  );
  hideLoader(ready);
}

void start();
