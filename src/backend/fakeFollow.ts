// «Ждётся» на dev-сервере: ответы TMDB о записях большого каталога. В fixtures/dev/follow.json
// дни записаны сдвигом от сегодняшнего (-2 — позавчера, null — дня нет), поэтому каждое
// состояние списка видно в любой день. Названия, постеры и описания берутся из самого каталога.
import type { FollowFile } from '../shared/follow/job';
import type { Item } from '../shared/domain/types';
import { addDays, type News, type Now } from '../shared/follow/news';
import { isNew } from '../shared/follow/rule';
import type {
  TmdbDetails,
  TmdbEpisode,
  TmdbSeason,
} from '../shared/tmdb/types';
import catalogFixture from './fixtures/catalog.json';
import devCatalog from './fixtures/dev/catalog.json';
import devFollow from './fixtures/dev/follow.json';

/** День: сдвиг от сегодняшнего или сама дата — у того, что вышло по-настоящему. */
type Day = number | string;

interface Offsets {
  status: string;
  /** Номер сезона, день его премьеры и сколько в нём серий. */
  seasons?: [number, Day | null, number][];
  /** Сезон, серия и день: последняя вышедшая и следующая. */
  last?: [number, number, Day];
  next?: [number, number, Day];
  /** Фильм: кино и цифра. */
  cinema?: number;
  digital?: number;
}

const ITEMS = [...catalogFixture.items, ...devCatalog.items];
const OFFSETS = devFollow as unknown as Record<string, Offsets>;

/** Прошлая сборка follow.json: этот фильм ждали невышедшим, и он дождался. */
export const DEV_PAST: FollowFile = {
  v: 1,
  date: '',
  titles: { 'movie:900003': { unreleased: true } },
};

/** Придуманная новость записи снимка: номер записи и что у неё вышло. */
export interface DevNew {
  id: string;
  now: Now;
}

/** Сколько нового на dev-сервере со снимком, пока адрес не сказал другого. */
export const DEV_NEW = 3;

/**
 * Новое для снимка настоящих данных: в нём самом свежего почти не бывает. `count` записей каталога
 * с сегодняшней новостью, серии и фильмы вперемешку; уже увиденные сегодня не берутся.
 */
export function devNew(
  items: readonly Item[],
  count: number,
  today: string,
): DevNew[] {
  const free = (media: Item['media'], status: string) =>
    items.filter(
      (i) =>
        i.media === media &&
        i.status === status &&
        i.follow !== false &&
        isNew(i, { now: { kind: 'episode', day: today } }),
    );
  const series = free('tv', 'liked');
  const films = free('movie', 'later');
  const kinds: [Item[], Omit<Now, 'day'>][] = [
    [series, { kind: 'episode', season: 3, episode: 5 }],
    [films, { kind: 'digital' }],
    [series, { kind: 'finale', season: 2, episode: 8 }],
    [series, { kind: 'season', season: 4, episode: 1 }],
    [films, { kind: 'cinema' }],
  ];
  return Array.from({ length: count }).flatMap((_, n) => {
    const [from, now] = kinds[n % kinds.length]!;
    const item = from.shift();
    return item ? [{ id: item.id, now: { ...now, day: today } }] : [];
  });
}

/** Файл, где новое — ровно `fresh`: настоящие новости снимка уходят, даты впереди остаются. */
export function withDevNew(file: FollowFile, fresh: DevNew[]): FollowFile {
  const titles: Record<string, News> = {};
  for (const [id, news] of Object.entries(file.titles)) {
    titles[id] = { ...news, now: undefined, season: undefined };
  }
  for (const { id, now } of fresh) titles[id] = { waited: true, now };
  return { ...file, titles };
}

const dayFrom = (day: Day, today: string): string =>
  typeof day === 'number' ? addDays(today, day) : day;

const episode = (
  [season, number, day]: [number, number, Day],
  today: string,
): TmdbEpisode => ({
  season_number: season,
  episode_number: number,
  air_date: dayFrom(day, today),
  episode_type: 'standard',
});

/** Ответ о записи из follow.json; о прочих — undefined. */
export function devDetails(id: string, today: string): TmdbDetails | undefined {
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
    seasons: seasons.map(([n, day, count]) => ({
      season_number: n,
      air_date: day === null ? null : dayFrom(day, today),
      episode_count: count,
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
