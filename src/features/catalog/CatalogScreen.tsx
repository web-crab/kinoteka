import { useCatalog, useViewState } from '../../app/context';
import { emptyState, visibleItems } from '../../shared/domain/filters';
import { statusInfo } from '../../shared/domain/labels';
import { CatalogGrid } from './CatalogGrid';
import { EmptyState } from '../../shared/ui/EmptyState';
import { Header } from './Header';
import { SearchResults } from './SearchResults';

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

/**
 * On a computer, the title over the grid: the list and how many titles are shown.
 * It shares the logo's size and top (main's pt-5 = the column's py-5), so both sit on one line.
 */
function SectionTitle() {
  const { catalog } = useCatalog();
  const [view] = useViewState();
  return (
    <h2 className="m-0 mb-5 hidden font-display text-2xl leading-[1.05] font-bold tracking-[-0.01em] lg:block">
      {statusInfo(view.st).name}{' '}
      <span className="text-accent">{visibleItems(catalog, view).length}</span>
    </h2>
  );
}

/**
 * The catalog: the navigation (a header and a bottom bar on a phone, a left column on a
 * computer), then the section or the search results.
 */
export function CatalogScreen(props: { q: string; onQ(q: string): void }) {
  return (
    <div className="lg:grid lg:grid-cols-[248px_minmax(0,1fr)]">
      <Header q={props.q} onQ={props.onQ} />
      <main className="min-w-0 px-4 pt-4 pb-28 lg:px-6 lg:pt-5 lg:pb-20">
        {props.q ? (
          <SearchResults q={props.q} />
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
