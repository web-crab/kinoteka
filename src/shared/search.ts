import {
  infiniteQueryOptions,
  skipToken,
  useInfiniteQuery,
  useQueryClient,
  type InfiniteData,
} from '@tanstack/react-query';
import { useCatalog } from '../app/context';
import { kindMatches, searchCatalog } from './domain/filters';
import { splitYear } from './domain/query';
import type { Item, KindFilter } from './domain/types';
import { useDebounced } from './lib/useDebounced';
import { useTmdb } from './sources';
import type { TmdbClient } from './tmdb/client';
import { searchResults, type PersonRef } from './tmdb/map';
import type { TmdbSearchResponse } from './tmdb/types';

const HOUR = 60 * 60 * 1000;

/** Прочитанные страницы одним ответом; кого TMDB повторяет — один раз. */
function found(data: InfiniteData<TmdbSearchResponse>) {
  const { items, people } = searchResults({
    results: data.pages.flatMap((p) => p.results),
  });
  const once = <T extends { id: unknown }>(list: T[]) => [
    ...new Map(list.map((x) => [x.id, x])).values(),
  ];
  return { items: once(items), people: once(people) };
}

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
    select: found,
  });
}

/**
 * Поиск по каталогу и по TMDB: что показывает каждый блок. Карточки (`useCards`) из этого
 * делает экран там, где рисует, поэтому каталог под выдачей не ждёт память IMDb.
 */
export interface Search {
  query: string;
  /**
   * false, пока идёт пауза набора или ответ TMDB: `items`, `found` и `people` были бы от
   * другого запроса, поэтому до тех пор пусты.
   */
  current: boolean;
  /** Свои записи по запросу и типу. */
  own: readonly Item[];
  /**
   * Всё, что нашёл TMDB, любого типа; своя запись — такая, как в каталоге. Вместе со своими
   * их считают фильтры, каждую один раз.
   */
  items: readonly Item[];
  /**
   * Найденное TMDB этого типа, в его порядке. Своя запись среди них — запись каталога на
   * своём месте, поэтому сохранение отсюда ничего не сдвигает.
   */
  found: readonly Item[];
  people: readonly PersonRef[];
  /** Спрашивает у TMDB следующую страницу; null — больше нет. */
  more: (() => void) | null;
  /** Следующая страница в пути. */
  loadingMore: boolean;
  error: Error | null;
}

/** Что нашёл TMDB: своя запись — такой, какая она в каталоге; любого типа. */
export function useFound(q: string) {
  const { catalog } = useCatalog();
  const tmdb = useTmdb();
  const client = useQueryClient();
  const query = q.trim();
  const known =
    client.getQueryData(searchOptions(null, query).queryKey) !== undefined;
  const waited = useDebounced(query, 350);
  const asked = known ? query : waited;
  const enabled = tmdb !== null && asked.length >= 2;
  const answer = useInfiniteQuery(searchOptions(enabled ? tmdb : null, asked));
  const current = asked === query && !(enabled && answer.isPending);
  const mine = new Map(catalog.items.map((i) => [i.id, i]));
  const items =
    current && enabled
      ? (answer.data?.items ?? []).map((i) => mine.get(i.id) ?? i)
      : [];
  return { query, current, enabled, answer, items };
}

/**
 * Поиск по запросу: своё — сразу, TMDB — с двух букв и после паузы набора (уже спрошенное,
 * при возврате из списка, — тоже сразу). Год в конце («дюна 1984») уходит в TMDB ещё и
 * отдельно от текста: вышедшее в тот год стоит первым.
 */
export function useSearch(q: string, kd: KindFilter): Search {
  const { catalog } = useCatalog();
  const { query, current, enabled, answer, items } = useFound(q);
  return {
    query,
    current,
    own: searchCatalog(catalog.items, query, kd),
    items,
    found: items.filter((i) => kindMatches(i, kd)),
    people: current && enabled ? (answer.data?.people ?? []) : [],
    more:
      current && enabled && answer.hasNextPage
        ? () => void answer.fetchNextPage()
        : null,
    loadingMore: answer.isFetchingNextPage,
    error: enabled ? answer.error : null,
  };
}
