import type { Card } from '../../shared/domain/card';
import type { Item } from '../../shared/domain/types';
import { SECTION_HEAD } from '../../shared/ui/Block';
import { GRID, GRID_SIZES } from '../../shared/ui/grid';
import { TitleCard } from './TitleCard';

/**
 * Titles as cards in the grid of the list, as `useCards` made them. With a name: a section
 * under a small heading, nothing without titles (the blocks of a window).
 */
export function CatalogGrid(props: {
  cards: readonly Card[];
  name?: string;
  /** The id of the title whose window is open: its card is dimmed and opens nothing. */
  current?: string;
  /** A card opens its title in place of the window open now: «Назад» skips them all. */
  replace?: boolean;
  onOpen?(item: Item): void;
}) {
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
  return (
    <div className={GRID}>
      {props.cards.map((card) => (
        <TitleCard
          key={card.item.id}
          card={card}
          sizes={GRID_SIZES}
          current={card.item.id === props.current}
          replace={props.replace}
          onOpen={props.onOpen}
        />
      ))}
    </div>
  );
}
