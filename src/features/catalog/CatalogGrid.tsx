import { WindowList } from '../../app/WindowLink';
import type { Card } from '../../shared/domain/card';
import type { Item } from '../../shared/domain/types';
import { SECTION_HEAD } from '../../shared/ui/Block';
import { GRID, GRID_SIZES } from '../../shared/ui/grid';
import { TitleCard } from './TitleCard';
import { VirtualGrid } from './VirtualGrid';

const cardKey = (card: Card) => card.item.id;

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
  /** Titles already seen are dimmed (`TitleCard`). */
  dimSeen?: boolean;
}) {
  const card = (c: Card) => (
    <TitleCard
      key={c.item.id}
      card={c}
      sizes={GRID_SIZES}
      current={c.item.id === props.current}
      replace={props.replace}
      onOpen={props.onOpen}
      dimSeen={props.dimSeen}
    />
  );
  // The cards' windows get arrows to the other titles of this grid.
  const ids = props.cards.map(cardKey);
  if (props.long) {
    return (
      <WindowList ids={ids}>
        <VirtualGrid
          items={props.cards}
          keyOf={cardKey}
          className={GRID}
          render={card}
        />
      </WindowList>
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
          dimSeen={props.dimSeen}
        />
      </section>
    );
  }
  return (
    <WindowList ids={ids}>
      <div className={GRID}>{props.cards.map(card)}</div>
    </WindowList>
  );
}
