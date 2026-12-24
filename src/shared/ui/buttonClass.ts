import { cx } from '../lib/cx';

const VARIANTS = {
  primary: 'bg-accent text-mauve-950',
  ghost: 'border border-mauve-800 bg-transparent text-mauve-100',
  danger: 'border border-mauve-800 bg-transparent text-red-400',
};

export type ButtonVariant = keyof typeof VARIANTS;

/** Button look for <button> and for links that act as buttons. */
export function buttonClass(variant: ButtonVariant, className?: string) {
  return cx(
    'inline-flex h-11 items-center justify-center gap-2 rounded-xl px-[18px] font-bold no-underline active:scale-[0.98] disabled:opacity-50 aria-busy:cursor-progress motion-safe:transition-transform',
    VARIANTS[variant],
    className,
  );
}

/** The frame of a switch, a few buttons side by side: 40 px high with {@link segmentClass}. */
export const SEGMENTS =
  'gap-0.5 rounded-xl border border-mauve-800 bg-mauve-950 p-0.5';

/**
 * The same switch on a plate with no frame: the colour a button has under the pointer,
 * thinner. The head of a list: the type, the filters' button, the order.
 */
export const PLATE = 'gap-0.5 rounded-xl bg-mauve-900/80 p-[3px]';

/**
 * A button of a switch: the lists of a title, a person's jobs. The chosen one is lit by its
 * caller; another lights up under the pointer, as a row of the left column, and gives when pressed.
 */
export function segmentClass(on: boolean, className?: string) {
  return cx(
    'inline-flex h-[34px] items-center rounded-[9px] px-3 text-sm font-bold whitespace-nowrap active:scale-[0.97] motion-safe:transition-transform',
    on
      ? 'text-mauve-50'
      : 'text-mauve-300 hover:bg-mauve-900 hover:text-mauve-100',
    className,
  );
}
