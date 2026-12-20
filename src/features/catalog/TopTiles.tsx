import { Trophy } from 'lucide-react';
import { useCatalogPlace } from '../../app/context';
import { pickTop } from '../../shared/domain/place';
import { PlaceLink } from './PlaceLink';
import { useLastTop } from './useLastTop';

/**
 * A phone's way into the tops, on the search page: the top last opened, «Всё» the first
 * time; its type is chosen in «Тип» there. A computer has «Топ-250» in the left column.
 */
export function TopTiles() {
  const place = useCatalogPlace();
  const kind = useLastTop();
  return (
    <nav aria-label="Топы IMDb" className="mb-5 grid lg:hidden">
      <PlaceLink
        to={pickTop(place, kind)}
        className="flex h-[54px] min-w-0 items-center gap-3 rounded-xl bg-mauve-900 px-3 text-left hover:bg-mauve-800 active:scale-[0.99] motion-safe:transition-transform sm:max-w-[300px]"
      >
        <Trophy
          aria-hidden="true"
          size={20}
          strokeWidth={2.2}
          className="flex-none text-accent"
        />
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-[15px] leading-tight font-bold text-mauve-100">
            Топ-250
          </span>{' '}
          <span className="truncate text-[13px] leading-tight text-mauve-400">
            IMDb
          </span>
        </span>
      </PlaceLink>
    </nav>
  );
}
