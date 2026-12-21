import { useLocation, useRouter } from '@tanstack/react-router';
import { readCatalogSearch } from '../shared/domain/place';
import type { Item, Media } from '../shared/domain/types';
import type { AppRouter } from './router';

declare module '@tanstack/history' {
  interface HistoryState {
    /** The record behind a title, from its card: the window has the name at once. */
    item?: Item;
    /**
     * The whole ids of the list a title's card was in, in its order: the window's arrows
     * go to its neighbours.
     */
    list?: readonly string[];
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

/** What a step over a window keeps of the window's: its record and its list. */
const carried = (state: { item?: Item; list?: readonly string[] }) => ({
  ...(state.item ? { item: state.item } : {}),
  ...(state.list ? { list: state.list } : {}),
});

/** Where a sheet opens: over the window on screen, which keeps its search and record. */
function sheetNext(router: AppRouter, to: SheetTo) {
  const { pathname, state } = router.state.location;
  const under = windowAt(pathname);
  const kept = {
    search: true as const,
    state: under ? carried(state) : {},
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
  return (
    to: Overlay,
    item?: Item,
    opts: { replace?: boolean; list?: readonly string[] } = {},
  ) => {
    const next = isSheet(to)
      ? sheetNext(router, to)
      : {
          ...to,
          search: readCatalogSearch(router.state.location.search),
          state: carried({ item, list: opts.list }),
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
    state: carried(state),
    replace: true,
  });
}

/** The neighbours of a title in the list its window was opened from. */
export interface Neighbours {
  /** The title's place in the list, from 1, and the list's length. */
  at: number;
  of: number;
  /** The whole ids of the titles before and after it; none at the list's ends. */
  prev?: string;
  next?: string;
}

/** A title's neighbours in a list of whole ids; null when the list does not hold it. */
export function neighboursOf(
  list: readonly string[] | undefined,
  id: string,
): Neighbours | null {
  const i = list ? list.indexOf(id) : -1;
  if (!list || i < 0 || list.length < 2) return null;
  return { at: i + 1, of: list.length, prev: list[i - 1], next: list[i + 1] };
}

/** `movie:603` as a window. */
function windowOf(id: string): WindowTo | undefined {
  const found = /^(movie|tv):(\d+)$/.exec(id);
  return found
    ? { to: `/${found[1] as Media}/$id`, params: { id: Number(found[2]) } }
    : undefined;
}

/**
 * The arrows of a title's window: its neighbours in the list its card was in (none for a
 * window a link from outside opened), and the way to one — in place of this window, on
 * its step of history, the list going along: «Назад» and Esc still close the window.
 * `ahead` loads a neighbour before the arrow is pressed.
 */
export function useNeighbours(id: string) {
  const router = useRouter();
  const list = useLocation({ select: (l) => l.state.list });
  const found = neighboursOf(list, id);
  const target = (to: string) => {
    const window = windowOf(to);
    return (
      window && {
        ...window,
        search: readCatalogSearch(router.state.location.search),
      }
    );
  };
  return {
    neighbours: found,
    go(to: string) {
      const next = target(to);
      if (next)
        void router.navigate({ ...next, state: { list }, replace: true });
    },
    ahead(to: string) {
      const next = target(to);
      if (next) router.preloadRoute(next).catch(() => {});
    },
  };
}

/** The step of history on screen: the record its card passed, and the way back. */
export function useOverlay() {
  const router = useRouter();
  const item = useLocation({ select: (l) => l.state.item });
  return { item, back: () => back(router) };
}
