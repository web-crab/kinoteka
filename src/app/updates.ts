import { useSyncExternalStore } from 'react';

/** What `watchUpdates` needs of `navigator.serviceWorker`. */
interface Workers extends EventTarget {
  controller: unknown;
  getRegistration(): Promise<{ update(): Promise<unknown> } | undefined>;
}

interface Page extends EventTarget {
  visibilityState: string;
}

/**
 * Calls `onReady` when a new version of the site has come while the page is open. The
 * service worker of a new version takes the open pages over at once (vite.config.ts:
 * skipWaiting, clientsClaim), yet a page runs the script it started with until a reload.
 * The first worker of a first visit takes the page over too: that is no new version. A page
 * that stays open for days (the TV, the installed app) asks for a new version each time it
 * comes back in sight; the browser itself asks only on a launch. Returns a stop function.
 */
export function watchUpdates(
  onReady: () => void,
  workers: Workers | null | undefined = navigator.serviceWorker,
  page: Page = document,
): () => void {
  if (!workers) return () => {};
  let controlled = Boolean(workers.controller);
  const onTakeover = () => {
    if (controlled) onReady();
    controlled = true;
  };
  const check = () => {
    if (page.visibilityState !== 'visible') return;
    void workers
      .getRegistration()
      .then((r) => r?.update())
      // No network: the next time.
      .catch(() => {});
  };
  workers.addEventListener('controllerchange', onTakeover);
  page.addEventListener('visibilitychange', check);
  return () => {
    workers.removeEventListener('controllerchange', onTakeover);
    page.removeEventListener('visibilitychange', check);
  };
}

let ready = false;
const listeners = new Set<() => void>();
let watching = false;

function subscribe(listener: () => void) {
  listeners.add(listener);
  // One watch for the page, started by the first to ask and never stopped.
  if (!watching) {
    watching = true;
    watchUpdates(() => {
      ready = true;
      for (const l of listeners) l();
    });
  }
  return () => void listeners.delete(listener);
}

/** True once a new version of the site has come under the open page. */
export const useUpdateReady = (): boolean =>
  useSyncExternalStore(subscribe, () => ready);
