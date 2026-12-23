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
import { visibleItems } from '../../shared/domain/filters';
import { statusInfo } from '../../shared/domain/labels';
import { CatalogGrid } from './CatalogGrid';
import { EmptyState } from '../../shared/ui/EmptyState';
import { PAGE } from '../../shared/ui/grid';
import { cx } from '../../shared/lib/cx';
import { Header } from './Header';
import { Home } from './Home';
import { SearchHome } from './SearchHome';
import { SearchResults } from './SearchResults';
import { TopList } from './TopList';
import { PlaceTitle } from './PlaceTitle';
import { usePlace } from './usePlace';

function CatalogSection() {
  const { catalog } = useCatalog();
  const { view } = useCatalogPlace();
  const { cards } = useCards(visibleItems(catalog, view));
  if (cards.length) return <CatalogGrid cards={cards} long />;
  // An empty list, or tags that match nothing, say nothing: the list's title counts 0.
  // Only an empty catalog has a message.
  if (catalog.items.length) return null;
  return (
    <EmptyState title="Кинотека пуста">
      Начните печатать название в поиске сверху, выберите фильм и список, в
      который его положить.
    </EmptyState>
  );
}

/**
 * On a computer, the list's title over the grid. On a phone the bottom bar names the list,
 * so the title shows only at 0: an empty page needs it to say why.
 */
function SectionTitle() {
  const { catalog } = useCatalog();
  const { view } = useCatalogPlace();
  const count = visibleItems(catalog, view).length;
  return (
    <PlaceTitle
      name={statusInfo(view.st).name}
      count={count}
      className={count ? 'hidden lg:block' : undefined}
    />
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
          <>
            <SectionTitle />
            <CatalogSection />
          </>
        )}
      </main>
    </div>
  );
}
