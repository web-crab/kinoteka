import type { CSSProperties } from 'react';
import { useCatalog, useCatalogPlace } from '../../app/context';
import { countByStatus } from '../../shared/domain/filters';
import { STATUSES } from '../../shared/domain/labels';
import { Popcorn } from 'lucide-react';
import { listOf, pickHome, pickList } from '../../shared/domain/place';
import { StatusIcon } from '../../shared/ui/StatusIcon';
import { PlaceLink } from './PlaceLink';

const TAB =
  'group flex h-[58px] min-w-0 flex-col items-center justify-center gap-1 text-[11px] font-semibold text-mauve-400 active:scale-[0.97] current:text-mauve-50 motion-safe:transition-transform lg:h-10 lg:flex-none lg:flex-row lg:justify-start lg:gap-3 lg:rounded-lg lg:px-3 lg:text-[15px] lg:text-mauve-300 lg:current:bg-mauve-800 lg:not-current:hover:bg-mauve-900';

/**
 * The home page, then the status sections with how many titles each holds; another status drops the tag choice.
 * Phone: a tab bar at the bottom. Computer: rows in the left column.
 */
export function StatusTabs() {
  const { catalog } = useCatalog();
  const place = useCatalogPlace();
  const counts = countByStatus(catalog.items);
  return (
    <nav
      aria-label="Статусы"
      className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-6 border-t border-mauve-800 bg-mauve-950/92 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:static lg:flex lg:flex-col lg:gap-0.5 lg:border-0 lg:bg-transparent lg:p-0 lg:backdrop-blur-none"
    >
      <PlaceLink to={pickHome(place)} current={place.home} className={TAB}>
        <Popcorn
          aria-hidden="true"
          size={22}
          strokeWidth={2.2}
          className="flex-none group-current:text-accent lg:size-[18px] lg:text-accent"
        />
        {/* A phone's bar has room for one word; the name is whole for a screen reader. */}
        <span className="sr-only">Что смотреть</span>
        <span
          aria-hidden="true"
          className="truncate lg:min-w-0 lg:flex-1 lg:text-left"
        >
          <span className="max-lg:hidden">Что </span>
          <span className="inline-block max-lg:first-letter:uppercase">
            смотреть
          </span>
        </span>
      </PlaceLink>
      {STATUSES.map((s) => (
        <PlaceLink
          key={s.key}
          to={pickList(place, s.key)}
          current={listOf(place) === s.key}
          style={{ '--status': s.color } as CSSProperties}
          className={TAB}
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
