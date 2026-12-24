import { useCatalog, useCatalogPlace, useRecent } from '../../app/context';
import { recentTitles } from '../../shared/domain/recent';
import type { Item } from '../../shared/domain/types';
import { useSearch, type Search } from '../../shared/search';

/** Where the catalog is, as the filters and the results see it. */
export interface Place {
  searching: boolean;
  /** The search's query; '' on a list. */
  q: string;
  /** What the filters count beyond the own titles: the TMDB titles of the query, or on the empty search page its recent titles. */
  extra: readonly Item[];
  /** The search of the field's query: own titles and TMDB's. */
  search: Search;
}

/**
 * The place, computed once for the whole screen.
 */
export function usePlace(): Place {
  const { catalog } = useCatalog();
  const [recent] = useRecent();
  const { searching, q, view } = useCatalogPlace();
  const search = useSearch(q, view.kd);
  const typed = q.trim() !== '';
  let extra: readonly Item[] = [];
  if (searching)
    extra = typed ? search.items : recentTitles(catalog.items, recent.titles);
  return { searching, q, extra, search };
}
