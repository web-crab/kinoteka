import { useState } from 'react';

/**
 * Whether the element the returned ref is given to has gone up out of its window's sight.
 * False where nothing is laid out (jsdom).
 */
export function usePassed() {
  const [passed, setPassed] = useState(false);
  const ref = (el: HTMLElement | null) => {
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry) return;
        const top = entry.rootBounds?.top ?? 0;
        setPassed(
          !entry.isIntersecting && entry.boundingClientRect.bottom <= top + 1,
        );
      },
      { root: el.closest('[data-window]') },
    );
    observer.observe(el);
    return () => {
      observer.disconnect();
      setPassed(false);
    };
  };
  return [passed, ref] as const;
}
