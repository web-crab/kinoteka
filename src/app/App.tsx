import { useState } from 'react';
import { Router } from 'wouter';
import { AuthGate } from '../features/auth/AuthGate';
import { CatalogScreen } from '../features/catalog/CatalogScreen';
import { ToastViewport } from '../shared/ui/ToastViewport';
import { ServicesProvider } from './context';
import { QueryProvider } from './QueryProvider';
import type { Services } from './services';
import { SheetHost } from './SheetHost';
import { useAutoRefresh } from './useAutoRefresh';

const BASE = import.meta.env.BASE_URL.replace(/\/$/, '');

function Shell() {
  useAutoRefresh();
  // The query lives here: the catalog stays mounted under a sheet.
  const [q, setQ] = useState('');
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
