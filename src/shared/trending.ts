import { queryOptions, skipToken, useQuery } from '@tanstack/react-query';
import { useCatalog } from '../app/context';
import { itemOf } from './domain/catalog';
import { kindMatches } from './domain/filters';
import type { Item, KindFilter } from './domain/types';
import { useTmdb } from './sources';
import type { TmdbClient } from './tmdb/client';
import { searchResults } from './tmdb/map';

const DAY = 24 * 60 * 60 * 1000;

export const trendingOptions = (tmdb: TmdbClient | null) =>
  queryOptions({
    queryKey: ['tmdb', 'trending'],
    queryFn: tmdb
      ? async (): Promise<Item[]> => {
          const [tv, ...movies] = await Promise.all([
            tmdb.trending('tv'),
            // На страницу больше, чем нужно: часть фильмов TMDB повторяет на следующей.
            ...[1, 2, 3].map((page) => tmdb.trending('movie', page)),
          ]);
          const films = searchResults(...movies).items;
          return searchResults(tv).items.flatMap((series, i) => [
            ...films.slice(i * 2, i * 2 + 2),
            series,
          ]);
        }
      : skipToken,
    // Список недели: чаще раза в день спрашивать незачем.
    staleTime: DAY,
  });

/**
 * Тренды недели TMDB, для поиска без запроса: сорок фильмов и двадцать сериалов, два фильма
 * на сериал (решение пользователя 29.12.2026). Общий список TMDB не подходит: в нём ещё и
 * люди, а доли случайны. Своя запись — такая, как в каталоге.
 */
export function useTrending(kind: KindFilter): {
  items: readonly Item[];
  /** Первого ответа ещё нет: он в пути или ждёт сети. */
  pending: boolean;
  /** Не пришли; пока их спрашивают ещё раз (`busy`) — тоже. */
  failed: boolean;
  busy: boolean;
  retry: () => void;
} {
  const { catalog } = useCatalog();
  const tmdb = useTmdb();
  const { data, isLoading, errorUpdateCount, refetch } = useQuery(
    trendingOptions(tmdb),
  );
  // Упавший запрос на повторе начинается с чистого листа; что он падал, помнит счёт ошибок.
  const failed = !data && errorUpdateCount > 0;
  return {
    items: (data ?? [])
      .map((i) => itemOf(catalog, i.id) ?? i)
      .filter((i) => kindMatches(i, kind)),
    pending: !data && !failed,
    failed,
    busy: failed && isLoading,
    retry: () => void refetch(),
  };
}
