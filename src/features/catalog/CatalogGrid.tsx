import type { Item } from '../../shared/domain/types';
import { TitleCard } from './TitleCard';

/**
 * A card's width for picking a picture. `auto` lets the browser measure the
 * card (lazy images only); the rest is an estimate for browsers without it:
 * the columns share the leftover, so a card is 200–280 px on a tablet and
 * 200–240 px beside the menu.
 */
export const GRID_SIZES =
  'auto, (max-width: 480px) 33vw, (max-width: 1023px) 280px, 240px';

/** The columns of a grid of cards: titles, and people in the search. */
export const GRID =
  'grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-4 lg:gap-5 max-[480px]:grid-cols-3 max-[480px]:gap-2.5';

export function CatalogGrid(props: {
  items: readonly Item[];
  showStatus?: boolean;
  onOpen?(item: Item): void;
}) {
  return (
    <div className={GRID}>
      {props.items.map((item) => (
        <TitleCard
          key={item.id}
          item={item}
          sizes={GRID_SIZES}
          showStatus={props.showStatus}
          onOpen={props.onOpen}
        />
      ))}
    </div>
  );
}
