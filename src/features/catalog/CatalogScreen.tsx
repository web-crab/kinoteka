import { lazy, Suspense } from 'react';
import { useCatalog, useViewState } from '../../app/context';
import { emptyState, visibleItems } from '../../shared/domain/filters';
import { CatalogGrid } from './CatalogGrid';
import { EmptyState } from '../../shared/ui/EmptyState';
import { Header } from './Header';
import { SearchResults } from './SearchResults';

const START_HINT =
  'Начните печатать название в поиске сверху, выберите фильм и список, в который его положить.';

export function CatalogSection() {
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

// TEMPORARY: header layout variants, dev server only (not in tests or the build).
const DevCatalog =
  import.meta.env.DEV && import.meta.env.MODE !== 'test'
    ? lazy(() => import('../../dev/DevCatalog'))
    : null;

/** The catalog: header with search and filters, then the section or the search results. */
export function CatalogScreen(props: { q: string; onQ(q: string): void }) {
  const current = (
    <>
      <Header q={props.q} onQ={props.onQ} />
      <main className="mx-auto max-w-[1240px] px-4 pt-4 pb-20">
        {props.q ? <SearchResults q={props.q} /> : <CatalogSection />}
      </main>
    </>
  );
  if (!DevCatalog) return current;
  return (
    <Suspense fallback={current}>
      <DevCatalog q={props.q} onQ={props.onQ} current={current} />
    </Suspense>
  );
}
