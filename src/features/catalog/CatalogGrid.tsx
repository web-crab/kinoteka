import type { Card } from '../../shared/domain/card';
import type { Item } from '../../shared/domain/types';
import { SECTION_HEAD } from '../../shared/ui/Block';
import { TitleCard } from './TitleCard';
import { VirtualGrid } from './VirtualGrid';

const cardKey = (card: Card) => card.item.id;

/**
 * A card's width for picking a picture. `auto` lets the browser measure the
 * card (lazy images only); the rest is an estimate for browsers without it:
 * the columns share the leftover, so a card is 200–280 px on a tablet,
 * 200–240 px beside the menu and about 300 px from 1440 px.
 */
export const GRID_SIZES =
  'auto, (max-width: 480px) 33vw, (max-width: 1023px) 280px, (min-width: 1440px) 300px, 240px';

/** The columns of a grid of cards: titles, and people in the search; not narrower than 200 px. */
export const GRID =
  'grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-6 max-[480px]:grid-cols-3 max-[480px]:gap-2.5';

/**
 * Titles as cards in the grid of the list, as `useCards` made them. With a name: a section
 * under a small heading, nothing without titles (the blocks of a window). `long`: a list of
 * the page that may hold hundreds (a list, the search in the catalog): only the rows near
 * the screen are drawn.
 */
export function CatalogGrid(props: {
  cards: readonly Card[];
  name?: string;
  /** The id of the title whose window is open: its card is dimmed and opens nothing. */
  current?: string;
  /** A card opens its title in place of the window open now: «Назад» skips them all. */
  replace?: boolean;
  onOpen?(item: Item): void;
  long?: boolean;
}) {
  const card = (c: Card) => (
    <TitleCard
      key={c.item.id}
      card={c}
      sizes={GRID_SIZES}
      current={c.item.id === props.current}
      replace={props.replace}
      onOpen={props.onOpen}
    />
  );
  if (props.long) {
    return (
      <VirtualGrid
        items={props.cards}
        keyOf={cardKey}
        className={GRID}
        render={card}
      />
    );
  }
  if (props.name) {
    if (!props.cards.length) return null;
    return (
      <section aria-label={props.name} className="relative mt-8">
        <h3 className={SECTION_HEAD}>{props.name}</h3>
        <CatalogGrid
          cards={props.cards}
          current={props.current}
          replace={props.replace}
          onOpen={props.onOpen}
        />
      </section>
    );
  }
  return <div className={GRID}>{props.cards.map(card)}</div>;
}
