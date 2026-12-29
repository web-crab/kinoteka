import {
  keepPreviousData,
  queryOptions,
  skipToken,
  useQuery,
  type UseQueryResult,
} from '@tanstack/react-query';
import { dayOf } from '../domain/schedule';
import type { Media } from '../domain/types';
import { newsOf } from '../follow/news';
import { closed, hasNews } from '../follow/rule';
import { useTmdb } from '../sources';
import type { TmdbClient } from './client';
import { mapPersonWindow, type PersonWindow } from './person';
import {
  mapCollection,
  mapSeason,
  mapSeasonWindow,
  mapTitleWindow,
  type SeasonWindow,
  type TitleWindow,
} from './window';

// The windows' queries, apart from the catalog's: their code comes with the windows.

const DAY = 24 * 60 * 60 * 1000;
const WEEK = 7 * DAY;

/**
 * Новостей не ждём: сериал закончен, у фильма ничего нового и ничего впереди. Остальное
 * спрашивается раз в день, как и «Ждётся»: иначе карточка звала бы на страницу со старыми датами.
 */
function calm(media: Media, { dates }: TitleWindow): boolean {
  if (media === 'tv') return closed(dates.status);
  const news = newsOf(media, dates, dayOf(new Date()));
  return !hasNews(news) && !news.unreleased;
}

/**
 * The window with what a series' seasons give: the writers of the last aired one (of the
 * first while none has aired) and the dated episodes of the one that airs, mostly the same
 * season and one answer. A season that fails leaves the creators and the details' two
 * episodes, and only until the next open.
 */
async function windowOf(
  tmdb: TmdbClient,
  media: Media,
  id: number,
): Promise<TitleWindow> {
  const raw = await tmdb.details(media, id);
  if (media === 'movie') return mapTitleWindow(raw, media);
  const ask = (n: number) => tmdb.season(id, n).catch(() => undefined);
  const last =
    raw.last_episode_to_air?.season_number ||
    raw.next_episode_to_air?.season_number;
  const made = last ? await ask(last) : undefined;
  const window = mapTitleWindow(raw, media, made);
  const failed = last && !made ? { incomplete: true as const } : {};
  if (window.season === null) return { ...window, ...failed };
  const airs = window.season === last ? made : await ask(window.season);
  if (!airs) return { ...window, incomplete: true };
  const episodes = mapSeason(airs);
  return { ...window, ...failed, ...(episodes.length ? { episodes } : {}) };
}

/**
 * A title's window in one query: the details, mapped, with the films of its collection by
 * date, and what a series' seasons give (`windowOf`). A collection that fails
 * leaves «Все части» out, not the window, and only until the next open. A series with
 * episodes ahead is asked again in a day: their days move.
 */
export function titleOptions(
  tmdb: TmdbClient | null,
  media: Media,
  id: number,
) {
  return queryOptions({
    queryKey: ['tmdb', 'title', media, id],
    queryFn: tmdb
      ? async (): Promise<TitleWindow> => {
          const window = await windowOf(tmdb, media, id);
          if (!window.collection) return window;
          const parts = await tmdb
            .collection(window.collection.id)
            .then(mapCollection, () => null);
          return parts ? { ...window, parts } : { ...window, incomplete: true };
        }
      : skipToken,
    staleTime: (query) =>
      query.state.data?.incomplete
        ? 0
        : query.state.data && !calm(media, query.state.data)
          ? DAY
          : WEEK,
  });
}

/**
 * A season chosen in a series' window, mapped: asked when it is chosen, never before.
 * Kept in memory only (the disk keeps windows, queryCache.ts). Пока новый сезон в пути, стоит
 * прежний: иначе между ними мелькал бы состав сериала. Без сезона ответ — null, и после
 * снятого выбора прежний не всплывает.
 */
export function seasonOptions(
  tmdb: TmdbClient | null,
  id: number,
  season: number | null,
) {
  return queryOptions<SeasonWindow | null>({
    queryKey: ['tmdb', 'season-window', id, season],
    queryFn:
      tmdb && season !== null
        ? async (): Promise<SeasonWindow> =>
            mapSeasonWindow(await tmdb.seasonWindow(id, season))
        : skipToken,
    initialData: season === null ? null : undefined,
    placeholderData: keepPreviousData,
    staleTime: WEEK,
  });
}

/** A person's window, mapped. */
export function personOptions(tmdb: TmdbClient | null, id: number) {
  return queryOptions({
    queryKey: ['tmdb', 'person', id],
    queryFn: tmdb
      ? async () => mapPersonWindow(await tmdb.person(id))
      : skipToken,
    staleTime: WEEK,
  });
}

export function useTitleWindow(
  media: Media,
  id: number,
): UseQueryResult<TitleWindow> {
  return useQuery(titleOptions(useTmdb(), media, id));
}

export function usePersonWindow(id: number): UseQueryResult<PersonWindow> {
  return useQuery(personOptions(useTmdb(), id));
}

export function useSeasonWindow(
  id: number,
  season: number | null,
): UseQueryResult<SeasonWindow | null> {
  return useQuery(seasonOptions(useTmdb(), id, season));
}
