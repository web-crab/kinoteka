import {
  useCatalog,
  useRecent,
  useSearchPlace,
  useViewState,
} from '../../app/context';
import { addQuery } from '../../shared/domain/recent';
import { emptyState, visibleItems } from '../../shared/domain/filters';
import { statusInfo } from '../../shared/domain/labels';
import { CatalogGrid } from './CatalogGrid';
import { EmptyState } from '../../shared/ui/EmptyState';
import { Header } from './Header';
import { SearchHome } from './SearchHome';
import { SearchResults } from './SearchResults';
import { PlaceTitle } from './PlaceTitle';

function CatalogSection() {
  const { catalog } = useCatalog();
  const [view] = useViewState();
  const items = visibleItems(catalog, view);
  if (items.length) return <CatalogGrid items={items} />;
  // An empty list, or tags that match nothing, say nothing: the list's title counts 0.
  if (emptyState(catalog, view) !== 'catalog') return null;
  return (
    <EmptyState title="Каталог пуст">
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
  const [view] = useViewState();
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
