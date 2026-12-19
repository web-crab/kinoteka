import { useCatalog, useCatalogPlace, useRecent } from '../../app/context';
import { recentTitles } from '../../shared/domain/recent';
import type { Item } from '../../shared/domain/types';
import { useSearchFound, type SearchFound } from './useSearchFound';

/** Where the catalog is, as the filters and the results see it. */
export interface Place {
  searching: boolean;
  /** The search's query; '' on a list. */
  q: string;
  /** What the filters count beyond the own titles: the TMDB titles of the query, or on the empty search page its recent titles. */
  extra: readonly Item[];
  /** The TMDB search of the field's query. */
  found: SearchFound;
}

/**
 * The place, computed once for the whole screen.
 */
export function usePlace(): Place {
  const { catalog } = useCatalog();
  const [recent] = useRecent();
  const { searching, q } = useCatalogPlace();
  const found = useSearchFound(q);
  const typed = q.trim() !== '';
  let extra: readonly Item[] = [];
  if (searching)
    extra = typed ? found.items : recentTitles(catalog.items, recent.titles);
  return { searching, q, extra, found };
}
