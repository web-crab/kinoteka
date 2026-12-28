import type { KeyboardEvent } from 'react';

/**
 * Стрелки пульта в шапке, её ряды: «⋯» тега, типы с порядком, под ними чипы (в
 * узком окне их ряд переносится, и рядов два). Пространственная навигация браузера берёт
 * ближайшее в сторону стрелки, а на широком экране телевизора это карточка: → с
 * последнего типа не попадала в порядок, ↓ с порядка — в фильтры. Здесь ← и → идут по
 * ряду до его правого конца, ↓ и ↑ — в соседний ряд, к ближайшему по началу. За краями
 * (вверх, вниз с чипов, влево от ряда) решает браузер.
 */
export function walk(e: KeyboardEvent, rows: readonly HTMLElement[][]) {
  // Открытое меню ходит само: его ↓ — не дело ряда.
  if (e.defaultPrevented) return;
  if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
  const at = document.activeElement;
  if (!(at instanceof HTMLElement)) return;
  const y = rows.findIndex((row) => row.includes(at));
  const row = rows[y];
  if (!row) return;
  const x = row.indexOf(at);
  const left = (el: HTMLElement) => el.getBoundingClientRect().left;
  const nearest = (next: HTMLElement[] | undefined) =>
    next?.reduce((a, b) =>
      Math.abs(left(b) - left(at)) < Math.abs(left(a) - left(at)) ? b : a,
    );
  let to: HTMLElement | undefined;
  if (e.key === 'ArrowRight') to = row[x + 1] ?? at;
  else if (e.key === 'ArrowLeft') to = row[x - 1];
  else if (e.key === 'ArrowUp') to = nearest(rows[y - 1]);
  else if (e.key === 'ArrowDown') to = nearest(rows[y + 1]);
  if (!to) return;
  e.preventDefault();
  to.focus();
}

/** Остановки пульта: всё, что нажимается и видно; выключенный чип — не остановка. */
export const CHOICE = 'a, button:enabled';

/** Видимые на странице остановки части шапки. */
export const stops = (el: Element | null, what: string) =>
  [...(el?.querySelectorAll<HTMLElement>(what) ?? [])].filter(
    (stop) => stop.getClientRects().length > 0,
  );

/** Остановки рядами, как они стоят: перенесённый ряд — столько рядов, сколько в нём строк. */
export function lines(all: readonly HTMLElement[]) {
  const rows: HTMLElement[][] = [];
  let top: number | undefined;
  for (const el of all) {
    const y = Math.round(el.getBoundingClientRect().top);
    if (y !== top) rows.push([]);
    top = y;
    rows.at(-1)?.push(el);
  }
  return rows;
}
