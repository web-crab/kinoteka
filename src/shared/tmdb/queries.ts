import {
  queryOptions,
  skipToken,
  useQuery,
  useQueryClient,
  type UseQueryResult,
} from '@tanstack/react-query';
import { useCallback } from 'react';
import { useTmdb } from '../../app/context';
import type { Item, Media } from '../domain/types';
import type { TmdbClient } from './client';
import {
  mapPerson,
  mapTitleDetails,
  ratingOf,
  searchResults,
  type PersonInfo,
  type PersonRef,
  type TitleDetails,
} from './map';
import type { TmdbDetails } from './types';

const HOUR = 60 * 60 * 1000;
const WEEK = 7 * 24 * HOUR;

// The cache keeps raw TMDB answers; mapping runs in select.
const selectMovie = (raw: TmdbDetails) => mapTitleDetails(raw, 'movie');
const selectTv = (raw: TmdbDetails) => mapTitleDetails(raw, 'tv');

export function searchOptions(tmdb: TmdbClient | null, q: string) {
  return queryOptions({
    queryKey: ['tmdb', 'search', q],
    queryFn: tmdb ? () => tmdb.search(q) : skipToken,
    staleTime: HOUR,
    // Old queries leave memory (and the saved cache) after an hour.
    gcTime: HOUR,
    select: searchResults,
  });
}

export function detailsOptions(
  tmdb: TmdbClient | null,
  media: Media,
  id: number,
) {
  return queryOptions({
    queryKey: ['tmdb', 'details', media, id],
    queryFn: tmdb ? () => tmdb.details(media, id) : skipToken,
    staleTime: WEEK,
    select: media === 'movie' ? selectMovie : selectTv,
  });
}

/** Only the score is kept: a few bytes per title in the saved cache. */
export function ratingOptions(
  tmdb: TmdbClient | null,
  media: Media,
  id: number,
) {
  return queryOptions({
    queryKey: ['tmdb', 'rating', media, id],
    queryFn: tmdb
      ? async () => ratingOf(await tmdb.brief(media, id))
      : skipToken,
    staleTime: WEEK,
  });
}

export function personOptions(tmdb: TmdbClient | null, id: number) {
  return queryOptions({
    queryKey: ['tmdb', 'person', id],
    queryFn: tmdb ? () => tmdb.person(id) : skipToken,
    staleTime: WEEK,
    select: mapPerson,
  });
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

export function useTitleDetails(
  media: Media,
  id: number,
): UseQueryResult<TitleDetails> {
  return useQuery(detailsOptions(useTmdb(), media, id));
}

export function usePersonPage(id: number): UseQueryResult<PersonInfo> {
  return useQuery(personOptions(useTmdb(), id));
}

/**
 * A card's TMDB score: a TMDB result brings its own, a catalog title asks TMDB once it is
 * in sight (`seen`).
 */
export function useRating(
  item: Pick<Item, 'media' | 'tmdb' | 'rating'>,
  seen: boolean,
): number | null {
  const tmdb = useTmdb();
  const own = item.rating;
  const ask = own === undefined && seen;
  const result = useQuery(
    ratingOptions(ask ? tmdb : null, item.media, item.tmdb),
  );
  return own ?? result.data ?? null;
}

/** Loads title details ahead of a tap (hover, touch or focus on a card). */
export function usePrefetchTitle(): (
  item: Pick<Item, 'media' | 'tmdb'>,
) => void {
  const tmdb = useTmdb();
  const queryClient = useQueryClient();
  return useCallback(
    (item) => {
      if (tmdb) {
        void queryClient.prefetchQuery(
          detailsOptions(tmdb, item.media, item.tmdb),
        );
      }
    },
    [tmdb, queryClient],
  );
}
