import { isKindFilter } from './labels';
import {
  NO_REFINE,
  ORDERS,
  refineAny,
  refineFor,
  type FilterKey,
  type Order,
  type Refine,
  type RefineSearch,
} from './refine';
import type { Kind, KindFilter, Media, Status } from './types';

/** Тип в адресе; у «Всё» его нет. */
export interface KindSearch {
  kind?: Kind;
}

/** Параметры списка и списка тега: тип, его фильтры и порядок, только выбранное. */
export interface ListSearch extends KindSearch, RefineSearch {
  /** «Не видел»: только у топа (`readTop`). */
  unseen?: true;
}

/** Параметры поиска; запроса нет — его первая страница. */
export interface FindSearch extends KindSearch {
  q?: string;
  /** «Все N»: свои записи раскрыты. */
  all?: true;
}

/**
 * Параметры страницы человека: профессия или «В коллекции» (`?tab=Directing`; без него — первая),
 * а над её работами то же, что у списка.
 */
export interface PersonSearch extends ListSearch {
  tab?: string;
}

/** Страница каталога, как её называет адрес. */
export type CatalogPage =
  | { at: 'home' }
  | { at: 'list'; status: Status; search: ListSearch }
  | {
      at: 'tag';
      tag: string;
      search: ListSearch;
      /** Шаг истории: другой тег на том же шаге — этот, переименованный (`renames`). */
      step?: number;
    }
  | { at: 'search'; search: FindSearch }
  | { at: 'top'; search: ListSearch }
  | { at: 'wait'; search: KindSearch };

/**
 * Страница похожего на запись: порядок и фильтры. Тип у неё один — самой записи, в адресе
 * его нет.
 */
export interface SimilarPage {
  media: Media;
  id: number;
  search: RefineSearch;
  /** Какое это открытие: другое собирает баннер заново. */
  visit?: number;
}

/** Разобранный адрес, любой страницы: чужие и незнакомые параметры отбрасываются. */
type Raw = Partial<
  Record<'kind' | 'q' | 'all' | 'by' | 'tab' | 'unseen' | FilterKey, unknown>
>;

export const kindOf = (s: KindSearch): KindFilter => s.kind ?? 'all';
export const orderOf = (s: ListSearch): Order => s.by ?? 'recent';
/** Фильтры списка: только те, что есть у его типа. */
export const refineOf = (s: ListSearch): Refine => refineFor(s, kindOf(s));

export const kindSearch = (kind: KindFilter): KindSearch =>
  kind === 'all' ? {} : { kind };

export const readKind = (raw: Raw): KindSearch =>
  isKindFilter(raw.kind) ? kindSearch(raw.kind) : {};

const readOrder = (raw: Raw): Order =>
  ORDERS.find(([o]) => o === raw.by)?.[0] ?? 'recent';

/** Выбор и порядок, как их пишет адрес. */
export const refineSearch = (refine: Refine, order: Order): RefineSearch => ({
  ...(order !== 'recent' && { by: order }),
  ...refine,
});

export function readList(raw: Raw): ListSearch {
  const kind = readKind(raw);
  return withRefine(kind, refineFor(raw, kindOf(kind)), readOrder(raw));
}

/**
 * Топ — список как список, но без «Признан»: признаны там все (решение пользователя
 * 29.12.2026). Порядка «Лучшие» у него тоже нет: так он уже стоит по местам. Зато у него
 * есть «Не видел».
 */
export const readTop = (raw: Raw): ListSearch =>
  withUnseen(
    readList({
      ...raw,
      best: undefined,
      by: raw.by === 'score' ? undefined : raw.by,
    }),
    raw.unseen === true,
  );

/** Порядок и фильтры похожего: типа адрес не знает, лишнее для него отбросит страница. */
export const readSimilar = (raw: Raw): RefineSearch =>
  refineSearch(refineAny(raw), readOrder(raw));

/**
 * Человек: порядка «Лучшие» в адресе нет, так работы уже стоят. Какие фильтры к месту, знает
 * страница: у человека с одними фильмами они фильмов, хотя типа в адресе нет.
 */
export const readPerson = (raw: Raw): PersonSearch => ({
  ...(typeof raw.tab === 'string' && raw.tab ? { tab: raw.tab } : {}),
  ...readKind(raw),
  ...readSimilar({ ...raw, by: raw.by === 'score' ? undefined : raw.by }),
});

export function readFind(raw: Raw): FindSearch {
  const s: FindSearch = readKind(raw);
  // Запрос из цифр или `true` приходит разобранным: это всё равно текст.
  if (['string', 'number', 'boolean'].includes(typeof raw.q) && raw.q !== '') {
    s.q = String(raw.q);
  }
  if (raw.all === true) s.all = true;
  return s;
}

/** Топ с «Не видел» или без него: тип, фильтры и порядок те же. */
export const withUnseen = (s: ListSearch, unseen: boolean): ListSearch => ({
  ...withRefine(readKind(s), refineOf(s), orderOf(s)),
  ...(unseen && { unseen }),
});

/** Список с другими фильтрами и порядком; «Не видел» — не о фильме и остаётся. */
export function withRefine(
  s: ListSearch,
  refine: Refine,
  order: Order = orderOf(s),
): ListSearch {
  return {
    ...readKind(s),
    ...refineSearch(refineFor(refine, kindOf(s)), order),
    ...(s.unseen && { unseen: true }),
  };
}

/**
 * Список с другим типом: порядок тот же, а фильтров нет — они только у того типа, где их
 * выбрали. Открытый тип остаётся как есть, «Не видел» — с любым.
 */
export const withKind = (s: ListSearch, kind: KindFilter): ListSearch =>
  kindOf(s) === kind
    ? s
    : withUnseen(
        withRefine(kindSearch(kind), NO_REFINE, orderOf(s)),
        s.unseen === true,
      );

/**
 * Между этими страницами прокрутка остаётся, где была: свои записи того же поиска раскрыли или
 * свернули. Всё остальное (другой список, тип, фильтр, порядок, запрос) начинается сверху.
 */
export const unfolds = (from: CatalogPage, to: CatalogPage): boolean =>
  from.at === 'search' &&
  to.at === 'search' &&
  from.search.q === to.search.q &&
  kindOf(from.search) === kindOf(to.search);

/** Место страницы каталога: без типа, фильтров, порядка и запроса. */
export function pathOf(page: CatalogPage): string {
  if (page.at === 'list') return page.status;
  return page.at === 'tag' ? `tag/${page.tag}` : page.at;
}

/** Тег переименовали: новый адрес заменил прежний на том же шаге истории. */
export const renames = (from: CatalogPage, to: CatalogPage): boolean =>
  from.at === 'tag' && to.at === 'tag' && from.step === to.step;
