import { Hourglass } from 'lucide-react';
import { useCatalogPlace } from '../../app/context';
import { pickWait } from '../../shared/domain/place';
import { useFollowing } from '../../shared/following';
import { cx } from '../../shared/lib/cx';
import { BAR_TAB, PlaceLink, SIDE_ROW } from './PlaceLink';

/**
 * «Ждётся» над «Топ-250» в левой колонке, на компьютере: сколько нового — коралловым, затем
 * сколько записей всего, как у статусов.
 */
export function WaitRow() {
  const place = useCatalogPlace();
  const { list, fresh } = useFollowing();
  return (
    <PlaceLink to={pickWait(place)} current={place.wait} className={SIDE_ROW}>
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
      className={cx(BAR_TAB, 'lg:hidden')}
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
