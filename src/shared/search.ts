import {
  infiniteQueryOptions,
  skipToken,
  useInfiniteQuery,
  useQueryClient,
  type InfiniteData,
} from '@tanstack/react-query';
import { useCatalog } from '../app/context';
import { kindMatches, searchCatalog } from './domain/filters';
import { splitYear } from './domain/query';
import type { Item, KindFilter } from './domain/types';
import { useDebounced } from './lib/useDebounced';
import { useTmdb } from './sources';
import type { TmdbClient } from './tmdb/client';
import { searchResults, type PersonRef } from './tmdb/map';
import type { TmdbSearchResponse } from './tmdb/types';

const HOUR = 60 * 60 * 1000;

/** The pages read so far as one answer; a title or a person TMDB repeats, once. */
function found(data: InfiniteData<TmdbSearchResponse>) {
  const { items, people } = searchResults({
    results: data.pages.flatMap((p) => p.results),
  });
  const once = <T extends { id: unknown }>(list: T[]) => [
    ...new Map(list.map((x) => [x.id, x])).values(),
  ];
  return { items: once(items), people: once(people) };
}

function searchOptions(tmdb: TmdbClient | null, q: string) {
  const split = splitYear(q);
  return infiniteQueryOptions({
    queryKey: ['tmdb', 'search', q],
    queryFn: tmdb
      ? async ({ pageParam: page }): Promise<TmdbSearchResponse> => {
          // A year at the end: the titles of that year first, then the whole query — the
          // year may be a part of the title («Чудо-женщина 1984»).
          const [whole, ofYear] = await Promise.all([
            tmdb.search(q, { page }),
            split && page === 1
              ? tmdb.search(split.text, { year: split.year })
              : null,
          ]);
          return ofYear
            ? { ...whole, results: [...ofYear.results, ...whole.results] }
            : whole;
        }
      : skipToken,
    initialPageParam: 1,
    getNextPageParam: (last, _all, page) =>
      page < (last.total_pages ?? 1) ? page + 1 : undefined,
    staleTime: HOUR,
    // Old searches leave memory after an hour; they are never saved to the disk.
    gcTime: HOUR,
    select: found,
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
  /** Own titles of the query and the type. */
  own: readonly Item[];
  /**
   * All of TMDB's titles of the query, of any type, an own one as the catalog has it: what
   * the filters count with the own titles, each once.
   */
  items: readonly Item[];
  /**
   * All of TMDB's titles of the type, in its order: an own one among them is the catalog's
   * record, in its place, so saving a title from here moves nothing.
   */
  found: readonly Item[];
  people: readonly PersonRef[];
  /** Asks TMDB for the next page of the query; null when it has no more. */
  more: (() => void) | null;
  /** The next page is on its way. */
  loadingMore: boolean;
  error: Error | null;
}

/** Что нашёл TMDB: своя запись — такой, какая она в каталоге; любого типа. */
export function useFound(q: string) {
  const { catalog } = useCatalog();
  const tmdb = useTmdb();
  const client = useQueryClient();
  const query = q.trim();
  const known =
    client.getQueryData(searchOptions(null, query).queryKey) !== undefined;
  const waited = useDebounced(query, 350);
  const asked = known ? query : waited;
  const enabled = tmdb !== null && asked.length >= 2;
  const answer = useInfiniteQuery(searchOptions(enabled ? tmdb : null, asked));
  const current = asked === query && !(enabled && answer.isPending);
  const mine = new Map(catalog.items.map((i) => [i.id, i]));
  const items =
    current && enabled
      ? (answer.data?.items ?? []).map((i) => mine.get(i.id) ?? i)
      : [];
  return { query, current, enabled, answer, items };
}

/**
 * The search of a query: own titles at once; TMDB from two letters, after a pause for
 * typing (a query asked before, back from a list, shows at once). A year at the end of the
 * query («дюна 1984») also goes to TMDB apart from the text: the titles of that year first.
 */
export function useSearch(q: string, kd: KindFilter): Search {
  const { catalog } = useCatalog();
  const { query, current, enabled, answer, items } = useFound(q);
  return {
    query,
    current,
    own: searchCatalog(catalog.items, query, kd),
    items,
    found: items.filter((i) => kindMatches(i, kd)),
    people: current && enabled ? (answer.data?.people ?? []) : [],
    more:
      current && enabled && answer.hasNextPage
        ? () => void answer.fetchNextPage()
        : null,
    loadingMore: answer.isFetchingNextPage,
    error: enabled ? answer.error : null,
  };
}
