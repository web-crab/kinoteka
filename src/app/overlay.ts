import { useLocation, useRouter } from '@tanstack/react-router';
import { readCatalogSearch } from '../shared/domain/place';
import type { Item } from '../shared/domain/types';
import type { AppRouter } from './router';

declare module '@tanstack/history' {
  interface HistoryState {
    /** The record behind a title, from its card: the window has the name at once. */
    item?: Item;
    /** The tag menu is open: a step of its own over the same address, so «Назад» closes it alone. */
    menu?: true;
  }
}

/** The window of a film, a series or a person. */
export interface WindowTo {
  to: '/movie/$id' | '/tv/$id' | '/person/$id';
  params: { id: number };
}

/** A window or a sheet over the catalog. */
export type Overlay = WindowTo | { to: '/tags' | '/settings' };

/** The window of a film or a series. */
export function titleTo(item: Pick<Item, 'media' | 'tmdb'>): WindowTo {
  return {
    to: item.media === 'tv' ? '/tv/$id' : '/movie/$id',
    params: { id: item.tmdb },
  };
}

/** A window's address without the base: `/movie/603`. */
export const windowPath = (to: WindowTo): string =>
  to.to.replace('$id', String(to.params.id));

/** The window of a person. */
export const personTo = (id: number): WindowTo => ({
  to: '/person/$id',
  params: { id },
});

/**
 * Opens a window or a sheet one step of history above the screen, over the catalog's place
 * as it is. The address already shown adds no step. Reads the router only when called: a
 * card subscribes to nothing.
 */
export function useOpen() {
  const router = useRouter();
  return (to: Overlay, item?: Item, opts: { replace?: boolean } = {}) => {
    const next = {
      ...to,
      search: readCatalogSearch(router.state.location.search),
      state: item ? { item } : {},
      replace: opts.replace,
    };
    // publicHref: a built location's href has the base, the current one's has not.
    const here = router.state.location.publicHref;
    if (!opts.replace && router.buildLocation(next).publicHref === here) return;
    void router.navigate(next);
  };
}

const resolved = (router: AppRouter) =>
  new Promise<void>((resolve) => {
    const stop = router.subscribe('onResolved', ({ toLocation }) => {
      if (toLocation.state.__TSR_index !== 0) return;
      stop();
      resolve();
    });
  });

/**
 * Back to the catalog: down every step above the first one, then, if the app opened on a
 * window or a sheet (a link), the catalog takes that step's place. Resolves once it is shown.
 */
export async function close(router: AppRouter): Promise<void> {
  const steps = router.history.location.state.__TSR_index ?? 0;
  if (steps > 0) {
    const landed = resolved(router);
    router.history.go(-steps);
    await landed;
  }
  if (router.state.location.pathname === '/') return;
  await router.navigate({
    to: '/',
    search: readCatalogSearch(router.state.location.search),
    replace: true,
  });
}

/** One step back; on the first step (the app opened here) the catalog takes its place. */
export function back(router: AppRouter): void {
  if (router.history.canGoBack()) router.history.back();
  else void close(router);
}

/**
 * The step of history on screen: how deep above the first one, the record its card passed,
 * whether it is the tag menu's; and the ways down.
 */
export function useOverlay() {
  const router = useRouter();
  const state = useLocation({ select: (l) => l.state });
  return {
    /** Steps above the first: the catalog's, unless a link opened the app on a window. */
    depth: state.__TSR_index ?? 0,
    item: state.item,
    menu: state.menu === true,
    back: () => back(router),
    close: () => close(router),
    /** The tag menu's own step: the same address once more, so «Назад» closes it alone. */
    pushMenu() {
      const { href, state } = router.history.location;
      if (state.menu) return;
      router.history.push(href, { item: state.item, menu: true });
    },
    popMenu() {
      if (router.history.location.state.menu) router.history.back();
    },
  };
}
