import { kindOf } from '../domain/catalog';
import type { Item, Media } from '../domain/types';
import type { TmdbCredit, TmdbListItem, TmdbSearchResponse } from './types';

export const isMedia = (v: unknown): v is Media => v === 'movie' || v === 'tv';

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
  };
}

/**
 * What a person is known for, as a line under the face, and the names of the roles in `JOBS`;
 * nothing for the rarer crafts.
 */
export const DEPARTMENTS = new Map([
  ['Acting', 'Актёр'],
  ['Creator', 'Создатель'],
  ['Directing', 'Режиссёр'],
  ['Writing', 'Сценарист'],
  ['Author', 'Автор'],
  ['Production', 'Продюсер'],
  ['Sound', 'Композитор'],
  ['Camera', 'Оператор'],
  ['Editing', 'Монтажёр'],
]);

/**
 * A person's tabs and which of TMDB's jobs go to each; a title's window takes its directors
 * from here too, its writers and authors have a rule of their own (`writers.ts`). Not by TMDB's departments: Writing holds
 * storyboards, songs and a cartoon's whole story team («Story») too, up to thirty people.
 * «Series Director» and «Series Composition» are the director and the head writer of an
 * anime, whose creators TMDB rarely names. An author is whose book, comic or characters
 * the title is made from.
 */
export const JOBS = {
  Creator: ['Creator'],
  Directing: ['Director', 'Series Director'],
  Writing: [
    'Screenplay',
    'Writer',
    'Teleplay',
    'Scenario Writer',
    'Series Composition',
  ],
  Author: [
    'Author',
    'Novel',
    'Book',
    'Short Story',
    'Comic Book',
    'Graphic Novel',
    'Theatre Play',
    'Characters',
    'Original Story',
  ],
};

function departmentOf(r: TmdbListItem): string {
  const dep = r.known_for_department ?? '';
  if (dep === 'Acting' && r.gender === 1) return 'Актриса';
  return DEPARTMENTS.get(dep) ?? '';
}

/** A search split in two: films and series, then people, each in TMDB order. */
export function searchResults(resp: TmdbSearchResponse): {
  items: Item[];
  people: PersonRef[];
} {
  const items: Item[] = [];
  const people: PersonRef[] = [];
  for (const r of resp.results) {
    if (isMedia(r.media_type)) items.push(toItem(r));
    else if (r.media_type === 'person') {
      people.push({
        id: r.id,
        name: r.name || '',
        photo: r.profile_path || '',
        sub: departmentOf(r),
      });
    }
  }
  return { items, people };
}

export interface PersonRef {
  id: number;
  name: string;
  photo: string;
  sub: string;
}

// Talk shows (10767) and news (10763) are appearances, not roles.
const SHOW_GENRES = [10763, 10767];
// «Self», «Himself (voice)», «Сам себя»… but not «Саманта» or «Selfridge».
const SELF = /^(himself|herself|self|себя|сама?)(?![\p{L}])/iu;

/** A role, not an appearance: no talk show or news, no «Self». */
export const isActing = (x: TmdbCredit): boolean =>
  !(x.genre_ids ?? []).some((g) => SHOW_GENRES.includes(g)) &&
  !SELF.test(x.character || '');
