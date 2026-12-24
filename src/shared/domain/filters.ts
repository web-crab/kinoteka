import { allTags } from './catalog';
import { isKindFilter, isStatus, KIND_FILTERS, STATUSES } from './labels';
import { capital } from './titleMeta';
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

/** Every title of each list: the type narrows what a list shows, not its count. */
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

/**
 * How many titles of each type the search holds: the catalog's matches of the query, then
 * `extra` without them (TMDB's titles of the query, or the recent titles of the search's
 * first page): a title saved from TMDB's stays among those until the next query, and counts
 * once, as the catalog's record.
 */
export function kindCounts(
  c: Catalog,
  q: string,
  extra: readonly Item[],
): Record<KindFilter, number> {
  const own = searchCatalog(c.items, q, 'all');
  const ids = new Set(own.map((i) => i.id));
  const place = [...own, ...extra.filter((i) => !ids.has(i.id))];
  return Object.fromEntries(
    KIND_FILTERS.map(([kd]) => [
      kd,
      place.filter((i) => kindMatches(i, kd)).length,
    ]),
  ) as Record<KindFilter, number>;
}

/** How many of the titles carry each tag. */
export function tagCounts(items: readonly Item[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const i of items) {
    for (const t of i.tags ?? []) counts.set(t, (counts.get(t) ?? 0) + 1);
  }
  return counts;
}

/**
 * Tags as lists of their own: every tag in use with how many titles of the whole catalog
 * carry it. Like a list's count, neither the place nor the type changes it.
 */
export function tagLists(c: Catalog): { tag: string; count: number }[] {
  const counts = tagCounts(c.items.filter((i) => i.status));
  return allTags(c)
    .map((tag) => ({ tag, count: counts.get(tag) ?? 0 }))
    .filter((f) => f.count > 0);
}

/** A tag as it is shown: with a capital letter. The catalog keeps it as it was typed. */
export const tagLabel = capital;

export const DEFAULT_VIEW: View = { st: 'later', kd: 'all' };

/** A stored view; what one kept before (the tags that narrowed a list) is left out. */
export function normalizeView(raw: unknown): View {
  const obj =
    typeof raw === 'object' && raw !== null
      ? (raw as Record<string, unknown>)
      : {};
  return {
    st: isStatus(obj.st) ? obj.st : DEFAULT_VIEW.st,
    kd: isKindFilter(obj.kd) ? obj.kd : DEFAULT_VIEW.kd,
  };
}

/**
 * The titles of the view's list and type, the last changed first. With a tag: the titles
 * that carry it, whatever their list.
 */
export function visibleItems(c: Catalog, view: View, tag?: string): Item[] {
  return c.items
    .filter((i) =>
      tag === undefined
        ? i.status === view.st
        : i.status !== undefined && i.tags?.includes(tag),
    )
    .filter((i) => kindMatches(i, view.kd))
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
