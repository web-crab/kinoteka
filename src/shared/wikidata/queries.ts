import { queryOptions, skipToken, useQuery } from '@tanstack/react-query';
import { useWikidata } from '../sources';
import type { WikidataClient } from './client';
import { awardsOf } from './map';

/** 24 days: a timer waits 24.8 at most, and a month would fire at once. */
const FRESH = 24 * 24 * 60 * 60 * 1000;

/**
 * The Oscars and Emmys of a person (a title's are in the memory). The parsed list is kept (a few hundred
 * bytes, not the answer) and stays fresh as long as a timer waits, near the month the disk
 * keeps it: awards change once a year. No retry: the service is slow and a second try
 * would only keep the window waiting.
 */
export function awardsOptions(
  wd: WikidataClient | null,
  imdbId: string | null | undefined,
) {
  return queryOptions({
    queryKey: ['wikidata', 'awards', imdbId ?? ''],
    queryFn:
      wd && imdbId ? async () => awardsOf(await wd.awards(imdbId)) : skipToken,
    staleTime: FRESH,
    retry: false,
  });
}

/** The Oscars and Emmys of a person by the IMDb id; nothing without one. */
export function useAwards(imdbId: string | null | undefined) {
  return useQuery(awardsOptions(useWikidata(), imdbId));
}
