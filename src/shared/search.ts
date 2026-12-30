import {
  infiniteQueryOptions,
  skipToken,
  useInfiniteQuery,
  useQueryClient,
  type InfiniteData,
} from '@tanstack/react-query';
import { useEffect } from 'react';
import { useCatalog } from '../app/context';
import { itemOf } from './domain/catalog';
import { kindMatches, searchCatalog } from './domain/filters';
import { splitYear } from './domain/query';
import type { Item, KindFilter } from './domain/types';
import { useDebounced } from './lib/useDebounced';
import { useTmdb } from './sources';
import type { TmdbClient } from './tmdb/client';
import { searchResults, type PersonRef } from './tmdb/map';
import type { TmdbSearchResponse } from './tmdb/types';

const HOUR = 60 * 60 * 1000;
/** Ряд самой широкой сетки: меньше найденного — следующую страницу поиск просит сам… */
const ROW = 5;
/** …но сам прочитает не больше страниц: дальше — «Ещё». */
const PAGES = 5;
/** Страница уже в пути: ждать её, а не начинать новый запрос. */
const ONCE = { cancelRefetch: false };

/** Одна на все отрисовки: Query не разбирает тот же ответ заново. */
const readPages = (data: InfiniteData<TmdbSearchResponse>) => ({
  ...searchResults(...data.pages),
  pages: data.pages.length,
});

/** Запрос продолжают или стирают с конца: найденное по одному похоже на найденное по другому. */
const continues = (a: string, b: string) => a.startsWith(b) || b.startsWith(a);

const NOBODY: readonly PersonRef[] = [];

function searchOptions(tmdb: TmdbClient | null, q: string) {
  return infiniteQueryOptions({
    queryKey: ['tmdb', 'search', q],
    queryFn: tmdb
      ? async ({ pageParam: page }): Promise<TmdbSearchResponse> => {
          // Год в конце: сначала вышедшее в тот год, потом весь запрос — год может быть частью
          // названия («Чудо-женщина 1984»).
          const split = splitYear(q);
          const [whole, ofYear] = await Promise.all([
            tmdb.search(q, { page }),
            split && page === 1
              ? tmdb.search(split.text, { year: split.year })
              : null,
          ]);
          return ofYear
            ? { ...whole, results: [...ofYear.results, ...whole.results] }
            : whole;
        }
      : skipToken,
    initialPageParam: 1,
    getNextPageParam: (last, _all, page) =>
      page < (last.total_pages ?? 1) ? page + 1 : undefined,
    staleTime: HOUR,
    // Старый поиск уходит из памяти через час; на диск он не пишется.
    gcTime: HOUR,
    select: readPages,
  });
}

/**
 * Поиск по каталогу и по TMDB: что показывает каждый блок. Карточки (`useCards`) из этого
 * делает экран там, где рисует, поэтому каталог под выдачей не ждёт память IMDb.
 */
export interface Search {
  query: string;
  /**
   * false, пока о самом запросе сказать нечего: идёт пауза набора, ответ TMDB в пути или в
   * прочитанном нет ничего этого типа, и поиск читает дальше.
   */
  current: boolean;
  /** `found` и `people` — ещё от прежнего запроса, который продолжают: ответ на этот в пути. */
  stale: boolean;
  /** Свои записи по запросу и типу. */
  own: readonly Item[];
  /**
   * Найденное TMDB этого типа, в его порядке. Своя запись среди них — запись каталога на
   * своём месте, поэтому сохранение отсюда ничего не сдвигает.
   */
  found: readonly Item[];
  people: readonly PersonRef[];
  /** Просит у TMDB следующую страницу, а после ошибки — ту, что не пришла; null — нечего. */
  more: (() => void) | null;
  /** Следующая страница в пути, или повторяется упавший запрос. */
  loadingMore: boolean;
  /** Не пришло то, что просили последним; пришедшее раньше на месте. */
  failed: boolean;
}

/**
 * Поиск по запросу: своё — сразу, TMDB — с двух букв и после паузы набора (уже спрошенное,
 * при возврате из списка, — тоже сразу). Год в конце («дюна 1984») уходит в TMDB ещё и
 * отдельно от текста: вышедшее в тот год стоит первым.
 *
 * Тип TMDB не знает, и сужается уже прочитанное: ряда не набралось — поиск читает дальше сам,
 * до `PAGES` страниц.
 */
export function useSearch(q: string, kd: KindFilter): Search {
  const { catalog } = useCatalog();
  const tmdb = useTmdb();
  const client = useQueryClient();
  const query = q.trim();
  const known =
    client.getQueryData(searchOptions(null, query).queryKey) !== undefined;
  const waited = useDebounced(query, 350);
  const asked = known ? query : waited;
  const enabled = tmdb !== null && asked.length >= 2;
  const answer = useInfiniteQuery({
    ...searchOptions(enabled ? tmdb : null, asked),
    // Пока ответа нет — прежняя выдача: иначе каждая буква стирала бы страницу.
    placeholderData: (before, last) =>
      continues(asked, last?.queryKey[2] ?? '') ? before : undefined,
  });
  const settled = asked === query;
  const fresh = settled && !answer.isPlaceholderData;
  const data = fresh && enabled ? answer.data : undefined;
  // Упавший первый запрос Query начинает с чистого листа; что он уже падал, помнит счёт ошибок.
  const again =
    settled &&
    (answer.isLoading || answer.isPlaceholderData) &&
    answer.errorUpdateCount > 0;
  const kept =
    !fresh && enabled && !again && query.length >= 2 && continues(query, asked)
      ? answer.data
      : undefined;
  const shown = data ?? kept;
  const found = (shown?.items ?? [])
    .map((i) => itemOf(catalog, i.id) ?? i)
    .filter((i) => kindMatches(i, kd));
  const {
    isFetching,
    isFetchingNextPage,
    isFetchNextPageError,
    fetchNextPage,
  } = answer;
  const pages = data?.pages ?? 0;
  const filling =
    data !== undefined &&
    answer.hasNextPage &&
    !isFetchNextPageError &&
    found.length < ROW &&
    pages < PAGES;
  useEffect(() => {
    if (filling && !isFetching) void fetchNextPage(ONCE);
    // `pages`: ответ бывает так быстр, что экран не видел, как запрос шёл.
  }, [filling, isFetching, fetchNextPage, pages]);
  const failed =
    settled &&
    enabled &&
    !isFetching &&
    (isFetchNextPageError || answer.isLoadingError);
  const waiting = filling && !found.length;
  return {
    query,
    current: fresh && !(enabled && answer.isPending) && !waiting,
    stale: kept !== undefined,
    own: searchCatalog(catalog.items, query, kd),
    found,
    people: shown?.people ?? NOBODY,
    more:
      failed || again || (data && answer.hasNextPage && !waiting)
        ? () => void (data ? fetchNextPage(ONCE) : answer.refetch(ONCE))
        : null,
    loadingMore: isFetchingNextPage || filling || again,
    failed,
  };
}
