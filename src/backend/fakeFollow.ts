// «Ждётся» на dev-сервере: ответы TMDB о записях большого каталога. В fixtures/dev/follow.json
// дни записаны сдвигом от сегодняшнего (-2 — позавчера, null — дня нет), поэтому каждое
// состояние списка видно в любой день. Названия, постеры и описания берутся из самого каталога.
import type { FollowFile } from '../shared/follow/job';
import { addDays } from '../shared/follow/news';
import type {
  TmdbDetails,
  TmdbEpisode,
  TmdbSeason,
} from '../shared/tmdb/types';
import catalogFixture from './fixtures/catalog.json';
import devCatalog from './fixtures/dev/catalog.json';
import devFollow from './fixtures/dev/follow.json';

interface Offsets {
  status: string;
  /** Номер сезона и сдвиг его премьеры. */
  seasons?: (number | null)[][];
  /** Сезон, серия и сдвиг дня: последняя вышедшая и следующая. */
  last?: number[];
  next?: number[];
  /** Фильм: кино и цифра. */
  cinema?: number;
  digital?: number;
}

const ITEMS = [...catalogFixture.items, ...devCatalog.items];
const OFFSETS = devFollow as Record<string, Offsets>;

/** Прошлая сборка follow.json: этот фильм ждали невышедшим, и он дождался. */
export const DEV_PAST: FollowFile = {
  v: 1,
  date: '',
  titles: { 'movie:900003': { unreleased: true } },
};

const episode = (
  [season, number, offset]: number[],
  today: string,
): TmdbEpisode => ({
  season_number: season,
  episode_number: number,
  air_date: addDays(today, offset!),
  episode_type: 'standard',
});

/** Ответ о записи из follow.json; о прочих — undefined. */
export function devDetails(
  id: string,
  today: string,
): TmdbDetails | undefined {
  const fixture = OFFSETS[id];
  const item = ITEMS.find((i) => i.id === id);
  if (!fixture || !item) return undefined;
  const { status, seasons = [], last, next, cinema, digital } = fixture;
  const shared = {
    id: item.tmdb,
    poster_path: item.poster || null,
    overview: item.overview,
    status,
  };
  if (item.media === 'movie') {
    const releases = [
      ...(cinema === undefined ? [] : [[3, cinema]]),
      ...(digital === undefined ? [] : [[4, digital]]),
    ].map(([type, offset]) => ({
      type,
      release_date: addDays(today, offset!),
    }));
    return {
      ...shared,
      title: item.title,
      original_title: item.orig,
      release_date: cinema === undefined ? '' : addDays(today, cinema),
      release_dates: {
        results: [{ iso_3166_1: 'US', release_dates: releases }],
      },
    };
  }
  return {
    ...shared,
    name: item.title,
    original_name: item.orig,
    first_air_date: `${item.year}-01-01`,
    number_of_seasons: seasons.length,
    seasons: seasons.map(([n, offset]) => ({
      season_number: n!,
      air_date: offset === null ? null : addDays(today, offset!),
    })),
    last_episode_to_air: last ? episode(last, today) : null,
    next_episode_to_air: next ? episode(next, today) : null,
  };
}

/** Серии сезона, которые окно спрашивает у сериала из follow.json: последняя и следующая. */
export function devSeason(
  id: number,
  n: number,
  today: string,
): TmdbSeason | undefined {
  const fixture = OFFSETS[`tv:${id}`];
  if (!fixture) return undefined;
  return {
    episodes: [fixture.last, fixture.next].flatMap((ep) =>
      ep && ep[0] === n ? [episode(ep, today)] : [],
    ),
  };
}
