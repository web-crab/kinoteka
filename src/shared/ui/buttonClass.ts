import { cx } from '../lib/cx';

const VARIANTS = {
  primary: 'bg-pink-600 text-white',
  ghost: 'border border-indigo-900 bg-transparent text-indigo-50',
  danger: 'border border-indigo-900 bg-transparent text-pink-400',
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
