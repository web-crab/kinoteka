import { kindOf } from '../domain/catalog';
import type { Item, Media } from '../domain/types';
import type {
  TmdbCredit,
  TmdbDetails,
  TmdbListItem,
  TmdbSearchResponse,
} from './types';

export const isMedia = (v: unknown): v is Media => v === 'movie' || v === 'tv';

/** TMDB's genre «мультфильм»: plain from the poster, so it is left out of genre lines. */
export const ANIMATION = 16;
const RUNNING = ['Returning Series', 'In Production', 'Planned', 'Pilot'];
const ENDED = ['Ended', 'Canceled'];

/** A series' window: the year it ended, null while it runs; undefined for an unknown state. */
export function endedOf(raw: TmdbDetails): string | null | undefined {
  if (RUNNING.includes(raw.status ?? '')) return null;
  if (ENDED.includes(raw.status ?? '')) {
    return (raw.last_air_date || raw.first_air_date || '').slice(0, 4);
  }
  return undefined;
}

/** A TMDB film or series as a catalog item; the kind comes from genre_ids or genres. */
export function toItem(raw: TmdbListItem, media?: Media): Item {
  const m = media ?? (raw.media_type === 'tv' ? 'tv' : 'movie');
  const genres = raw.genre_ids ?? raw.genres?.map((g) => g.id) ?? [];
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
