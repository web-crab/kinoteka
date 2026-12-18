import {
  RouterProvider,
  useNavigate,
  useRouter,
} from '@tanstack/react-router';
import { useEffect, useRef, useState } from 'react';
import { Router as Wouter } from 'wouter';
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
import { ToastViewport } from '../shared/ui/ToastViewport';
import { ServicesProvider, useCatalogPlace, useServices } from './context';
import { QueryProvider } from './QueryProvider';
import type { AppRouter } from './router';
import type { Services } from './services';
import { SheetHost } from './SheetHost';
import { WindowHost } from './WindowHost';
import { useAutoRefresh } from './useAutoRefresh';

/** The page: the catalog with the windows and the sheets over it. */
export function Shell() {
  useAutoRefresh();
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
    <Wouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}>
      <CatalogScreen
        q={q}
        onQ={(next, enter = false) => go(withQuery(place, next, enter))}
        onEnter={() => go(enterSearch(place))}
      />
      <WindowHost />
      <SheetHost />
      <AuthGate />
      <ToastViewport />
    </Wouter>
  );
}

export function App(props: { services: Services; router: AppRouter }) {
  return (
    <ServicesProvider services={props.services}>
      <QueryProvider>
        <RouterProvider router={props.router} />
      </QueryProvider>
    </ServicesProvider>
  );
}
