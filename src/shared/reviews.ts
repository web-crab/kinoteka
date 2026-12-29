import { skipToken, useInfiniteQuery } from '@tanstack/react-query';
import type { Media } from './domain/types';
import {
  mapReviews,
  NO_REVIEWS,
  type Review,
  type ReviewsPage,
} from './kinopoisk/map';
import { useKinopoisk } from './sources';
import { useTitleWindow } from './tmdb/windowQueries';

export type { Review } from './kinopoisk/map';

const NONE: readonly Review[] = [];
const FIRST: { id: number | null; page: number } = { id: null, page: 1 };

/** Есть ли ключ Кинопоиска: без него рецензий не предлагают. */
export const useHasReviews = (): boolean => useKinopoisk() !== null;

/** Рецензии фильма, готовые к показу. */
export interface Reviews {
  /** null — ответа ещё нет. */
  page: ReviewsPage | null;
  list: readonly Review[];
  /** Почему их нет: нет ключа или ошибка с её текстом. */
  trouble: 'noKey' | Error | null;
  /** Есть ещё страница. */
  more: boolean;
  /** Идёт запрос: первый, следующей страницы или повторный. */
  busy: boolean;
  /** Просит следующую страницу, а после ошибки — то, что не пришло. */
  ask: () => void;
}

/**
 * Рецензии Кинопоиска. Зовёт только открытая панель: запросов 500 в сутки, поэтому заранее их не
 * просят, ответ держат до конца сеанса, а упавший запрос повторяет только человек.
 */
export function useReviews(media: Media, id: number): Reviews {
  const kinopoisk = useKinopoisk();
  const title = useTitleWindow(media, id);
  const imdb = title.data?.imdb;
  const answer = useInfiniteQuery({
    queryKey: ['kinopoisk', 'reviews', imdb],
    queryFn:
      kinopoisk && imdb
        ? async ({ pageParam }) => {
            const found = pageParam.id ?? (await kinopoisk.find(imdb));
            if (found === null) return NO_REVIEWS;
            const { page } = pageParam;
            return mapReviews(
              found,
              page,
              await kinopoisk.reviews(found, page),
            );
          }
        : skipToken,
    initialPageParam: FIRST,
    getNextPageParam: (last: ReviewsPage) => last.next,
    staleTime: Infinity,
    retry: false,
    refetchOnReconnect: false,
  });
  const pages = answer.data?.pages;
  // Номера IMDb у записи нет — искать нечего.
  const page = pages?.[0] ?? (title.data && !imdb ? NO_REVIEWS : null);
  return {
    page,
    list: pages?.flatMap((p) => p.list) ?? NONE,
    trouble: kinopoisk
      ? (answer.error ?? (page ? null : title.error))
      : 'noKey',
    more: answer.hasNextPage,
    busy: answer.isFetching || title.isFetching,
    ask: () => {
      if (title.isError) void title.refetch();
      else if (pages) void answer.fetchNextPage();
      else void answer.refetch();
    },
  };
}
