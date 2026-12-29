import {
  infiniteQueryOptions,
  skipToken,
  useInfiniteQuery,
  useQueryClient,
} from '@tanstack/react-query';
import type { Media } from './domain/types';
import { KinopoiskError, type KinopoiskClient } from './kinopoisk/client';
import {
  mapReviews,
  NO_REVIEWS,
  type Review,
  type ReviewsPage,
} from './kinopoisk/map';
import { useKinopoisk, useTmdb } from './sources';
import type { TmdbClient } from './tmdb/client';
import { titleOptions, useTitleWindow } from './tmdb/windowQueries';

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

/** Номер IMDb запрос берёт у окна фильма сам: нажать могут раньше, чем ответит TMDB. */
const reviewsOptions = (
  kinopoisk: KinopoiskClient | null,
  tmdb: TmdbClient | null,
  media: Media,
  id: number,
) =>
  infiniteQueryOptions({
    queryKey: ['kinopoisk', 'reviews', media, id],
    queryFn: kinopoisk
      ? async ({ client, pageParam }): Promise<ReviewsPage> => {
          let found = pageParam.id;
          if (found === null) {
            const title = titleOptions(tmdb, media, id);
            const { imdb } = await client.ensureQueryData(title);
            found = imdb ? await kinopoisk.find(imdb) : null;
          }
          if (found === null) return NO_REVIEWS;
          const { page } = pageParam;
          return mapReviews(found, page, await kinopoisk.reviews(found, page));
        }
      : skipToken,
    initialPageParam: FIRST,
    getNextPageParam: (last: ReviewsPage) => last.next,
    staleTime: Infinity,
    retry: false,
  });

function useOptions(media: Media, id: number) {
  return reviewsOptions(useKinopoisk(), useTmdb(), media, id);
}

/** Нажатие «Рецензии»: просит первую страницу, если её ещё нет. */
export function useAskReviews(media: Media, id: number): () => void {
  const client = useQueryClient();
  const options = useOptions(media, id);
  return () => {
    // Не полагаясь на свежесть: упавшее «Ещё» помечает и пришедшее устаревшим.
    if (!client.getQueryData(options.queryKey))
      void client.prefetchInfiniteQuery(options);
  };
}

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
  /** Просит первую страницу или следующую, а после ошибки — то, что не пришло. */
  ask: () => void;
}

/**
 * Рецензии Кинопоиска. Запросов 500 в сутки, поэтому сам хук не просит ничего и никогда: ни
 * открытой панелью, ни адресом, ни вернувшейся сетью. Просит только нажатие — `useAskReviews` у
 * кнопки фильма и `ask` в панели. Ответ держат до конца сеанса.
 */
export function useReviews(media: Media, id: number): Reviews {
  const options = useOptions(media, id);
  const title = useTitleWindow(media, id);
  const answer = useInfiniteQuery({ ...options, enabled: false });
  const { data, error, isFetching: busy } = answer;
  return {
    name: title.data?.item.title ?? '',
    page: data?.pages[0] ?? null,
    list: data?.pages.flatMap((p) => p.list) ?? NONE,
    trouble:
      options.queryFn === skipToken
        ? NO_KEY
        : error && !busy
          ? troubleOf(error)
          : null,
    more: answer.hasNextPage,
    busy,
    ask: () => {
      if (data) void answer.fetchNextPage(ONCE);
      else void answer.refetch(ONCE);
    },
  };
}
