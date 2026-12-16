import { useLocation } from 'wouter';
import { useHistoryState } from 'wouter/use-browser-location';
import type { Item } from '../shared/domain/types';

/** history.state of a sheet address: how many sheets lie above the catalog. */
export interface SheetState {
  depth: number;
  item?: Item;
}

const SHEET_PATH = /^\/(?:(?:movie|tv|person)\/\d+|tags|settings)\/?$/;

export const isSheetPath = (path: string) => SHEET_PATH.test(path);

export function titlePath(item: Pick<Item, 'media' | 'tmdb'>): string {
  return `/${item.media}/${item.tmdb}`;
}

const depthOf = (state: unknown): number | null => {
  const depth = (state as Partial<SheetState> | null)?.depth;
  return typeof depth === 'number' ? depth : null;
};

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
      navigate(path, { state: { depth: depth + 1, item } });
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
