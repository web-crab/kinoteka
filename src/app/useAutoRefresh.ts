import { useEffect } from 'react';
import { useServices } from './context';

/**
 * Берёт каталог заново, когда вернулись во вкладку или появилась сеть, если ничего не
 * сохраняется; есть неотправленные правки — вместо этого шлёт их (за копией ходит и сохранение).
 */
export function useAutoRefresh(): void {
  const { catalog } = useServices();
  useEffect(() => {
    const refresh = () => {
      if (catalog.busy()) return;
      if (catalog.get().unsaved) void catalog.retry();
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
