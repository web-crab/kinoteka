import { useLocation } from '@tanstack/react-router';
import { TitleList } from '../../app/PageLinks';
import { useTop } from '../../shared/cards';
import type { Card } from '../../shared/domain/card';
import {
  kindOf,
  orderOf,
  refineOf,
  type ListSearch,
} from '../../shared/domain/place';
import { chipGroups, refineCards, sortCards } from '../../shared/domain/refine';
import { EmptyState } from '../../shared/ui/EmptyState';
import { GRID, GRID_SIZES } from '../../shared/ui/grid';
import { KindPanel } from './KindTabs';
import { ListHead } from './ListHead';
import { PlaceTitle } from './PlaceTitle';
import { TitleCard } from './TitleCard';
import { VirtualGrid } from './VirtualGrid';

const cardKey = (card: Card) => card.item.id;
const anchor = (card: Card) => `tmdb-${card.item.tmdb}`;

/**
 * 250 лучших типа или всех карточками, лучшие первыми, свои записи — со своим списком; тип
 * выбирают вкладками под названием, без чисел: в каждом по 250. Фильтры и порядок — как у
 * списка, но места они не меняют. Номер карточки — её место
 * здесь: во «Всё» фильм бывает 12-м, а среди фильмов 40-м. Рисуются только ряды у экрана; у
 * блока карточки id записи, и ряд того, кого назвал адрес («# 118 в топ-250» со страницы
 * фильма), нарисован всегда: роутер прокручивает к нему. Топы приходят с памятью IMDb, её ждёт
 * экран загрузки; до её первой сборки их нет.
 */
export function TopList({ search }: { search: ListSearch }) {
  const kind = kindOf(search);
  const refine = refineOf(search);
  const top = useTop(kind);
  const cards = sortCards(
    refineCards(top.cards, refine, kind),
    orderOf(search),
  );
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
  }
  return (
    <>
      <ListHead
        title={<PlaceTitle name="Топ-250" />}
        search={search}
        first="Лучшие"
        // Признаны здесь все: этого выбора у топа нет (`readTop`).
        groups={chipGroups(top.cards, refine, kind).filter(
          (g) => g.key !== 'best',
        )}
      />
      <KindPanel kind={kind}>{body}</KindPanel>
    </>
  );
}
