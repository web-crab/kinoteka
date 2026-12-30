import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { buttonClass } from './buttonClass';
import { EmptyState } from './EmptyState';

/** На месте того, что даёт TMDB, пока его ключа нет: зачем он нужен и дорога к нему. */
export function NoKey(props: { children: ReactNode }) {
  return (
    <EmptyState
      title="Нужен ключ TMDB"
      action={
        <Link to="/settings" className={buttonClass('ghost')}>
          Открыть настройки
        </Link>
      }
    >
      {props.children}
    </EmptyState>
  );
}
