import { Hourglass } from 'lucide-react';
import { useCatalogPlace } from '../../app/context';
import { pickWait } from '../../shared/domain/place';
import { useFollowing } from '../../shared/following';
import { PlaceLink } from './PlaceLink';

/**
 * «Ждётся» над «Топ-250» в левой колонке, на компьютере: сколько нового — коралловым, затем
 * сколько записей всего, как у статусов.
 */
export function WaitRow() {
  const place = useCatalogPlace();
  const { list, fresh } = useFollowing();
  return (
    <PlaceLink
      to={pickWait(place)}
      current={place.wait}
      className="flex h-10 min-w-0 items-center gap-3 rounded-lg px-3 text-[15px] font-medium text-mauve-300 active:scale-[0.97] current:bg-mauve-800 current:text-mauve-50 not-current:hover:bg-mauve-900 motion-safe:transition-transform"
    >
      <Hourglass
        aria-hidden="true"
        size={18}
        strokeWidth={2.2}
        className="flex-none text-accent"
      />
      <span className="min-w-0 flex-1 truncate text-left">Ждётся</span>{' '}
      {fresh > 0 && (
        <span className="rounded-full bg-accent px-1.5 text-xs font-semibold text-white">
          <span className="sr-only">новых: </span>
          {fresh}
        </span>
      )}{' '}
      <span className="text-sm text-mauve-400">{list.length}</span>
    </PlaceLink>
  );
}

/** Пятая ячейка нижней полосы телефона: вместо чисел — точка, когда есть новое. */
export function WaitTab() {
  const place = useCatalogPlace();
  const { fresh } = useFollowing();
  return (
    <PlaceLink
      to={pickWait(place)}
      current={place.wait}
      className="group flex h-[58px] min-w-0 flex-col items-center justify-center gap-1 text-[11px] font-medium text-mauve-400 active:scale-[0.97] current:text-mauve-50 motion-safe:transition-transform lg:hidden"
    >
      <span className="relative flex-none">
        <Hourglass
          aria-hidden="true"
          size={22}
          strokeWidth={2.2}
          className="group-current:text-accent"
        />
        {fresh > 0 && (
          <span className="absolute -top-0.5 -right-1 size-2 rounded-full bg-accent">
            <span className="sr-only">Есть новое</span>
          </span>
        )}
      </span>
      <span className="max-w-full truncate">Ждётся</span>
    </PlaceLink>
  );
}
