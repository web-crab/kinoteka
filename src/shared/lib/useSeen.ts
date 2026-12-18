import { useEffect, useState, type RefObject } from 'react';

interface Shared {
  io: IntersectionObserver;
  waiting: Map<Element, () => void>;
}

// One observer per scrolling root (the page, a window), not one per card: a TV browser
// pays for each. Keyed by the class too, so a test's stand-in never meets a stale one.
const shared = new Map<unknown, Map<Element | null, Shared>>();

function observerFor(root: Element | null): Shared {
  let byRoot = shared.get(IntersectionObserver);
  if (!byRoot) shared.set(IntersectionObserver, (byRoot = new Map()));
  let found = byRoot.get(root);
  if (!found) {
    const waiting = new Map<Element, () => void>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          waiting.get(e.target)?.();
        }
      },
      { root, rootMargin: '300px' },
    );
    found = { io, waiting };
    byRoot.set(root, found);
  }
  return found;
}

function stopWatching(root: Element | null, s: Shared, el: Element) {
  s.io.unobserve(el);
  s.waiting.delete(el);
  if (s.waiting.size) return;
  s.io.disconnect();
  shared.get(IntersectionObserver)?.delete(root);
}

/**
 * True once the element comes within 300 px of sight, and from then on. In a window the
 * margin counts from the window: it scrolls itself, and the viewport's margin would not
 * reach past its edge. A seen element is let go at once. Without IntersectionObserver
 * (jsdom) it stays false.
 */
export function useSeen(ref: RefObject<Element | null>): boolean {
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (seen || !el || typeof IntersectionObserver === 'undefined') return;
    const root = el.closest('.window');
    const s = observerFor(root);
    s.waiting.set(el, () => {
      stopWatching(root, s, el);
      setSeen(true);
    });
    s.io.observe(el);
    return () => {
      if (s.waiting.has(el)) stopWatching(root, s, el);
    };
  }, [ref, seen]);
  return seen;
}
