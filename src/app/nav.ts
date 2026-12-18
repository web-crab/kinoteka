import { useLocation } from 'wouter';
import { useHistoryState } from 'wouter/use-browser-location';
import type { Item } from '../shared/domain/types';

/** history.state of a sheet address: how many sheets lie above the catalog. */
export interface SheetState {
  depth: number;
  item?: Item;
  /** The tag menu is open: one more step of the same address, so «Назад» closes it. */
  menu?: true;
}

const SHEET_PATH = /^\/(?:(?:movie|tv|person)\/\d+|tags|settings)\/?$/;
const WINDOW_PATH = /^\/(?:movie|tv|person)\/\d+\/?$/;

export const isSheetPath = (path: string) => SHEET_PATH.test(path);

/** A film, a series or a person: they open in the window, not in a sheet. */
export const isWindowPath = (path: string) => WINDOW_PATH.test(path);

export function titlePath(item: Pick<Item, 'media' | 'tmdb'>): string {
  return `/${item.media}/${item.tmdb}`;
}

const depthOf = (state: unknown): number | null => {
  const depth = (state as Partial<SheetState> | null)?.depth;
  return typeof depth === 'number' ? depth : null;
};

const menuOf = (state: unknown): boolean =>
  (state as Partial<SheetState> | null)?.menu === true;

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
  if (depthOf(history.state) !== null) {
    // A reload with the tag menu open: the menu is gone, its step stays as a plain one.
    if (menuOf(history.state)) {
      const rest = { ...(history.state as SheetState) };
      delete rest.menu;
      history.replaceState(rest, '');
    }
    return;
  }
  // The catalog beneath shows the place the address names.
  history.replaceState({ depth: 0 }, '', `${root}/${search}`);
  history.pushState({ depth: 1 }, '', pathname + search + hash);
}

const wentBack = () =>
  new Promise<void>((resolve) =>
    addEventListener('popstate', () => resolve(), { once: true }),
  );

export function useSheetNav() {
  const [here, navigate] = useLocation();
  const state = useHistoryState<SheetState | null>();
  return {
    open(path: string, item?: Item, opts: { replace?: boolean } = {}) {
      // The address already shown (the open film among «Все части»): no step to undo.
      if (path === here && !opts.replace) return;
      // Read the live state: two quick taps must not get the same depth.
      const depth = depthOf(history.state) ?? 0;
      // The catalog's place goes along: it stays the same under the sheet.
      navigate(path + location.search, {
        state: { depth: depth + 1, item },
        replace: opts.replace,
      });
    },
    back() {
      history.back();
    },
    /** Back to the catalog; resolves once the browser got there. */
    close(): Promise<void> {
      const steps =
        (depthOf(history.state) ?? 0) + (menuOf(history.state) ? 1 : 0);
      if (steps > 0) {
        const done = wentBack();
        history.go(-steps);
        return done;
      }
      navigate('/' + location.search, { replace: true });
      return Promise.resolve();
    },
    /** The tag menu's own step: the same address, so «Назад» closes the menu alone. */
    pushMenu() {
      if (menuOf(history.state)) return;
      history.pushState({ ...history.state, menu: true }, '', location.href);
    },
    popMenu() {
      if (menuOf(history.state)) history.back();
    },
    depth: depthOf(state) ?? 0,
    item: state?.item,
    menu: menuOf(state),
  };
}
