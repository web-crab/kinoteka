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
import { searchResults, type PersonRef } from './map';
import { mapPersonWindow, type PersonWindow } from './person';
import { mapCollection, mapTitleWindow, type TitleWindow } from './window';

const HOUR = 60 * 60 * 1000;
const WEEK = 7 * 24 * HOUR;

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

/**
 * A title's window in one query: the details, mapped, with the films of its collection by
 * date. A collection that fails leaves «Все части» out, not the window, and only until
 * the next open.
 */
export function titleOptions(
  tmdb: TmdbClient | null,
  media: Media,
  id: number,
) {
  return queryOptions({
    queryKey: ['tmdb', 'title', media, id],
    queryFn: tmdb
      ? async (): Promise<TitleWindow> => {
          const window = mapTitleWindow(await tmdb.details(media, id), media);
          if (!window.collection) return window;
          const parts = await tmdb
            .collection(window.collection.id)
            .then(mapCollection, () => null);
          return parts
            ? { ...window, parts }
            : { ...window, partsFailed: true };
        }
      : skipToken,
    staleTime: (query) => (query.state.data?.partsFailed ? 0 : WEEK),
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

/** A person's window, mapped. */
export function personOptions(tmdb: TmdbClient | null, id: number) {
  return queryOptions({
    queryKey: ['tmdb', 'person', id],
    queryFn: tmdb
      ? async () => mapPersonWindow(await tmdb.person(id))
      : skipToken,
    staleTime: WEEK,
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

export function useTitleWindow(
  media: Media,
  id: number,
): UseQueryResult<TitleWindow> {
  return useQuery(titleOptions(useTmdb(), media, id));
}

export function usePersonWindow(id: number): UseQueryResult<PersonWindow> {
  return useQuery(personOptions(useTmdb(), id));
}

/** Loads a title's window ahead of a tap (hover, touch or focus on a card). */
export function usePrefetchTitle(): (
  item: Pick<Item, 'media' | 'tmdb'>,
) => void {
  const tmdb = useTmdb();
  const queryClient = useQueryClient();
  return useCallback(
    (item) => {
      if (tmdb) {
        // Marked until the window opens: a window only hovered stays off the disk.
        void queryClient.prefetchQuery({
          ...titleOptions(tmdb, item.media, item.tmdb),
          meta: { prefetched: true },
        });
      }
    },
    [tmdb, queryClient],
  );
}
