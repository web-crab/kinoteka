import { useNavigate } from '@tanstack/react-router';
import { ChevronDown } from 'lucide-react';
import type { ReactNode } from 'react';
import { useCfg, useRecent } from '../../app/context';
import { useCards } from '../../shared/cards';
import { readFind } from '../../shared/domain/place';
import { addTitle } from '../../shared/domain/recent';
import type { Card } from '../../shared/domain/card';
import type { Item } from '../../shared/domain/types';
import { useColumns } from '../../shared/lib/useColumns';
import type { Search } from '../../shared/search';
import { CatalogGrid } from './CatalogGrid';
import { PeopleGrid } from './PeopleGrid';
import { PlaceTitle } from './PlaceTitle';
import { cx } from '../../shared/lib/cx';
import { FoldButton } from '../../shared/ui/FoldButton';
import { buttonClass } from '../../shared/ui/buttonClass';
import { EmptyState } from '../../shared/ui/EmptyState';
import { GRID, GRID_SIZES } from '../../shared/ui/grid';
import { TitleCard } from './TitleCard';

/**
 * «Ещё»: следующая порция списка TMDB. Пока она в пути, кнопка занята, а не выключена:
 * выключенная гаснет и теряет фокус пульта. Ширина не меняется.
 */
function MoreButton(props: {
  busy: boolean;
  onClick(): void;
  /** Над ней есть карточки: отступ от них. */
  apart: boolean;
}) {
  return (
    <button
      type="button"
      aria-busy={props.busy}
      onClick={() => {
        if (!props.busy) props.onClick();
      }}
      className={buttonClass('ghost', cx('text-sm', props.apart && 'mt-4'))}
    >
      <span className="grid place-items-center">
        <span
          className={cx(
            'col-start-1 row-start-1 inline-flex items-center gap-2',
            props.busy && 'invisible',
          )}
        >
          Ещё
          <ChevronDown size={16} strokeWidth={2.2} aria-hidden="true" />
        </span>
        <span
          className={cx('col-start-1 row-start-1', !props.busy && 'invisible')}
        >
          Загружаю…
        </span>
      </span>
    </button>
  );
}

/**
 * Часть выдачи. Числа у названия нет: у TMDB оно известно только для прочитанных страниц, а
 * свёрнутый ряд говорит, сколько в нём, на «Все N». Развернули его — страница стоит, где была:
 * без `overflow-anchor` браузер держал бы на месте то, что ниже, и увозил бы свои записи.
 */
function Block(props: { title: string; children: ReactNode }) {
  return (
    <section
      aria-label={props.title}
      className="mt-10 [overflow-anchor:none] first:mt-0"
    >
      <PlaceTitle name={props.title} />
      {props.children}
    </section>
  );
}

/** Больше всего колонок у сетки записей. */
const WIDEST = 5;

/**
 * Свои записи по запросу: один ряд, как и люди под ними; «Все N» показывает остальные (их
 * бывают сотни: рисуются только ряды у экрана), «Свернуть» убирает. Раскрыт ли ряд, держит
 * адрес: после «Назад» страница той же высоты, и прокрутка попадает на место.
 */
function OwnRow(props: {
  cards: readonly Card[];
  all: boolean;
  onOpen(item: Item): void;
}) {
  const { cards, all } = props;
  const navigate = useNavigate();
  const [columns, grid] = useColumns();
  // Пока сетка не измерена (до первой отрисовки) — не больше самого широкого ряда: своих
  // записей на одну букву сотни.
  const row = columns || Math.min(cards.length, WIDEST);
  return (
    <>
      {all ? (
        <CatalogGrid cards={cards} onOpen={props.onOpen} long />
      ) : (
        <div ref={grid} className={GRID}>
          {cards.slice(0, row).map((c) => (
            <TitleCard
              key={c.item.id}
              card={c}
              sizes={GRID_SIZES}
              onOpen={props.onOpen}
            />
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

/**
 * Сначала свои записи, один ряд; затем люди, которых нашёл TMDB, тоже один ряд; затем вся
 * выдача TMDB, свои записи среди неё, по двадцать: «Ещё» просит следующую страницу. Тип
 * действует на записи, люди остаются при любом.
 */
export function SearchResults(props: {
  search: Search;
  /** Свои записи раскрыты. */
  all: boolean;
}) {
  const hasKey = useCfg().tmdb !== '';
  const [, setRecent] = useRecent();
  const opened = (item: Item) => setRecent((r) => addTitle(r, item));
  const { search } = props;
  const { query, current, people } = search;
  const own = useCards(search.own, { status: true }).cards;
  const found = useCards(search.found, { status: true }).cards;

  let tmdb: ReactNode = null;
  if (!found.length && people.length) {
    // TMDB нашёл только людей: блока записей с «Пока ничего» под ними нет.
    tmdb = null;
  } else if (!hasKey) {
    tmdb = (
      <EmptyState title="Нужен ключ TMDB">
        Чтобы искать по базе фильмов, добавьте ключ в настройках.
      </EmptyState>
    );
  } else if (query.length >= 2) {
    tmdb = (
      <Block title="Все результаты">
        {found.length ? (
          <CatalogGrid cards={found} onOpen={opened} />
        ) : (
          // Первая страница из одних своих записей молчит: под ней «Ещё».
          !search.more && (
            <p className="m-0 text-base leading-tight text-mauve-400">
              {!current
                ? 'Ищу…'
                : search.error
                  ? search.error.message
                  : 'Пока ничего — продолжайте печатать.'}
            </p>
          )
        )}
        {search.more && (
          <MoreButton
            busy={search.loadingMore}
            onClick={search.more}
            apart={found.length > 0}
          />
        )}
      </Block>
    );
  }

  return (
    <>
      {own.length > 0 && (
        <Block title="Добавлено">
          <OwnRow cards={own} all={props.all} onOpen={opened} />
        </Block>
      )}
      {people.length > 0 && (
        <Block title="Люди">
          <PeopleGrid people={people} row />
        </Block>
      )}
      {tmdb}
    </>
  );
}
