import { queryOptions, skipToken, useQuery } from '@tanstack/react-query';
import { useCatalog } from '../app/context';
import { kindMatches } from './domain/filters';
import type { Item, KindFilter } from './domain/types';
import { useTmdb } from './sources';
import type { TmdbClient } from './tmdb/client';
import { searchResults } from './tmdb/map';
import type { TmdbSearchResponse } from './tmdb/types';

const DAY = 24 * 60 * 60 * 1000;

/** Записи страниц подряд; кого TMDB повторяет — один раз. */
const itemsOf = (...pages: TmdbSearchResponse[]) => [
  ...new Map(
    pages.flatMap((p) => searchResults(p).items).map((i) => [i.id, i]),
  ).values(),
];

const trendingOptions = (tmdb: TmdbClient | null) =>
  queryOptions({
    queryKey: ['tmdb', 'trending'],
    queryFn: tmdb
      ? async (): Promise<Item[]> => {
          const [first, second, tv] = await Promise.all([
            tmdb.trending('movie'),
            tmdb.trending('movie', 2),
            tmdb.trending('tv'),
          ]);
          const films = itemsOf(first, second);
          const series = itemsOf(tv);
          const rounds = Math.max(Math.ceil(films.length / 2), series.length);
          return Array.from({ length: rounds }, (_, i) => [
            ...films.slice(i * 2, i * 2 + 2),
            ...series.slice(i, i + 1),
          ]).flat();
        }
      : skipToken,
    // Список недели: чаще раза в день спрашивать незачем.
    staleTime: DAY,
    gcTime: DAY,
  });

/**
 * Тренды недели TMDB, для поиска без запроса: сорок фильмов и двадцать сериалов, два фильма
 * на сериал (решение пользователя 29.12.2026). Общий список TMDB не подходит: в нём ещё и
 * люди, а доли случайны. Своя запись — такая, как в каталоге.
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
