import type { ComponentProps } from 'react';
import { buttonClass, type ButtonVariant } from './buttonClass';

export function Button({
  variant = 'primary',
  type = 'button',
  className,
  ...rest
}: ComponentProps<'button'> & { variant?: ButtonVariant }) {
  return (
    <button type={type} className={buttonClass(variant, className)} {...rest} />
  );
}
