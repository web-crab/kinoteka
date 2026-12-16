import { useEffect, useRef, useState } from 'react';
import { Router } from 'wouter';
import { AuthGate } from '../features/auth/AuthGate';
import { CatalogScreen } from '../features/catalog/CatalogScreen';
import { withoutTags } from '../shared/domain/filters';
import { ToastViewport } from '../shared/ui/ToastViewport';
import { ServicesProvider, useViewState } from './context';
import { useSearchPlace } from './nav';
import { QueryProvider } from './QueryProvider';
import type { Services } from './services';
import { SheetHost } from './SheetHost';
import { useAutoRefresh } from './useAutoRefresh';

const BASE = import.meta.env.BASE_URL.replace(/\/$/, '');

function Shell() {
  useAutoRefresh();
  // The query lives here: the catalog stays mounted under a sheet.
  const [q, setQ] = useState('');
  const { searching } = useSearchPlace();
  const [, setView] = useViewState();
  // Leaving the search, by a list or by «Назад», drops the query.
  const [wasSearching, setWasSearching] = useState(searching);
  if (wasSearching !== searching) {
    setWasSearching(searching);
    if (!searching) setQ('');
  }
  // The search and the lists are different places: going between them drops the tag choice.
  const placeSeen = useRef(searching);
  useEffect(() => {
    if (placeSeen.current === searching) return;
    placeSeen.current = searching;
    setView(withoutTags);
  }, [searching, setView]);
  return (
    <>
      <CatalogScreen q={q} onQ={setQ} />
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
