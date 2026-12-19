import {
  queryOptions,
  skipToken,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import type { Item, Media } from '../domain/types';
import { useTmdb } from '../sources';
import type { TmdbClient } from './client';
import { searchResults, topItems, type PersonRef } from './map';

const HOUR = 60 * 60 * 1000;
const WEEK = 7 * 24 * HOUR;

export function searchOptions(tmdb: TmdbClient | null, q: string) {
  return queryOptions({
    queryKey: ['tmdb', 'search', q],
    queryFn: tmdb ? () => tmdb.search(q) : skipToken,
    staleTime: HOUR,
    // Old searches leave memory after an hour; they are never saved to the disk.
    gcTime: HOUR,
    select: searchResults,
  });
}

const TOP_PAGES = Math.ceil(250 / 20);

/** TMDB's 250 best rated films or series as titles, best first: 13 pages a week. */
export function topOptions(tmdb: TmdbClient | null, media: Media) {
  return queryOptions({
    queryKey: ['tmdb', 'top', media],
    queryFn: tmdb
      ? async () =>
          topItems(
            await Promise.all(
              Array.from({ length: TOP_PAGES }, (_, i) =>
                tmdb.topRated(media, i + 1),
              ),
            ),
            media,
          )
      : skipToken,
    staleTime: WEEK,
  });
}

export interface TopState {
  /** The titles at their places, the first at 0; empty until they come. */
  items: readonly Item[];
  pending: boolean;
  error: Error | null;
  /** No TMDB key: there is no top to ask for. */
  noKey: boolean;
}

const NO_ITEMS: readonly Item[] = [];

/**
 * The top of films or of series, for the top's page; the search's tiles only read it
 * (`ask` false): what the cards have already brought.
 */
export function useTopItems(media: Media, ask = true): TopState {
  const tmdb = useTmdb();
  const result = useQuery(topOptions(ask ? tmdb : null, media));
  return {
    items: result.data ?? NO_ITEMS,
    pending: tmdb !== null && result.isPending,
    error: result.error,
    noKey: tmdb === null,
  };
}

interface SearchState {
  items: Item[];
  people: PersonRef[];
  pending: boolean;
  error: Error | null;
}

const IDLE: SearchState = {
  items: [],
  people: [],
  pending: false,
  error: null,
};

/** Whether TMDB's answer to the query is already at hand: then there is nothing to wait for. */
export function useSearchKnown(q: string): boolean {
  const client = useQueryClient();
  return (
    client.getQueryData(searchOptions(null, q.trim()).queryKey) !== undefined
  );
}

/** TMDB search for two letters and more; results belong to this very query, never to an earlier one. */
export function useSearchItems(q: string): SearchState {
  const tmdb = useTmdb();
  const query = q.trim();
  const enabled = tmdb !== null && query.length >= 2;
  const result = useQuery(searchOptions(enabled ? tmdb : null, query));
  if (!enabled) return IDLE;
  return {
    items: result.data?.items ?? [],
    people: result.data?.people ?? [],
    pending: result.isPending,
    error: result.error,
  };
}
