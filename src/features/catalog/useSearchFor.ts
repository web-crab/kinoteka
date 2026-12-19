import { useNavigate } from '@tanstack/react-router';
import { useCatalogPlace } from '../../app/context';
import { searchFor, toSearch, withCatalog } from '../../shared/domain/place';

/**
 * Opens the search for a query. The search is no step of history: the address is replaced.
 * Under a window the window stays (`.` is its own address) with its own part of the address.
 */
export function useSearchFor(): (q: string) => void {
  const navigate = useNavigate();
  const place = useCatalogPlace();
  return (q) => {
    if (place.searching && place.q === q) return;
    void navigate({
      to: '.',
      search: (prev: Record<string, unknown>) =>
        withCatalog(prev, toSearch(searchFor(place, q))),
      replace: true,
      state: true,
    });
  };
}
