import { useSyncExternalStore } from 'react';

const QUERY = '(min-width: 1024px)';

const list = () =>
  typeof window.matchMedia === 'function' ? window.matchMedia(QUERY) : null;

function subscribe(onChange: () => void) {
  const mq = list();
  mq?.addEventListener('change', onChange);
  return () => mq?.removeEventListener('change', onChange);
}

/** A computer's layout (the left column, from 1024 px); false without matchMedia. */
export function useWide(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => list()?.matches ?? false,
    () => false,
  );
}
