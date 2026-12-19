import type { Item } from '../../shared/domain/types';
import { SECTION_HEAD } from '../../shared/ui/Block';
import { TitleCard } from './TitleCard';

/**
 * A card's width for picking a picture. `auto` lets the browser measure the
 * card (lazy images only); the rest is an estimate for browsers without it:
 * the columns share the leftover, so a card is 200–280 px on a tablet,
 * 200–240 px beside the menu and about 300 px from 1440 px.
 */
export const GRID_SIZES =
  'auto, (max-width: 480px) 33vw, (max-width: 1023px) 280px, (min-width: 1440px) 300px, 240px';

/** The columns of a grid of cards: titles, and people in the search; from 1440 px not narrower than 240. */
export const GRID =
  'grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-4 lg:gap-5 max-[480px]:grid-cols-3 max-[480px]:gap-2.5 min-[1440px]:grid-cols-[repeat(auto-fill,minmax(240px,1fr))]';

/**
 * Titles as cards in the grid of the list. With a name: a section under a small heading,
 * nothing without titles (the blocks of a window).
 */
export function CatalogGrid(props: {
  items: readonly Item[];
  name?: string;
  showStatus?: boolean;
  /** The id of the title whose window is open: its card is dimmed and opens nothing. */
  current?: string;
  /** A card opens its title in place of the window open now: «Назад» skips them all. */
  replace?: boolean;
  onOpen?(item: Item): void;
}) {
  if (props.name) {
    if (!props.items.length) return null;
    return (
      <section aria-label={props.name} className="relative mt-8">
        <h3 className={SECTION_HEAD}>{props.name}</h3>
        <CatalogGrid
          items={props.items}
          showStatus={props.showStatus}
          current={props.current}
          replace={props.replace}
          onOpen={props.onOpen}
        />
      </section>
    );
  }
  return (
    <div className={GRID}>
      {props.items.map((item) => (
        <TitleCard
          key={item.id}
          item={item}
          sizes={GRID_SIZES}
          showStatus={props.showStatus}
          current={item.id === props.current}
          replace={props.replace}
          onOpen={props.onOpen}
        />
      ))}
    </div>
  );
}
