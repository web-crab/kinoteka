import { isKindFilter } from './labels';
import {
  NO_REFINE,
  ORDERS,
  refineFor,
  type FilterKey,
  type Order,
  type Refine,
  type RefineSearch,
} from './refine';
import type { Kind, KindFilter, Status } from './types';

/** Тип в адресе; у «Всё» его нет. */
export interface KindSearch {
  kind?: Kind;
}

/** Параметры списка и списка тега: тип, его фильтры и порядок, только выбранное. */
export interface ListSearch extends KindSearch, RefineSearch {}

/** Параметры поиска; запроса нет — его первая страница. */
export interface FindSearch extends KindSearch {
  q?: string;
  /** «Все N»: свои записи раскрыты. */
  all?: true;
}

/** Страница каталога, как её называет адрес. */
export type CatalogPage =
  | { at: 'home' }
  | { at: 'list'; status: Status; search: ListSearch }
  | { at: 'tag'; tag: string; search: ListSearch }
  | { at: 'search'; search: FindSearch }
  | { at: 'top'; search: KindSearch };

/** Разобранный адрес, любой страницы: чужие и незнакомые параметры отбрасываются. */
type Raw = Partial<Record<'kind' | 'q' | 'all' | 'by' | FilterKey, unknown>>;

export const kindOf = (s: KindSearch): KindFilter => s.kind ?? 'all';
export const orderOf = (s: ListSearch): Order => s.by ?? 'recent';
/** Фильтры списка: только те, что есть у его типа. */
export const refineOf = (s: ListSearch): Refine => refineFor(s, kindOf(s));

export const kindSearch = (kind: KindFilter): KindSearch =>
  kind === 'all' ? {} : { kind };

export const readKind = (raw: Raw): KindSearch =>
  isKindFilter(raw.kind) ? kindSearch(raw.kind) : {};

export function readList(raw: Raw): ListSearch {
  const kind = readKind(raw);
  const order = ORDERS.find(([o]) => o === raw.by)?.[0] ?? 'recent';
  return withRefine(kind, refineFor(raw, kindOf(kind)), order);
}

export function readFind(raw: Raw): FindSearch {
  const s: FindSearch = readKind(raw);
  // Запрос из цифр или `true` приходит разобранным: это всё равно текст.
  if (['string', 'number', 'boolean'].includes(typeof raw.q) && raw.q !== '') {
    s.q = String(raw.q);
  }
  if (raw.all === true) s.all = true;
  return s;
}

/** Список с другими фильтрами и порядком. */
export function withRefine(
  s: ListSearch,
  refine: Refine,
  order: Order = orderOf(s),
): ListSearch {
  return {
    ...readKind(s),
    ...(order !== 'recent' && { by: order }),
    ...refineFor(refine, kindOf(s)),
  };
}

/**
 * Список с другим типом: порядок тот же, а фильтров нет — они только у того типа, где их
 * выбрали. Открытый тип остаётся как есть.
 */
export const withKind = (s: ListSearch, kind: KindFilter): ListSearch =>
  kindOf(s) === kind ? s : withRefine(kindSearch(kind), NO_REFINE, orderOf(s));

/**
 * Между этими страницами прокрутка остаётся, где была: свои записи того же поиска раскрыли или
 * свернули. Всё остальное (другой список, тип, фильтр, порядок, запрос) начинается сверху.
 */
export const unfolds = (from: CatalogPage, to: CatalogPage): boolean =>
  from.at === 'search' &&
  to.at === 'search' &&
  from.search.q === to.search.q &&
  kindOf(from.search) === kindOf(to.search);
