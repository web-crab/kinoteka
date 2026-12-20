// The build script's talks with TMDB and Wikidata, with the fetch it is given: tests give a
// stand-in, never the real network. Node runs this file as it is: «.ts» imports, only types
// from the site.
import type { Kind, Media } from '../domain/types.ts';
import { ratingRows, type Title } from './build.ts';
import { packRatings } from './codec.ts';
import type { MemoryFile, TopEntry } from './memory.ts';

const TMDB = 'https://api.themoviedb.org/3';
const WIKIDATA = 'https://query.wikidata.org/sparql';
/** Wikidata asks a script to name itself. */
const AGENT = 'kinoteka-memory/1 (personal film catalog; monthly)';

interface Found {
  id: number;
  title?: string;
  name?: string;
  original_title?: string;
  original_name?: string;
  release_date?: string;
  first_air_date?: string;
  poster_path?: string | null;
}

/**
 * A title by its IMDb id, as TMDB names it in Russian; null when TMDB does not know it.
 * A v4 token (starts with eyJ) goes as Bearer, a v3 key as api_key, as on the site.
 */
export async function findOnTmdb(
  imdb: string,
  media: Media,
  key: string,
  send: typeof fetch,
): Promise<TopEntry | null> {
  const url = new URL(`${TMDB}/find/${imdb}`);
  url.searchParams.set('external_source', 'imdb_id');
  url.searchParams.set('language', 'ru-RU');
  const bearer = key.startsWith('eyJ');
  if (!bearer) url.searchParams.set('api_key', key);
  const r = await send(url.href, {
    headers: bearer ? { Authorization: `Bearer ${key}` } : {},
  });
  if (!r.ok) throw new Error(`TMDB find ${imdb}: ${r.status}`);
  const body = (await r.json()) as {
    movie_results?: Found[];
    tv_results?: Found[];
  };
  const found = (media === 'movie' ? body.movie_results : body.tv_results)?.[0];
  if (!found) return null;
  const orig = found.original_title || found.original_name || '';
  return {
    imdb,
    tmdb: found.id,
    title: found.title || found.name || orig,
    orig,
    year: (found.release_date || found.first_air_date || '').slice(0, 4),
    poster: found.poster_path || '',
  };
}

const AT_ONCE = 8;

/**
 * A top's places in order: the candidates, each looked up (`find`), eight at a time; one
 * that is not found gives its place to the next, until `want` are found.
 */
export async function fillTop(
  candidates: readonly Title[],
  find: (imdb: string) => Promise<TopEntry | null>,
  want = 250,
): Promise<TopEntry[]> {
  const top: TopEntry[] = [];
  for (let i = 0; i < candidates.length && top.length < want; i += AT_ONCE) {
    const batch = candidates
      .slice(i, i + AT_ONCE)
      .map((t) => find(`tt${String(t.imdb).padStart(7, '0')}`));
    for (const e of await Promise.all(batch)) {
      if (e && top.length < want) top.push(e);
    }
  }
  return top;
}

/** The Oscar categories: what the Academy of Motion Picture Arts and Sciences gives. */
export const OSCAR_CATEGORIES =
  'SELECT ?cat WHERE { ?cat wdt:P1027 wd:Q212329 . }';

/**
 * Two queries, Oscars won (P166) and nominated (P1411), counted by IMDb id, for the
 * categories given (`wd:Q102427`…). Asked over all awards at once, Wikidata gives up after
 * a minute; by the list of categories it answers in seconds.
 */
export function oscarQueries(categories: readonly string[]): [string, string] {
  const query = (prop: string, name: string) =>
    `SELECT ?imdb (COUNT(?st) AS ?${name}) WHERE { VALUES ?cat { ${categories.join(' ')} } ?st ps:${prop} ?cat . ?x p:${prop} ?st . ?x wdt:P345 ?imdb . FILTER(STRSTARTS(?imdb, "tt")) } GROUP BY ?imdb`;
  return [query('P166', 'won'), query('P1411', 'nom')];
}

/** A SPARQL query to Wikidata; the answer as CSV text. */
export async function askWikidata(
  query: string,
  send: typeof fetch,
): Promise<string> {
  const url = new URL(WIKIDATA);
  url.searchParams.set('query', query);
  const r = await send(url.href, {
    headers: { Accept: 'text/csv', 'User-Agent': AGENT },
  });
  if (!r.ok) throw new Error(`Wikidata: ${r.status}`);
  return r.text();
}

/** The memory file from what the script gathered. */
export function buildMemoryFile(parts: {
  date: string;
  titles: Iterable<Title>;
  oscars: Record<string, [number, number]>;
  tops: Record<Kind, TopEntry[]>;
}): MemoryFile {
  return {
    v: 2,
    date: parts.date,
    ratings: packRatings(ratingRows(parts.titles)),
    oscars: parts.oscars,
    tops: parts.tops,
  };
}
