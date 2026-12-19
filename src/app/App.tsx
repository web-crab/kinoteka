import { QueryClientProvider } from '@tanstack/react-query';
import { Outlet, RouterProvider } from '@tanstack/react-router';
import { useEffect } from 'react';
import { AuthGate } from '../features/auth/AuthGate';
import { CatalogScreen } from '../features/catalog/CatalogScreen';
import { sameView } from '../shared/domain/place';
import { idle } from '../shared/lib/idle';
import { ToastViewport } from '../shared/ui/ToastViewport';
import { ServicesProvider, useCatalogPlace, useServices } from './context';
import { WindowLinkScope } from './WindowLink';
import type { AppRouter } from './router';
import type { Services } from './services';
import { useAutoRefresh } from './useAutoRefresh';
import { preloadWindows } from './windows';

/** The page: the catalog, and the window or the sheet of the address over it. */
export function Shell() {
  useAutoRefresh();
  // The windows' code is not part of the first screen: it comes once the catalog is up.
  useEffect(() => {
    idle(() => void preloadWindows());
  }, []);
  const services = useServices();
  const place = useCatalogPlace();
  // The last list is what a bare address shows; the search never becomes it.
  useEffect(() => {
    if (place.searching) return;
    services.view.set((v) => (sameView(v, place.view) ? v : place.view));
  }, [place, services.view]);
  return (
    <WindowLinkScope>
      <CatalogScreen />
      <Outlet />
      <AuthGate />
      <ToastViewport />
    </WindowLinkScope>
  );
}

export function App(props: { services: Services; router: AppRouter }) {
  return (
    <ServicesProvider services={props.services}>
      <QueryClientProvider client={props.services.queryClient}>
        <RouterProvider router={props.router} />
      </QueryClientProvider>
    </ServicesProvider>
  );
}
