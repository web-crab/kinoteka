import { Hourglass } from 'lucide-react';
import { useCatalogPlace } from '../../app/context';
import { pickWait } from '../../shared/domain/place';
import { useFollowing } from '../../shared/following';
import { cx } from '../../shared/lib/cx';
import { BAR_TAB, PlaceLink, SIDE_ROW } from './PlaceLink';

/**
 * «Ждётся» над «Топ-250» в левой колонке, на компьютере: сколько нового — коралловым, затем
 * сколько записей всего, как у статусов. Часы коралловые, только когда есть новое.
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
        className={cx(
          'flex-none',
          fresh > 0 ? 'text-accent' : 'text-mauve-400',
        )}
      />
      <span className="min-w-0 flex-1 truncate text-left">Ждётся</span>{' '}
      {fresh > 0 && (
        <span className="grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1.5 text-xs font-semibold text-mauve-950 tabular-nums">
          <span className="sr-only">новых: </span>
          {fresh}
        </span>
      )}{' '}
      <span className="text-sm text-mauve-400">{list.length}</span>
    </PlaceLink>
  );
}

/**
 * Пятая ячейка нижней полосы телефона: вместо чисел — точка, когда есть новое; тёмный
 * край отделяет её от коралловых часов открытого списка.
 */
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
          <span className="absolute -top-1 -right-1.5 size-3 rounded-full border-2 border-mauve-950 bg-accent">
            <span className="sr-only">Есть новое</span>
          </span>
        )}
      </span>
      <span className="max-w-full truncate">Ждётся</span>
    </PlaceLink>
  );
}
