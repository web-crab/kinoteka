import { Trophy } from 'lucide-react';
import { useCatalogPlace, useServices } from '../../app/context';
import { KINDS } from '../../shared/memory/build';
import { LAST_TOP, pickTop } from '../../shared/domain/place';
import type { Kind } from '../../shared/domain/types';
import { PlaceLink } from './PlaceLink';

/**
 * «Топ-250» under the lists of the left column, on a computer: the top last opened, the
 * films the first time. A phone's bar at the bottom holds the five lists only: there the
 * tops are on the search page.
 */
export function TopLink() {
  const place = useCatalogPlace();
  const { kv } = useServices();
  const last = kv.get<unknown>(LAST_TOP, 'film');
  const kind: Kind =
    place.top ?? (KINDS.includes(last as Kind) ? (last as Kind) : 'film');
  return (
    <nav aria-label="Топы" className="hidden lg:mt-1.5 lg:flex lg:flex-col">
      <PlaceLink
        to={pickTop(place, kind)}
        current={Boolean(place.top)}
        className="flex h-10 min-w-0 items-center gap-3 rounded-lg px-3 text-[15px] font-semibold text-mauve-300 active:scale-[0.97] current:bg-mauve-800 current:text-mauve-50 not-current:hover:bg-mauve-900 motion-safe:transition-transform"
      >
        <Trophy
          aria-hidden="true"
          size={18}
          strokeWidth={2.2}
          className="flex-none text-accent"
        />
        <span className="min-w-0 flex-1 truncate text-left">Топ-250</span>
      </PlaceLink>
    </nav>
  );
}
