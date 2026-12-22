import type { CSSProperties } from 'react';
import { useCatalog, useCatalogPlace } from '../../app/context';
import { countByStatus } from '../../shared/domain/filters';
import { STATUSES } from '../../shared/domain/labels';
import { listOf, pickList } from '../../shared/domain/place';
import { StatusIcon } from '../../shared/ui/StatusIcon';
import { PlaceLink } from './PlaceLink';

/**
 * Status sections with how many titles each holds. A list keeps the tags chosen and narrows
 * them; the list on screen, pressed again under a tag, gives way to the tag's every list.
 * Phone: a tab bar at the bottom. Computer: rows in the left column.
 */
export function StatusTabs() {
  const { catalog } = useCatalog();
  const place = useCatalogPlace();
  const counts = countByStatus(catalog.items);
  return (
    <nav
      aria-label="Статусы"
      className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t border-mauve-800 bg-mauve-950/92 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:static lg:flex lg:flex-col lg:gap-0.5 lg:border-0 lg:bg-transparent lg:p-0 lg:backdrop-blur-none"
    >
      {STATUSES.map((s) => (
        <PlaceLink
          key={s.key}
          to={pickList(place, s.key)}
          current={listOf(place) === s.key}
          style={{ '--status': s.color } as CSSProperties}
          className="group flex h-[58px] min-w-0 flex-col items-center justify-center gap-1 text-[11px] font-semibold text-mauve-400 active:scale-[0.97] current:text-mauve-50 motion-safe:transition-transform lg:h-10 lg:flex-none lg:flex-row lg:justify-start lg:gap-3 lg:rounded-lg lg:px-3 lg:text-[15px] lg:text-mauve-300 lg:current:bg-mauve-800 lg:not-current:hover:bg-mauve-900"
        >
          <StatusIcon
            status={s.key}
            size={22}
            className="flex-none group-current:text-(--status) lg:size-[18px] lg:text-(--status)"
          />
          <span className="flex max-w-full items-baseline gap-1 lg:contents">
            <span className="truncate lg:min-w-0 lg:flex-1 lg:text-left">
              {s.name}
            </span>{' '}
            <span className="opacity-60 lg:text-sm lg:text-mauve-400 lg:opacity-100">
              {counts[s.key]}
            </span>
          </span>
        </PlaceLink>
      ))}
    </nav>
  );
}
