import { kindOf } from '../domain/catalog';
import type { Item, Media } from '../domain/types';
import type {
  TmdbCredit,
  TmdbDetails,
  TmdbListItem,
  TmdbPerson,
  TmdbPersonRef,
  TmdbSearchResponse,
} from './types';

const isMedia = (v: unknown): v is Media => v === 'movie' || v === 'tv';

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

const ANIMATION = 16;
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

export interface TitleDetails {
  item: Item;
  people: { label: 'Режиссёр' | 'Создатели'; list: PersonRef[] };
  cast: PersonRef[];
  similar: Item[];
  extra: string;
  rating: number | null;
}

const ref = (p: TmdbPersonRef, sub = ''): PersonRef => ({
  id: p.id,
  name: p.name,
  photo: p.profile_path || '',
  sub,
});

export function fmtRuntime(min: number | null | undefined): string {
  if (!min) return '';
  const hours = Math.floor(min / 60);
  return `${hours ? `${hours} ч ` : ''}${min % 60} мин`;
}

export function mapTitleDetails(raw: TmdbDetails, media: Media): TitleDetails {
  const people =
    media === 'movie'
      ? {
          label: 'Режиссёр' as const,
          list: (raw.credits?.crew ?? [])
            .filter((c) => c.job === 'Director')
            .map((p) => ref(p)),
        }
      : {
          label: 'Создатели' as const,
          list: (raw.created_by ?? []).map((p) => ref(p)),
        };
  const cast = (raw.credits?.cast ?? [])
    .slice(0, 15)
    .map((p) => ref(p, p.character || ''));
  const seen = new Set<number>();
  const similar = [
    ...(raw.recommendations?.results ?? []),
    ...(raw.similar?.results ?? []),
  ]
    .filter((x) => !seen.has(x.id) && Boolean(seen.add(x.id)))
    .slice(0, 18)
    .map((x) => toItem(x, isMedia(x.media_type) ? x.media_type : media));
  const extra = [
    raw.genres
      ?.map((g) => g.name)
      .slice(0, 3)
      .join(', '),
    media === 'movie'
      ? fmtRuntime(raw.runtime)
      : raw.number_of_seasons
        ? `${raw.number_of_seasons} сез.`
        : '',
  ]
    .filter(Boolean)
    .join(' · ');
  return {
    item: toItem(raw, media),
    people,
    cast,
    similar,
    extra,
    rating: ratingOf(raw),
  };
}

export interface PersonInfo {
  id: number;
  name: string;
  photo: string;
  born: string;
  place: string;
  bio: string;
  directed: Item[];
  acted: Item[];
}

// Talk shows (10767) and news (10763) are appearances, not roles.
const SHOW_GENRES = [10763, 10767];
// «Self», «Himself (voice)», «Сам себя»… but not «Саманта» or «Selfridge».
const SELF = /^(himself|herself|self|себя|сама?)(?![\p{L}])/iu;

/** A role, not an appearance: no talk show or news, no «Self». */
export const isActing = (x: TmdbCredit): boolean =>
  !(x.genre_ids ?? []).some((g) => SHOW_GENRES.includes(g)) &&
  !SELF.test(x.character || '');

function filmography(credits: readonly TmdbCredit[]): Item[] {
  const seen = new Set<string>();
  return credits
    .filter((x) => {
      const key = `${x.media_type}:${x.id}`;
      if (!isMedia(x.media_type) || seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .map((x) => toItem(x))
    .sort((a, b) => (b.year || '0').localeCompare(a.year || '0'));
}

export function mapPerson(raw: TmdbPerson): PersonInfo {
  const credits = raw.combined_credits;
  const acting = (credits?.cast ?? []).filter(isActing);
  const directing = (credits?.crew ?? []).filter(
    (x) => x.job === 'Director' || x.job === 'Creator',
  );
  return {
    id: raw.id,
    name: raw.name,
    photo: raw.profile_path || '',
    born: raw.birthday ? `${raw.birthday.slice(0, 4)} г. р.` : '',
    place: raw.place_of_birth || '',
    bio: raw.biography || '',
    directed: filmography(directing),
    acted: filmography(acting),
  };
}
