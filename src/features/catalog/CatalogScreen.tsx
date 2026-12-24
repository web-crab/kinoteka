import { useMatch } from '@tanstack/react-router';
import type { MouseEvent } from 'react';
import { useCatalog, useCatalogPlace, useServices } from '../../app/context';
import { useCards } from '../../shared/cards';
import { useWide } from '../../shared/lib/useWide';
import {
  queriesOf,
  queryMessage,
  rememberQuery,
} from '../../shared/domain/recent';
import { kindMatches, visibleItems } from '../../shared/domain/filters';
import { orderOf, refineOf } from '../../shared/domain/place';
import {
  chipGroups,
  countKinds,
  refineCards,
  sortCards,
} from '../../shared/domain/refine';
import { CatalogGrid } from './CatalogGrid';
import { EmptyState } from '../../shared/ui/EmptyState';
import { PAGE } from '../../shared/ui/grid';
import { cx } from '../../shared/lib/cx';
import { Header } from './Header';
import { Home } from './Home';
import { SearchHome } from './SearchHome';
import { SearchResults } from './SearchResults';
import { TopList } from './TopList';
import { ListHead } from './ListHead';
import { usePlace } from './usePlace';

/**
 * A list: its head (the title, the type, the filters, the order) and its cards. The title
 * counts the cards of the place of every type. The filters are the type's own
 * (`refineFor`): its cards are narrowed by them and put in order, the type's tab counts
 * what they leave, the other tabs what their own types would show. All of it over cards,
 * in memory.
 */
function CatalogList() {
  const { catalog } = useCatalog();
  const place = useCatalogPlace();
  const { st, kd } = place.view;
  const { tag } = place;
  // The titles of every type: the head counts them all. A tag's list holds titles of
  // every list: each card says which.
  const { cards: all } = useCards(
    visibleItems(catalog, { st, kd: 'all' }, tag),
    { status: tag !== undefined },
  );
  const refine = refineOf(place);
  const ofKind = all.filter((c) => kindMatches(c.item, kd));
  const cards = sortCards(refineCards(ofKind, refine, kd), orderOf(place));
  return (
    <>
      <ListHead
        count={all.length}
        kinds={countKinds(all, refine)}
        groups={chipGroups(ofKind, refine, kd)}
      />
      {cards.length ? (
        <CatalogGrid cards={cards} long />
      ) : // Пустой список и выбор без совпадений молчат: всё говорят счётчики. Слова есть у
      // пустого каталога и у пустого своего списка: новый открывается таким, и отсюда не
      // видно, как его наполнить.
      catalog.items.length ? (
        tag !== undefined &&
        !all.length && (
          <EmptyState title="В списке пусто">
            Откройте фильм или сериал из кинотеки и нажмите «+ Список».
          </EmptyState>
        )
      ) : (
        <EmptyState title="Кинотека пуста">
          Начните печатать название в поиске сверху, выберите фильм и список, в
          который его положить.
        </EmptyState>
      )}
    </>
  );
}

/**
 * The catalog: the navigation (a header and a bottom bar on a phone, a left column on a
 * computer), then the section, the search page, the search results or a top.
 */
export function CatalogScreen() {
  const place = usePlace();
  const { searching, q } = place;
  const { top, home } = useCatalogPlace();
  const store = useServices().catalog;
  const typed = q.trim() !== '';
  // Under the window the list is out of reach; on a phone the window covers the header too.
  // Only whether there is one: a step from window to window leaves the catalog as it was.
  const covered =
    useMatch({ from: '/_window', shouldThrow: false, select: () => true }) ===
    true;
  const wide = useWide();
  // A card opened from the results (a title, a person) means the query was worth it: the
  // search remembers it, in the data file, for every device. Not a button («Ещё», a corner):
  // each change of the data file is a save. The newest query again is no change to save.
  const remember = (e: MouseEvent) => {
    if (!searching || !typed) return;
    if (!(e.target as Element).closest('a[href]')) return;
    if (queriesOf(store.get().catalog)[0] === q.trim()) return;
    store.change(rememberQuery(q), queryMessage.remember(q), { quiet: true });
  };
  return (
    <div className="lg:grid lg:grid-cols-[248px_minmax(0,1fr)]">
      <Header place={place} inert={covered && !wide} />
      <main
        className={cx(PAGE, 'pt-4 pb-28 lg:pt-5 lg:pb-20')}
        onClick={remember}
        inert={covered}
      >
        {home ? (
          <Home />
        ) : top ? (
          <TopList kind={top} />
        ) : searching ? (
          typed ? (
            <SearchResults search={place.search} />
          ) : (
            <SearchHome />
          )
        ) : (
          <CatalogList />
        )}
      </main>
    </div>
  );
}
