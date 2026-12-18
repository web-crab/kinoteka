import {
  queryOptions,
  skipToken,
  useQuery,
  type UseQueryResult,
} from '@tanstack/react-query';
import { useTmdb } from '../../app/context';
import type { Media } from '../domain/types';
import type { TmdbClient } from './client';
import { mapPersonWindow, type PersonWindow } from './person';
import { mapCollection, mapTitleWindow, type TitleWindow } from './window';

// The windows' queries, apart from the catalog's: their code comes with the windows.

const WEEK = 7 * 24 * 60 * 60 * 1000;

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

export function useTitleWindow(
  media: Media,
  id: number,
): UseQueryResult<TitleWindow> {
  return useQuery(titleOptions(useTmdb(), media, id));
}

export function usePersonWindow(id: number): UseQueryResult<PersonWindow> {
  return useQuery(personOptions(useTmdb(), id));
}
