import {
  infiniteQueryOptions,
  skipToken,
  useInfiniteQuery,
  useQueryClient,
  type InfiniteData,
} from '@tanstack/react-query';
import { useCatalog } from '../app/context';
import { kindMatches, searchCatalog, tagsMatch } from './domain/filters';
import { splitYear } from './domain/query';
import type { Item, View } from './domain/types';
import { useDebounced } from './lib/useDebounced';
import { useOwnedAt } from './owned';
import { useTmdb } from './sources';
import type { TmdbClient } from './tmdb/client';
import { searchResults, type PersonRef } from './tmdb/map';
import type { TmdbSearchResponse } from './tmdb/types';

const HOUR = 60 * 60 * 1000;

/** The page asked, and whether the query's year goes apart (`splitYear`). */
interface PageParam {
  page: number;
  byYear: boolean;
}

type Answer = TmdbSearchResponse & { byYear: boolean };

/** The pages read so far as one answer; a title or a person TMDB repeats on a next page, once. */
function found(data: InfiniteData<Answer>) {
  const { items, people } = searchResults({
    results: data.pages.flatMap((p) => p.results),
  });
  const once = <T extends { id: unknown }>(list: T[]) => [
    ...new Map(list.map((x) => [x.id, x])).values(),
  ];
  return { first: data.pages[0], items: once(items), people: once(people) };
}

function searchOptions(tmdb: TmdbClient | null, q: string) {
  const split = splitYear(q);
  return infiniteQueryOptions({
    queryKey: ['tmdb', 'search', q],
    queryFn: tmdb
      ? async ({ pageParam: { page, byYear } }): Promise<Answer> => {
          if (split && byYear) {
            const answer = await tmdb.search(split.text, {
              year: split.year,
              page,
            });
            // The year found nothing: it was a part of the title («Чудо-женщина 1984»).
            if (page > 1 || answer.results.length) {
              return { ...answer, byYear: true };
            }
          }
          return { ...(await tmdb.search(q, { page })), byYear: false };
        }
      : skipToken,
    initialPageParam: { page: 1, byYear: true } as PageParam,
    getNextPageParam: (last, _all, asked) =>
      asked.page < (last.total_pages ?? 1)
        ? { page: asked.page + 1, byYear: last.byYear }
        : undefined,
    staleTime: HOUR,
    // Old searches leave memory after an hour; they are never saved to the disk.
    gcTime: HOUR,
    select: found,
  });
}

/** Own titles of a query; one that ends in a year also finds the titles of that year. */
function ownTitles(items: readonly Item[], query: string, view: View): Item[] {
  const whole = searchCatalog(items, query, view.kd);
  const split = splitYear(query);
  if (!split) return whole;
  const ids = new Set(whole.map((i) => i.id));
  return [
    ...whole,
    ...searchCatalog(items, split.text, view.kd).filter(
      (i) => !ids.has(i.id) && i.year.startsWith(String(split.year)),
    ),
  ];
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
  /** Asks TMDB for the next page of the query; null when it has no more. */
  more: (() => void) | null;
  /** The next page is on its way. */
  loadingMore: boolean;
  error: Error | null;
}

/**
 * The search of a query: own titles at once; TMDB from two letters, after a pause for
 * typing (a query asked before, back from a list, shows at once). A year at the end of the
 * query («дюна 1984») goes to TMDB apart from the text, and finds own titles of that year.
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
  const answer = useInfiniteQuery(searchOptions(enabled ? tmdb : null, asked));
  const current = asked === query && !(enabled && answer.isPending);
  // A next page is no new answer: a title saved from the results stays where it is.
  const owned = useOwnedAt(answer.data?.first);
  const items =
    current && enabled
      ? (answer.data?.items ?? []).filter((i) => !owned.has(i.id))
      : [];
  const shown = new Set(items.map((i) => i.id));
  return {
    query,
    current,
    own: ownTitles(catalog.items, query, view).filter(
      (i) => tagsMatch(i, view) && !shown.has(i.id),
    ),
    items,
    found: items.filter((i) => kindMatches(i, view.kd)),
    people: current && enabled ? (answer.data?.people ?? []) : [],
    more:
      current && enabled && answer.hasNextPage
        ? () => void answer.fetchNextPage()
        : null,
    loadingMore: answer.isFetchingNextPage,
    error: enabled ? answer.error : null,
  };
}
