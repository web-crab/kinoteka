import { useLocation } from 'wouter';
import { useHistoryState } from 'wouter/use-browser-location';
import type { Item } from '../shared/domain/types';

/** history.state of a sheet address: how many sheets lie above the catalog. */
export interface SheetState {
  depth: number;
  item?: Item;
  /** The search page lies beneath (or is this step): set by /search, kept by sheets over it. */
  search?: boolean;
}

/** The search page: a step of its own over a list, so «Назад» leads back to the list. */
export const SEARCH_PATH = '/search';

const SHEET_PATH = /^\/(?:(?:movie|tv|person)\/\d+|tags|settings)\/?$/;

export const isSheetPath = (path: string) => SHEET_PATH.test(path);

export function titlePath(item: Pick<Item, 'media' | 'tmdb'>): string {
  return `/${item.media}/${item.tmdb}`;
}

const depthOf = (state: unknown): number | null => {
  const depth = (state as Partial<SheetState> | null)?.depth;
  return typeof depth === 'number' ? depth : null;
};

const isSearch = (state: unknown): boolean =>
  (state as Partial<SheetState> | null)?.search === true;

/**
 * Runs once before the first render. A direct link to a sheet gets the catalog
 * beneath it, so «Закрыть» always leads to the catalog and a reload keeps working.
 */
export function bootstrapHistory(base: string): void {
  const root = base.replace(/\/+$/, '');
  const { pathname, search, hash } = location;
  const inner = pathname.startsWith(root)
    ? pathname.slice(root.length) || '/'
    : pathname;
  if (inner === '/') return;
  if (!isSheetPath(inner)) {
    history.replaceState(null, '', `${root}/`);
    return;
  }
  if (depthOf(history.state) !== null) return;
  history.replaceState({ depth: 0 }, '', `${root}/`);
  history.pushState({ depth: 1 }, '', pathname + search + hash);
}

export function useSheetNav() {
  const [, navigate] = useLocation();
  const state = useHistoryState<SheetState | null>();
  return {
    open(path: string, item?: Item) {
      // Read the live state: two quick taps must not get the same depth.
      const depth = depthOf(history.state) ?? 0;
      const search = isSearch(history.state);
      navigate(path, {
        state: { depth: depth + 1, item, ...(search && { search }) },
      });
    },
    back() {
      history.back();
    },
    close() {
      const depth = depthOf(history.state) ?? 0;
      if (depth > 0) history.go(-depth);
      else navigate('/', { replace: true });
    },
    depth: depthOf(state) ?? 0,
    item: state?.item,
  };
}

/**
 * Whether the search page is the place (also under a sheet opened from it), and the ways
 * in and out. Both read the live history state: two quick taps make one step.
 */
export function useSearchPlace() {
  const [, navigate] = useLocation();
  const state = useHistoryState<SheetState | null>();
  return {
    searching: isSearch(state),
    enter() {
      if (isSearch(history.state)) return;
      navigate(SEARCH_PATH, { state: { depth: 0, search: true } });
    },
    leave() {
      // The search step always lies over a list: a reload on /search opens the list.
      if (isSearch(history.state)) history.back();
    },
  };
}
