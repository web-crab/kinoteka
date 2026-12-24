import { DEFAULT_VIEW } from './filters';
import { isKindFilter, isStatus } from './labels';
import {
  isRefined,
  NO_REFINE,
  ORDERS,
  REFINE_KEYS,
  refineFor,
  type Order,
  type Refine,
  type RefineSearch,
} from './refine';
import type { Kind, KindFilter, Status, View } from './types';

/**
 * The catalog in the address: a list, a tag's list or the search, the type and the query;
 * or the 250 best by IMDb's score, of a type or of all.
 */
export interface CatalogSearch extends RefineSearch {
  st?: Status;
  /** Absent for «Всё». */
  kind?: Kind;
  /** A tag's list: one tag, written as a list of one, as the tags that narrowed a list were. */
  tag?: string[];
  /** The search's query; its presence without a list is the search. */
  q?: string;
  /** The top of a type, or of all («Всё»); with it the rest says nothing. */
  top?: KindFilter;
}

/**
 * Where the catalog is. On the search, in the top, on the home page and in a tag's list
 * `view.st` is the last list, which they do not show. The type (`view.kd`) is one for the
 * lists, the search and the top: a top's type is the catalog's, and stays when the top is
 * left.
 */
export interface CatalogPlace {
  view: View;
  searching: boolean;
  /** The search's query; '' on its first page and on a list. */
  q: string;
  /** The 250 best of a type or of all by IMDb's score; absent elsewhere. */
  top?: KindFilter;
  /** A tag's list: the titles that carry the tag, whatever their list; one tag at a time. */
  tag?: string;
  /**
   * What narrows a list beyond its type; absent: nothing. Lists only, and only the filters
   * the list's type has (`refineFor`).
   */
  refine?: Refine;
  /** The order of a list; absent: the last changed first. Lists only. */
  order?: Order;
  /** The home page, the shelves: the bare address. `view` is the last list, which it does not show. */
  home?: true;
}

export const refineOf = (p: CatalogPlace): Refine => p.refine ?? NO_REFINE;
export const orderOf = (p: CatalogPlace): Order => p.order ?? 'recent';

/** A choice and an order as an address spells them: only what is chosen. */
const writeRefine = (refine: Refine, order: Order): RefineSearch => ({
  ...(order !== 'recent' && { by: order }),
  ...refine,
});

/**
 * A place with other filters and order: absent when nothing is chosen. Of the filters, only
 * those the place's type has stay.
 */
export function withRefine(
  p: CatalogPlace,
  refine: Refine,
  order: Order = orderOf(p),
): CatalogPlace {
  const kept = refineFor(refine, p.view.kd);
  return {
    view: p.view,
    searching: p.searching,
    q: p.q,
    ...(p.top && { top: p.top }),
    ...(p.tag !== undefined && { tag: p.tag }),
    ...(isRefined(kept) && { refine: kept }),
    ...(order !== 'recent' && { order }),
  };
}

/** The catalog's part of a parsed address: what it knows, nothing else. */
export function readCatalogSearch(raw: Record<string, unknown>): CatalogSearch {
  const s: CatalogSearch = {};
  if (isStatus(raw.st)) s.st = raw.st;
  if (isKindFilter(raw.kind) && raw.kind !== 'all') s.kind = raw.kind;
  const tag = Array.isArray(raw.tag)
    ? raw.tag.find((t): t is string => typeof t === 'string')
    : undefined;
  if (tag !== undefined) s.tag = [tag];
  // A query of digits or `true` comes parsed: it is still text.
  if (raw.q !== undefined && raw.q !== null && typeof raw.q !== 'object') {
    s.q = String(raw.q as string | number | boolean);
  }
  if (isKindFilter(raw.top)) s.top = raw.top;
  const order = ORDERS.find(([o]) => o === raw.by)?.[0] ?? 'recent';
  // The filters are a type's own: an address keeps those its type has.
  return { ...s, ...writeRefine(refineFor(raw, s.kind ?? 'all'), order) };
}

