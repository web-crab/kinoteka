import { Hash } from 'lucide-react';
import { useCatalogPlace } from '../../app/context';
import { pickTop } from '../../shared/domain/place';
import { PlaceLink, SIDE_ROW } from './PlaceLink';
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
        className={SIDE_ROW}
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
