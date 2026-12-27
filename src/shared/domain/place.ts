import { DEFAULT_VIEW } from './filters';
import { isKindFilter, isStatus } from './labels';
import {
  isRefined,
  NO_REFINE,
  ORDERS,
  REFINE_KEYS,
  refineFor,
  type Order,
  type Refine,
  type RefineSearch,
} from './refine';
import type { Kind, KindFilter, Status, View } from './types';

/**
 * Каталог в адресе: список, список тега или поиск, тип и запрос; или 250 лучших по оценке
 * IMDb — одного типа или всех; или «Ждётся».
 */
export interface CatalogSearch extends RefineSearch {
  st?: Status;
  /** У «Всё» его нет. */
  kind?: Kind;
  /** Список тега: один тег, но списком из одного, как писались теги, сужавшие список. */
  tag?: string[];
  /** Запрос поиска; есть он, а списка нет — это поиск. */
  q?: string;
  /** Топ типа или общий («Всё»); с ним остальное ничего не значит. */
  top?: KindFilter;
  /** «Ждётся»; кроме топа, остальное с ним ничего не значит. */
  wait?: true;
}

/**
 * Где сейчас каталог. В поиске, топе, «Ждётся», на главной и в списке тега `view.st` —
 * последний список, на экране его нет. Тип (`view.kd`) один у списков, поиска и топа: тип
 * топа — тип каталога и остаётся, когда из топа ушли.
 */
export interface CatalogPlace {
  view: View;
  searching: boolean;
  /** Запрос поиска; '' — на его первой странице и в списке. */
  q: string;
  /** 250 лучших типа или всех по оценке IMDb; вне топа его нет. */
  top?: KindFilter;
  /** Список тега: записи с ним из всех списков; тег один. */
  tag?: string;
  /**
   * Чем список сужен, кроме типа; нет — ничем. Только у списков и только фильтры, которые
   * есть у типа (`refineFor`).
   */
  refine?: Refine;
  /** Порядок списка; нет — сначала изменённые последними. Только у списков. */
  order?: Order;
  /** Главная с полками: пустой адрес. `view` — последний список, на ней его нет. */
  home?: true;
  /** «Ждётся»: что вышло, выйдет или объявлено. `view` — последний список, здесь его нет. */
  wait?: true;
}

export const refineOf = (p: CatalogPlace): Refine => p.refine ?? NO_REFINE;
export const orderOf = (p: CatalogPlace): Order => p.order ?? 'recent';

/** Выбор и порядок, как их пишет адрес: только выбранное. */
const writeRefine = (refine: Refine, order: Order): RefineSearch => ({
  ...(order !== 'recent' && { by: order }),
  ...refine,
});

/**
 * Место с другими фильтрами и порядком; ничего не выбрано — их нет. Из фильтров остаются
 * только те, что есть у типа места.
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
    ...(p.wait && { wait: true }),
    ...(p.tag !== undefined && { tag: p.tag }),
    ...(isRefined(kept) && { refine: kept }),
    ...(order !== 'recent' && { order }),
  };
}

/** Часть каталога в разобранном адресе: только то, что он знает. */
export function readCatalogSearch(raw: Record<string, unknown>): CatalogSearch {
  const s: CatalogSearch = {};
  if (isStatus(raw.st)) s.st = raw.st;
  if (isKindFilter(raw.kind) && raw.kind !== 'all') s.kind = raw.kind;
  const tag = Array.isArray(raw.tag)
    ? raw.tag.find((t): t is string => typeof t === 'string')
    : undefined;
  if (tag !== undefined) s.tag = [tag];
  // Запрос из цифр или `true` приходит разобранным: это всё равно текст.
  if (raw.q !== undefined && raw.q !== null && typeof raw.q !== 'object') {
    s.q = String(raw.q as string | number | boolean);
  }
  if (isKindFilter(raw.top)) s.top = raw.top;
  // Адрес может прийти разобранным (`1`, `true`) или строкой.
  if ([1, true, '1', 'true'].includes(raw.wait as number | boolean | string)) {
    s.wait = true;
  }
  const order = ORDERS.find(([o]) => o === raw.by)?.[0] ?? 'recent';
  // Фильтры у каждого типа свои: в адресе остаются те, что есть у его типа.
  return { ...s, ...writeRefine(refineFor(raw, s.kind ?? 'all'), order) };
}

