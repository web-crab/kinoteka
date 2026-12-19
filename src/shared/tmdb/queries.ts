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

/** Pages of the best by score, and of the most voted (20 titles a page). */
const BY_SCORE = 13;
const BY_VOTES = 7;

interface TopQuery {
  media: Media;
  /** The type: animation in or out; documentaries (concerts), news, talk shows, reality out. */
  genres: Record<string, string>;
  /** Fewer votes than this, and a title is not among the best by score. */
  votes: number;
  /** m of the weighted score: how many votes a score needs to count in full. */
  weight: number;
}

/**
 * How a top is counted, as IMDb counts its own: not TMDB's «best rated» (a couple of hundred
 * votes are enough there, so this month's films stood above «Побег из Шоушенка»), nor the
 * plain best score (fans' 8.9 for a running series beat «Атака титанов»). The candidates are
 * the best by score with enough votes and the most voted; they go by the weighted score.
 * TMDB's votes are fewer than IMDb's, a series' and an animated one's fewer still.
 */
const TOP_QUERY: Record<Kind, TopQuery> = {
  film: {
    media: 'movie',
    genres: { without_genres: '16|99' },
    votes: 1000,
    weight: 3000,
  },
  cartoon: {
    media: 'movie',
    genres: { with_genres: '16', without_genres: '99' },
    votes: 1000,
    weight: 2000,
  },
  series: {
    media: 'tv',
    genres: { without_genres: '16|10763|10764|10767' },
    votes: 1000,
    weight: 2000,
  },
  animseries: {
    media: 'tv',
    genres: { with_genres: '16', without_genres: '10763|10764|10767' },
    votes: 500,
    weight: 1500,
  },
};

const pages = (n: number) => Array.from({ length: n }, (_, i) => String(i + 1));

/**
 * The 250 best of a type as titles, best first: 20 pages a week. The way it is counted is
 * in the key: a top counted the old way is never shown from a cache.
 */
export function topOptions(tmdb: TmdbClient | null, kind: Kind) {
  const { media, genres, votes, weight } = TOP_QUERY[kind];
  return queryOptions({
    queryKey: ['tmdb', 'top', kind, 'weighted'],
    queryFn: tmdb
      ? async () =>
          topItems(
            await Promise.all([
              ...pages(BY_SCORE).map((page) =>
                tmdb.discover(media, {
                  sort_by: 'vote_average.desc',
                  'vote_count.gte': String(votes),
                  ...genres,
                  page,
                }),
              ),
              ...pages(BY_VOTES).map((page) =>
                tmdb.discover(media, {
                  sort_by: 'vote_count.desc',
                  ...genres,
                  page,
                }),
              ),
            ]),
            media,
            weight,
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
