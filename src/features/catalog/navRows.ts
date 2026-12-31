import { cx } from '../../shared/lib/cx';
import { ACTION, COUNT } from '../../shared/ui/buttonClass';

/**
 * Строка левой колонки под списками: «Ждётся» и «Топ-250». На телевизоре вся колонка по 44 px, а
 * не 48, как кнопки страницы: с восемью тегами колонка не помещалась бы целиком.
 */
export const SIDE_ROW = cx(
  ACTION,
  'group flex h-10 items-center gap-3 rounded-lg px-3 text-mauve-200 active:scale-[0.97] current:bg-mauve-800 current:text-mauve-50 not-current:hover:bg-mauve-800/60 motion-safe:transition-transform tv:h-11 tv:[&>svg]:size-5',
);

/** Счётчик справа в строке левой колонки. */
export const SIDE_COUNT = cx(
  COUNT,
  'text-sm lg:group-hover:text-mauve-400 lg:group-current:text-mauve-400 tv:text-base',
);

/**
 * Ячейка нижней полосы телефона: списки и «Ждётся». Слово мельче, чем на других кнопках: ячеек
 * пять в ряд.
 */
export const BAR_TAB =
  'group flex h-14 flex-col items-center justify-center gap-1 text-[11px] font-medium text-mauve-400 active:scale-[0.97] current:text-mauve-50 motion-safe:transition-transform';
