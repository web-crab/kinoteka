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
  briefOf,
  mapPerson,
  mapTitleDetails,
  searchResults,
  type PersonInfo,
  type PersonRef,
  type TitleDetails,
} from './map';
import type { TmdbDetails } from './types';
import { mapPersonWindow, type PersonWindow } from './person';
import { mapCollection, mapTitleWindow, type TitleWindow } from './window';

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
    // «title», not «details»: answers saved before the age mark and the IMDb id are asked again.
    queryKey: ['tmdb', 'title', media, id],
    queryFn: tmdb ? () => tmdb.details(media, id) : skipToken,
    staleTime: WEEK,
    select: media === 'movie' ? selectMovie : selectTv,
  });
}

const windowOfMovie = (raw: TmdbDetails) => mapTitleWindow(raw, 'movie');
const windowOfTv = (raw: TmdbDetails) => mapTitleWindow(raw, 'tv');

/** The same answer as detailsOptions, read for the title window. */
export function titleWindowOptions(
  tmdb: TmdbClient | null,
  media: Media,
  id: number,
) {
  return queryOptions({
    ...detailsOptions(tmdb, media, id),
    select: media === 'movie' ? windowOfMovie : windowOfTv,
  });
}

/** The films of a collection, by date; nothing is asked without an id. */
export function collectionOptions(tmdb: TmdbClient | null, id: number | null) {
  return queryOptions({
    queryKey: ['tmdb', 'collection', id],
    queryFn: tmdb && id !== null ? () => tmdb.collection(id) : skipToken,
    staleTime: WEEK,
    select: mapCollection,
  });
}

/** Only what a card shows is kept: a few bytes per title in the saved cache. */
export function briefOptions(
  tmdb: TmdbClient | null,
  media: Media,
  id: number,
) {
  return queryOptions({
    // «card», not «brief»: briefs saved before the IMDb id are asked again.
    queryKey: ['tmdb', 'card', media, id],
    queryFn: tmdb
      ? async () => briefOf(await tmdb.brief(media, id), media)
      : skipToken,
    staleTime: WEEK,
  });
}

const TOP = 250;
const TOP_PAGES = Math.ceil(TOP / 20);

/** The ids of TMDB's 250 best rated films or series, best first: 13 pages a week. */
export function topOptions(tmdb: TmdbClient | null, media: Media) {
  return queryOptions({
    queryKey: ['tmdb', 'top', media],
    queryFn: tmdb
      ? async () => {
          const pages = await Promise.all(
            Array.from({ length: TOP_PAGES }, (_, i) =>
              tmdb.topRated(media, i + 1),
            ),
          );
          const ids = pages.flatMap((p) => p.results.map((r) => r.id));
          return [...new Set(ids)].slice(0, TOP);
        }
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

export function useTitleWindow(
  media: Media,
  id: number,
): UseQueryResult<TitleWindow> {
  return useQuery(titleWindowOptions(useTmdb(), media, id));
}

export function useCollection(id: number | null): UseQueryResult<Item[]> {
  return useQuery(collectionOptions(useTmdb(), id));
}

/** The person's window: the same answer as the old page, read another way. */
export function personWindowOptions(tmdb: TmdbClient | null, id: number) {
  return queryOptions({
    ...personOptions(tmdb, id),
    select: mapPersonWindow,
  });
}

export function usePersonWindow(id: number): UseQueryResult<PersonWindow> {
  return useQuery(personWindowOptions(useTmdb(), id));
}

export function usePersonPage(id: number): UseQueryResult<PersonInfo> {
  return useQuery(personOptions(useTmdb(), id));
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
