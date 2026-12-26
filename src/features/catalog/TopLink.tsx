import { Hash } from 'lucide-react';
import { useCatalogPlace } from '../../app/context';
import { pickTop } from '../../shared/domain/place';
import { PlaceLink } from './PlaceLink';
import { WaitRow } from './WaitLink';

/**
 * «Ждётся» и «Топ-250» под списками левой колонки, на компьютере: топ — выбранного типа
 * («Всё» у «Всё»). В нижней полосе телефона топа нет: туда ведёт страница поиска.
 */
export function TopLink() {
  const place = useCatalogPlace();
  return (
    <nav
      aria-label="Ждётся и топы"
      className="hidden lg:mt-1.5 lg:flex lg:flex-col lg:gap-0.5"
    >
      <WaitRow />
      <PlaceLink
        to={pickTop(place, place.view.kd)}
        current={Boolean(place.top)}
        className="flex h-10 min-w-0 items-center gap-3 rounded-lg px-3 text-[15px] font-medium text-mauve-300 active:scale-[0.97] current:bg-mauve-800 current:text-mauve-50 not-current:hover:bg-mauve-800/60 motion-safe:transition-transform"
      >
        <Hash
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
