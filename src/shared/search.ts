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

/** Прочитанные страницы одним ответом; повторы TMDB — записи и люди — по одному разу. */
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
  const split = splitYear(q);
  return infiniteQueryOptions({
    queryKey: ['tmdb', 'search', q],
    queryFn: tmdb
      ? async ({ pageParam: page }): Promise<TmdbSearchResponse> => {
          // Год в конце: сперва записи этого года, затем весь запрос — год бывает частью
          // названия («Чудо-женщина 1984»).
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
    // Старые запросы уходят из памяти через час, на диск их не пишут.
    gcTime: HOUR,
    select: found,
  });
}

/**
 * Поиск по каталогу и TMDB: отобранные записи каждой части выдачи. Карточки из них
 * (`useCards`) экран делает там, где рисует: каталог под результатами память не ждёт.
 */
export interface Search {
  query: string;
  /**
   * false, пока идёт пауза набора или ответ TMDB: `items`, `found` и `people` были бы от
   * другого запроса, поэтому до ответа они пусты.
   */
  current: boolean;
  /** Свои записи по запросу и типу. */
  own: readonly Item[];
  /**
   * Всё, что нашёл TMDB, любого типа, своя запись — какая она в каталоге: их вместе со своими
   * считают вкладки типов, каждую один раз.
   */
  items: readonly Item[];
  /**
   * Всё, что нашёл TMDB, выбранного типа, в его порядке. Своя запись стоит на своём месте,
   * поэтому добавление отсюда ничего не сдвигает.
   */
  found: readonly Item[];
  people: readonly PersonRef[];
  /** Просит у TMDB следующую страницу; null — больше нет. */
  more: (() => void) | null;
  /** Следующая страница в пути. */
  loadingMore: boolean;
  error: Error | null;
}

/** Что нашёл TMDB: своя запись — такой, какая она в каталоге; любого типа. */
function useFound(q: string) {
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
 * Поиск по запросу: свои записи сразу, TMDB — с двух букв и после паузы в наборе (уже
 * спрошенный запрос, при возврате из списка, виден сразу). Год в конце («дюна 1984») уходит
 * в TMDB и отдельно от текста: записи этого года первыми.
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
