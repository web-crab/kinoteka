import { queryOptions, skipToken, useQuery } from '@tanstack/react-query';
import { useCatalog } from '../app/context';
import { kindMatches } from './domain/filters';
import type { Item, KindFilter } from './domain/types';
import { useTmdb } from './sources';
import type { TmdbClient } from './tmdb/client';
import { searchResults } from './tmdb/map';

const DAY = 24 * 60 * 60 * 1000;

const trendingOptions = (tmdb: TmdbClient | null) =>
  queryOptions({
    queryKey: ['tmdb', 'trending'],
    queryFn: tmdb
      ? async (): Promise<Item[]> => {
          const [films, series] = (
            await Promise.all([tmdb.trending('movie'), tmdb.trending('tv')])
          ).map((answer) => searchResults(answer).items);
          const places = Math.max(films!.length, series!.length);
          return Array.from({ length: places }, (_, i) => [
            films![i],
            series![i],
          ])
            .flat()
            .filter((item) => item !== undefined);
        }
      : skipToken,
    // Список недели: чаще раза в день спрашивать незачем.
    staleTime: DAY,
    gcTime: DAY,
  });

/**
 * Что на этой неделе популярно на TMDB, для поиска без запроса. Фильмы и сериалы спрашиваются
 * порознь, по двадцать, и идут через один: в общем списке TMDB ещё и люди, и типам досталось бы
 * по нескольку записей. Своя запись — такая, как в каталоге.
 */
export function useTrending(kind: KindFilter): {
  items: readonly Item[];
  pending: boolean;
  error: Error | null;
} {
  const { catalog } = useCatalog();
  const tmdb = useTmdb();
  const { data, isLoading, error } = useQuery(trendingOptions(tmdb));
  const mine = new Map(catalog.items.map((i) => [i.id, i]));
  return {
    items: (data ?? [])
      .map((i) => mine.get(i.id) ?? i)
      .filter((i) => kindMatches(i, kind)),
    pending: isLoading,
    error: data ? null : error,
  };
}
