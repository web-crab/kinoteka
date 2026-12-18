import { queryOptions, skipToken } from '@tanstack/react-query';
import type { OmdbClient } from './client';
import { omdbInfo } from './map';

const MONTH = 30 * 24 * 60 * 60 * 1000;

/**
 * The IMDb score and the main award of one title. Fresh a month: they change slowly and
 * a free key gives 1000 requests a day; the disk keeps them as long. No retry: a wrong
 * key or the limit stays so.
 */
export function omdbOptions(
  omdb: OmdbClient | null,
  imdbId: string | undefined,
) {
  return queryOptions({
    queryKey: ['omdb', imdbId ?? ''],
    queryFn:
      omdb && imdbId
        ? async () => omdbInfo(await omdb.title(imdbId))
        : skipToken,
    staleTime: MONTH,
    retry: false,
  });
}
