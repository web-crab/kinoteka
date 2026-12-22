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

/** The page: the catalog, and the window or the sheet of the address over it. */
export function Shell() {
  useAutoRefresh();
  const services = useServices();
  const place = useCatalogPlace();
  // The last list is the one under the home page, the search and a top: they never become it.
  useEffect(() => {
    if (place.searching || place.top || place.home) return;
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
 * The cards do not wait for the disk's copy of the cache, the queries do: TanStack's own
 * pause, as its persister has it. A query asked before the copy came would go to the network
 * for what the disk has; on a TV the copy takes a fifth of a second.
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
