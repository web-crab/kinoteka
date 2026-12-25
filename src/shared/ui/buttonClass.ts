import { cx } from '../lib/cx';

const VARIANTS = {
  primary: 'bg-accent text-mauve-950',
  ghost: 'bg-mauve-800/90 text-mauve-100 hover:bg-mauve-700',
  danger: 'bg-mauve-800/90 text-red-400 hover:bg-mauve-700',
};

export type ButtonVariant = keyof typeof VARIANTS;

/** Вид кнопки: для <button> и для ссылок, которые ведут себя как кнопки. */
export function buttonClass(variant: ButtonVariant, className?: string) {
  return cx(
    'inline-flex h-11 items-center justify-center gap-2 rounded-xl px-[18px] font-semibold no-underline active:scale-[0.98] disabled:opacity-50 aria-busy:cursor-progress motion-safe:transition-transform',
    VARIANTS[variant],
    className,
  );
}

/**
 * Плашка корзины, стрелок к соседям и крестиков: та же, что у ряда списков, — одна семья
 * инструментов окна. По `window-tool` их вид меняют регуляторы dev-сервера.
 */
export const TOOL = 'window-tool rounded-xl bg-mauve-900 text-mauve-300';

/** Кнопка-значок на такой плашке, 40 px. */
export const ICON_BUTTON = cx(
  TOOL,
  'flex h-10 min-w-10 flex-none items-center justify-center hover:bg-mauve-800 hover:text-mauve-50 active:scale-[0.97] motion-safe:transition-transform',
);

/** Подложка переключателя, несколько кнопок рядом: одна плашка без рамки ({@link segmentClass}). */
export const SEGMENTS = 'gap-0.5 rounded-xl bg-mauve-900 p-[3px]';

/**
 * Кнопка переключателя: списки записи, профессии человека. Выбранную подсвечивает тот, кто
 * зовёт; остальные светлеют под указателем, как строки левой колонки, и поддаются нажатию.
 */
export function segmentClass(on: boolean, className?: string) {
  return cx(
    'inline-flex h-[34px] items-center rounded-[9px] px-3 text-sm font-semibold whitespace-nowrap active:scale-[0.97] motion-safe:transition-transform',
    on
      ? 'text-mauve-50'
      : 'text-mauve-300 hover:bg-mauve-800 hover:text-mauve-100',
    className,
  );
}
