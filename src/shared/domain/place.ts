import { DEFAULT_VIEW, withoutTags } from './filters';
import { isKindFilter, isStatus } from './labels';
import type { Kind, Status, View } from './types';

/** The catalog in the address: the list or the search, the type, the tags and the query. */
export interface CatalogSearch {
  st?: Status;
  /** Absent for «Всё». */
  kind?: Kind;
  tag?: string[];
  /** «Без тегов»; never together with `tag`. */
  notag?: true;
  /** The search's query; with a list, the query waiting in the field. */
  q?: string;
}

/** Where the catalog is. On the search `view.st` is the last list, which nothing shows. */
export interface CatalogPlace {
  view: View;
  searching: boolean;
  /** The search's query, or the one waiting under a list; '' for none. */
  q: string;
}

/** The catalog's part of a parsed address: what it knows, nothing else. */
export function readCatalogSearch(raw: Record<string, unknown>): CatalogSearch {
  const s: CatalogSearch = {};
  if (isStatus(raw.st)) s.st = raw.st;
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
  return s;
}

/** The place an address shows; a bare address shows the last list. */
export function toPlace(s: CatalogSearch, last: View): CatalogPlace {
  const tg = s.tag ?? [];
  const nt = s.notag === true && !tg.length;
  if (s.st === undefined && s.q !== undefined) {
    return {
      view: { st: last.st, kd: s.kind ?? 'all', tg, nt },
      searching: true,
      q: s.q,
    };
  }
  if (s.st === undefined && s.kind === undefined && !tg.length && !nt) {
    return { view: last, searching: false, q: '' };
  }
  return {
    view: { st: s.st ?? DEFAULT_VIEW.st, kd: s.kind ?? 'all', tg, nt },
    searching: false,
    q: s.q ?? '',
  };
}

/** The address of a place, written out in full. */
export function toSearch(p: CatalogPlace): CatalogSearch {
  const s: CatalogSearch = {};
  if (!p.searching) s.st = p.view.st;
  if (p.view.kd !== 'all') s.kind = p.view.kd;
  if (p.view.tg.length) s.tag = p.view.tg;
  else if (p.view.nt) s.notag = true;
  // A list drops an empty waiting query; on the search it is the search's first page.
  if (p.searching || p.q) s.q = p.q;
  return s;
}

export function sameView(a: View, b: View): boolean {
  return (
    a.st === b.st &&
    a.kd === b.kd &&
    a.nt === b.nt &&
    a.tg.length === b.tg.length &&
    a.tg.every((t, i) => t === b.tg[i])
  );
}

/** Another list starts without the tag choice; the type and the waiting query stay. */
export function pickList(p: CatalogPlace, st: Status): CatalogPlace {
  if (!p.searching && p.view.st === st) return p;
  return { view: withoutTags({ ...p.view, st }), searching: false, q: p.q };
}

/** The search, with the query that waited in the field; the list's tags stay with the list. */
export function enterSearch(p: CatalogPlace): CatalogPlace {
  if (p.searching) return p;
  return { view: withoutTags(p.view), searching: true, q: p.q };
}

/**
 * A new query in the field. Typing (`enter`) opens the search; on the search a query keeps
 * it. The search's first page and its results are different places, as a list and the
 * search are: going between them drops the tag choice. A list keeps its query waiting.
 */
export function withQuery(
  p: CatalogPlace,
  q: string,
  enter: boolean,
): CatalogPlace {
  if (!p.searching && !enter) return { ...p, q };
  const crossing =
    !p.searching || (p.q.trim() === '') !== (q.trim() === '');
  return {
    view: crossing ? withoutTags(p.view) : p.view,
    searching: true,
    q,
  };
}
