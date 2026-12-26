import { useEffect, useEffectEvent, type RefObject } from 'react';

/**
 * Закрывает вопрос поверх страницы, пока он на экране: щелчок мимо него и Esc, где бы ни был
 * фокус. Esc закрывает только вопрос, а не окно под ним.
 */
export function useDismiss(
  root: RefObject<HTMLElement | null>,
  onDismiss: () => void,
) {
  const dismiss = useEffectEvent(onDismiss);
  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      if (e.target instanceof Node && !root.current?.contains(e.target)) {
        dismiss();
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      e.preventDefault();
      dismiss();
    };
    document.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey, true);
    };
  }, [root]);
}
