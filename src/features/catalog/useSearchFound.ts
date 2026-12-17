import { useCatalog } from '../../app/context';
import type { Item } from '../../shared/domain/types';
import { useDebounced } from '../../shared/lib/useDebounced';
import type { PersonRef } from '../../shared/tmdb/map';
import { useSearchItems } from '../../shared/tmdb/queries';

/**
 * TMDB titles of the search that are not in the catalog, of any kind, and the people it found.
 * `current` is false while the debounce or the request runs: the results would belong to
 * another query, so `items` and `people` stay empty until then.
 */
export interface SearchFound {
  query: string;
  current: boolean;
  items: Item[];
  people: PersonRef[];
  error: Error | null;
}

export function useSearchFound(q: string): SearchFound {
  const { catalog } = useCatalog();
  const query = q.trim();
  const debounced = useDebounced(query, 350);
  const search = useSearchItems(debounced);
  const current = debounced === query && !search.pending;
  const own = new Set(catalog.items.map((i) => i.id));
  const items: Item[] = current
    ? search.items.filter((i) => !own.has(i.id))
    : [];
  const people = current ? search.people : [];
  return { query, current, items, people, error: search.error };
}
