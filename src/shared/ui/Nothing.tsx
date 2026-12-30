import { Link } from '@tanstack/react-router';
import { ArrowRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { cx } from '../lib/cx';
import { WAY_OUT } from './buttonClass';

/**
 * Тихие слова на месте того, чего нет, и выход под ними (`children`). С рисунком (`EmptyStage`)
 * они вместо всей страницы, посередине; без него — на месте сведений в шапке.
 */
export function Nothing(props: {
  text: string;
  picture?: ReactNode;
  /** На телефоне над страницей шапка, под ней полоса списков: высота экрана без них. */
  underHeader?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={cx(
        'flex flex-col',
        props.picture
          ? 'min-h-dvh items-center justify-center px-4 py-8 text-center'
          : 'items-start pt-1',
        props.underHeader && 'max-lg:min-h-[65dvh]',
      )}
    >
      {props.picture}
      <p className="m-0 mb-4 text-lg font-medium text-mauve-200">
        {props.text}
      </p>
      {props.children}
    </div>
  );
}

/** Выход со страницы, которой нет. */
export function HomeLink() {
  return (
    <Link to="/" className={WAY_OUT}>
      На главную
      <ArrowRight
        size={18}
        strokeWidth={2.2}
        aria-hidden="true"
        className="text-mauve-400"
      />
    </Link>
  );
}
