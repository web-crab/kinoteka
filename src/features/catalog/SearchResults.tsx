import { Link, useNavigate } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { useCatalog } from '../../app/context';
import { useCards } from '../../shared/cards';
import { KIND_FILTERS } from '../../shared/domain/labels';
import { readFind } from '../../shared/domain/place';
import type { Item, KindFilter } from '../../shared/domain/types';
import { useHeldAt } from '../../shared/owned';
import type { Search } from '../../shared/search';
import { CatalogGrid } from './CatalogGrid';
import { MoreButton } from './MoreButton';
import { PeopleGrid } from './PeopleGrid';
import { NOTE } from '../../shared/ui/Block';
import { WAY_OUT } from '../../shared/ui/buttonClass';
import { BlankClapper, EmptyScene } from '../../shared/ui/EmptyScene';
import { FoldButton } from '../../shared/ui/FoldButton';
import { SearchBlock } from './SearchBlock';
import { CardRow } from './Shelf';
import { CardsBlank } from './TitleCard';

/** Одну букву TMDB не спрашивают, а своих на неё нет: без слов страница была бы пустой. */
const ONE_LETTER = 'Напишите ещё букву';

const NONE: readonly Item[] = [];

/** Своих в свёрнутом ряду — как на полке главной. */
const ROW = 5;

/**
 * Свои записи по запросу: ряд полки, на телефоне он листается вбок. Их больше — «Все N» в строке
 * названия показывает все сеткой (их бывают сотни: рисуются только строки у экрана), «Свернуть»
 * на том же месте убирает. Раскрыты ли они, держит адрес: после «Назад» страница той же высоты,
 * и прокрутка попадает на место.
 */
function Own(props: { items: readonly Item[]; all: boolean }) {
  const { items } = props;
  const navigate = useNavigate();
  const more = items.length > ROW;
  const all = more && props.all;
  // Карточки собирают только тем, кого покажут: на одну букву своих записей сотни.
  const { cards } = useCards(all ? items : items.slice(0, ROW), {
    status: true,
    own: true,
  });
  return (
    <SearchBlock
      title="В коллекции"
      aside={
        more && (
          <FoldButton
            beside
            open={all}
            count={items.length}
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
        <CardRow cards={cards} scrollId="found-own" />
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
  return parts.length ? `Нашлось: ${parts.join(', ')}` : 'Не припоминаем';
}

/**
 * Сначала свои записи, один ряд; затем люди, которых нашёл TMDB, тоже один ряд; затем вся
 * выдача TMDB, свои записи среди неё, по двадцать: «Ещё» просит следующую страницу. Тип
 * действует на записи, люди остаются при любом. Чисел у названий разделов нет: у TMDB число
 * известно только для прочитанных страниц, а свёрнутый ряд говорит своё на «Все N».
 */
export function SearchResults(props: {
  search: Search;
  kind: KindFilter;
  /** Свои записи раскрыты. */
  all: boolean;
}) {
  const { search, kind } = props;
  const { query, current, people } = search;
  // Раздел своих стоит, только если они были, когда выдачу открыли: сохранённое с карточки ниже
  // вставило бы его сверху, и сетка ушла бы из-под пальца. Каталог пришёл с GitHub позже
  // страницы — смотрим заново.
  const { firstIds } = useCatalog();
  const had = useHeldAt(
    `${kind} ${Boolean(firstIds)} ${query}`,
    () => search.own.length > 0,
  );
  const own = had ? search.own : NONE;
  const found = useCards(search.found, { status: true }).cards;

  // TMDB ответил, и записей у него нет.
  const none = current && !found.length && !search.more;

  let tmdb: ReactNode = null;
  if (none && people.length) {
    // TMDB нашёл только людей: блока записей с «Больше ничего не нашлось» под ними нет.
    tmdb = null;
  } else if (query.length >= 2 && none && !own.length) {
    // Нет нигде — как в пустом списке. Есть своё — под ним хватает строки. Тип переживает смену
    // запроса, и виноват чаще он, а не название: тогда выход — искать без него.
    const only = KIND_FILTERS.find(([k]) => k === kind)![1].toLowerCase();
    tmdb = (
      <EmptyScene
        picture={<BlankClapper />}
        title="Не припоминаем"
        note={
          kind === 'all'
            ? 'Иногда дело в одной букве'
            : `Сейчас ищем только ${only}`
        }
      >
        {kind !== 'all' && (
          <Link
            to="/search"
            search={(now) => ({ q: readFind(now).q })}
            replace
            className={WAY_OUT}
          >
            Искать везде
          </Link>
        )}
      </EmptyScene>
    );
  } else if (query.length >= 2) {
    tmdb = (
      // У прежнего запроса пусто — стоит заготовка, гасить нечего.
      <SearchBlock title="В каталоге" stale={search.stale && found.length > 0}>
        {found.length ? (
          <CatalogGrid cards={found} long />
        ) : !current ? (
          <CardsBlank className="motion-safe:animate-pulse" />
        ) : (
          // Не пришло — всё говорит кнопка.
          !search.failed && (
            <p className={NOTE}>
              {search.more ? 'Пока не попалось' : 'Больше ничего не нашлось'}
            </p>
          )
        )}
        {search.more && (
          <MoreButton
            busy={search.loadingMore}
            failed={search.failed && 'Фильмы задерживаются'}
            onClick={search.more}
            apart={!search.failed || found.length > 0}
          />
        )}
      </SearchBlock>
    );
  } else if (!own.length) {
    tmdb = <p className={NOTE}>{ONE_LETTER}</p>;
  }

  return (
    <>
      {own.length > 0 && <Own items={own} all={props.all} />}
      {people.length > 0 && (
        <SearchBlock title="Люди" stale={search.stale}>
          {/* Другой первый — другие люди: их ряд снова свёрнут. */}
          <PeopleGrid key={people[0]?.id} people={people} row="found-people" />
        </SearchBlock>
      )}
      {tmdb}
      <p role="status" className="sr-only">
        {current &&
          !search.failed &&
          (query.length < 2 && !own.length
            ? ONE_LETTER
            : heard(own.length, people.length, found.length))}
      </p>
    </>
  );
}
