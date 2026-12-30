import { useNavigate } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { useCfg } from '../../app/context';
import { useCards } from '../../shared/cards';
import { readFind } from '../../shared/domain/place';
import type { Card } from '../../shared/domain/card';
import type { Search } from '../../shared/search';
import { CatalogGrid } from './CatalogGrid';
import { MoreButton } from './MoreButton';
import { PeopleGrid } from './PeopleGrid';
import { NOTE } from '../../shared/ui/Block';
import { FoldButton } from '../../shared/ui/FoldButton';
import { NoKey } from '../../shared/ui/NoKey';
import { SearchBlock } from './SearchBlock';
import { CardRow } from './Shelf';

/** Своих в свёрнутом ряду — как на полке главной. */
const ROW = 5;

/**
 * Свои записи по запросу: ряд полки, на телефоне он листается вбок. Их больше — «Все N» в строке
 * названия показывает все сеткой (их бывают сотни: рисуются только строки у экрана), «Свернуть»
 * на том же месте убирает. Раскрыты ли они, держит адрес: после «Назад» страница той же высоты,
 * и прокрутка попадает на место.
 */
function Own(props: { cards: readonly Card[]; all: boolean }) {
  const { cards } = props;
  const navigate = useNavigate();
  const more = cards.length > ROW;
  const all = more && props.all;
  return (
    <SearchBlock
      title="В коллекции"
      aside={
        more && (
          <FoldButton
            beside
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
        )
      }
    >
      {all ? (
        <CatalogGrid cards={cards} long />
      ) : (
        <CardRow cards={cards.slice(0, ROW)} />
      )}
    </SearchBlock>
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
      {own.length > 0 && <Own cards={own} all={props.all} />}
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
