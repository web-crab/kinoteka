import { type ComponentType, lazy } from 'react';

/**
 * React.lazy whose code can be fetched ahead. Once `preload` has finished, the component
 * renders at once: React's own lazy suspends on its first render even for code already
 * here, and a Suspense boundary then waits up to 300 ms before it shows the content.
 */
export function lazyPreload<P extends object>(
  load: () => Promise<ComponentType<P>>,
) {
  let loaded: ComponentType<P> | undefined;
  let loading: Promise<ComponentType<P>> | undefined;
  const fetch = () => (loading ??= load().then((c) => (loaded = c)));
  const Lazy = lazy(() => {
    if (loaded) {
      const done = { default: loaded };
      // A thenable that answers at once: lazy() takes the component in the same render.
      return { then: (ok: (m: typeof done) => void) => ok(done) } as Promise<
        typeof done
      >;
    }
    return fetch().then((c) => ({ default: c }));
  });
  return { Lazy, preload: async () => void (await fetch()) };
}
