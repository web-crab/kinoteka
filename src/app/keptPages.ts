import { replaceEqualDeep } from '@tanstack/react-router';
import type { Start } from './pages';

/** Страница, которую помнит оболочка (`Kept`). */
export interface KeptPage<T> {
  /** Своя, пока её помнят: переименованный тег остаётся той же страницей. */
  key: number;
  /** Место: другой тип, вкладка или запрос — то же место. */
  path: string;
  page: T;
  start: Start;
  /** Когда её показывали: младший номер уходит первым. */
  turn: number;
}

/**
 * Страницы вместе с той, что показывает адрес: новое место добавляется в конец, самое давнее
 * сверх `max` уходит. Остальные не переставляются: браузер переносил бы целые списки.
 */
export function withPage<T>(
  pages: readonly KeptPage<T>[],
  now: { path: string; page: T; y: number },
  rules: {
    max: number;
    /** Другое место, а страница та же: тег переименовали. */
    moved?(from: T, to: T): boolean;
    /** Прокрутка остаётся на месте. */
    still(from: T, to: T): boolean;
  },
): readonly KeptPage<T>[] {
  const { path, page, y } = now;
  const last = pages.reduce<KeptPage<T> | undefined>(
    (a, b) => (a && a.turn > b.turn ? a : b),
    undefined,
  );
  const turn = (last?.turn ?? 0) + 1;
  const was =
    pages.find((p) => p.path === path) ??
    (last && rules.moved?.(last.page, page) ? last : undefined);
  if (!was) {
    const next = [...pages, { key: turn, path, page, start: { y }, turn }];
    if (next.length <= rules.max) return next;
    const oldest = Math.min(...next.map((p) => p.turn));
    return next.filter((p) => p.turn !== oldest);
  }
  const next = replaceEqualDeep(was.page, page);
  // Вернулись к тому же — страница остаётся как есть, ни одна карточка не рисуется заново.
  if (next === was.page && was === last) return pages;
  const shown = {
    ...was,
    path,
    page: next,
    start: was === last && rules.still(was.page, page) ? was.start : { y },
    turn,
  };
  return pages.map((p) => (p === was ? shown : p));
}
