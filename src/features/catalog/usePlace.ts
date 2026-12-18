import { useCatalog, useCatalogPlace, useRecent } from '../../app/context';
import { recentTitles } from '../../shared/domain/recent';
import type { Item } from '../../shared/domain/types';
import { useSearchFound, type SearchFound } from './useSearchFound';

/** Where the catalog is, as the filters and the results see it. */
export interface Place {
  searching: boolean;
  /** The query the filters count: a list does not see the one waiting in the field. */
  q: string;
  /** What the filters count beyond the own titles: the TMDB titles of the query, or on the empty search page its recent titles. */
  extra: readonly Item[];
  /** The TMDB search of the field's query. */
  found: SearchFound;
}

/**
 * The place, computed once for the whole screen. The search keeps running for a query
 * waiting under a list, so going back to it finds the results and the counts already there.
 */
export function usePlace(q: string): Place {
  const { catalog } = useCatalog();
  const [recent] = useRecent();
  const { searching } = useCatalogPlace();
  const found = useSearchFound(q);
  const typed = q.trim() !== '';
  let extra: readonly Item[] = [];
  if (searching)
    extra = typed ? found.items : recentTitles(catalog.items, recent.titles);
  return { searching, q: searching ? q : '', extra, found };
}
