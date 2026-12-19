import { kindOf } from '../domain/catalog';
import type { Item, Media } from '../domain/types';
import type {
  TmdbCredit,
  TmdbDetails,
  TmdbListItem,
  TmdbSearchResponse,
} from './types';

export const isMedia = (v: unknown): v is Media => v === 'movie' || v === 'tv';

/** TMDB's user score to one decimal; none while fewer than 10 people voted. */
export function ratingOf(raw: {
  vote_average?: number;
  vote_count?: number;
}): number | null {
  if (!raw.vote_average || (raw.vote_count ?? 0) < 10) return null;
  return Math.round(raw.vote_average * 10) / 10;
}

/** What a card shows beyond the catalog record: a few bytes per title in the saved cache. */
export interface TitleBrief {
  rating: number | null;
  /** ISO 3166-1 code of the country of origin; '' when TMDB names none. */
  country: string;
  /** A series: the year it ended, null while it runs; absent for a film or an unknown state. */
  ended?: string | null;
  /** IMDb id («tt0133093») for the IMDb score and awards; absent when TMDB has none. */
  imdb?: string;
  /** The first two genres as TMDB names them (lower case); absent without any. */
  genres?: string[];
  /** A film: minutes. */
  runtime?: number;
  /** A series: how many seasons and episodes. */
  seasons?: number;
  episodes?: number;
}

/** TMDB's genre «мультфильм»: plain from the poster, so it is left out of genre lines. */
export const ANIMATION = 16;
const RUNNING = ['Returning Series', 'In Production', 'Planned', 'Pilot'];
const ENDED = ['Ended', 'Canceled'];

export function briefOf(raw: TmdbDetails, media: Media): TitleBrief {
  const brief: TitleBrief = {
    rating: ratingOf(raw),
    country:
      raw.origin_country?.[0] ||
      raw.production_countries?.[0]?.iso_3166_1 ||
      '',
  };
  const imdb = media === 'tv' ? raw.external_ids?.imdb_id : raw.imdb_id;
  if (imdb) brief.imdb = imdb;
  // A cartoon is plain from its poster: «мультфильм» (16, films and series) is left out.
  const genres = raw.genres
    ?.filter((g) => g.id !== ANIMATION)
    .slice(0, 2)
    .map((g) => g.name);
  if (genres?.length) brief.genres = genres;
  if (media === 'movie' && raw.runtime) brief.runtime = raw.runtime;
  if (media === 'tv' && raw.number_of_seasons) {
    brief.seasons = raw.number_of_seasons;
    if (raw.number_of_episodes) brief.episodes = raw.number_of_episodes;
  }
  if (media === 'tv' && raw.status) {
    if (RUNNING.includes(raw.status)) brief.ended = null;
    if (ENDED.includes(raw.status)) {
      brief.ended = (raw.last_air_date || raw.first_air_date || '').slice(0, 4);
    }
  }
  return brief;
}

/** A TMDB film or series as a catalog item; the kind comes from genre_ids or genres. */
export function toItem(raw: TmdbListItem, media?: Media): Item {
  const m = media ?? (raw.media_type === 'tv' ? 'tv' : 'movie');
  const genres = raw.genre_ids ?? raw.genres?.map((g) => g.id) ?? [];
  const rating = ratingOf(raw);
  return {
    id: `${m}:${raw.id}`,
    tmdb: raw.id,
    media: m,
    kind: kindOf(m, genres),
    title:
      raw.title || raw.name || raw.original_title || raw.original_name || '',
    orig: raw.original_title || raw.original_name || '',
    year: (raw.release_date || raw.first_air_date || '').slice(0, 4),
    poster: raw.poster_path || '',
    overview: raw.overview || '',
    ...(rating !== null && { rating }),
  };
}

/**
 * The 250 best of the titles on the pages, each once, by the weighted score as IMDb counts
 * its top: (v·R + m·C) / (v + m), R a title's score, v its votes, C the mean score of all
 * of them, m the `weight`. A score from few votes is pulled to the mean: a new series its
 * fans gave 8.9 stands below a classic with 8.7 from many. Equal scores: more votes first.
 */
export function topItems(
  pages: TmdbSearchResponse[],
  media: Media,
  weight: number,
): Item[] {
  const titles = new Map<number, TmdbListItem>();
  for (const r of pages.flatMap((p) => p.results)) {
    if (!titles.has(r.id)) titles.set(r.id, r);
  }
  const all = [...titles.values()];
  const mean =
    all.reduce((sum, r) => sum + (r.vote_average ?? 0), 0) / (all.length || 1);
  const weighted = (r: TmdbListItem) => {
    const votes = r.vote_count ?? 0;
    return ((r.vote_average ?? 0) * votes + mean * weight) / (votes + weight);
  };
  return all
    .map((r) => ({ r, score: weighted(r), votes: r.vote_count ?? 0 }))
    .sort((a, b) => b.score - a.score || b.votes - a.votes)
    .slice(0, 250)
    .map(({ r }) => toItem(r, media));
}

export function searchItems(resp: TmdbSearchResponse): Item[] {
  return resp.results
    .filter((r) => isMedia(r.media_type))
    .map((r) => toItem(r));
}

/** What a person is known for, as a line under the face; nothing for the rarer crafts. */
export const DEPARTMENTS = new Map([
  ['Acting', 'Актёр'],
  ['Directing', 'Режиссёр'],
  ['Writing', 'Сценарист'],
  ['Production', 'Продюсер'],
  ['Sound', 'Композитор'],
  ['Camera', 'Оператор'],
  ['Editing', 'Монтажёр'],
]);

function departmentOf(r: TmdbListItem): string {
  const dep = r.known_for_department ?? '';
  if (dep === 'Acting' && r.gender === 1) return 'Актриса';
  return DEPARTMENTS.get(dep) ?? '';
}

/** The people of a search, in TMDB order. */
export function searchPeople(resp: TmdbSearchResponse): PersonRef[] {
  return resp.results
    .filter((r) => r.media_type === 'person')
    .map((r) => ({
      id: r.id,
      name: r.name || '',
      photo: r.profile_path || '',
      sub: departmentOf(r),
    }));
}

/** A search split in two: films and series, then people. */
export function searchResults(resp: TmdbSearchResponse): {
  items: Item[];
  people: PersonRef[];
} {
  return { items: searchItems(resp), people: searchPeople(resp) };
}

export interface PersonRef {
  id: number;
  name: string;
  photo: string;
  sub: string;
}

export function fmtRuntime(min: number | null | undefined): string {
  if (!min) return '';
  const hours = Math.floor(min / 60);
  return `${hours ? `${hours} ч ` : ''}${min % 60} мин`;
}

// Talk shows (10767) and news (10763) are appearances, not roles.
const SHOW_GENRES = [10763, 10767];
// «Self», «Himself (voice)», «Сам себя»… but not «Саманта» or «Selfridge».
const SELF = /^(himself|herself|self|себя|сама?)(?![\p{L}])/iu;

/** A role, not an appearance: no talk show or news, no «Self». */
export const isActing = (x: TmdbCredit): boolean =>
  !(x.genre_ids ?? []).some((g) => SHOW_GENRES.includes(g)) &&
  !SELF.test(x.character || '');
