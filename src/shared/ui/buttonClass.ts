import { cx } from '../lib/cx';

const VARIANTS = {
  primary: 'bg-red-400 text-mauve-950',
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
