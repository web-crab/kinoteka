import { useMatch } from '@tanstack/react-router';
import type { MouseEvent } from 'react';
import { useCatalog, useCatalogPlace, useServices } from '../../app/context';
import { useCards } from '../../shared/cards';
import type { Card } from '../../shared/domain/card';
import { useWide } from '../../shared/lib/useWide';
import {
  queriesOf,
  queryMessage,
  rememberQuery,
} from '../../shared/domain/recent';
import { visibleItems } from '../../shared/domain/filters';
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
 * A list: its head (the title, the type, the filters, the order) and its cards. The cards
 * of the place of every type are narrowed by the filters (the title and the types count
 * those), then by the type (the filters count those), and put in order: all of it over
 * cards, in memory.
 */
function CatalogList() {
  const { catalog } = useCatalog();
  const place = useCatalogPlace();
  const { view } = place;
  const refine = refineOf(place);
  const ofKind = (cards: readonly Card[]) =>
    view.kd === 'all' ? cards : cards.filter((c) => c.item.kind === view.kd);
  // A tag's list holds titles of every list: each card says which.
  const { cards: all } = useCards(
    visibleItems(catalog, { ...view, kd: 'all' }),
    { status: view.all === true },
  );
  const refined = refineCards(all, refine);
  const cards = sortCards(ofKind(refined), orderOf(place));
  return (
    <>
      <ListHead
        count={refined.length}
        kinds={countKinds(refined)}
        groups={chipGroups(ofKind(all), refine)}
      />
      {cards.length ? (
        <CatalogGrid cards={cards} long />
      ) : (
        // An empty list, or a choice that matches nothing, says nothing: the counts do.
        // Only an empty catalog has a message.
        !catalog.items.length && (
          <EmptyState title="Кинотека пуста">
            Начните печатать название в поиске сверху, выберите фильм и список,
            в который его положить.
          </EmptyState>
        )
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
