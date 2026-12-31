import {
  infiniteQueryOptions,
  skipToken,
  useInfiniteQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useServices } from '../app/context';
import type { Media } from './domain/types';
import type { KinopoiskClient } from './kinopoisk/client';
import type { ReviewsDisk } from './kinopoisk/disk';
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

/** Нажали ещё раз, пока ответ в пути: ждать его, а не начинать новый запрос. */
const ONCE = { cancelRefetch: false };

/**
 * Страница рецензий: с устройства, а если её там нет — у Кинопоиска, и тогда ложится на
 * устройство. `find` — номер фильма на Кинопоиске; null — его там нет.
 */
async function readPage(
  kinopoisk: KinopoiskClient,
  disk: ReviewsDisk | null,
  title: string,
  page: number,
  find: () => Promise<number | null>,
): Promise<ReviewsPage> {
  const saved = await disk?.read(title);
  const kept = saved?.pages[page - 1];
  if (saved && kept) return mapReviews(saved.id, page, kept);
  const id = await find();
  if (id === null) return NO_REVIEWS;
  const raw = await kinopoisk.reviews(id, page);
  // Рецензий пока нет — не храним: завтра они могут быть.
  if (page === 1 && raw.items?.length) {
    void disk?.write(title, { at: Date.now(), id, pages: [raw] });
  } else if (saved?.pages.length === page - 1) {
    void disk?.write(title, { ...saved, pages: [...saved.pages, raw] });
  }
  return mapReviews(id, page, raw);
}

/** Номер IMDb запрос берёт у окна фильма сам: нажать могут раньше, чем ответит TMDB. */
function useOptions(media: Media, id: number) {
  // Типы названы для линтера: клиентов и диск он узнаёт по ним (eslint.config.js).
  const kinopoisk: KinopoiskClient | null = useKinopoisk();
  const tmdb: TmdbClient | null = useTmdb();
  const disk: ReviewsDisk | null = useServices().reviewsDisk;
  return infiniteQueryOptions({
    queryKey: ['kinopoisk', 'reviews', media, id],
    queryFn: kinopoisk
      ? ({ client, pageParam }) =>
          readPage(
            kinopoisk,
            disk,
            `${media}/${id}`,
            pageParam.page,
            async () => {
              if (pageParam.id !== null) return pageParam.id;
              const title = titleOptions(tmdb, media, id);
              const { imdb } = await client.ensureQueryData(title);
              return imdb ? kinopoisk.find(imdb) : null;
            },
          )
      : skipToken,
    initialPageParam: FIRST,
    getNextPageParam: (last: ReviewsPage) => last.next,
    // Не `Infinity`: упавшее «Ещё» помечает устаревшим и пришедшее раньше.
    staleTime: 'static',
    retry: false,
  });
}

/** Нажатие «Рецензии»: просит первую страницу, если её ещё нет. null — нет ключа Кинопоиска. */
export function useAskReviews(media: Media, id: number): (() => void) | null {
  const client = useQueryClient();
  const options = useOptions(media, id);
  if (options.queryFn === skipToken) return null;
  return () => void client.prefetchInfiniteQuery(options);
}

/** Рецензии фильма, готовые к показу. */
export interface Reviews {
  /** Название фильма; '' — ещё неизвестно. */
  name: string;
  /** null — ответа ещё нет. */
  page: ReviewsPage | null;
  list: readonly Review[];
  /**
   * Не пришло то, что просили последним; пришедшее раньше на месте. И пока это просят ещё раз
   * (`busy`) — тоже.
   */
  failed: boolean;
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
 * кнопки фильма и `ask` в панели. Ответ месяц лежит на устройстве (`kinopoisk/disk.ts`).
 */
export function useReviews(media: Media, id: number): Reviews {
  const options = useOptions(media, id);
  const title = useTitleWindow(media, id);
  const answer = useInfiniteQuery({ ...options, enabled: false });
  const { data, isFetching: busy } = answer;
  return {
    name: title.data?.item.title ?? '',
    page: data?.pages[0] ?? null,
    list: data?.pages.flatMap((p) => p.list) ?? NONE,
    // Упавший запрос без ответа на повторе начинается с чистого листа; что он падал, помнит счёт
    // ошибок. Слова о сбое стоят, пока спрашивают снова.
    failed: answer.isError || (!data && answer.errorUpdateCount > 0),
    more: answer.hasNextPage,
    busy,
    ask: () => {
      if (data) void answer.fetchNextPage(ONCE);
      else void answer.refetch(ONCE);
    },
  };
}
