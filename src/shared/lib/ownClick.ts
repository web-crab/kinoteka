import type { MouseEvent } from 'react';

/** Щелчок, который ведёт сам сайт; с Ctrl, ⌘ и другими он остаётся браузеру: новая вкладка. */
export const ownClick = (e: MouseEvent): boolean =>
  !e.defaultPrevented &&
  e.button === 0 &&
  !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey);
