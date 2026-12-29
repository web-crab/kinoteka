import { useId, useLayoutEffect, useRef } from 'react';
import { openModal, sheetStack } from './layers';

/**
 * <dialog>, открытый модально, пока он смонтирован: его ref и id среди
 * открытых листов. Открывается до первой отрисовки: у закрытого диалога нет ширины, которую
 * можно измерить.
 */
export function useModal() {
  const id = useId();
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const close = openModal(dialog);
    sheetStack.set((stack) => [...stack, id]);
    return () => {
      sheetStack.set((stack) => stack.filter((x) => x !== id));
      close();
    };
  }, [id]);
  return [ref, id] as const;
}
