// The ages of the animated titles, from TMDB: whom a cartoon is for («Малышам», «6+», «18+»
// among a list's filters). IMDb's datasets have no age marks. TMDB is asked once per title,
// and the answers are kept with the links in the data repo (imdb-tmdb.json): a month later
// only the new titles are asked. Node runs this file as it is.
import type { Media } from '../domain/types.ts';
import { tmdbGet, type Ages, type Link } from './links.ts';

/** American marks in Russian terms: films, then series. */
const US_AGE = new Map([
  ['G', 0],
  ['PG', 6],
  ['PG-13', 12],
  ['R', 18],
  ['NC-17', 18],
  ['TV-Y', 0],
  ['TV-G', 0],
  ['TV-Y7', 6],
  ['TV-PG', 6],
  ['TV-14', 16],
  ['TV-MA', 18],
]);

/** TMDB's age marks of a title by country, as its answers carry them. */
interface AgeMarks {
  /** A film's: `/movie/{id}/release_dates`, or appended to the film. */
  release_dates?: {
    results?: {
      iso_3166_1: string;
      release_dates?: { certification?: string }[];
    }[];
  };
  /** A series': `/tv/{id}/content_ratings`, or appended to the series. */
  content_ratings?: { results?: { iso_3166_1: string; rating?: string }[] };
}

function marks(raw: AgeMarks, media: Media, country: string): string[] {
  if (media === 'movie') {
    const found = raw.release_dates?.results?.find(
      (r) => r.iso_3166_1 === country,
    );
    return (found?.release_dates ?? []).map((d) =>
      (d.certification ?? '').trim(),
    );
  }
  const found = raw.content_ratings?.results?.find(
    (r) => r.iso_3166_1 === country,
  );
  return found ? [(found.rating ?? '').trim()] : [];
}

/**
 * The age a title is for, years: the Russian mark («12+»), else the American one
 * translated; null without either.
 */
export function ageOfMarks(raw: AgeMarks, media: Media): number | null {
  const ru = marks(raw, media, 'RU').find((m) => /^\d+\+$/.test(m));
  if (ru) return Number(ru.slice(0, -1));
  const us = marks(raw, media, 'US').find((m) => US_AGE.has(m));
  return us === undefined ? null : (US_AGE.get(us) ?? null);
}

const KEY = /^[mt]\d+$/;

/** The ages from the links' file as JSON gives it; none for no file or one of another shape. */
export function readAges(raw: unknown): Ages {
  const ages: Ages = new Map();
  if (typeof raw !== 'object' || raw === null) return ages;
  const entries = (raw as { ages?: unknown }).ages;
  if (typeof entries !== 'object' || entries === null) return ages;
  if (Array.isArray(entries)) return ages;
  for (const [key, age] of Object.entries(entries)) {
    if (!KEY.test(key)) return new Map();
    if (age === '') ages.set(key, null);
    else if (Number.isInteger(age) && age >= 0) ages.set(key, age);
    else return new Map();
  }
  return ages;
}

/** A title's age as TMDB marks it: a film's releases, a series' ratings; null without a mark. */
export async function tmdbAge(
  link: Link,
  key: string,
  send: typeof fetch,
): Promise<number | null> {
  const film = link.media === 'movie';
  const body = (await tmdbGet(
    film
      ? `movie/${link.tmdb}/release_dates`
      : `tv/${link.tmdb}/content_ratings`,
    {},
    key,
    send,
  )) as { results?: [] };
  return ageOfMarks(
    film ? { release_dates: body } : { content_ratings: body },
    link.media,
  );
}
