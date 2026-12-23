import { useId, useLayoutEffect, useRef } from 'react';
import { sheetStack } from './layers';

/**
 * A <dialog> of its own (not a `Sheet`) opened as a modal while it is mounted: the ref for
 * it and its id among the open sheets. Opened before the first paint: a closed dialog has
 * no width to measure. The window's Esc waits while it is open.
 */
export function useModal() {
  const id = useId();
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();
    sheetStack.set((stack) => [...stack, id]);
    return () => {
      sheetStack.set((stack) => stack.filter((x) => x !== id));
      if (dialog.open) dialog.close();
    };
  }, [id]);
  return [ref, id] as const;
}
