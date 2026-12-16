import { allTags } from './catalog';
import { isKindFilter, isStatus, STATUSES } from './labels';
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

export function countByStatus(
  items: readonly Item[],
  kd: KindFilter,
): Record<Status, number> {
  const counts = Object.fromEntries(STATUSES.map((s) => [s.key, 0])) as Record<
    Status,
    number
  >;
  for (const i of items) {
    if (i.status && i.status in counts && kindMatches(i, kd))
      counts[i.status]++;
  }
  return counts;
}

const sectionOf = (c: Catalog, view: View) =>
  c.items.filter((i) => i.status === view.st && kindMatches(i, view.kd));

export interface TagFacet {
  tag: string;
  count: number;
  selected: boolean;
}

/** Tags present in the current section (status × kind) with counts; selected tags stay at zero. */
export function tagFacets(c: Catalog, view: View): TagFacet[] {
  const section = sectionOf(c, view);
  return allTags(c)
    .map((tag) => ({
      tag,
      count: section.filter((i) => i.tags?.includes(tag)).length,
      selected: view.tg.includes(tag),
    }))
    .filter((f) => f.count > 0 || f.selected);
}

export const DEFAULT_VIEW: View = { st: 'later', kd: 'all', tg: [] };

export function normalizeView(raw: unknown): View {
  const obj =
    typeof raw === 'object' && raw !== null
      ? (raw as Record<string, unknown>)
      : {};
  return {
    st: isStatus(obj.st) ? obj.st : DEFAULT_VIEW.st,
    kd: isKindFilter(obj.kd) ? obj.kd : DEFAULT_VIEW.kd,
    tg: Array.isArray(obj.tg)
      ? [...new Set(obj.tg.filter((t): t is string => typeof t === 'string'))]
      : [],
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

/** The current section narrowed by all selected tags, newest first. */
export function visibleItems(c: Catalog, view: View): Item[] {
  return sectionOf(c, view)
    .filter((i) => view.tg.every((t) => i.tags?.includes(t)))
    .sort((a, b) => (b.updated ?? '').localeCompare(a.updated ?? ''));
}

export type EmptyKind = 'tags' | 'section' | 'catalog';

/** Which empty message to show when visibleItems() is empty. */
export function emptyState(c: Catalog, view: View): EmptyKind {
  if (view.tg.length && sectionOf(c, view).length) return 'tags';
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
