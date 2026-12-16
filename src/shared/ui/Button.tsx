import type { ButtonHTMLAttributes } from 'react';
import { cx } from '../lib/cx';

const VARIANTS = {
  primary: 'bg-acc text-white',
  ghost: 'border border-line bg-transparent text-ink',
  danger: 'border border-line bg-transparent text-acc',
};

export function Button({
  variant = 'primary',
  type = 'button',
  className,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: keyof typeof VARIANTS;
}) {
  return (
    <button
      type={type}
      className={cx(
        'inline-flex h-11 items-center justify-center gap-2 rounded-xl px-[18px] font-bold active:scale-[0.98] disabled:opacity-50 motion-safe:transition-transform',
        VARIANTS[variant],
        className,
      )}
      {...rest}
    />
  );
}
