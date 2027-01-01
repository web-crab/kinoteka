import type { KeyboardEvent } from 'react';

/**
 * Стрелки ведут фокус: ← и → — по ряду (вкладки, лента наград), ↑ и ↓ — по открытому меню, там же
 * Home и End — на его края. Остальные прокручивают страницу, как везде в браузере. `what` — на чём
 * останавливаться, `keys` — назад, вперёд, в начало, в конец.
 */
export function stepInRow(
  e: KeyboardEvent<HTMLElement>,
  what: string,
  keys: readonly string[] = ['ArrowLeft', 'ArrowRight'],
) {
  if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
  const step = [-1, 1, -Infinity, Infinity][keys.indexOf(e.key)];
  if (!step) return;
  const stops = [...e.currentTarget.querySelectorAll<HTMLElement>(what)];
  const at = stops.findIndex((el) => el === document.activeElement);
  // С края не ведут никуда, но и ряд или страницу из-под фокуса не прокручивают.
  e.preventDefault();
  stops[Math.min(Math.max(0, at + step), stops.length - 1)]?.focus();
}
