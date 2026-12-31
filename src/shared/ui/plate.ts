import { cx } from '../lib/cx';

/** Тень того, что лежит на картинке: плашки, метка, уголок постера. */
export const ON_PICTURE_SHADOW = 'shadow-md shadow-black/40';

/** Светлый, едва заметный край внутри тёмной плашки: так её видно на тёмном кадре. */
export const ON_PICTURE_EDGE = 'ring-1 ring-mauve-50/8 ring-inset';

/**
 * Число на картинке: оценка, место, награды, сколько фото, который кадр. Высота 24 px, на
 * телевизоре 28: с дивана оценка была самым мелким на экране.
 */
export const PLATE = cx(
  'inline-flex items-center gap-1 rounded-full bg-mauve-950/85 px-1.5 py-1 text-xs font-medium text-mauve-50 tabular-nums sm:px-2 tv:gap-1.5 tv:px-2.5 tv:text-[15px] tv:leading-5',
  ON_PICTURE_SHADOW,
  ON_PICTURE_EDGE,
);

/** Тень того, что поднято над страницей: меню, уведомление, тег под курсором. */
export const RAISED = 'shadow-xl shadow-black/50';

/** Кривая сайта (`--ease-out` в `index.css`) для `animate()`: переменных CSS он не понимает. */
export const EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)';
