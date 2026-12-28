import { useState } from 'react';

/**
 * Ушёл ли вверх, за край экрана, элемент, которому отдан возвращённый ref. Без раскладки
 * (jsdom) — нет.
 */
export function usePassed() {
  const [passed, setPassed] = useState(false);
  const ref = (el: HTMLElement | null) => {
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry) return;
      const top = entry.rootBounds?.top ?? 0;
      setPassed(
        !entry.isIntersecting && entry.boundingClientRect.bottom <= top + 1,
      );
    });
    observer.observe(el);
    return () => {
      observer.disconnect();
      setPassed(false);
    };
  };
  return [passed, ref] as const;
}
