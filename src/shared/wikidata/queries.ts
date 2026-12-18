import { queryOptions, skipToken } from '@tanstack/react-query';
import type { WikidataClient } from './client';
import { awardsOf } from './map';

const MONTH = 30 * 24 * 60 * 60 * 1000;

/**
 * The Oscars and Emmys of a title or a person. The parsed list is kept (a few hundred
 * bytes, not the answer) and stays fresh a month: awards change once a year. It is kept the
 * client's week: a month does not fit a timer (2³¹ ms) and would drop it at once. No retry:
 * the service is slow and a second try would only keep the window waiting.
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
