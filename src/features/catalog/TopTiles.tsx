import { Dice5, Hash, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { useCatalog, useCatalogPlace } from '../../app/context';
import { titleTo, useOpen } from '../../app/overlay';
import { kindMatches } from '../../shared/domain/filters';
import { KIND_FILTERS, statusInfo } from '../../shared/domain/labels';
import { pickTop } from '../../shared/domain/place';
import { cx } from '../../shared/lib/cx';
import { PlaceLink } from './PlaceLink';

const TILE =
  'flex h-[54px] min-w-0 items-center gap-3 rounded-xl bg-mauve-900 px-3 text-left hover:bg-mauve-800 active:scale-[0.99] motion-safe:transition-transform';

/** What a tile says: a name and a line under it, after its icon. */
function Label(props: { icon: LucideIcon; name: string; children: ReactNode }) {
  return (
    <>
      <props.icon
        aria-hidden="true"
        size={20}
        strokeWidth={2.2}
        className="flex-none text-accent"
      />
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-[15px] leading-tight font-bold text-mauve-100">
          {props.name}
        </span>{' '}
        <span className="truncate text-[13px] leading-tight text-mauve-400">
          {props.children}
        </span>
      </span>
    </>
  );
}

/**
 * The ways in on the search page, before a query. A phone: the top of the type chosen (in
 * the top «Тип» changes it). A computer, whose left column has «Топ-250» of the type
 * chosen: the top of each type. Both: a title at random from «Напотом», of the type chosen;
 * none while it is empty.
 */
export function TopTiles() {
  const place = useCatalogPlace();
  const { catalog } = useCatalog();
  const open = useOpen();
  const later = catalog.items.filter(
    (i) => i.status === 'later' && kindMatches(i, place.view.kd),
  );
  const random = () => {
    const item = later[Math.floor(Math.random() * later.length)];
    if (item) open(titleTo(item), item);
  };
  return (
    <nav
      aria-label="Быстрые входы"
      className="mb-5 grid grid-cols-2 gap-2 lg:grid-cols-5"
    >
      <PlaceLink
        to={pickTop(place, place.view.kd)}
        className={cx(TILE, 'lg:hidden')}
      >
        <Label icon={Hash} name="Топ-250">
          IMDb
        </Label>
      </PlaceLink>
      {KIND_FILTERS.filter(([kind]) => kind !== 'all').map(([kind, name]) => (
        <PlaceLink
          key={kind}
          to={pickTop(place, kind)}
          className={cx(TILE, 'hidden lg:flex')}
        >
          <Label icon={Hash} name={name}>
            топ-250
          </Label>
        </PlaceLink>
      ))}
      {later.length > 0 && (
        <button type="button" className={TILE} onClick={random}>
          <Label icon={Dice5} name="Случайный">
            из «{statusInfo('later').name}»
          </Label>
        </button>
      )}
    </nav>
  );
}
