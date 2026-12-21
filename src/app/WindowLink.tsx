import { rootRouteId, useRouter, useSearch } from '@tanstack/react-router';
import {
  createContext,
  use,
  useRef,
  type MouseEvent,
  type ReactNode,
  type Ref,
} from 'react';
import { readCatalogSearch, type CatalogSearch } from '../shared/domain/place';
import type { Item } from '../shared/domain/types';
import { useOpen, windowPath, type WindowTo } from './overlay';

interface Scope {
  search: CatalogSearch;
  /** The search as the address writes it: `?st=liked`, or empty. */
  query: string;
}

const ScopeContext = createContext<Scope>({ search: {}, query: '' });

/**
 * The catalog's place for every link to a window, from one subscription to the address:
 * a window opened or closed over the same place changes nothing here.
 */
export function WindowLinkScope(props: { children: ReactNode }) {
  const router = useRouter();
  const search = useSearch({
    from: rootRouteId,
    select: readCatalogSearch,
    structuralSharing: true,
  });
  const scope: Scope = {
    search,
    query: router.options.stringifySearch(search),
  };
  return <ScopeContext value={scope}>{props.children}</ScopeContext>;
}

const ListContext = createContext<readonly string[] | undefined>(undefined);

/**
 * The titles of a list, by their whole ids in its order, for the links inside it: a window
 * opened from one of its cards has arrows to the neighbours.
 */
export function WindowList(props: {
  ids: readonly string[];
  children: ReactNode;
}) {
  return <ListContext value={props.ids}>{props.children}</ListContext>;
}

/** As the router's links wait: a pointer passing over a row of cards loads nothing. */
const PRELOAD_DELAY = 50;

const ownClick = (e: MouseEvent) =>
  !e.defaultPrevented &&
  e.button === 0 &&
  !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey);

/**
 * A link to a window: a real `<a href>` (a new tab, a copied address); the catalog's place
 * goes along, so the catalog beneath stays as it is; the window loads ahead on a hover, a
 * touch or a focus (the TV's remote). A card passes its record: the window has the title
 * at once. Not the router's `<Link>`: that one rebuilds its address on every change of the
 * address, a cost per card that the TV would pay on every window opened. Measured on 409
 * cards, the CPU slowed 6×: a window opened and closed costs 50 ms of script here, 95–105 ms
 * with `<Link>` (2026-12-19). `<Link>` also drops a hover's or a focus's preload when the
 * card renders again (a new `state` object) and steps on the window already open.
 */
export function WindowLink({
  ref,
  ...props
}: {
  to: WindowTo;
  item?: Item;
  ref?: Ref<HTMLAnchorElement>;
  className?: string;
  'aria-label'?: string;
  /** The window open now: no address and no click (not a link), marked as the current one. */
  current?: boolean;
  /** Opens in place of the window on screen, on its step of history: «Назад» skips it. */
  replace?: boolean;
  /** Called as the link opens its window, not on a click that opens a new tab. */
  onOpen?(): void;
  children: ReactNode;
}) {
  const router = useRouter();
  const { search, query } = use(ScopeContext);
  const list = use(ListContext);
  const open = useOpen();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const preload = () => {
    clearTimeout(timer.current);
    router.preloadRoute({ ...props.to, search }).catch(() => {});
  };
  const later = () => {
    clearTimeout(timer.current);
    timer.current = setTimeout(preload, PRELOAD_DELAY);
  };
  const cancel = () => clearTimeout(timer.current);
  return (
    <a
      ref={ref}
      href={
        props.current
          ? undefined
          : `${import.meta.env.BASE_URL}${windowPath(props.to).slice(1)}${query}`
      }
      aria-current={props.current ? 'page' : undefined}
      className={props.className}
      aria-label={props['aria-label']}
      onClick={(e) => {
        if (props.current || !ownClick(e)) return;
        e.preventDefault();
        cancel();
        props.onOpen?.();
        // A title opened in place of the window (a part of its collection) keeps no list.
        open(props.to, props.item, {
          replace: props.replace,
          list: props.replace ? undefined : list,
        });
      }}
      onMouseEnter={later}
      onMouseLeave={cancel}
      onFocus={later}
      onBlur={cancel}
      onTouchStart={preload}
    >
      {props.children}
    </a>
  );
}
