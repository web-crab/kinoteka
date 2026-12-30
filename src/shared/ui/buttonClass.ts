import { cx } from '../lib/cx';

const VARIANTS = {
  primary: 'bg-accent text-mauve-950',
  ghost: 'bg-mauve-800/90 text-mauve-100 hover:bg-mauve-700',
  /** Две кнопки на цвете кадра (баннер похожего): светлая и тихая. */
  light: 'bg-mauve-50 text-mauve-950 hover:bg-mauve-200',
  veil: 'bg-mauve-50/14 text-mauve-50 hover:bg-mauve-50/22',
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

/** Выход со страницы, где ничего нет: ссылка или кнопка, 40 px. */
export const WAY_OUT = buttonClass('ghost', 'h-10! px-4!');

/** Плашка стрелок к соседям и крестиков: размытое стекло (`.glass` в index.css). */
export const TOOL = 'glass rounded-xl';

/** Кнопка-значок на такой плашке, 40 px. */
export const ICON_BUTTON = cx(
  TOOL,
  'flex size-10 flex-none items-center justify-center active:scale-[0.97] motion-safe:transition-transform',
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
    !on && 'text-mauve-300 hover:bg-mauve-800 hover:text-mauve-100',
    className,
  );
}

/** Кнопка меню словом: порядок и типы у списков. Пока меню открыто, светится изнутри. */
export const menuClass = (open: boolean) =>
  cx(
    'relative -mr-3 inline-flex h-[34px] items-center gap-2 rounded-[9px] px-3 text-[15px] font-semibold whitespace-nowrap active:scale-[0.97] motion-safe:transition-transform max-lg:before:absolute max-lg:before:inset-x-0 max-lg:before:-inset-y-[5px] @min-[1400px]:h-10 @min-[1400px]:text-lg',
    open
      ? 'bg-mauve-800 text-mauve-50'
      : 'text-mauve-300 hover:bg-mauve-900 hover:text-mauve-100',
  );
