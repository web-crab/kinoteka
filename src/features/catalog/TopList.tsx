import { WindowList } from '../../app/WindowLink';
import { useLocation } from '@tanstack/react-router';
import { useTop } from '../../shared/cards';
import type { Card } from '../../shared/domain/card';
import type { KindFilter } from '../../shared/domain/types';
import { EmptyState } from '../../shared/ui/EmptyState';
import { GRID, GRID_SIZES } from '../../shared/ui/grid';
import { PlaceTitle } from './PlaceTitle';
import { TitleCard } from './TitleCard';
import { VirtualGrid } from './VirtualGrid';

const cardKey = (card: Card) => card.item.id;
const anchor = (card: Card) => `tmdb-${card.item.tmdb}`;

const NOTE = 'm-0 text-base leading-tight text-mauve-400';

/**
 * The 250 best of a type or of all as cards, the best first, own titles with their list;
 * the type is chosen in «Тип», as a list's. A card's number is its place here: in «Всё» a
 * film may be 12th and 40th among films. Only the rows near the screen are drawn; each card
 * stands in a block named by its id, and the address's (the window's «# 118 в топ-250»)
 * stays drawn wherever the page is: the router scrolls to it. The tops come with the IMDb
 * memory; before its first monthly build, there are none.
 */
export function TopList(props: { kind: KindFilter }) {
  const top = useTop(props.kind);
  const { cards } = top;
  const hash = useLocation({ select: (l) => l.hash });
  let body;
  if (cards.length) {
    body = (
      <WindowList ids={cards.map(cardKey)}>
        <VirtualGrid
          items={cards}
          keyOf={cardKey}
          keep={cards.find((card) => anchor(card) === hash)?.item.id}
          className={GRID}
          render={(card) => (
            <div id={anchor(card)} className="min-w-0">
              <TitleCard card={card} sizes={GRID_SIZES} dimSeen />
            </div>
          )}
        />
      </WindowList>
    );
  } else if (top.missing) {
    body = (
      <EmptyState title="Топы ещё не собраны">
        Их раз в месяц собирает задача в репозитории с данными.
      </EmptyState>
    );
  } else {
    body = <p className={NOTE}>Загружаю…</p>;
  }
  return (
    <>
      <PlaceTitle name="Топ-250" />
      {body}
    </>
  );
}
