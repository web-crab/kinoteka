import { useCatalog, useRecent } from '../../app/context';
import { useSearchPlace } from '../../app/nav';
import { recentTitles } from '../../shared/domain/recent';
import type { Item } from '../../shared/domain/types';
import { useSearchFound } from './useSearchFound';

/**
 * What the type and tag filters count beyond the own titles of the place: the TMDB titles
 * of a query, or on the empty search page its recent titles.
 */
export function usePlaceExtra(q: string): {
  searching: boolean;
  extra: readonly Item[];
} {
  const { catalog } = useCatalog();
  const [recent] = useRecent();
  const { searching } = useSearchPlace();
  const found = useSearchFound(q);
  const home = searching && q.trim() === '';
  return {
    searching,
    extra: home ? recentTitles(catalog.items, recent.titles) : found.items,
  };
}
