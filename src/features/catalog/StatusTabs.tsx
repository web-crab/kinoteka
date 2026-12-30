import { Link } from '@tanstack/react-router';
import type { CSSProperties } from 'react';
import { useCatalog } from '../../app/context';
import { countByStatus } from '../../shared/domain/filters';
import { STATUSES } from '../../shared/domain/labels';
import { readList } from '../../shared/domain/place';
import { StatusIcon } from '../../shared/ui/StatusIcon';
import { cx } from '../../shared/lib/cx';
import { BAR_TAB, SIDE_COUNT } from './navRows';
import { WaitTab } from './WaitLink';

/**
 * Статусы. Тип, фильтры и порядок переходят из списка в список. На телефоне — полоса внизу,
 * пятой в ней «Ждётся»; на компьютере — строки левой колонки, у каждой — сколько в списке записей.
 */
export function StatusTabs() {
  const { catalog } = useCatalog();
  const counts = countByStatus(catalog.items);
  return (
    <nav
      aria-label="Статусы"
      className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t border-mauve-800 bg-mauve-950/92 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:static lg:flex lg:flex-col lg:gap-0.5 lg:border-0 lg:bg-transparent lg:p-0 lg:backdrop-blur-none"
    >
      {STATUSES.map((s) => (
        <Link
          key={s.key}
          to="/$status"
          params={{ status: s.key }}
          search={readList}
          activeOptions={{ includeSearch: false }}
          style={{ '--status': s.color } as CSSProperties}
          className={cx(
            BAR_TAB,
            'lg:h-10 lg:flex-none lg:flex-row lg:justify-start lg:gap-3 lg:rounded-lg lg:px-3 lg:text-[15px] lg:text-mauve-300 lg:current:bg-mauve-800 lg:not-current:hover:bg-mauve-800/60 wide:h-[46px] wide:text-lg wide:current:bg-mauve-700',
          )}
        >
          <StatusIcon
            status={s.key}
            size={22}
            className="flex-none group-current:text-(--status) lg:size-[18px] lg:text-(--status) wide:size-[22px]"
          />
          <span className="max-w-full truncate lg:flex-1 lg:text-left">
            {s.name}
          </span>{' '}
          <span className={cx('hidden lg:inline', SIDE_COUNT)}>
            {counts[s.key]}
          </span>
        </Link>
      ))}
      <WaitTab />
    </nav>
  );
}
