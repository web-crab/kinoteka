import { useEffect, useState } from 'react';
import { useServices } from '../../app/context';
import { cx } from '../lib/cx';
import { useStore } from '../store/store';
import { sheetStack } from './layers';

const SHOW_MS = 2600;

/**
 * The toast. An open sheet is a modal <dialog> in the top layer, so each sheet
 * has its own viewport inside it; only the topmost layer shows the text.
 */
export function ToastViewport(props: { sheetId?: string }) {
  const toast = useStore(useServices().toasts);
  const top = useStore(sheetStack).at(-1);
  const active = props.sheetId ? top === props.sheetId : top === undefined;
  const [hiddenId, setHiddenId] = useState<number | null>(null);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setHiddenId(toast.id), SHOW_MS);
    return () => clearTimeout(timer);
  }, [toast]);

  const visible = active && toast !== null && hiddenId !== toast.id;
  return (
    <div
      role="status"
      data-visible={visible}
      className={cx(
        'pointer-events-none fixed left-1/2 z-30 max-w-[90vw] -translate-x-1/2 rounded-xl bg-mauve-100 px-4 py-2.5 text-sm font-semibold text-mauve-950 transition-opacity duration-200 motion-reduce:transition-none',
        // Over the catalog's bottom bar on a phone; a sheet covers that bar.
        props.sheetId
          ? 'bottom-[calc(20px+env(safe-area-inset-bottom))]'
          : 'bottom-[calc(70px+env(safe-area-inset-bottom))] lg:bottom-[calc(20px+env(safe-area-inset-bottom))]',
        visible ? 'opacity-100' : 'opacity-0',
      )}
    >
      {active && toast ? <span key={toast.id}>{toast.text}</span> : null}
    </div>
  );
}
