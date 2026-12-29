import { Link, useRouter } from '@tanstack/react-router';
import { House } from 'lucide-react';
import { useState } from 'react';
import { cx } from '../lib/cx';
import { ICON_BUTTON } from './buttonClass';

/**
 * «На главную» у страницы фильма и человека на телефоне, где нет ни шапки, ни полосы списков:
 * только у открытой по ссылке, когда «Назад» вести некуда. Решается один раз, при открытии.
 */
export function HomeButton(props: { className?: string }) {
  const router = useRouter();
  const [first] = useState(() => !router.history.canGoBack());
  if (!first) return null;
  return (
    <Link
      to="/"
      aria-label="На главную"
      className={cx(
        ICON_BUTTON,
        'relative z-[5] mt-[env(safe-area-inset-top)] mb-3 text-mauve-50 lg:hidden',
        props.className,
      )}
    >
      <House size={18} strokeWidth={2.2} aria-hidden="true" />
    </Link>
  );
}
