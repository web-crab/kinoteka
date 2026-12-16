import { useCatalog, useRecent, useViewState } from '../../app/context';
import { useSearchPlace } from '../../app/nav';
import { addQuery } from '../../shared/domain/recent';
import { emptyState, visibleItems } from '../../shared/domain/filters';
import { statusInfo } from '../../shared/domain/labels';
import { CatalogGrid } from './CatalogGrid';
import { EmptyState } from '../../shared/ui/EmptyState';
import { Header } from './Header';
import { SearchHome } from './SearchHome';
import { SearchResults } from './SearchResults';
import { PlaceTitle } from './PlaceTitle';

const START_HINT =
  'Начните печатать название в поиске сверху, выберите фильм и список, в который его положить.';

function CatalogSection() {
  const { catalog } = useCatalog();
  const [view] = useViewState();
  const items = visibleItems(catalog, view);
  if (items.length) return <CatalogGrid items={items} />;
  switch (emptyState(catalog, view)) {
    case 'tags':
      return (
        <EmptyState title="Ничего с такими тегами">
          Снимите часть тегов в фильтре сверху.
        </EmptyState>
      );
    case 'section':
      return <EmptyState title="Здесь пока пусто">{START_HINT}</EmptyState>;
    case 'catalog':
      return <EmptyState title="Каталог пуст">{START_HINT}</EmptyState>;
  }
}

/** On a computer, the list's title over the grid; on a phone the bottom bar names it. */
function SectionTitle() {
  const { catalog } = useCatalog();
  const [view] = useViewState();
  return (
    <PlaceTitle
      name={statusInfo(view.st).name}
      count={visibleItems(catalog, view).length}
      className="hidden lg:block"
    />
  );
}

/**
 * The catalog: the navigation (a header and a bottom bar on a phone, a left column on a
 * computer), then the section, the search page or the search results.
 */
export function CatalogScreen(props: { q: string; onQ(q: string): void }) {
  const { searching } = useSearchPlace();
  const [, setRecent] = useRecent();
  const typed = props.q.trim() !== '';
  // Any click among the results means the query was worth it: the search remembers it.
  const remember = () => {
    if (searching && typed) setRecent((r) => addQuery(r, props.q));
  };
  return (
    <div className="lg:grid lg:grid-cols-[248px_minmax(0,1fr)]">
      <Header q={props.q} onQ={props.onQ} />
      <main
        className="min-w-0 px-4 pt-4 pb-28 lg:px-6 lg:pt-5 lg:pb-20"
        onClick={remember}
      >
        {searching ? (
          typed ? (
            <SearchResults q={props.q} />
          ) : (
            <SearchHome onQ={props.onQ} />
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
