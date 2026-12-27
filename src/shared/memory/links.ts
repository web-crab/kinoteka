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

/** imdb-tmdb.json: «m603» a film, «t1399» a series, '' not on TMDB; keys in ascending order. */
export interface LinksFile {
  v: 1;
  links: Record<string, string>;
}

const LINK = /^([mt])(\d+)$/;

/** «t1399» → the title; null for anything else. */
export function readLink(value: string): Link | null {
  const m = LINK.exec(value);
  return m && { media: m[1] === 'm' ? 'movie' : 'tv', tmdb: Number(m[2]) };
}

/** The links from the file as JSON gives it; none for no file or one of another shape. */
export function readLinks(raw: unknown): Links {
  const links: Links = new Map();
  if (typeof raw !== 'object' || raw === null) return links;
  const { v, links: entries } = raw as Partial<LinksFile>;
  if (v !== 1 || typeof entries !== 'object' || entries === null) return links;
  for (const [imdb, value] of Object.entries(entries)) {
    const link = readLink(String(value));
    if (!link && value !== '') return new Map();
    links.set(Number(imdb), link);
  }
  return links;
}

export function linksFile(links: Links): LinksFile {
  const out: Record<string, string> = {};
  for (const imdb of [...links.keys()].sort((a, b) => a - b)) {
    const link = links.get(imdb);
    out[imdb] = link ? titleKey(link) : '';
  }
  return { v: 1, links: out };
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
 * Запрос к TMDB, общий у задач памяти и «Ждётся». Токен v4 (начинается с eyJ) идёт
 * заголовком, ключ v3 — параметром, как на сайте. 429 — ждать `Retry-After` и повторить,
 * до 10 раз. Ответ с ошибкой возвращается как есть: что с ним делать, решает спросивший.
 */
export async function tmdbGet(
  url: URL,
  key: string,
  send: typeof fetch,
  wait: (ms: number) => Promise<void> = sleep,
): Promise<Response> {
  const bearer = key.startsWith('eyJ');
  if (!bearer) url.searchParams.set('api_key', key);
  const headers: Record<string, string> = bearer
    ? { Authorization: `Bearer ${key}` }
    : {};
  for (let tries = 0; ; tries++) {
    const r = await send(url.href, { headers });
    if (r.status !== 429 || tries >= 10) return r;
    await wait((Number(r.headers.get('Retry-After')) || 1) * 1000);
  }
}

/**
 * TMDB's `/find` by an IMDb id, raw. A v4 token (starts with eyJ) goes as Bearer, a v3 key
 * as api_key, as on the site. Too many requests (429): waits as TMDB says and asks again.
 */
export async function tmdbFind(
  imdb: string,
  key: string,
  send: typeof fetch,
  opts: { language?: string; wait?: (ms: number) => Promise<void> } = {},
): Promise<unknown> {
  const url = new URL(`${TMDB}/find/${imdb}`);
  url.searchParams.set('external_source', 'imdb_id');
  if (opts.language) url.searchParams.set('language', opts.language);
  const r = await tmdbGet(url, key, send, opts.wait);
  if (!r.ok) throw new Error(`TMDB find ${imdb}: ${r.status}`);
  return r.json();
}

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
 * Asks about every title, `atOnce` at a time, and puts the answers into `links`. An ask
 * that failed leaves its title out: it is asked next month. `report` hears the progress.
 */
export async function linkAll<T extends { imdb: number }>(
  titles: readonly T[],
  links: Links,
  find: (title: T) => Promise<Link | null>,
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
        links.set(t.imdb, await find(t));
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
