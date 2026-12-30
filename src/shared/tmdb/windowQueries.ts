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

/**
 * Окно вместе с тем, что дают сезоны сериала: сценаристы последнего вышедшего (пока не вышел
 * ни один — первого) и серии с датами того, который идёт; обычно это один сезон и один ответ.
 * Сезон не пришёл — остаются создатели и две серии из ответа окна, и только до следующего
 * открытия.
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
 * Окно фильма или сериала одним запросом: разобранный ответ TMDB, фильмы его серии по датам и
 * то, что дают сезоны (`windowOf`). Нет описания по-русски — берётся английское (решение
 * пользователя 30.12.2026). Серия не пришла — нет только «Всех частей», и только до
 * следующего открытия. Сериал, у которого серии впереди, спрашивают снова через день: их дни
 * сдвигаются.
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
          const { collection } = window;
          const [parts, overview] = await Promise.all([
            collection
              ? tmdb.collection(collection.id).then(mapCollection, () => null)
              : window.parts,
            window.overview ||
              tmdb.english(media, id).then(
                (raw) => (raw.overview ?? '').trim(),
                () => null,
              ),
          ]);
          return {
            ...window,
            parts: parts ?? window.parts,
            overview: overview ?? '',
            ...(parts && overview !== null
              ? {}
              : { incomplete: true as const }),
          };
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
 * Выбранный сезон сериала: спрашивают, когда его выбрали, не раньше. Живёт только в памяти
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
            ...mapSeasonWindow(await tmdb.seasonWindow(id, season)),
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
): UseQueryResult<ChosenSeason | null> {
  return useQuery(seasonOptions(useTmdb(), id, season));
}
