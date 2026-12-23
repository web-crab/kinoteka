import { useEffect } from 'react';
import { useServices } from './context';

/**
 * Pulls the catalog when the tab becomes visible or the network returns, unless saving;
 * with unsaved changes, sends them again instead (their save pulls too).
 */
export function useAutoRefresh(): void {
  const { catalog } = useServices();
  useEffect(() => {
    const refresh = () => {
      if (catalog.busy()) return;
      if (catalog.get().unsaved) catalog.retry();
      else void catalog.refresh();
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('online', refresh);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('online', refresh);
    };
  }, [catalog]);
}
