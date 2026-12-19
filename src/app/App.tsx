import { QueryClientProvider } from '@tanstack/react-query';
import {
  Outlet,
  RouterProvider,
  useNavigate,
  useRouter,
} from '@tanstack/react-router';
import { useEffect, useRef, useState } from 'react';
import { AuthGate } from '../features/auth/AuthGate';
import { CatalogScreen } from '../features/catalog/CatalogScreen';
import {
  enterSearch,
  readCatalogSearch,
  sameView,
  toSearch,
  withQuery,
  type CatalogPlace,
} from '../shared/domain/place';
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
  const router = useRouter();
  const navigate = useNavigate();
  const place = useCatalogPlace();
  // The field shows its query as typed, and the address follows it. An address that came
  // from elsewhere («Назад», a link) brings its own query to the field.
  const [q, setQ] = useState(place.q);
  const sent = useRef(place.q);
  useEffect(
    () =>
      router.history.subscribe(({ location }) => {
        const search = router.options.parseSearch(location.search);
        const next = readCatalogSearch(search).q ?? '';
        if (next === sent.current) return;
        sent.current = next;
        setQ(next);
      }),
    [router],
  );
  // A place of the catalog is no step of history. Typing under a window keeps the window:
  // `.` is its own address, which takes the catalog's new place.
  const go = (next: CatalogPlace) => {
    sent.current = next.q;
    setQ(next.q);
    void navigate({
      to: '.',
      search: toSearch(next),
      replace: true,
      state: true,
    });
  };
  // The last list is what a bare address shows; the search never becomes it.
  useEffect(() => {
    if (place.searching) return;
    services.view.set((v) => (sameView(v, place.view) ? v : place.view));
  }, [place, services.view]);
  return (
    <WindowLinkScope>
      <CatalogScreen
        q={q}
        onQ={(next, enter = false) => go(withQuery(place, next, enter))}
        onEnter={() => go(enterSearch(place))}
      />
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
