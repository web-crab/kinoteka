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

const sectionOf = (c: Catalog, view: View) =>
  c.items.filter((i) => i.status === view.st && kindMatches(i, view.kd));

/** The selected tags (all of them), or «Без тегов». */
export function tagsMatch(item: Item, view: View): boolean {
  if (view.nt) return !item.tags?.length;
  return view.tg.every((t) => item.tags?.includes(t));
}

/**
 * The own titles of the place, any kind: the matches of a query, none on the empty search
 * page (its recent titles come as `extra`), else the current list.
 */
function placeOf(
  c: Catalog,
  view: View,
  q: string,
  searching: boolean,
): Item[] {
  if (q.trim()) return searchCatalog(c.items, q, 'all');
  return searching ? [] : c.items.filter((i) => i.status === view.st);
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
  const place = [...placeOf(c, view, q, searching), ...extra];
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
  return [...placeOf(c, view, q, searching), ...extra].filter(
    (i) => kindMatches(i, view.kd) && !i.tags?.length,
  ).length;
}

/** Clears the tag choice: a new place (another list, the search) starts without it. */
export const withoutTags = (v: View): View =>
  v.tg.length || v.nt ? { ...v, tg: [], nt: false } : v;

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
  const section = [...placeOf(c, view, q, searching), ...extra].filter((i) =>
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

/** The current section narrowed by the tag choice, newest first. */
export function visibleItems(c: Catalog, view: View): Item[] {
  return sectionOf(c, view)
    .filter((i) => tagsMatch(i, view))
    .sort((a, b) => (b.updated ?? '').localeCompare(a.updated ?? ''));
}

export type EmptyKind = 'tags' | 'section' | 'catalog';

/** Which empty message to show when visibleItems() is empty. */
export function emptyState(c: Catalog, view: View): EmptyKind {
  if ((view.tg.length || view.nt) && sectionOf(c, view).length) return 'tags';
  return c.items.length ? 'section' : 'catalog';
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
