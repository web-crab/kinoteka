import { allTags } from './catalog';
import { isKindFilter, isStatus, KIND_FILTERS, STATUSES } from './labels';
import { capital } from './titleMeta';
import type { Catalog, Item, KindFilter, Status, View } from './types';

/** Строчные буквы, ё → е: так ищут в каталоге. */
export function normalize(s: string | undefined): string {
  return String(s ?? '')
    .toLowerCase()
    .replace(/ё/g, 'е');
}

export function kindMatches(item: Item, kd: KindFilter): boolean {
  return kd === 'all' || item.kind === kd;
}

/** Все записи каждого списка: тип сужает то, что список показывает, а не его счётчик. */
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
 * Сколько записей каждого типа в поиске: найденные в каталоге, затем `extra` без них
 * (найденное TMDB или недавние с первой страницы поиска). Добавленная оттуда запись стоит
 * среди них до следующего запроса и считается один раз, как запись каталога.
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

/** Сколько записей с каждым тегом. */
export function tagCounts(items: readonly Item[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const i of items) {
    for (const t of i.tags ?? []) counts.set(t, (counts.get(t) ?? 0) + 1);
  }
  return counts;
}

/**
 * Теги как списки: каждый, пустой тоже, и сколько записей всего каталога с ним. Ни место,
 * ни тип счётчик не меняют.
 */
export function tagLists(c: Catalog): { tag: string; count: number }[] {
  const counts = tagCounts(c.items.filter((i) => i.status));
  return allTags(c).map((tag) => ({ tag, count: counts.get(tag) ?? 0 }));
}

/** Тег на экране: с заглавной буквы. Каталог хранит его, как ввели. */
export const tagLabel = capital;

export const DEFAULT_VIEW: View = { st: 'later', kd: 'all' };

/** Сохранённый вид; то, что он хранил раньше (теги, сужавшие список), отбрасывается. */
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
 * Когда запись попала в свой список: по этой дате идут и списки, и полки главной. У старых
 * записей даты изменения нет — тогда дата добавления.
 */
export const listedAt = (i: Item): string => i.updated ?? i.added ?? '';

/**
 * Записи списка и типа, сначала изменённые последними. С тегом — все записи с ним, какой
 * бы у них ни был статус.
 */
export function visibleItems(c: Catalog, view: View, tag?: string): Item[] {
  return c.items
    .filter((i) =>
      tag === undefined
        ? i.status === view.st
        : i.status !== undefined && i.tags?.includes(tag),
    )
    .filter((i) => kindMatches(i, view.kd))
    .sort((a, b) => listedAt(b).localeCompare(listedAt(a)));
}

/** Свои записи, у которых запрос есть в названии, в оригинальном названии или в теге. */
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
