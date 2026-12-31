import { allTags } from './catalog';
import { STATUSES } from './labels';
import { splitYear } from './query';
import { capital } from './titleMeta';
import type { Catalog, Item, KindFilter, Status } from './types';

/** Одни слова строчными буквами через пробел, ё → е, без знаков: так ищут в каталоге. */
export function normalize(s: string | undefined): string {
  return String(s ?? '')
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/['’]/g, '')
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ')
    .trim();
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
 * Теги как списки: каждый, пустой тоже, и сколько записей всего каталога с ним. Ни место,
 * ни тип счётчик не меняют.
 */
export function tagLists(c: Catalog): { tag: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const i of c.items) {
    for (const t of i.tags ?? []) counts.set(t, (counts.get(t) ?? 0) + 1);
  }
  return allTags(c).map((tag) => ({ tag, count: counts.get(tag) ?? 0 }));
}

/** Тег на экране: с заглавной буквы. Каталог хранит его, как ввели. */
export const tagLabel = capital;

/**
 * Когда запись попала в свой список: по этой дате идут и списки, и полки главной. У старых
 * записей даты изменения нет — тогда дата добавления.
 */
export const listedAt = (i: Item): string => i.updated ?? i.added ?? '';

/**
 * Записи списка всех типов, сначала изменённые последними: по статусу или по тегу — тогда
 * все с ним, в каком бы списке они ни лежали и лежат ли в нём вообще.
 */
export function visibleItems(
  c: Catalog,
  list: { status: Status | null; tag?: string | null },
): Item[] {
  const { status, tag = null } = list;
  return c.items
    .filter((i) => (tag === null ? i.status === status : i.tags?.includes(tag)))
    .sort((a, b) => listedAt(b).localeCompare(listedAt(a)));
}

/** Запрос в названии: 0 — это оно и есть, 1 — начало, 2 — начало слова, 3 — внутри; 5 — нет. */
function inTitle(title: string, q: string): number {
  if (title === q) return 0;
  if (title.startsWith(q)) return 1;
  if (title.includes(` ${q}`)) return 2;
  return title.includes(q) ? 3 : 5;
}

/**
 * Записи с запросом в названии, самые близкие первыми; за ними (4) — с ним в теге и те, где каждое
 * его слово начинает какое-нибудь слово названий или тегов: «матрица рев» — «Матрица: Революция».
 */
function closest(items: readonly Item[], query: string): Item[] {
  const q = normalize(query);
  if (!q) return [];
  const words = q.split(' ').map((w) => ` ${w}`);
  return items
    .map((item) => {
      const title = normalize(item.title);
      const orig = normalize(item.orig);
      const tags = (item.tags ?? []).map(normalize);
      const all = ['', title, orig, ...tags].join(' ');
      const loose =
        tags.some((t) => t.includes(q)) || words.every((w) => all.includes(w));
      return {
        item,
        rank: Math.min(inTitle(title, q), inTitle(orig, q), loose ? 4 : 5),
      };
    })
    .filter((x) => x.rank < 5)
    .sort((a, b) => a.rank - b.rank)
    .map((x) => x.item);
}

/**
 * Свои записи, у которых запрос есть в названии, в оригинальном названии или в теге. Первыми
 * самые близкие: всё название, его начало, начало слова, середина слова, тег или слова запроса
 * порознь; среди равных — порядок каталога. Год в конце запроса («дюна 1984») — как в TMDB:
 * сначала записи того года, потом найденное по всему запросу, год бывает частью названия.
 */
export function searchCatalog(
  items: readonly Item[],
  query: string,
  kd: KindFilter,
): Item[] {
  const ofKind = items.filter((i) => kindMatches(i, kd));
  const whole = closest(ofKind, query);
  const split = splitYear(query);
  if (!split) return whole;
  const ofYear = ofKind.filter((i) => i.year === String(split.year));
  return [...new Set([...closest(ofYear, split.text), ...whole])];
}
