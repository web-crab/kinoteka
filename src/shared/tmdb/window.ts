import { cutDates, placeOf, type Cut } from '../domain/cuts';
import { capital, countryName, runtimeText } from '../domain/titleMeta';
import type { Item, Media } from '../domain/types';
import { datesOf, type Dates } from '../follow/news';
import { DIRECTING } from './jobs';
import {
  englishOf,
  isMedia,
  roleOf,
  sexOf,
  toItem,
  toSuggestion,
  type PersonRef,
  type Sex,
  type Suggestion,
} from './map';
import type {
  TmdbCollection,
  TmdbDetails,
  TmdbEpisode,
  TmdbListItem,
  TmdbPersonRef,
  TmdbSeason,
  TmdbVideo,
} from './types';
import { movieWriters, seasonWriters } from './writers';

/** Серия сериала, который ещё выходит, и её день. */
export interface Episode {
  season: number;
  episode: number;
  /** «2026-12-28»: день первого показа там, где сериал снимают. */
  date: string;
  /** Последняя в своём сезоне. */
  finale?: true;
}

/** Фильм коллекции и день его премьеры, «2027-12-17»; '' — дня нет. */
export interface Part {
  item: Item;
  day: string;
}

/** Сезон сериала, каким его показывает постер в окне. */
export interface Season {
  n: number;
  /** null: дня ещё нет. */
  year: number | null;
  episodes: number;
  poster: string | null;
}

/** Кто сделал фильм или сериал и кем там был: «Режиссёр», «Сценарист». */
export interface Maker {
  id: number;
  name: string;
  photo: string;
  sex: Sex | undefined;
  roles: string[];
}

/**
 * Что окно фильма или сериала показывает сверх записи каталога. Годы, длительность, жанры
 * и оценка — у карточки, из памяти IMDb (`useTitleCard`).
 */
export interface TitleWindow {
  item: Item;
  /** Кадр за шапкой; '' — нет. */
  backdrop: string;
  /** Кадры без надписей, до 20, без того, что в шапке. */
  stills: string[];
  /** «США, Австралия»: до трёх; '' — нет. */
  countries: string;
  /** Серия сериала: «по 45 мин»; '' — неизвестно или это фильм. */
  episode: string;
  /** «18+»; '' — TMDB отметки не знает. */
  age: string;
  imdb: string | null;
  /** Создатели (`crewWith`), роли — в sub: «Режиссёр, сценарист». */
  crew: PersonRef[];
  /**
   * Создатели сериала и режиссёры, без сценаристов: выбранный сезон добавляет к ним своих
   * (`withSeason`).
   */
  heads: Maker[];
  /** Первые 14 (два ряда по семь), персонаж — в sub. */
  cast: PersonRef[];
  /**
   * Рекомендации TMDB в его порядке, первая страница: до 20, для «Похожих». Его же
   * `similar` не берём: там совпадения жанров и ключевых слов, на фильм мало похожие.
   */
  recommendations: Suggestion[];
  /** Сколько страниц рекомендаций всего. */
  recommendationPages: number;
  collection: { id: number; name: string } | null;
  /** Фильмы коллекции по датам, открытый тоже; [] — коллекции нет. */
  parts: Part[];
  /** Коллекция или сезон не пришли: при следующем открытии окно спросят снова. */
  incomplete?: true;
  /** Описание по-русски, а нет его — по-английски; '' — у TMDB нет никакого. */
  overview: string;
  /** Номер трейлера на YouTube; '' — нет. */
  trailer: string;
  /** Сериал, который ещё выходит: сезон следующей серии; иначе null. */
  season: number | null;
  /**
   * Серии этого сезона с датами, вышедшие и будущие, по порядку (что впереди сегодня, читает
   * `comingEpisodes`); сезон не пришёл — только последняя и следующая; [] у фильма и у
   * сериала, у которого впереди ничего нет.
   */
  episodes: Episode[];
  /** Сезоны сериала по номерам, без спецматериалов; [] у фильма. */
  seasons: Season[];
  /** Сезоны — части одного общего у TMDB (`cutWindow`). */
  cut?: true;
  /** Даты записи (`datesOf`): из них окно считает «что дальше», не дожидаясь follow.json. */
  dates: Dates;
}

