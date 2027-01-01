import {
  keepPreviousData,
  queryOptions,
  skipToken,
  useQuery,
  type QueryClient,
  type UseQueryResult,
} from '@tanstack/react-query';
import { dayOf } from '../domain/schedule';
import type { Media } from '../domain/types';
import { newsOf } from '../follow/news';
import { closed, hasNews } from '../follow/rule';
import { useMemory } from '../memory/queries';
import { useTmdb } from '../sources';
import type { TmdbClient } from './client';
import { mapPersonWindow, type PersonWindow } from './person';
import type { TmdbDetails } from './types';
import {
  cutSeason,
  cutWindow,
  mapCollection,
  mapSeasonWindow,
  mapTitleWindow,
  type ChosenSeason,
  type TitleWindow,
} from './window';

// Запросы страниц фильма и человека, отдельно от запросов каталога.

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

/** Окно фильма с фильмами его серии по датам. Серия не пришла — нет только «Всех частей». */
async function filmWindow(
  tmdb: TmdbClient,
  raw: TmdbDetails,
): Promise<TitleWindow> {
  const window = mapTitleWindow(raw, 'movie');
  if (!window.collection) return window;
  const parts = await tmdb
    .collection(window.collection.id)
    .then(mapCollection, () => null);
  return parts ? { ...window, parts } : { ...window, incomplete: true };
}

/**
 * Окно сериала с тем, что дают его сезоны: сценаристы последнего вышедшего (пока не вышел
 * ни один — первого) и серии с датами того, который идёт; обычно это один сезон и один ответ.
 * Это те же запросы, что у выбранного сезона (`seasonOptions`): нажатие на последний ответа уже не
 * ждёт. Сезон не пришёл — остаются создатели и две серии из ответа окна.
 */
async function seriesWindow(
  client: QueryClient,
  tmdb: TmdbClient,
  id: number,
  raw: TmdbDetails,
): Promise<TitleWindow> {
  const ask = (n: number | undefined) =>
    n
      ? client
          .query({ ...seasonOptions(tmdb, id, n), staleTime: 0, retry: false })
          .catch(() => null)
      : null;
  const next = raw.next_episode_to_air?.season_number;
  const last = raw.last_episode_to_air?.season_number || next;
  // Один и тот же сезон запросы делят: в пути он один.
  const [made, airs] = await Promise.all([ask(last), ask(next)]);
  const window = mapTitleWindow(raw, 'tv', made?.writers);
  const episodes = window.season === null ? undefined : airs?.episodes;
  return {
    ...window,
    ...((last && !made) || (next && !airs)
      ? { incomplete: true as const }
      : {}),
    ...(episodes?.length ? { episodes } : {}),
  };
}

/**
 * Окно фильма или сериала одним запросом: разобранный ответ TMDB и то, что спрашивают после
 * него, — серию фильма, сезоны сериала и английское описание, когда русского нет (решение
 * пользователя 30.12.2026). Что не пришло, спросят при следующем открытии. Сериал, у которого
 * серии впереди, спрашивают снова через день: их дни сдвигаются.
 */
export function titleOptions(
  tmdb: TmdbClient | null,
  media: Media,
  id: number,
) {
  return queryOptions({
    queryKey: ['tmdb', 'title', media, id],
    queryFn: tmdb
      ? async ({ client }): Promise<TitleWindow> => {
          const raw = await tmdb.details(media, id);
          const [window, english] = await Promise.all([
            media === 'movie'
              ? filmWindow(tmdb, raw)
              : seriesWindow(client, tmdb, id, raw),
            raw.overview?.trim()
              ? undefined
              : tmdb.english(media, id).catch(() => null),
          ]);
          if (english === undefined) return window;
          return english
            ? { ...window, overview: (english.overview ?? '').trim() }
            : { ...window, incomplete: true };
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
 * Сезон сериала: спрашивают, когда его выбрали, а последний — вместе с окном. Живёт только в памяти
 * (на диске — окна, queryCache.ts). Пока новый сезон в пути, стоит прежний: иначе между ними
 * мелькал бы состав сериала. Без сезона ответ — null, и после снятого выбора прежний не
 * всплывает.
 */
export function seasonOptions(
  tmdb: TmdbClient | null,
  id: number,
  season: number | null,
) {
  return queryOptions<ChosenSeason | null>({
    queryKey: ['tmdb', 'season-window', id, season],
    queryFn:
      tmdb && season !== null
        ? async (): Promise<ChosenSeason> => ({
            ...mapSeasonWindow(await tmdb.season(id, season)),
            n: season,
          })
        : skipToken,
    initialData: season === null ? null : undefined,
    placeholderData: keepPreviousData,
    staleTime: WEEK,
  });
}

/** Окно человека: разобранный ответ TMDB. */
export function personOptions(tmdb: TmdbClient | null, id: number) {
  return queryOptions({
    queryKey: ['tmdb', 'person', id],
    queryFn: tmdb
      ? async () => mapPersonWindow(await tmdb.person(id))
      : skipToken,
    staleTime: WEEK,
  });
}

/** Границы сезонов, которые TMDB слил в один, из памяти IMDb. */
function useCuts(media: Media, id: number) {
  const { memory } = useMemory();
  return media === 'tv' ? memory?.cuts(id) : undefined;
}

export function useTitleWindow(
  media: Media,
  id: number,
): UseQueryResult<TitleWindow> {
  const cuts = useCuts(media, id);
  return useQuery({
    ...titleOptions(useTmdb(), media, id),
    select: (window) => cutWindow(window, cuts),
  });
}

export function usePersonWindow(id: number): UseQueryResult<PersonWindow> {
  return useQuery(personOptions(useTmdb(), id));
}

export function useSeasonWindow(
  id: number,
  season: number | null,
  /** Сезон — часть общего (`TitleWindow.cut`): у TMDB спрашивают первый. */
  cut?: true,
): UseQueryResult<ChosenSeason | null> {
  const known = useCuts('tv', id);
  const cuts = cut && known;
  return useQuery({
    ...seasonOptions(useTmdb(), id, season && cuts ? 1 : season),
    select: (answer) =>
      answer && cuts && season ? cutSeason(answer, cuts, season) : answer,
  });
}