/** The place an address shows; a bare address shows the home page. */
export function toPlace(s: CatalogSearch, last: View): CatalogPlace {
  if (s.top) {
    return {
      view: { ...last, kd: s.top },
      searching: false,
      q: '',
      top: s.top,
    };
  }
  const kd = s.kind ?? 'all';
  if (s.st === undefined && s.q !== undefined) {
    return { view: { st: last.st, kd }, searching: true, q: s.q };
  }
  const [tag] = s.tag ?? [];
  if (s.st === undefined && s.kind === undefined && tag === undefined) {
    return { view: last, searching: false, q: '', home: true };
  }
  // A tag is a list of its own, whatever list the address names with it: the last one
  // stays under it.
  const place: CatalogPlace =
    tag === undefined
      ? { view: { st: s.st ?? DEFAULT_VIEW.st, kd }, searching: false, q: '' }
      : { view: { st: last.st, kd }, searching: false, q: '', tag };
  return withRefine(place, s, s.by ?? 'recent');
}

/** The address of a place, written out in full. */
export function toSearch(p: CatalogPlace): CatalogSearch {
  if (p.top) return { top: p.top };
  if (p.home) return {};
  const s: CatalogSearch = {};
  if (p.tag !== undefined) s.tag = [p.tag];
  else if (!p.searching) s.st = p.view.st;
  if (p.view.kd !== 'all') s.kind = p.view.kd;
  // An empty query is the search's first page.
  if (p.searching) s.q = p.q;
  else Object.assign(s, writeRefine(refineOf(p), orderOf(p)));
  return s;
}

/** An address with the catalog's part replaced; a window's own part (a person's order) stays. */
export function withCatalog(
  prev: Record<string, unknown>,
  next: CatalogSearch,
): Record<string, unknown> {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- the catalog's part goes
  const { st, kind, tag, q, top, ...own } = prev;
  for (const key of REFINE_KEYS) delete own[key];
  return { ...own, ...next };
}

export const sameView = (a: View, b: View): boolean =>
  a.st === b.st && a.kd === b.kd;

/** A list or a tag's list: what has a grid under a head of its own. */
const isList = (p: CatalogPlace): boolean => !(p.searching || p.top || p.home);

/** The list on screen; none on the home page, on the search, in the top and in a tag's list. */
export function listOf(p: CatalogPlace): Status | null {
  return isList(p) && p.tag === undefined ? p.view.st : null;
}

/** The tag whose list is on screen; null on a list and anywhere else. */
export const tagOf = (p: CatalogPlace): string | null => p.tag ?? null;

/** The filters and the order of a list go with it to another one; elsewhere there are none. */
const onList = (p: CatalogPlace, list: CatalogPlace): CatalogPlace =>
  isList(p) ? withRefine(list, refineOf(p), orderOf(p)) : list;

/** A list: one at a time. The type, the filters and the order stay; a tag's list is left. */
export function pickList(p: CatalogPlace, st: Status): CatalogPlace {
  return onList(p, {
    view: { st, kd: p.view.kd },
    searching: false,
    q: '',
  });
}

/**
 * A tag: a list like any other, of the titles that carry it, whatever their list. The
 * list left stays under it, as under the search.
 */
export function pickTag(p: CatalogPlace, tag: string): CatalogPlace {
  return onList(p, { view: p.view, searching: false, q: '', tag });
}

/**
 * The same place of another type: a top of that type, the search of it, or the list with
 * the filters that type has.
 */
export function pickKind(p: CatalogPlace, kd: KindFilter): CatalogPlace {
  return p.top
    ? pickTop(p, kd)
    : withRefine({ ...p, view: { ...p.view, kd } }, refineOf(p));
}

/** The home page; the list under it stays, for the search and the tops. */
export function pickHome(p: CatalogPlace): CatalogPlace {
  return { view: p.view, searching: false, q: '', home: true };
}

/** The top of a type or of all, the catalog's type from then on; the list under it stays. */
export function pickTop(p: CatalogPlace, kind: KindFilter): CatalogPlace {
  return { view: { ...p.view, kd: kind }, searching: false, q: '', top: kind };
}

/** The search for a query, of the place's type; the list under it stays. */
export function searchFor(p: CatalogPlace, q: string): CatalogPlace {
  return { view: p.view, searching: true, q };
}
