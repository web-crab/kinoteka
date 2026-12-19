// How the memory is built from IMDb's datasets (datasets.imdbws.com): the scores kept and
// the four tops. Pure: the build script streams the files through it. The script runs
// this file in Node as it is, so it imports with «.ts» and only types from the site.
import type { Kind, Media } from '../domain/types.ts';

/** The tops, in the catalog's order of types. */
export const KINDS: readonly Kind[] = [
  'film',
  'series',
  'cartoon',
  'animseries',
];

/** Films and cartoons are TMDB's movies, the series its tv. */
export const mediaOf = (kind: Kind): Media =>
  kind === 'film' || kind === 'cartoon' ? 'movie' : 'tv';

/** A title of title.basics with its line of title.ratings. */
export interface Title {
  /** The IMDb number, «tt» left out. */
  imdb: number;
  /** IMDb's type: movie, tvSeries, tvMiniSeries, tvEpisode… */
  type: string;
  /** The English name: what a look at the tops without TMDB shows. */
  title: string;
  year: string;
  adult: boolean;
  genres: string[];
  /** The score ×10. */
  score10: number;
  votes: number;
}

export type Basics = Omit<Title, 'score10' | 'votes'>;

const NONE = '\\N';
const value = (s: string | undefined) =>
  s === undefined || s === NONE ? '' : s;
const idOf = (s: string | undefined) => {
  const m = /^tt(\d+)$/.exec(s ?? '');
  return m ? Number(m[1]) : null;
};

/** A line of title.basics; null for the header or a broken line. */
export function readBasics(line: string): Basics | null {
  const [id, type, title, , adult, year, , , genres] = line.split('\t');
  const imdb = idOf(id);
  if (imdb === null || !type) return null;
  return {
    imdb,
    type,
    title: value(title),
    year: value(year),
    adult: adult === '1',
    genres: value(genres) ? value(genres).split(',') : [],
  };
}

/** A line of title.ratings: [number, score ×10, votes]; null for the header. */
export function readRatings(line: string): [number, number, number] | null {
  const [id, score, votes] = line.split('\t');
  const imdb = idOf(id);
  if (imdb === null) return null;
  return [imdb, Math.round(Number(score) * 10), Number(votes)];
}

const FILM_TYPES = new Set(['movie']);
const SERIES_TYPES = new Set(['tvSeries', 'tvMiniSeries']);
/** Not a series to watch: shows of the day. Documentary series stay, as in IMDb's own top. */
const NOT_SERIES = new Set(['Reality-TV', 'Talk-Show', 'News', 'Game-Show']);

/** Which top a title may stand in; null for none (a documentary film, a talk show, an episode). */
export function kindOfTitle(t: Pick<Title, 'type' | 'genres'>): Kind | null {
  const animated = t.genres.includes('Animation');
  if (FILM_TYPES.has(t.type)) {
    if (t.genres.includes('Documentary')) return null;
    return animated ? 'cartoon' : 'film';
  }
  if (SERIES_TYPES.has(t.type)) {
    if (animated) return 'animseries';
    return t.genres.some((g) => NOT_SERIES.has(g)) ? null : 'series';
  }
  return null;
}

/**
 * Who may stand in a top (`votes` at least) and m of the weighted score (`weight`): how
 * many votes a score needs to count in full. Films as IMDb counts its Top 250.
 */
export const TOP_RULES: Record<Kind, { votes: number; weight: number }> = {
  film: { votes: 25_000, weight: 25_000 },
  cartoon: { votes: 25_000, weight: 25_000 },
  series: { votes: 10_000, weight: 10_000 },
  animseries: { votes: 5_000, weight: 5_000 },
};

/**
 * The best of a type, as IMDb counts its top: (v·R + m·C) / (v + m), R a title's score,
 * v its votes, C the mean score of the candidates, m the weight. Equal: more votes first.
 */
export function topCandidates(
  titles: Iterable<Title>,
  kind: Kind,
  count: number,
): Title[] {
  const { votes, weight } = TOP_RULES[kind];
  const candidates: Title[] = [];
  for (const t of titles) {
    if (!t.adult && t.votes >= votes && kindOfTitle(t) === kind) {
      candidates.push(t);
    }
  }
  const mean =
    candidates.reduce((sum, t) => sum + t.score10, 0) /
    (candidates.length || 1);
  const weighted = (t: Title) =>
    (t.score10 * t.votes + mean * weight) / (t.votes + weight);
  return candidates
    .map((t) => ({ t, score: weighted(t) }))
    .sort((a, b) => b.score - a.score || b.t.votes - a.t.votes)
    .slice(0, count)
    .map(({ t }) => t);
}

/** Fewer votes than this, and the memory keeps no score: the file stays about a megabyte. */
export const MIN_VOTES = 100;
const RATED_TYPES = new Set(['movie', 'tvMovie', 'tvSeries', 'tvMiniSeries']);

/** The scores the memory keeps: [number, score ×10]. */
export function ratingRows(titles: Iterable<Title>): [number, number][] {
  const rows: [number, number][] = [];
  for (const t of titles) {
    if (RATED_TYPES.has(t.type) && t.votes >= MIN_VOTES) {
      rows.push([t.imdb, t.score10]);
    }
  }
  return rows;
}

const csvRows = (csv: string) =>
  csv
    .split(/\r?\n/)
    .slice(1)
    .map((line) => line.split(','))
    .flatMap(([id, n]) => {
      const imdb = idOf(id);
      return imdb === null ? [] : [[imdb, Number(n)] as const];
    });

/** Wikidata's two answers (CSV «imdb,count»): Oscars won and nominated, by IMDb number. */
export function oscarsFrom(
  won: string,
  nominated: string,
): Record<string, [number, number]> {
  const out: Record<string, [number, number]> = {};
  for (const [imdb, n] of csvRows(won)) out[imdb] = [n, 0];
  for (const [imdb, n] of csvRows(nominated)) {
    out[imdb] = [out[imdb]?.[0] ?? 0, n];
  }
  return out;
}