function episodeRef(e: TmdbEpisode | null | undefined): Episode | null {
  if (!e?.air_date || !e.season_number || !e.episode_number) return null;
  return {
    season: e.season_number,
    episode: e.episode_number,
    date: e.air_date.slice(0, 10),
    ...(e.episode_type === 'finale' ? { finale: true as const } : {}),
  };
}

/** Серии сезона, у которых есть день, по порядку. */
function episodesOf(raw: TmdbSeason): Episode[] {
  return (raw.episodes ?? []).flatMap((e) => episodeRef(e) ?? []);
}

/**
 * Трейлер: только с YouTube (просмотрщик встраивает его плеер); трейлер раньше тизера,
 * затем русский раньше других языков, затем от самой студии.
 */
function trailerOf(videos: readonly TmdbVideo[]): string {
  const rank = (v: TmdbVideo) =>
    (v.type === 'Trailer' ? 4 : 0) +
    (v.iso_639_1 === 'ru' ? 2 : 0) +
    (v.official ? 1 : 0);
  const found = videos
    .filter(
      (v) =>
        v.site === 'YouTube' &&
        v.key &&
        (v.type === 'Trailer' || v.type === 'Teaser'),
    )
    .sort((a, b) => rank(b) - rank(a));
  return found[0]?.key ?? '';
}

// Американские отметки по-русски (фильмы, затем сериалы).
const US_AGE: Record<string, string> = {
  G: '0+',
  PG: '6+',
  'PG-13': '12+',
  R: '18+',
  'NC-17': '18+',
  'TV-Y': '0+',
  'TV-G': '0+',
  'TV-Y7': '6+',
  'TV-PG': '6+',
  'TV-14': '16+',
  'TV-MA': '18+',
};

function marks(raw: TmdbDetails, media: Media, country: string): string[] {
  if (media === 'movie') {
    const found = raw.release_dates?.results?.find(
      (r) => r.iso_3166_1 === country,
    );
    return (found?.release_dates ?? []).map((d) => d.certification ?? '');
  }
  const found = raw.content_ratings?.results?.find(
    (r) => r.iso_3166_1 === country,
  );
  return found ? [found.rating ?? ''] : [];
}

/** Русская возрастная отметка, иначе переведённая американская; '' — нет ни той, ни другой. */
export function ageOf(raw: TmdbDetails, media: Media): string {
  const ru = marks(raw, media, 'RU').find((m) => /^\d+\+$/.test(m.trim()));
  if (ru) return ru.trim();
  const us = marks(raw, media, 'US').find((m) => US_AGE[m.trim()]);
  return us ? (US_AGE[us.trim()] ?? '') : '';
}

/** Сколько кадров показывает их лента. */
const STILLS = 20;

const ref = (p: TmdbPersonRef, sub = ''): PersonRef => ({
  id: p.id,
  name: p.name,
  photo: p.profile_path || '',
  sex: sexOf(p.gender),
  sub,
});

const maker = (p: TmdbPersonRef, role: string): Maker => ({
  id: p.id,
  name: p.name,
  photo: p.profile_path || '',
  sex: sexOf(p.gender),
  roles: [role],
});

/** Создатели сериала и режиссёры. */
function headsOf(raw: TmdbDetails): Maker[] {
  return [
    ...(raw.created_by ?? []).map((p) => maker(p, 'Создатель')),
    ...(raw.credits?.crew ?? [])
      .filter((c) => DIRECTING.includes(c.job ?? ''))
      .map((c) => maker(c, 'Режиссёр')),
  ];
}

