import { Router } from 'wouter';
import { ToastViewport } from '../shared/ui/ToastViewport';
import { ServicesProvider } from './context';
import { Logo } from './Logo';
import { QueryProvider } from './QueryProvider';
import type { Services } from './services';
import { SheetHost } from './SheetHost';
import { useAutoRefresh } from './useAutoRefresh';

const BASE = import.meta.env.BASE_URL.replace(/\/$/, '');

function Shell() {
  useAutoRefresh();
  return (
    <>
      <header className="sticky top-0 z-10 border-b border-line bg-bg/85 backdrop-blur-md">
        <div className="mx-auto max-w-[1240px] px-4 py-3">
          <Logo />
        </div>
      </header>
      <main className="mx-auto max-w-[1240px] px-4" />
      <SheetHost />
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
