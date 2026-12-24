import { DEFAULT_VIEW, withoutTags } from './filters';
import { isKindFilter, isStatus } from './labels';
import {
  isRefined,
  NO_REFINE,
  readRefine,
  REFINE_KEYS,
  refineFor,
  writeRefine,
  type Order,
  type Refine,
  type RefineSearch,
} from './refine';
import type { Kind, KindFilter, Status, View } from './types';

/**
 * The catalog in the address: the list or the search, the type, the tags and the query;
 * or the 250 best by IMDb's score, of a type or of all.
 */
export interface CatalogSearch extends RefineSearch {
  /** A list, or every list at once (`all`): the titles of a tag. */
  st?: Status | 'all';
  /** Absent for «Всё». */
  kind?: Kind;
  tag?: string[];
  /** «Без тегов»; never together with `tag`. */
  notag?: true;
  /** The search's query; its presence without a list is the search. */
  q?: string;
  /** The top of a type, or of all («Всё»); with it the rest says nothing. */
  top?: KindFilter;
}

/**
 * Where the catalog is. On the search and in the top `view.st` is the last list, which
 * nothing shows. The type (`view.kd`) is one for the lists, the search and the top: a top's
 * type is the catalog's, and stays when the top is left.
 */
export interface CatalogPlace {
  view: View;
  searching: boolean;
  /** The search's query; '' on its first page and on a list. */
  q: string;
  /** The 250 best of a type or of all by IMDb's score; absent elsewhere. */
  top?: KindFilter;
  /**
   * What narrows a list beyond its type and tags; absent: nothing. Lists only, and only
   * the filters the list's type has (`refineFor`): every type at once has none.
   */
  refine?: Refine;
  /** The order of a list; absent: the last changed first. Lists only. */
  order?: Order;
  /** The home page, the shelves: the bare address. `view` is the last list, which it does not show. */
  home?: true;
}

export const refineOf = (p: CatalogPlace): Refine => p.refine ?? NO_REFINE;
export const orderOf = (p: CatalogPlace): Order => p.order ?? 'recent';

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
    ...(isRefined(kept) && { refine: kept }),
    ...(order !== 'recent' && { order }),
  };
}

/** The catalog's part of a parsed address: what it knows, nothing else. */
export function readCatalogSearch(raw: Record<string, unknown>): CatalogSearch {
  const s: CatalogSearch = {};
  if (isStatus(raw.st) || raw.st === 'all') s.st = raw.st;
  if (isKindFilter(raw.kind) && raw.kind !== 'all') s.kind = raw.kind;
  const tags = Array.isArray(raw.tag)
    ? [...new Set(raw.tag.filter((t): t is string => typeof t === 'string'))]
    : [];
  if (tags.length) s.tag = tags;
  else if (raw.notag === true) s.notag = true;
  // A query of digits or `true` comes parsed: it is still text.
  if (raw.q !== undefined && raw.q !== null && typeof raw.q !== 'object') {
    s.q = String(raw.q as string | number | boolean);
  }
  if (isKindFilter(raw.top)) s.top = raw.top;
  // The filters are a type's own: an address keeps those its type has.
  const { refine, order } = readRefine(raw);
  return { ...s, ...writeRefine(refineFor(refine, s.kind ?? 'all'), order) };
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
  const tg = s.tag ?? [];
  const nt = s.notag === true && !tg.length;
  if (s.st === undefined && s.q !== undefined) {
    return {
      view: { st: last.st, kd: s.kind ?? 'all', tg, nt },
      searching: true,
      q: s.q,
    };
  }
  const { refine, order } = readRefine({ ...s });
  const list = (view: View) =>
    withRefine({ view, searching: false, q: '' }, refine, order);
  if (s.st === undefined && s.kind === undefined && !tg.length) {
    return { view: last, searching: false, q: '', home: true };
  }
  const kd = s.kind ?? 'all';
  // A tag is a list of its own, one at a time, whatever list the address names with it.
  const [tag] = tg;
  if (tag !== undefined) return list(tagView(last.st, kd, tag));
  if (s.st === 'all') {
    return list({ st: last.st, kd, tg: [], nt: false, all: true });
  }
  return list({ st: s.st ?? DEFAULT_VIEW.st, kd, tg: [], nt: false });
}

