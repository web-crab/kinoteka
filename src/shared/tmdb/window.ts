import { capital, countryName, runtimeText } from '../domain/titleMeta';
import type { Item, Media } from '../domain/types';
import { DIRECTING } from './jobs';
import { isMedia, toItem, type PersonRef } from './map';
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

/** An episode of a running series with its day. */
export interface Episode {
  season: number;
  episode: number;
  /** «2026-12-28»: the day of the first showing, where the series is made. */
  date: string;
  /** The last one of its season. */
  finale?: true;
}

/** A season of a series, as its poster in the window shows it. */
export interface Season {
  n: number;
  /** null: no day yet. */
  year: number | null;
  episodes: number;
  poster: string | null;
}

/** Who made a title, with what they did in it: «Режиссёр», «Сценарист». */
export interface Maker {
  id: number;
  name: string;
  photo: string;
  roles: string[];
}

/**
 * What the window of a film or a series shows beyond its catalog record. Years, length,
 * genres and the score are the title's card's, from the IMDb memory (`useTitleCard`).
 */
export interface TitleWindow {
  item: Item;
  /** The frame behind the header; '' without one. */
  backdrop: string;
  /** Frames of the title without words on them, up to 20, the header's one left out. */
  stills: string[];
  /** «США, Австралия»: up to three; '' none. */
  countries: string;
  /** A series' episode: «серия ≈ 45 мин»; '' unknown or a film. */
  episode: string;
  /** «18+»; '' when TMDB knows no mark. */
  age: string;
  imdb: string | null;
  /** The makers (`crewOf`), the roles as sub: «Режиссёр, сценарист». */
  crew: PersonRef[];
  /**
   * The creators and directors, the writers left out: a chosen season puts its own to
   * them (`withSeason`).
   */
  heads: Maker[];
  /** The first 14 (two rows of seven), the character as sub. */
  cast: PersonRef[];
  /** Recommendations, then similar, without repeats: up to 40, a page of each. */
  similar: Item[];
  collection: { id: number; name: string } | null;
  /** The films of the collection by date, the open one too; [] without one. */
  parts: Item[];
  /** The collection or a season did not come: the window is asked again on the next open. */
  incomplete?: true;
  /** The plot in Russian; '' when TMDB has none. */
  overview: string;
  /** YouTube's id of the trailer; '' without one. */
  trailer: string;
  /** A series that still airs: the season of its next episode; null otherwise. */
  season: number | null;
  /**
   * That season's dated episodes, aired and coming, in order (`comingEpisodes` reads what
   * is ahead today); the last and the next one alone when the season did not come; []
   * for a film or a series with nothing ahead.
   */
  episodes: Episode[];
  /** A series' seasons by number, the specials left out; [] for a film or one season. */
  seasons: Season[];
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

/** A season's episodes that have a day, in order. */
export function mapSeason(raw: TmdbSeason): Episode[] {
  return (raw.episodes ?? []).flatMap((e) => episodeRef(e) ?? []);
}

/**
 * The trailer: YouTube's alone (the viewer embeds its player); a trailer before a teaser,
 * then Russian before any other language, then the studio's own.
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

// American marks in Russian terms (films, then series).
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

/** The Russian age mark, else the American one translated; '' without either. */
export function ageOf(raw: TmdbDetails, media: Media): string {
  const ru = marks(raw, media, 'RU').find((m) => /^\d+\+$/.test(m.trim()));
  if (ru) return ru.trim();
  const us = marks(raw, media, 'US').find((m) => US_AGE[m.trim()]);
  return us ? (US_AGE[us.trim()] ?? '') : '';
}

/** As many frames as a strip of them shows. */
const STILLS = 20;

const ref = (p: TmdbPersonRef, sub = ''): PersonRef => ({
  id: p.id,
  name: p.name,
  photo: p.profile_path || '',
  sub,
});

const maker = (p: TmdbPersonRef, role: string): Maker => ({
  id: p.id,
  name: p.name,
  photo: p.profile_path || '',
  roles: [role],
});

/** A title's creators (a series') and directors. */
function headsOf(raw: TmdbDetails): Maker[] {
  return [
    ...(raw.created_by ?? []).map((p) => maker(p, 'Создатель')),
    ...(raw.credits?.crew ?? [])
      .filter((c) => DIRECTING.includes(c.job ?? ''))
      .map((c) => maker(c, 'Режиссёр')),
  ];
}

/**
 * The makers, each once with the roles as sub: the creators and directors, then the writers
 * and the author of the book (`writers.ts`).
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
    // «Создатель» and «Автор книги» only for who neither directed nor wrote it, one of the two.
    const did = roles.filter((r) => r === 'Режиссёр' || r === 'Сценарист');
    const shown = did.length ? did : roles.slice(-1);
    return { ...person, sub: capital(shown.join(', ').toLowerCase()) };
  });
}

function episodeOf(raw: TmdbDetails, media: Media): string {
  if (media === 'movie') return '';
  // TMDB often leaves the usual length empty: then the last episode's, else the next one's.
  const episode =
    raw.episode_run_time?.[0] ||
    raw.last_episode_to_air?.runtime ||
    raw.next_episode_to_air?.runtime;
  return episode
    ? `серия ≈ ${runtimeText(episode).replace(/ 0 мин$/, '')}`
    : '';
}

function countriesOf(raw: TmdbDetails, media: Media): string {
  const codes =
    media === 'movie'
      ? (raw.production_countries ?? []).map((c) => c.iso_3166_1)
      : (raw.origin_country ?? []);
  return codes.slice(0, 3).map(countryName).join(', ');
}

/** A season chosen in the series' window: what stands in for the series' own. */
export interface SeasonWindow {
  /** '' when the season has no plot of its own. */
  overview: string;
  /** All its regulars, the character as sub; [] when none came. */
  cast: PersonRef[];
  /** Who wrote it and the author of its book (`seasonWriters`); [] when nobody is known. */
  writers: Maker[];
}

export function mapSeasonWindow(raw: TmdbSeason): SeasonWindow {
  return {
    overview: (raw.overview ?? '').trim(),
    cast: (raw.credits?.cast ?? []).map((p) => ref(p, p.character || '')),
    writers: seasonWriters(raw).map((w) => maker(w, w.role)),
  };
}

/**
 * What the window shows with a season chosen: its plot, cast and writers in place of the
 * series' own. Whatever the season lacks, or all of it while none came, stays the series'.
 */
export function withSeason(
  window: TitleWindow,
  season: SeasonWindow | null,
): Pick<TitleWindow, 'overview' | 'cast' | 'crew'> {
  return {
    overview: season?.overview || window.overview,
    cast: season?.cast.length ? season.cast : window.cast,
    crew: season?.writers.length
      ? crewWith(window.heads, season.writers)
      : window.crew,
  };
}

/** The seasons worth choosing from: two at least, the specials (season 0) left out. */
function seasonsOf(raw: TmdbDetails, media: Media): Season[] {
  if (media !== 'tv') return [];
  const seasons = (raw.seasons ?? [])
    .filter((s) => s.season_number > 0)
    .sort((a, b) => a.season_number - b.season_number)
    .map((s) => ({
      n: s.season_number,
      year: Number(s.air_date?.slice(0, 4)) || null,
      episodes: s.episode_count ?? 0,
      poster: s.poster_path || null,
    }));
  return seasons.length > 1 ? seasons : [];
}

/** The window by the details and, for a series, the season whose writers it names. */
export function mapTitleWindow(
  raw: TmdbDetails,
  media: Media,
  season: TmdbSeason = {},
): TitleWindow {
  const item = toItem(raw, media);
  const heads = headsOf(raw);
  const writers =
    media === 'movie'
      ? movieWriters(raw.credits?.crew ?? [])
      : seasonWriters(season);
  const crew = crewWith(
    heads,
    writers.map((w) => maker(w, w.role)),
  );
  const seen = new Set<number>();
  const similar = [
    ...(raw.recommendations?.results ?? []),
    ...(raw.similar?.results ?? []),
  ]
    .filter((x) => !seen.has(x.id) && Boolean(seen.add(x.id)))
    .map((x) => toItem(x, isMedia(x.media_type) ? x.media_type : media));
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
      .filter((b) => !b.iso_639_1 && b.file_path !== backdrop)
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
      .map((p) => ref(p, p.character || '')),
    similar,
    collection: collection
      ? { id: collection.id, name: collection.name }
      : null,
    parts: [],
    overview: (raw.overview ?? '').trim(),
    trailer: trailerOf(raw.videos?.results ?? []),
    season: next ? next.season : null,
    episodes: [...(last ? [last] : []), ...(next ? [next] : [])],
    seasons: seasonsOf(raw, media),
  };
}

const dateOf = (x: TmdbListItem) => x.release_date || '9999';

/** The films of a collection, the first one first. */
export function mapCollection(raw: TmdbCollection): Item[] {
  return [...(raw.parts ?? [])]
    .sort((a, b) => dateOf(a).localeCompare(dateOf(b)))
    .map((x) => toItem(x, 'movie'));
}