/**
 * Создатели, каждый один раз, роли — в sub: создатели сериала и режиссёры, затем
 * сценаристы и автор книги (`writers.ts`).
 */
function crewWith(
  heads: readonly Maker[],
  writers: readonly Maker[],
): PersonRef[] {
  const makers = new Map<number, Maker>();
  for (const m of [...heads, ...writers]) {
    const known = makers.get(m.id);
    makers.set(m.id, {
      ...m,
      roles: [...new Set([...(known?.roles ?? []), ...m.roles])],
    });
  }
  return [...makers.values()].map(({ roles, ...person }) => {
    // «Создатель» и «Автор книги» — только кто не режиссёр и не сценарист, одно из двух.
    const did = roles.filter((r) => r === 'Режиссёр' || r === 'Сценарист');
    const shown = did.length ? did : roles.slice(-1);
    return { ...person, sub: capital(shown.join(', ').toLowerCase()) };
  });
}

function episodeOf(raw: TmdbDetails, media: Media): string {
  if (media === 'movie') return '';
  // Обычная длина у TMDB часто пуста: тогда длина последней серии, иначе следующей.
  const episode =
    raw.episode_run_time?.[0] ||
    raw.last_episode_to_air?.runtime ||
    raw.next_episode_to_air?.runtime;
  return episode ? `по ${runtimeText(episode)}` : '';
}

function countriesOf(raw: TmdbDetails, media: Media): string {
  const codes =
    media === 'movie'
      ? (raw.production_countries ?? []).map((c) => c.iso_3166_1)
      : (raw.origin_country ?? []);
  return codes.slice(0, 3).map(countryName).join(', ');
}

/** Сезон сериала: выбранный в окне, он встаёт на место сериального. */
export interface SeasonWindow {
  /** По-русски, нет — по-английски; '' — своего описания у сезона нет. */
  overview: string;
  /** Весь постоянный состав, персонаж — в sub; [] — не пришёл. */
  cast: PersonRef[];
  /** Кто его написал и автор книги (`seasonWriters`); [] — неизвестно. */
  writers: Maker[];
  /** Серии, у которых есть день, по порядку. */
  episodes: Episode[];
}

export function mapSeasonWindow(raw: TmdbSeason): SeasonWindow {
  return {
    overview: raw.overview?.trim() || englishOf(raw, 'overview').trim(),
    cast: (raw.credits?.cast ?? []).map((p) => ref(p, roleOf(p.character))),
    writers: seasonWriters(raw).map((w) => maker(w, w.role)),
    episodes: episodesOf(raw),
  };
}

const cutEpisode =
  (cuts: readonly Cut[]) =>
  (e: Episode): Episode => ({ ...e, ...placeOf(cuts, e.episode) });

/**
 * Окно сериала с настоящими сезонами вместо одного общего (`cuts.ts`). Постер у них один: других у
 * TMDB нет. Резать нечего — то же самое окно.
 */
export function cutWindow(
  window: TitleWindow,
  cuts: readonly Cut[] | undefined,
): TitleWindow {
  const [whole, ...more] = window.seasons;
  if (!cuts?.length || !whole || more.length) return window;
  const dates = cutDates(window.dates, cuts);
  const ends = [...cuts.map(([after]) => after), whole.episodes];
  return {
    ...window,
    cut: true,
    dates,
    season: dates.next?.season ?? window.season,
    episodes: window.episodes.map(cutEpisode(cuts)),
    seasons: ends.map((end, i) => ({
      n: i + 1,
      year: i ? Number(cuts[i - 1]![1].slice(0, 4)) : whole.year,
      episodes: Math.max(0, end - (ends[i - 1] ?? 0)),
      poster: whole.poster,
    })),
  };
}

/**
 * Часть общего сезона TMDB. Описание у него — о первом сезоне, а люди — обо всех сразу: своих у части
 * нет, остаются сериальные.
 */
