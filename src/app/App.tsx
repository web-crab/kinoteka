import {
  IsRestoringProvider,
  QueryClientProvider,
} from '@tanstack/react-query';
import { Outlet, RouterProvider } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { AuthGate } from '../features/auth/AuthGate';
import { CatalogScreen } from '../features/catalog/CatalogScreen';
import { sameView } from '../shared/domain/place';
import { ToastViewport } from '../shared/ui/ToastViewport';
import { ServicesProvider, useCatalogPlace, useServices } from './context';
import { Notices } from './Notices';
import { Screensaver } from './Screensaver';
import { WindowLinkScope } from './WindowLink';
import type { AppRouter } from './router';
import type { Services } from './services';
import { useAutoRefresh } from './useAutoRefresh';

/** Страница: каталог и поверх него окно или лист из адреса. */
export function Shell() {
  useAutoRefresh();
  const services = useServices();
  const place = useCatalogPlace();
  // Последний список — тот, что под главной, поиском, топом и «Ждётся»: они им не становятся.
  useEffect(() => {
    if (place.searching || place.top || place.home || place.wait) return;
    services.view.set((v) => (sameView(v, place.view) ? v : place.view));
  }, [place, services.view]);
  return (
    <WindowLinkScope>
      <CatalogScreen />
      <Outlet />
      <AuthGate />
      <Notices />
      <ToastViewport />
      <Screensaver />
    </WindowLinkScope>
  );
}

export function App(props: { services: Services; router: AppRouter }) {
  const restoring = useRestoring(props.services.restored);
  return (
    <ServicesProvider services={props.services}>
      <QueryClientProvider client={props.services.queryClient}>
        <IsRestoringProvider value={restoring}>
          <RouterProvider router={props.router} />
        </IsRestoringProvider>
      </QueryClientProvider>
    </ServicesProvider>
  );
}

/**
 * Карточки копию кэша с диска не ждут, а запросы ждут: это пауза самого TanStack, как у его
 * персистера. Запрос, заданный до прихода копии, пошёл бы в сеть за тем, что есть на диске;
 * на телевизоре копия читается пятую долю секунды.
 */
function useRestoring(restored: Promise<void> | null): boolean {
  const [restoring, setRestoring] = useState(restored !== null);
  useEffect(() => {
    let live = true;
    void restored?.then(() => {
      if (live) setRestoring(false);
    });
    return () => {
      live = false;
    };
  }, [restored]);
  return restoring;
}
