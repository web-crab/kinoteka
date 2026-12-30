import { useNavigate } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { useCfg } from '../../app/context';
import { useCards } from '../../shared/cards';
import { readFind } from '../../shared/domain/place';
import type { Card } from '../../shared/domain/card';
import { useColumns } from '../../shared/lib/useColumns';
import type { Search } from '../../shared/search';
import { CatalogGrid } from './CatalogGrid';
import { MoreButton } from './MoreButton';
import { PeopleGrid } from './PeopleGrid';
import { NOTE } from '../../shared/ui/Block';
import { FoldButton } from '../../shared/ui/FoldButton';
import { NoKey } from '../../shared/ui/NoKey';
import { GRID, GRID_SIZES } from '../../shared/ui/grid';
import { SearchBlock } from './SearchBlock';
import { TitleCard } from './TitleCard';

/** Больше всего колонок у сетки записей. */
const WIDEST = 5;

/**
 * Свои записи по запросу: один ряд, как и люди под ними; «Все N» показывает остальные (их
 * бывают сотни: рисуются только ряды у экрана), «Свернуть» убирает. Раскрыт ли ряд, держит
 * адрес: после «Назад» страница той же высоты, и прокрутка попадает на место.
 */
function OwnRow(props: { cards: readonly Card[]; all: boolean }) {
  const { cards, all } = props;
  const navigate = useNavigate();
  const [columns, grid] = useColumns();
  // Пока сетка не измерена (до первой отрисовки) — не больше самого широкого ряда: своих
  // записей на одну букву сотни.
  const row = columns || Math.min(cards.length, WIDEST);
  return (
    <>
      {all ? (
        <CatalogGrid cards={cards} long />
      ) : (
        <div ref={grid} className={GRID}>
          {cards.slice(0, row).map((c) => (
            <TitleCard key={c.item.id} card={c} sizes={GRID_SIZES} />
          ))}
        </div>
      )}
      {cards.length > row && (
        <FoldButton
          open={all}
          count={cards.length}
          onClick={() =>
            void navigate({
              to: '/search',
              search: (s) => ({ ...readFind(s), all: !all || undefined }),
              replace: true,
              resetScroll: false,
            })
          }
        />
      )}
    </>
  );
}

/** Что нашлось, одной строкой для чтения с экрана: сама выдача меняется молча. */
function heard(own: number, people: number, found: number) {
  const parts = [
    own && `в коллекции ${own}`,
    people && `люди ${people}`,
    found && `в каталоге ${found}`,
  ].filter(Boolean);
  return parts.length ? `Показано: ${parts.join(', ')}` : 'Ничего не нашлось';
}

/**
 * Сначала свои записи, один ряд; затем люди, которых нашёл TMDB, тоже один ряд; затем вся
 * выдача TMDB, свои записи среди неё, по двадцать: «Ещё» просит следующую страницу. Тип
 * действует на записи, люди остаются при любом. Чисел у названий разделов нет: у TMDB число
 * известно только для прочитанных страниц, а свёрнутый ряд говорит своё на «Все N».
 */
export function SearchResults(props: {
  search: Search;
  /** Свои записи раскрыты. */
  all: boolean;
}) {
  const hasKey = useCfg().tmdb !== '';
  const { search } = props;
  const { query, current, people } = search;
  const own = useCards(search.own, { status: true }).cards;
  const found = useCards(search.found, { status: true }).cards;

  let tmdb: ReactNode = null;
  if (current && !found.length && !search.more && people.length) {
    // TMDB нашёл только людей: блока записей с «Пока ничего» под ними нет.
    tmdb = null;
  } else if (!hasKey) {
    tmdb = (
      <NoKey>Чтобы искать по базе фильмов, добавьте ключ в настройках.</NoKey>
    );
  } else if (query.length >= 2) {
    tmdb = (
      <SearchBlock title="В каталоге" stale={search.stale}>
        {found.length ? (
          <CatalogGrid cards={found} />
        ) : (
          // Не пришло или спрашивают ещё раз — всё говорит кнопка.
          !search.failed &&
          (current || !search.more) && (
            <p className={NOTE}>
              {!current
                ? 'Ищу…'
                : search.more
                  ? 'Пока ничего'
                  : 'Ничего не нашлось'}
            </p>
          )
        )}
        {search.more && (
          <MoreButton
            busy={search.loadingMore}
            failed={search.failed && 'Каталог не загрузился'}
            onClick={search.more}
            apart={!search.failed || found.length > 0}
          />
        )}
      </SearchBlock>
    );
  }

  return (
    <>
      {own.length > 0 && (
        <SearchBlock title="В коллекции">
          <OwnRow cards={own} all={props.all} />
        </SearchBlock>
      )}
      {people.length > 0 && (
        <SearchBlock title="Люди" stale={search.stale}>
          <PeopleGrid people={people} row />
        </SearchBlock>
      )}
      {tmdb}
      <p role="status" className="sr-only">
        {current &&
          !search.failed &&
          heard(own.length, people.length, found.length)}
      </p>
    </>
  );
}