/** The address of a place, written out in full. */
export function toSearch(p: CatalogPlace): CatalogSearch {
  if (p.top) return { top: p.top };
  if (p.home) return {};
  const s: CatalogSearch = {};
  if (!p.searching) s.st = p.view.all ? 'all' : p.view.st;
  if (p.view.kd !== 'all') s.kind = p.view.kd;
  if (p.view.tg.length) s.tag = p.view.tg;
  else if (p.view.nt) s.notag = true;
  // An empty query is the search's first page.
  if (p.searching) s.q = p.q;
  // A link to another type is this place with that type: it takes the filters the type has.
  else
    Object.assign(
      s,
      writeRefine(refineFor(refineOf(p), p.view.kd), orderOf(p)),
    );
  return s;
}

/** An address with the catalog's part replaced; a window's own part (a person's order) stays. */
export function withCatalog(
  prev: Record<string, unknown>,
  next: CatalogSearch,
): Record<string, unknown> {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- the catalog's part goes
  const { st, kind, tag, notag, q, top, ...own } = prev;
  for (const key of REFINE_KEYS) delete own[key];
  return { ...own, ...next };
}

export function sameView(a: View, b: View): boolean {
  return (
    a.st === b.st &&
    a.kd === b.kd &&
    a.nt === b.nt &&
    Boolean(a.all) === Boolean(b.all) &&
    a.tg.length === b.tg.length &&
    a.tg.every((t, i) => t === b.tg[i])
  );
}

/** The list on screen; none on the home page, on the search and in the top. */
export function listOf(p: CatalogPlace): Status | null {
  return p.searching || p.top || p.home || p.view.all ? null : p.view.st;
}

/** A tag's list: its titles of every list. `st` is the last list, which it does not show. */
const tagView = (st: Status, kd: KindFilter, tag: string): View => ({
  st,
  kd,
  tg: [tag],
  nt: false,
  all: true,
});

/** The filters and the order of a list go with it to another one; elsewhere there are none. */
const onList = (p: CatalogPlace, view: View): CatalogPlace =>
  p.searching || p.top || p.home
    ? { view, searching: false, q: '' }
    : withRefine({ view, searching: false, q: '' }, refineOf(p), orderOf(p));

/** A list: one at a time. The type, the filters and the order stay; a tag's list is left. */
export function pickList(p: CatalogPlace, st: Status): CatalogPlace {
  return onList(p, { st, kd: p.view.kd, tg: [], nt: false });
}

/**
 * A tag: a list like any other, of the titles that carry it, whatever their list. The
 * list left stays under it, as under the search.
 */
export function pickTag(p: CatalogPlace, tag: string): CatalogPlace {
  return onList(p, tagView(p.view.st, p.view.kd, tag));
}

/** The tag whose list is on screen; null on a list and anywhere else. */
export function tagOf(p: CatalogPlace): string | null {
  return p.searching || p.top || p.home ? null : (p.view.tg[0] ?? null);
}

/** The home page; the list under it stays, for the search and the tops. */
export function pickHome(p: CatalogPlace): CatalogPlace {
  return { view: p.view, searching: false, q: '', home: true };
}

/** The top of a type or of all, the catalog's type from then on; the list under it stays. */
export function pickTop(p: CatalogPlace, kind: KindFilter): CatalogPlace {
  return { view: { ...p.view, kd: kind }, searching: false, q: '', top: kind };
}

/**
 * The search for a query. The search's first page and its results are different places, as
 * a list and the search are: going between them drops the tag choice.
 */
export function searchFor(p: CatalogPlace, q: string): CatalogPlace {
  const crossing = !p.searching || (p.q.trim() === '') !== (q.trim() === '');
  return { view: crossing ? withoutTags(p.view) : p.view, searching: true, q };
}
