import {
  queryOptions,
  skipToken,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useCatalog } from '../app/context';
import { kindMatches, searchCatalog, tagsMatch } from './domain/filters';
import type { Item, View } from './domain/types';
import { useDebounced } from './lib/useDebounced';
import { useOwnedAt } from './owned';
import { useTmdb } from './sources';
import type { TmdbClient } from './tmdb/client';
import { searchResults, type PersonRef } from './tmdb/map';

const HOUR = 60 * 60 * 1000;

function searchOptions(tmdb: TmdbClient | null, q: string) {
  return queryOptions({
    queryKey: ['tmdb', 'search', q],
    queryFn: tmdb ? () => tmdb.search(q) : skipToken,
    staleTime: HOUR,
    // Old searches leave memory after an hour; they are never saved to the disk.
    gcTime: HOUR,
    select: searchResults,
  });
}

/**
 * A search of the catalog and of TMDB: the titles each block shows, chosen; the screen makes
 * them cards (`useCards`) where it draws them, so the catalog screen under the results does
 * not wait on the memory.
 */
export interface Search {
  query: string;
  /**
   * False while the pause for typing or TMDB's answer runs: `items`, `found` and `people`
   * would belong to another query, so they stay empty until then.
   */
  current: boolean;
  /** Own titles of the query, the type and the tags; not those saved from TMDB's below. */
  own: readonly Item[];
  /**
   * TMDB's titles of the query not in the catalog when they came, of any type: what the
   * filters count. One saved from them stays here until the next query (`useOwnedAt`).
   */
  items: readonly Item[];
  /** Those of the type. */
  found: readonly Item[];
  people: readonly PersonRef[];
  error: Error | null;
}

/**
 * The search of a query: own titles at once; TMDB from two letters, after a pause for
 * typing (a query asked before, back from a list, shows at once).
 */
export function useSearch(q: string, view: View): Search {
  const { catalog } = useCatalog();
  const tmdb = useTmdb();
  const client = useQueryClient();
  const query = q.trim();
  const known =
    client.getQueryData(searchOptions(null, query).queryKey) !== undefined;
  const waited = useDebounced(query, 350);
  const asked = known ? query : waited;
  const enabled = tmdb !== null && asked.length >= 2;
  const answer = useQuery(searchOptions(enabled ? tmdb : null, asked));
  const current = asked === query && !(enabled && answer.isPending);
  const owned = useOwnedAt(answer.data);
  const items =
    current && enabled
      ? (answer.data?.items ?? []).filter((i) => !owned.has(i.id))
      : [];
  const shown = new Set(items.map((i) => i.id));
  return {
    query,
    current,
    own: searchCatalog(catalog.items, query, view.kd).filter(
      (i) => tagsMatch(i, view) && !shown.has(i.id),
    ),
    items,
    found: items.filter((i) => kindMatches(i, view.kd)),
    people: current && enabled ? (answer.data?.people ?? []) : [],
    error: enabled ? answer.error : null,
  };
}
