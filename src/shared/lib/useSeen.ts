import { useEffect, useState, type RefObject } from 'react';

/**
 * True once the element comes within 300 px of sight, and from then on. In a window the
 * margin counts from the window: it scrolls itself, and the viewport's margin would not
 * reach past its edge. Without IntersectionObserver (jsdom) it stays false.
 */
export function useSeen(ref: RefObject<Element | null>): boolean {
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (seen || !el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) setSeen(true);
      },
      { root: el.closest('.window'), rootMargin: '300px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [ref, seen]);
  return seen;
}
