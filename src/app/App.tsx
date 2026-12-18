import { useEffect, useRef, useState } from 'react';
import { Router } from 'wouter';
import { AuthGate } from '../features/auth/AuthGate';
import { CatalogScreen } from '../features/catalog/CatalogScreen';
import { withoutTags } from '../shared/domain/filters';
import { ToastViewport } from '../shared/ui/ToastViewport';
import { ServicesProvider, useSearchPlace, useViewState } from './context';
import { QueryProvider } from './QueryProvider';
import type { Services } from './services';
import { SheetHost } from './SheetHost';
import { WindowHost } from './WindowHost';
import { useAutoRefresh } from './useAutoRefresh';

const BASE = import.meta.env.BASE_URL.replace(/\/$/, '');

function Shell() {
  useAutoRefresh();
  // The query lives here: the catalog stays mounted under a sheet, and the query waits
  // while a list is shown.
  const [q, setQ] = useState('');
  const { searching } = useSearchPlace();
  const [, setView] = useViewState();
  // In the search, the recent titles and the results are different places: going between
  // them, by typing or by a recent query, drops the tag choice. A query waiting under a
  // list leaves the list's tags alone.
  const changeQ = (next: string) => {
    const crossing = (q.trim() === '') !== (next.trim() === '');
    if (searching && crossing) setView(withoutTags);
    setQ(next);
  };
  // The search and the lists are different places: going between them drops the tag choice.
  const placeSeen = useRef(searching);
  useEffect(() => {
    if (placeSeen.current === searching) return;
    placeSeen.current = searching;
    setView(withoutTags);
  }, [searching, setView]);
  return (
    <>
      <CatalogScreen q={q} onQ={changeQ} />
      <WindowHost />
      <SheetHost />
      <AuthGate />
      <ToastViewport />
    </>
  );
}

export function App(props: { services: Services }) {
  return (
    <ServicesProvider services={props.services}>
      <QueryProvider>
        <Router base={BASE}>
          <Shell />
        </Router>
      </QueryProvider>
    </ServicesProvider>
  );
}
