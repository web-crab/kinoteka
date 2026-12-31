import type { FocusEvent } from 'react';

/**
 * Подводит ряд, который листается вбок, к элементу целиком: видный наполовину или на 2 px браузер
 * при фокусе не двигает. Не для мыши: он уехал бы из-под нажатия.
 */
export function toFullSight(e: FocusEvent) {
  if (e.target.matches(':focus-visible'))
    // В jsdom прокрутки нет.
    e.target.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
}
