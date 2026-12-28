import { TitleList } from '../../app/PageLinks';
import type { Card } from '../../shared/domain/card';
import type { Item } from '../../shared/domain/types';
import { SECTION_HEAD } from '../../shared/ui/Block';
import { GRID, GRID_SIZES } from '../../shared/ui/grid';
import { GhostCard, TitleCard } from './TitleCard';
import { VirtualGrid } from './VirtualGrid';

const cardKey = (card: Card) => card.item.id;

/**
 * Записи карточками в сетке списка, готовые от `useCards`. С именем — раздел под небольшим
 * заголовком, без записей его нет (блоки страницы фильма). `long` — список, в котором бывают
 * сотни (статус, тег, свои записи в поиске): рисуются только ряды у экрана.
 */
export function CatalogGrid(props: {
  cards: readonly Card[];
  name?: string;
  /** Id записи открытой страницы: её карточка приглушена и ничего не открывает. */
  current?: string;
  /** Карточка открывает запись вместо открытой: «Назад» минует их все. */
  replace?: boolean;
  onOpen?(item: Item): void;
  long?: boolean;
  /** Сколько записей ещё в пути: у `long` в конце столько же заглушек. */
  ghosts?: number;
  /** Виденное приглушено (`TitleCard`). */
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
  // У страниц карточек — стрелки к другим записям этой сетки.
  const ids = props.cards.map(cardKey);
  if (props.long) {
    return (
      <TitleList ids={ids}>
        <VirtualGrid
          items={[
            ...props.cards,
            ...Array.from({ length: props.ghosts ?? 0 }, (_, i) => i),
          ]}
          keyOf={(c) => (typeof c === 'number' ? `ghost-${c}` : cardKey(c))}
          className={GRID}
          render={(c) => (typeof c === 'number' ? <GhostCard /> : card(c))}
        />
      </TitleList>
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
    <TitleList ids={ids}>
      <div className={GRID}>{props.cards.map(card)}</div>
    </TitleList>
  );
}
