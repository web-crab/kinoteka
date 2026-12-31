import type { KeyboardEvent } from 'react';

/**
 * Стрелки ведут фокус: ← и → — по ряду (вкладки, лента наград), ↑ и ↓ — по открытому меню.
 * Остальные прокручивают страницу, как везде в браузере. `what` — на чём останавливаться.
 */
export function stepInRow(
  e: KeyboardEvent<HTMLElement>,
  what: string,
  [back, on]: readonly [string, string] = ['ArrowLeft', 'ArrowRight'],
) {
  if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
  const step = { [on]: 1, [back]: -1 }[e.key];
  if (!step) return;
  const stops = [...e.currentTarget.querySelectorAll<HTMLElement>(what)];
  const at = stops.findIndex((el) => el === document.activeElement);
  // С края не ведут никуда, но и ряд или страницу из-под фокуса не прокручивают.
  e.preventDefault();
  stops[Math.max(0, at + step)]?.focus();
}
