import { Link } from '@tanstack/react-router';
import { Hash } from 'lucide-react';
import { readTop } from '../../shared/domain/place';
import { SIDE_ROW } from './navRows';
import { WaitRow } from './WaitLink';

/**
 * «Ждётся» и «Топ-250» под списками левой колонки, на компьютере: топ — выбранного типа («Всё» —
 * для «Всё»), с теми же фильтрами и порядком, если они у топа есть. В нижней полосе телефона топа
 * нет: туда ведёт страница поиска.
 */
export function TopLink() {
  return (
    <nav
      aria-label="Ждётся и топы"
      className="hidden lg:mt-1.5 lg:flex lg:flex-col lg:gap-0.5"
    >
      <WaitRow />
      <Link
        to="/top"
        search={readTop}
        activeOptions={{ includeSearch: false }}
        className={SIDE_ROW}
      >
        <Hash
          aria-hidden="true"
          size={18}
          strokeWidth={2.2}
          className="flex-none text-accent wide:size-[22px]"
        />
        <span className="min-w-0 flex-1 truncate text-left">Топ-250</span>
      </Link>
    </nav>
  );
}
