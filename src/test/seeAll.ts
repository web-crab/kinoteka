import { onTestFinished, vi } from 'vitest';

/** jsdom has no IntersectionObserver: with this every observed element is in sight at once. */
export function seeEverything(): void {
  class SeeAll {
    readonly cb: IntersectionObserverCallback;
    constructor(cb: IntersectionObserverCallback) {
      this.cb = cb;
    }
    observe(target: Element) {
      this.cb(
        [{ isIntersecting: true, target } as IntersectionObserverEntry],
        this as unknown as IntersectionObserver,
      );
    }
    unobserve() {}
    disconnect() {}
  }
  vi.stubGlobal('IntersectionObserver', SeeAll);
  onTestFinished(() => void vi.unstubAllGlobals());
}
