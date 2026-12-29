import { skipToken, useInfiniteQuery } from '@tanstack/react-query';
import type { Media } from './domain/types';
import { KinopoiskError } from './kinopoisk/client';
import {
  mapReviews,
  NO_REVIEWS,
  type Review,
  type ReviewsPage,
} from './kinopoisk/map';
import { useKinopoisk } from './sources';
import { useTitleWindow } from './tmdb/windowQueries';

export type { Review, ReviewsPage } from './kinopoisk/map';

const NONE: readonly Review[] = [];
const FIRST: { id: number | null; page: number } = { id: null, page: 1 };

/** Есть ли ключ Кинопоиска: без него рецензий не предлагают. */
export const useHasReviews = (): boolean => useKinopoisk() !== null;

/** Почему рецензий нет и что поможет. */
export interface ReviewsTrouble {
  text: string;
  /** Ключ в настройках, подождать до завтра или спросить ещё раз. */
  cure: 'key' | 'tomorrow' | 'again';
}

const NO_KEY: ReviewsTrouble = { text: 'Нужен ключ Кинопоиска', cure: 'key' };
const CURES: Record<number, ReviewsTrouble['cure']> = {
  401: 'key',
  402: 'tomorrow',
};

const troubleOf = (error: Error): ReviewsTrouble => ({
  text: error.message,
  cure:
    (error instanceof KinopoiskError ? CURES[error.status] : undefined) ??
    'again',
});

/** Нажали ещё раз, пока ответ в пути: ждать его, а не начинать новый запрос. */
const ONCE = { cancelRefetch: false };

/** Рецензии фильма, готовые к показу. */
export interface Reviews {
  /** Название фильма; '' — ещё неизвестно. */
  name: string;
  /** null — ответа ещё нет. */
  page: ReviewsPage | null;
  list: readonly Review[];
  /** null — всё хорошо или запрос ещё идёт. */
  trouble: ReviewsTrouble | null;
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
  const busy = answer.isFetching || (!page && title.isFetching);
  const error = answer.error ?? (page ? null : title.error);
  return {
    name: title.data?.item.title ?? '',
    page,
    list: pages?.flatMap((p) => p.list) ?? NONE,
    trouble: !kinopoisk ? NO_KEY : error && !busy ? troubleOf(error) : null,
    more: answer.hasNextPage,
    busy,
    ask: () => {
      if (title.isError) void title.refetch(ONCE);
      else if (pages) void answer.fetchNextPage(ONCE);
      else void answer.refetch(ONCE);
    },
  };
}
