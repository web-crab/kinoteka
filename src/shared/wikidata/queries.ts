import { queryOptions, skipToken, useQuery } from '@tanstack/react-query';
import { useWikidata } from '../sources';
import type { WikidataClient } from './client';
import { awardsOf } from './map';

const MONTH = 30 * 24 * 60 * 60 * 1000;

/**
 * The Oscars and Emmys of a title or a person. The parsed list is kept (a few hundred
 * bytes, not the answer) and stays fresh a month, as long as the disk keeps it: awards
 * change once a year. No retry: the service is slow and a second try would only keep the
 * window waiting.
 */
export function awardsOptions(
  wd: WikidataClient | null,
  imdbId: string | null | undefined,
) {
  return queryOptions({
    queryKey: ['wikidata', 'awards', imdbId ?? ''],
    queryFn:
      wd && imdbId ? async () => awardsOf(await wd.awards(imdbId)) : skipToken,
    staleTime: MONTH,
    retry: false,
  });
}

/** The Oscars and Emmys of an IMDb id: a title's or a person's; nothing without one. */
export function useAwards(imdbId: string | null | undefined) {
  return useQuery(awardsOptions(useWikidata(), imdbId));
}