export function cutSeason(
  season: ChosenSeason,
  cuts: readonly Cut[],
  n: number,
): ChosenSeason {
  return {
    ...season,
    n,
    overview: n === 1 ? season.overview : '',
    cast: [],
    writers: [],
    episodes: season.episodes
      .map(cutEpisode(cuts))
      .filter((e) => e.season === n),
  };
}

/** Сезон со своим номером: пока выбранный в пути, на экране ещё прежний. */
export type ChosenSeason = SeasonWindow & { n: number };

/**
 * Что показывает окно с выбранным сезоном: его состав и сценаристов вместо сериальных. Чего у
 * сезона нет (или он весь ещё не пришёл), остаётся от сериала.
 */
export function withSeason(
  window: TitleWindow,
  season: SeasonWindow | null,
): Pick<TitleWindow, 'cast' | 'crew'> {
  return {
    cast: season?.cast.length ? season.cast : window.cast,
    crew: season?.writers.length
      ? crewWith(window.heads, season.writers)
      : window.crew,
  };
}

/** Сезоны без спецматериалов (сезон 0). */
function seasonsOf(raw: TmdbDetails, media: Media): Season[] {
  if (media !== 'tv') return [];
  return (raw.seasons ?? [])
    .filter((s) => s.season_number > 0)
    .sort((a, b) => a.season_number - b.season_number)
    .map((s) => ({
      n: s.season_number,
      year: Number(s.air_date?.slice(0, 4)) || null,
      episodes: s.episode_count ?? 0,
      poster: s.poster_path || null,
    }));
}

/** Окно по ответу TMDB; сериалу сценаристов даёт его сезон. */
export function mapTitleWindow(
  raw: TmdbDetails,
  media: Media,
  seasonal: readonly Maker[] = [],
): TitleWindow {
  const item = toItem(raw, media);
  const heads = headsOf(raw);
  const writers =
    media === 'movie'
      ? movieWriters(raw.credits?.crew ?? []).map((w) => maker(w, w.role))
      : seasonal;
  const crew = crewWith(heads, writers);
  const recommendations = (raw.recommendations?.results ?? []).map((x) =>
    toSuggestion(x, isMedia(x.media_type) ? x.media_type : media),
  );
  const imdb =
    (media === 'tv' ? raw.external_ids?.imdb_id : raw.imdb_id) || null;
  const collection = raw.belongs_to_collection;
  const backdrop = raw.backdrop_path || '';
  const next = media === 'tv' ? episodeRef(raw.next_episode_to_air) : null;
  const last = next ? episodeRef(raw.last_episode_to_air) : null;
  return {
    item,
    backdrop,
    stills: (raw.images?.backdrops ?? [])
      .filter((b) => b.file_path !== backdrop)
      .slice(0, STILLS)
      .map((b) => b.file_path),
    countries: countriesOf(raw, media),
    episode: episodeOf(raw, media),
    age: ageOf(raw, media),
    imdb,
    crew,
    heads,
    cast: (raw.credits?.cast ?? [])
      .slice(0, 14)
      .map((p) => ref(p, roleOf(p.character))),
    recommendations,
    recommendationPages: raw.recommendations?.total_pages ?? 1,
    collection: collection
      ? { id: collection.id, name: collection.name }
      : null,
    parts: [],
    overview: (raw.overview ?? '').trim(),
    trailer: trailerOf(raw.videos?.results ?? []),
    season: next ? next.season : null,
    episodes: [...(last ? [last] : []), ...(next ? [next] : [])],
    seasons: seasonsOf(raw, media),
    dates: datesOf(media, raw),
  };
}

const dateOf = (x: TmdbListItem) => x.release_date || '9999';

/** Фильмы коллекции, первый — первым. */
export function mapCollection(raw: TmdbCollection): Part[] {
  return [...(raw.parts ?? [])]
    .sort((a, b) => dateOf(a).localeCompare(dateOf(b)))
    .map((x) => ({ item: toItem(x, 'movie'), day: x.release_date ?? '' }));
}
