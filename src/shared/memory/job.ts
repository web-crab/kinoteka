// The build script's talks with TMDB and Wikidata, with the fetch it is given: tests give a
// stand-in, never the real network. Node runs this file as it is: «.ts» imports, only types
// from the site.
import type { Media } from '../domain/types.ts';
import { endedOf, remembered, type Title } from './build.ts';
import { imdbId, packTitles, titleKey, type TitleRow } from './codec.ts';
import { tmdbFind, type Ages, type Links } from './links.ts';
import type { GlobesFile } from './globes.ts';
import type { MemoryFile, TopEntry } from './memory.ts';

const WIKIDATA = 'https://query.wikidata.org/sparql';
/** Wikidata asks a script to name itself. */
export const AGENT = 'kinoteka-memory/1 (personal film catalog; monthly)';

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

/** A title by its IMDb id, as TMDB names it in Russian; null when TMDB does not know it. */
export async function findOnTmdb(
  imdb: string,
  media: Media,
  key: string,
  send: typeof fetch,
): Promise<TopEntry | null> {
  const body = (await tmdbFind(imdb, key, send, { language: 'ru-RU' })) as {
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
      .map((t) => find(imdbId(t.imdb)));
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

/**
 * The memory file from what the script gathered, by TMDB id: a title TMDB does not know
 * has no place on the site. Two IMDb titles on one TMDB title (rare): the first stays.
 */
export function buildMemoryFile(parts: {
  date: string;
  titles: Iterable<Title>;
  links: Links;
  /** The ages TMDB marks the animated titles with (`ages.ts`). */
  ages?: Ages;
  /** A series' IMDb number → [seasons, episodes] aired. */
  episodes: ReadonlyMap<number, readonly [number, number]>;
  /** IMDb number → [won, nominated]. */
  oscars: Record<string, [number, number]>;
  globes?: GlobesFile;
  tops: MemoryFile['tops'];
}): MemoryFile {
  const rows: Record<Media, Map<number, TitleRow>> = {
    movie: new Map(),
    tv: new Map(),
  };
  for (const t of remembered(parts.titles)) {
    const link = parts.links.get(t.imdb);
    if (!link || rows[link.media].has(link.tmdb)) continue;
    // The minutes: a film's, or an episode's of a series (the «Серия» filter).
    const row: TitleRow = {
      id: link.tmdb,
      score10: t.score10,
      genres: t.genres,
      runtime: t.runtime,
    };
    if (link.media === 'tv') {
      const [seasons, episodes] = parts.episodes.get(t.imdb) ?? [0, 0];
      Object.assign(row, {
        imdb: t.imdb,
        ended: endedOf(t),
        seasons,
        episodes,
      });
    }
    const age = parts.ages?.get(titleKey(link));
    if (typeof age === 'number') row.age = age;
    rows[link.media].set(link.tmdb, row);
  }
  const oscars: Record<string, [number, number]> = {};
  for (const [imdb, counts] of Object.entries(parts.oscars)) {
    const link = parts.links.get(Number(imdb));
    if (link?.media === 'movie') oscars[link.tmdb] = counts;
  }
  return {
    v: 3,
    date: parts.date,
    titles: {
      movie: packTitles([...rows.movie.values()]),
      tv: packTitles([...rows.tv.values()]),
    },
    oscars,
    ...(parts.globes && { globes: parts.globes }),
    tops: parts.tops,
  };
}
