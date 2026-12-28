import { useLocation } from '@tanstack/react-router';
import { TitleList } from '../../app/PageLinks';
import { useTop } from '../../shared/cards';
import type { Item, KindFilter } from '../../shared/domain/types';
import { EmptyState } from '../../shared/ui/EmptyState';
import { GRID, GRID_SIZES } from '../../shared/ui/grid';
import { PlaceTitle } from './PlaceTitle';
import { TitleCard } from './TitleCard';
import { VirtualGrid } from './VirtualGrid';

const keyOf = (item: Item) => item.id;
const anchor = (item: Item) => `tmdb-${item.tmdb}`;

const NOTE = 'm-0 text-base leading-tight text-mauve-400';

/**
 * 250 лучших типа или всех карточками, лучшие первыми, свои записи — со своим списком; тип
 * выбирают в «Тип». Номер карточки — её место здесь: во «Всё» фильм бывает 12-м, а среди
 * фильмов 40-м. Рисуются только ряды у экрана; у блока карточки id записи, и ряд того, кого
 * назвал адрес («# 118 в топ-250» со страницы фильма), нарисован всегда: роутер прокручивает
 * к нему. Топы приходят с памятью IMDb; до её первой сборки их нет.
 */
export function TopList(props: { kind: KindFilter }) {
  const top = useTop(props.kind);
  const { items, cardOf } = top;
  const hash = useLocation({ select: (l) => l.hash });
  let body;
  if (items.length) {
    body = (
      <TitleList ids={items.map(keyOf)}>
        <VirtualGrid
          items={items}
          keyOf={keyOf}
          keep={items.find((item) => anchor(item) === hash)?.id}
          className={GRID}
          render={(item) => (
            <div id={anchor(item)} className="min-w-0">
              <TitleCard
                card={cardOf(item)}
                sizes={GRID_SIZES}
                eager
                dimSeen
              />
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
      {body}
    </>
  );
}
