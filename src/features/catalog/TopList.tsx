import { useLocation } from '@tanstack/react-router';
import { TitleList } from '../../app/PageLinks';
import { useTop } from '../../shared/cards';
import type { Card } from '../../shared/domain/card';
import { kindSearch } from '../../shared/domain/place';
import type { KindFilter } from '../../shared/domain/types';
import { useTopCounts } from '../../shared/memory/queries';
import { NOTE } from '../../shared/ui/Block';
import { EmptyState } from '../../shared/ui/EmptyState';
import { GRID, GRID_SIZES } from '../../shared/ui/grid';
import { KindPanel, KindRow, KindTabs } from './KindTabs';
import { PlaceTitle } from './PlaceTitle';
import { TitleCard } from './TitleCard';
import { VirtualGrid } from './VirtualGrid';

const cardKey = (card: Card) => card.item.id;
const anchor = (card: Card) => `tmdb-${card.item.tmdb}`;

/**
 * 250 лучших типа или всех карточками, лучшие первыми, свои записи — со своим списком; тип
 * выбирают вкладками под названием. Номер карточки — её место здесь: во «Всё» фильм бывает
 * 12-м, а среди фильмов 40-м. Рисуются только ряды у экрана; у блока карточки id записи, и
 * ряд того, кого назвал адрес («# 118 в топ-250» со страницы фильма), нарисован всегда:
 * роутер прокручивает к нему. Топы приходят с памятью IMDb; до её первой сборки их нет.
 */
export function TopList(props: { kind: KindFilter }) {
  const top = useTop(props.kind);
  const { cards } = top;
  const counts = useTopCounts();
  const hash = useLocation({ select: (l) => l.hash });
  let body;
  if (cards.length) {
    body = (
      <TitleList ids={cards.map(cardKey)}>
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
      </TitleList>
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
      <KindRow page="top">
        <KindTabs now={props.kind} counts={counts} search={kindSearch} />
      </KindRow>
      <KindPanel kind={props.kind}>{body}</KindPanel>
    </>
  );
}
