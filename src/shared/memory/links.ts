// IMDb → TMDB: the site's lists know a title by its TMDB id, IMDb's datasets by the IMDb
// one; the memory is keyed by TMDB's, so a card knows its score at once. TMDB is asked
// once per title (`/find`), and the answers are kept in the data repo (imdb-tmdb.json):
// a month later only the new titles are asked. Node runs this file as it is.
import type { Media } from '../domain/types.ts';
import { imdbId, titleKey } from './codec.ts';

const TMDB = 'https://api.themoviedb.org/3';

/** A title on TMDB. */
export interface Link {
  media: Media;
  tmdb: number;
}

/** IMDb number → its title on TMDB; null: TMDB did not know it when asked. */
export type Links = Map<number, Link | null>;

/**
 * A title's key («m603», «t1399») → the age it is for, years; null: TMDB had no mark of it
 * when asked (`ages.ts`).
 */
export type Ages = Map<string, number | null>;

/** imdb-tmdb.json: «m603» a film, «t1399» a series, '' not on TMDB; keys in ascending order. */
export interface LinksFile {
  v: 1;
  links: Record<string, string>;
  /** The animated titles' ages by their keys, '' for no mark on TMDB. Since December 2026. */
  ages?: Record<string, number | ''>;
}

const LINK = /^([mt])(\d+)$/;

/** The links from the file as JSON gives it; none for no file or one of another shape. */
export function readLinks(raw: unknown): Links {
  const links: Links = new Map();
  if (typeof raw !== 'object' || raw === null) return links;
  const { v, links: entries } = raw as Partial<LinksFile>;
  if (v !== 1 || typeof entries !== 'object' || entries === null) return links;
  for (const [imdb, value] of Object.entries(entries)) {
    const m = LINK.exec(String(value));
    if (value === '') links.set(Number(imdb), null);
    else if (m) {
      links.set(Number(imdb), {
        media: m[1] === 'm' ? 'movie' : 'tv',
        tmdb: Number(m[2]),
      });
    } else return new Map();
  }
  return links;
}

/** The file with the links and, when any are gathered, the ages; both in a steady order. */
export function linksFile(links: Links, ages?: Ages): LinksFile {
  const out: Record<string, string> = {};
  for (const imdb of [...links.keys()].sort((a, b) => a - b)) {
    const link = links.get(imdb);
    out[imdb] = link ? titleKey(link) : '';
  }
  const file: LinksFile = { v: 1, links: out };
  if (ages?.size) {
    // Films before series, each by its number.
    const keys = [...ages.keys()].sort(
      (a, b) =>
        a.charCodeAt(0) - b.charCodeAt(0) ||
        Number(a.slice(1)) - Number(b.slice(1)),
    );
    file.ages = Object.fromEntries(keys.map((k) => [k, ages.get(k) ?? '']));
  }
  return file;
}

interface Asked {
  imdb: number;
  type: string;
  year?: string;
}

/**
 * The titles to ask TMDB about: those never asked, and those it did not know when they
 * were new (this year or the last), since TMDB adds new titles as they come.
 */
export function toAsk<T extends Asked>(
  titles: Iterable<T>,
  links: Links,
  thisYear: number,
): T[] {
  const out: T[] = [];
  for (const t of titles) {
    const known = links.get(t.imdb);
    if (known === undefined) out.push(t);
    else if (known === null && Number(t.year) >= thisYear - 1) out.push(t);
  }
  return out;
}

export const sleep = (ms: number) =>
  new Promise<void>((r) => setTimeout(r, ms));

/**
 * TMDB's answer to a path («find/tt0133093»), raw. A v4 token (starts with eyJ) goes as
 * Bearer, a v3 key as api_key, as on the site. Too many requests (429): waits as TMDB says
 * and asks again.
 */
export async function tmdbGet(
  path: string,
  params: Record<string, string>,
  key: string,
  send: typeof fetch,
  wait: (ms: number) => Promise<void> = sleep,
): Promise<unknown> {
  const url = new URL(`${TMDB}/${path}`);
  for (const [name, value] of Object.entries(params)) {
    url.searchParams.set(name, value);
  }
  const bearer = key.startsWith('eyJ');
  if (!bearer) url.searchParams.set('api_key', key);
  const headers: Record<string, string> = bearer
    ? { Authorization: `Bearer ${key}` }
    : {};
  const init = { headers };
  for (let tries = 0; ; tries++) {
    const r = await send(url.href, init);
    if (r.status === 429 && tries < 10) {
      const seconds = Number(r.headers.get('Retry-After')) || 1;
      await wait(seconds * 1000);
      continue;
    }
    if (!r.ok) throw new Error(`TMDB ${path}: ${r.status}`);
    return r.json();
  }
}

/** TMDB's `/find` by an IMDb id, raw. */
export const tmdbFind = (
  imdb: string,
  key: string,
  send: typeof fetch,
  opts: { language?: string; wait?: (ms: number) => Promise<void> } = {},
): Promise<unknown> =>
  tmdbGet(
    `find/${imdb}`,
    {
      external_source: 'imdb_id',
      ...(opts.language && { language: opts.language }),
    },
    key,
    send,
    opts.wait,
  );

/** IMDb's films (and TV films) are TMDB's movies; its series, TMDB's tv. */
const SERIES = new Set(['tvSeries', 'tvMiniSeries']);

/** A title on TMDB by its IMDb number: among the results of its own kind first. */
export async function findLink(
  imdb: number,
  type: string,
  key: string,
  send: typeof fetch,
): Promise<Link | null> {
  const body = (await tmdbFind(imdbId(imdb), key, send)) as {
    movie_results?: { id: number }[];
    tv_results?: { id: number }[];
  };
  const movie = body.movie_results?.[0];
  const tv = body.tv_results?.[0];
  const series = SERIES.has(type);
  if (series && tv) return { media: 'tv', tmdb: tv.id };
  if (movie) return { media: 'movie', tmdb: movie.id };
  if (tv) return { media: 'tv', tmdb: tv.id };
  return null;
}

/**
 * Asks about every title, `atOnce` at a time, and gives each answer to `keep`. An ask that
 * failed leaves its title out: it is asked next month. `report` hears the progress.
 */
export async function askAll<T, A>(
  titles: readonly T[],
  ask: (title: T) => Promise<A>,
  keep: (title: T, answer: A) => void,
  atOnce = 20,
  report?: (done: number, total: number) => void,
): Promise<{ asked: number; failed: number }> {
  let next = 0;
  let done = 0;
  let failed = 0;
  const worker = async () => {
    while (next < titles.length) {
      const t = titles[next++]!;
      try {
        keep(t, await ask(t));
      } catch {
        failed++;
      }
      done++;
      if (report && done % 10_000 === 0) report(done, titles.length);
    }
  };
  await Promise.all(Array.from({ length: atOnce }, worker));
  return { asked: titles.length, failed };
}

/** Every title's link asked and put into `links`. */
export const linkAll = <T extends { imdb: number }>(
  titles: readonly T[],
  links: Links,
  find: (title: T) => Promise<Link | null>,
  atOnce?: number,
  report?: (done: number, total: number) => void,
) =>
  askAll(
    titles,
    find,
    (t, link) => void links.set(t.imdb, link),
    atOnce,
    report,
  );