/** Место, которое показывает адрес; пустой — главную. */
export function toPlace(s: CatalogSearch, last: View): CatalogPlace {
  if (s.top) {
    return {
      view: { ...last, kd: s.top },
      searching: false,
      q: '',
      top: s.top,
    };
  }
  if (s.wait) return { view: last, searching: false, q: '', wait: true };
  const kd = s.kind ?? 'all';
  if (s.st === undefined && s.q !== undefined) {
    return { view: { st: last.st, kd }, searching: true, q: s.q };
  }
  const [tag] = s.tag ?? [];
  if (s.st === undefined && s.kind === undefined && tag === undefined) {
    return { view: last, searching: false, q: '', home: true };
  }
  // Тег — сам себе список, какой бы список ни назвал адрес рядом с ним: под ним остаётся
  // последний.
  const place: CatalogPlace =
    tag === undefined
      ? { view: { st: s.st ?? DEFAULT_VIEW.st, kd }, searching: false, q: '' }
      : { view: { st: last.st, kd }, searching: false, q: '', tag };
  return withRefine(place, s, s.by ?? 'recent');
}

/** Адрес места, полностью. */
export function toSearch(p: CatalogPlace): CatalogSearch {
  if (p.top) return { top: p.top };
  if (p.wait) return { wait: true };
  if (p.home) return {};
  const s: CatalogSearch = {};
  if (p.tag !== undefined) s.tag = [p.tag];
  else if (!p.searching) s.st = p.view.st;
  if (p.view.kd !== 'all') s.kind = p.view.kd;
  // Пустой запрос — первая страница поиска.
  if (p.searching) s.q = p.q;
  else Object.assign(s, writeRefine(refineOf(p), orderOf(p)));
  return s;
}

/** Адрес с заменённой частью каталога; часть окна (порядок у человека) остаётся. */
export function withCatalog(
  prev: Record<string, unknown>,
  next: CatalogSearch,
): Record<string, unknown> {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- часть каталога уходит
  const { st, kind, tag, q, top, wait, ...own } = prev;
  for (const key of REFINE_KEYS) delete own[key];
  return { ...own, ...next };
}

export const sameView = (a: View, b: View): boolean =>
  a.st === b.st && a.kd === b.kd;

/** Список или список тега: то, у чего сетка под своей шапкой. */
export const isList = (p: CatalogPlace): boolean =>
  !(p.searching || p.top || p.home || p.wait);

/** Список на экране; на главной, в поиске, топе, «Ждётся» и списке тега его нет. */
export function listOf(p: CatalogPlace): Status | null {
  return isList(p) && p.tag === undefined ? p.view.st : null;
}

/** Тег, чей список на экране; в обычном списке и везде ещё — null. */
export const tagOf = (p: CatalogPlace): string | null => p.tag ?? null;

/** Фильтры и порядок переходят из списка в список; в других местах их нет. */
const onList = (p: CatalogPlace, list: CatalogPlace): CatalogPlace =>
  isList(p) ? withRefine(list, refineOf(p), orderOf(p)) : list;

/** Список, один. Тип, фильтры и порядок остаются; со списка тега уводит. */
export function pickList(p: CatalogPlace, st: Status): CatalogPlace {
  return onList(p, {
    view: { st, kd: p.view.kd },
    searching: false,
    q: '',
  });
}

/**
 * Тег: такой же список, из записей с ним, в каком бы списке они ни были. Прежний список
 * остаётся под ним, как под поиском.
 */
export function pickTag(p: CatalogPlace, tag: string): CatalogPlace {
  return onList(p, { view: p.view, searching: false, q: '', tag });
}

/**
 * То же место с другим типом: его топ, его поиск или список — в том же порядке, но без
 * фильтров: они только у того типа, где их выбрали. Открытый тип остаётся как есть.
 */
export function pickKind(p: CatalogPlace, kd: KindFilter): CatalogPlace {
  if (p.top) return pickTop(p, kd);
  if (p.view.kd === kd) return p;
  return withRefine({ ...p, view: { ...p.view, kd } }, NO_REFINE);
}

/** Главная; список под ней остаётся — для поиска и топов. */
export function pickHome(p: CatalogPlace): CatalogPlace {
  return { view: p.view, searching: false, q: '', home: true };
}

/** «Ждётся»; список под ним остаётся. */
export function pickWait(p: CatalogPlace): CatalogPlace {
  return { view: p.view, searching: false, q: '', wait: true };
}

/** Топ типа или общий, с ним меняется тип каталога; список под ним остаётся. */
export function pickTop(p: CatalogPlace, kind: KindFilter): CatalogPlace {
  return { view: { ...p.view, kd: kind }, searching: false, q: '', top: kind };
}

/** Поиск по запросу, с типом места; список под ним остаётся. */
export function searchFor(p: CatalogPlace, q: string): CatalogPlace {
  return { view: p.view, searching: true, q };
}
