import { useCards } from '../../shared/cards';
import type { KindFilter } from '../../shared/domain/types';
import { useTopItems } from '../../shared/memory/queries';
import { EmptyState } from '../../shared/ui/EmptyState';
import { GRID, GRID_SIZES } from '../../shared/ui/grid';
import { PlaceTitle } from './PlaceTitle';
import { TitleCard } from './TitleCard';

const NOTE = 'm-0 text-base leading-tight text-mauve-400';

/**
 * The 250 best of a type or of all as cards, the best first, own titles with their list;
 * the type is chosen in «Тип», as a list's. A card's number is its place here: in «Всё» a
 * film may be 12th and 40th among films. Each card stands in a block named by its id: the
 * window's «№ 118 в топ-250» scrolls there. The tops come with the IMDb memory; before its
 * first monthly build, there are none.
 */
export function TopList(props: { kind: KindFilter }) {
  const top = useTopItems(props.kind);
  const { cards } = useCards(top.items, { top: props.kind, status: true });
  let body;
  if (cards.length) {
    body = (
      <div className={GRID}>
        {cards.map((card) => (
          <div
            key={card.item.id}
            id={`tmdb-${card.item.tmdb}`}
            className="min-w-0"
          >
            <TitleCard card={card} sizes={GRID_SIZES} />
          </div>
        ))}
      </div>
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
