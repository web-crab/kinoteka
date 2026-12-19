import { useLocation, useRouter } from '@tanstack/react-router';
import { readCatalogSearch } from '../shared/domain/place';
import type { Item } from '../shared/domain/types';
import type { AppRouter } from './router';

declare module '@tanstack/history' {
  interface HistoryState {
    /** The record behind a title, from its card: the window has the name at once. */
    item?: Item;
  }
}

/** The window of a film, a series or a person. */
export interface WindowTo {
  to: '/movie/$id' | '/tv/$id' | '/person/$id';
  params: { id: number };
}

/** A sheet: over the window on screen, if there is one, else over the catalog. */
export interface SheetTo {
  to: '/tags' | '/settings';
}

/** A window or a sheet over the catalog. */
export type Overlay = WindowTo | SheetTo;

const isSheet = (to: Overlay): to is SheetTo => !('params' in to);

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

/** The window an address shows, under a sheet too: `/movie/603` of `/movie/603/tags`. */
function windowAt(pathname: string): WindowTo | undefined {
  const found = /^\/(movie|tv|person)\/(\d+)(\/|$)/.exec(pathname);
  if (!found) return undefined;
  return {
    to: `/${found[1] as 'movie' | 'tv' | 'person'}/$id`,
    params: { id: Number(found[2]) },
  };
}

/** Where a sheet opens: over the window on screen, which keeps its search and record. */
function sheetNext(router: AppRouter, to: SheetTo) {
  const { pathname, state } = router.state.location;
  const under = windowAt(pathname);
  const kept = {
    search: true as const,
    state: under && state.item ? { item: state.item } : {},
  };
  return under
    ? { to: `${under.to}${to.to}` as const, params: under.params, ...kept }
    : { to: to.to, ...kept };
}

/**
 * Opens a window or a sheet one step of history above the screen, over the catalog's place
 * as it is; with `replace`, a window in place of the one on screen, on its step. The address
 * already shown adds no step. Reads the router only when called: a card subscribes to nothing.
 */
export function useOpen() {
  const router = useRouter();
  return (to: Overlay, item?: Item, opts: { replace?: boolean } = {}) => {
    const next = isSheet(to)
      ? sheetNext(router, to)
      : {
          ...to,
          search: readCatalogSearch(router.state.location.search),
          state: item ? { item } : {},
          replace: opts.replace,
        };
    // publicHref: a built location's href has the base, the current one's has not.
    const here = router.state.location.publicHref;
    if (router.buildLocation(next).publicHref === here) return;
    void router.navigate(next);
  };
}

/** The catalog at its place: a step of its own, or in place of this one. */
export const toCatalog = (
  router: AppRouter,
  opts: { replace?: boolean } = {},
) =>
  router.navigate({
    to: '/',
    search: readCatalogSearch(router.state.location.search),
    replace: opts.replace,
  });

/**
 * One step back, as the browser's «Назад». On the first step (a link opened the app here)
 * there is none: a sheet over a window gives way to the window, anything else to the catalog.
 */
export function back(router: AppRouter): void {
  if (router.history.canGoBack()) {
    router.history.back();
    return;
  }
  const { pathname, state } = router.state.location;
  const under = windowAt(pathname);
  if (!under || windowPath(under) === pathname) {
    void toCatalog(router, { replace: true });
    return;
  }
  void router.navigate({
    ...under,
    search: true,
    state: state.item ? { item: state.item } : {},
    replace: true,
  });
}

/** The step of history on screen: the record its card passed, and the way back. */
export function useOverlay() {
  const router = useRouter();
  const item = useLocation({ select: (l) => l.state.item });
  return { item, back: () => back(router) };
}
