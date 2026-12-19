import {
  queryOptions,
  skipToken,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import type { Item, Kind, Media } from '../domain/types';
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

/**
 * What a top asks TMDB's discover. Not TMDB's own «best rated»: that one counts a title
 * with a couple of hundred votes, so this month's films stood above «Побег из Шоушенка».
 * Here a title needs enough votes (animated series have fewer, so fewer are asked), and
 * documentaries (concerts), news, talk shows and reality stay out. Animation is the type.
 */
const TOP_QUERY: Record<Kind, readonly [Media, Record<string, string>]> = {
  film: ['movie', { 'vote_count.gte': '1000', without_genres: '16|99' }],
  cartoon: [
    'movie',
    { 'vote_count.gte': '1000', with_genres: '16', without_genres: '99' },
  ],
  series: [
    'tv',
    { 'vote_count.gte': '1000', without_genres: '16|10763|10764|10767' },
  ],
  animseries: [
    'tv',
    {
      'vote_count.gte': '500',
      with_genres: '16',
      without_genres: '10763|10764|10767',
    },
  ],
};

/** The 250 best of a type as titles, best first: 13 pages a week. */
export function topOptions(tmdb: TmdbClient | null, kind: Kind) {
  const [media, params] = TOP_QUERY[kind];
  return queryOptions({
    queryKey: ['tmdb', 'top', kind],
    queryFn: tmdb
      ? async () =>
          topItems(
            await Promise.all(
              Array.from({ length: TOP_PAGES }, (_, i) =>
                tmdb.discover(media, {
                  sort_by: 'vote_average.desc',
                  ...params,
                  page: String(i + 1),
                }),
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
 * The top of a type, for the top's page; the search's tiles only read it (`ask` false):
 * what the cards have already brought.
 */
export function useTopItems(kind: Kind, ask = true): TopState {
  const tmdb = useTmdb();
  const result = useQuery(topOptions(ask ? tmdb : null, kind));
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
