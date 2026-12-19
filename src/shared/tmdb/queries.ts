import {
  queryOptions,
  skipToken,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import type { Item } from '../domain/types';
import { useTmdb } from '../sources';
import type { TmdbClient } from './client';
import { searchResults, type PersonRef } from './map';

const HOUR = 60 * 60 * 1000;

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
