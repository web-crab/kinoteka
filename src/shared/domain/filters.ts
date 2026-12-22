import { allTags } from './catalog';
import { isKindFilter, isStatus, KIND_FILTERS, STATUSES } from './labels';
import type { Catalog, Item, KindFilter, Status, View } from './types';

/** Lower case, ё → е: how the catalog is searched. */
export function normalize(s: string | undefined): string {
  return String(s ?? '')
    .toLowerCase()
    .replace(/ё/g, 'е');
}

export function kindMatches(item: Item, kd: KindFilter): boolean {
  return kd === 'all' || item.kind === kd;
}

/** Every title of each list: the type and the tags narrow what a list shows, not its count. */
export function countByStatus(items: readonly Item[]): Record<Status, number> {
  const counts = Object.fromEntries(STATUSES.map((s) => [s.key, 0])) as Record<
    Status,
    number
  >;
  for (const i of items) {
    if (i.status && i.status in counts) counts[i.status]++;
  }
  return counts;
}

/** In the list of the view, or in any list when it shows them all. */
const inList = (item: Item, view: View): boolean =>
  view.all ? Boolean(item.status) : item.status === view.st;

const sectionOf = (c: Catalog, view: View) =>
  c.items.filter((i) => inList(i, view) && kindMatches(i, view.kd));

/** The selected tags (all of them), or «Без тегов». */
export function tagsMatch(item: Item, view: View): boolean {
  if (view.nt) return !item.tags?.length;
  return view.tg.every((t) => item.tags?.includes(t));
}

/**
 * The titles of the place, any kind: the own ones (the matches of a query, none on the empty
 * search page, else the current list), then `extra` without them: a title saved from TMDB's
 * stays among those until the next query, and counts once, as the catalog's record.
 */
function placeOf(
  c: Catalog,
  view: View,
  q: string,
  extra: readonly Item[],
  searching: boolean,
): Item[] {
  let own: Item[] = [];
  if (q.trim()) own = searchCatalog(c.items, q, 'all');
  else if (!searching) own = c.items.filter((i) => inList(i, view));
  const ids = new Set(own.map((i) => i.id));
  return [...own, ...extra.filter((i) => !ids.has(i.id))];
}

/**
 * How many titles of each type the place holds; the tag choice does not change them.
 * `extra` are the TMDB titles of a search, or the recent titles of the empty search page.
 */
export function kindCounts(
  c: Catalog,
  view: View,
  q = '',
  extra: readonly Item[] = [],
  searching = false,
): Record<KindFilter, number> {
  const place = placeOf(c, view, q, extra, searching);
  return Object.fromEntries(
    KIND_FILTERS.map(([kd]) => [
      kd,
      place.filter((i) => kindMatches(i, kd)).length,
    ]),
  ) as Record<KindFilter, number>;
}

/** Titles without tags in the place and type, TMDB titles of a search included. */
export function untaggedCount(
  c: Catalog,
  view: View,
  q = '',
  extra: readonly Item[] = [],
  searching = false,
): number {
  return placeOf(c, view, q, extra, searching).filter(
    (i) => kindMatches(i, view.kd) && !i.tags?.length,
  ).length;
}

/** Whether tags, or «Без тегов», narrow the view. */
export const isTagged = (v: View): boolean => v.tg.length > 0 || v.nt;

/** Clears the tag choice, and with it the tag's own list: the view is its last list again. */
export const withoutTags = (v: View): View =>
  isTagged(v) ? { st: v.st, kd: v.kd, tg: [], nt: false } : v;

export interface TagFacet {
  tag: string;
  count: number;
  selected: boolean;
}

/** Tags present in the place × kind with counts; selected tags stay at zero. */
export function tagFacets(
  c: Catalog,
  view: View,
  q = '',
  extra: readonly Item[] = [],
  searching = false,
): TagFacet[] {
  const section = placeOf(c, view, q, extra, searching).filter((i) =>
    kindMatches(i, view.kd),
  );
  return allTags(c)
    .map((tag) => ({
      tag,
      count: section.filter((i) => i.tags?.includes(tag)).length,
      selected: view.tg.includes(tag),
    }))
    .filter((f) => f.count > 0 || f.selected);
}

/**
 * Tags as lists of their own: every tag in use with how many titles of the whole catalog
 * carry it, and how many carry none. Like a list's count, neither the list on screen nor
 * the type changes them.
 */
export function tagLists(
  c: Catalog,
  view: View,
): { tags: TagFacet[]; untagged: number } {
  const counts = new Map<string, number>();
  let untagged = 0;
  for (const i of c.items) {
    if (!i.status) continue;
    if (!i.tags?.length) untagged++;
    for (const t of i.tags ?? []) counts.set(t, (counts.get(t) ?? 0) + 1);
  }
  return {
    tags: allTags(c)
      .map((tag) => ({
        tag,
        count: counts.get(tag) ?? 0,
        selected: view.tg.includes(tag),
      }))
      .filter((f) => f.count > 0 || f.selected),
    untagged,
  };
}

export const DEFAULT_VIEW: View = { st: 'later', kd: 'all', tg: [], nt: false };

export function normalizeView(raw: unknown): View {
  const obj =
    typeof raw === 'object' && raw !== null
      ? (raw as Record<string, unknown>)
      : {};
  const tg = Array.isArray(obj.tg)
    ? [...new Set(obj.tg.filter((t): t is string => typeof t === 'string'))]
    : [];
  return {
    st: isStatus(obj.st) ? obj.st : DEFAULT_VIEW.st,
    kd: isKindFilter(obj.kd) ? obj.kd : DEFAULT_VIEW.kd,
    tg,
    nt: obj.nt === true && tg.length === 0,
    ...(obj.all === true && { all: true }),
  };
}

/** Removes deleted tags from the selection; returns the same view when nothing changes. */
export function pruneView(view: View, c: Catalog): View {
  const all = allTags(c);
  const tg = view.tg.filter((t) => all.includes(t));
  return tg.length === view.tg.length ? view : { ...view, tg };
}

export function renameInView(view: View, from: string, to: string): View {
  return {
    ...view,
    tg: [...new Set(view.tg.map((t) => (t === from ? to : t)))],
  };
}

/** The list of the view, or every list, of its type and under its tags; newest first. */
export function visibleItems(c: Catalog, view: View): Item[] {
  return sectionOf(c, view)
    .filter((i) => tagsMatch(i, view))
    .sort((a, b) => (b.updated ?? '').localeCompare(a.updated ?? ''));
}

/** Own titles matching the query in the title, the original title or a tag. */
export function searchCatalog(
  items: readonly Item[],
  query: string,
  kd: KindFilter,
): Item[] {
  const q = normalize(query.trim());
  if (!q) return [];
  return items.filter(
    (i) =>
      kindMatches(i, kd) &&
      (normalize(i.title).includes(q) ||
        normalize(i.orig).includes(q) ||
        (i.tags ?? []).some((t) => normalize(t).includes(q))),
  );
}
