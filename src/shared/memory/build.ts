// How the memory is built from IMDb's datasets (datasets.imdbws.com): what it keeps of each
// title and the four tops. Pure: the build script streams the files through it. The script runs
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
  /** A series: the year it ended; '' while it runs or unknown. */
  end: string;
  /** Minutes (a series: of an episode); 0 unknown. */
  runtime: number;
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
  const [id, type, title, , adult, year, end, runtime, genres] =
    line.split('\t');
  const imdb = idOf(id);
  if (imdb === null || !type) return null;
  return {
    imdb,
    type,
    title: value(title),
    year: value(year),
    end: value(end),
    runtime: Number(value(runtime)) || 0,
    adult: adult === '1',
    genres: value(genres) ? value(genres).split(',') : [],
  };
}

/** A line of title.episode: [episode, series, season (0 none)]; null for the header. */
export function readEpisode(line: string): [number, number, number] | null {
  const [id, parent, season] = line.split('\t');
  const episode = idOf(id);
  const series = idOf(parent);
  if (episode === null || series === null) return null;
  return [episode, series, Number(value(season)) || 0];
}

/**
 * Seasons and episodes of the series asked (`series`), counting only the episodes aired:
 * those IMDb has a score for; an announced one has none yet. Series → [seasons, episodes].
 */
export function tallyEpisodes(
  series: ReadonlySet<number>,
  aired: (episode: number) => boolean,
) {
  const tally = new Map<number, { seasons: Set<number>; episodes: number }>();
  return {
    add([episode, parent, season]: readonly [number, number, number]) {
      if (!series.has(parent) || !aired(episode)) return;
      let t = tally.get(parent);
      if (!t) tally.set(parent, (t = { seasons: new Set(), episodes: 0 }));
      if (season) t.seasons.add(season);
      t.episodes++;
    },
    counts(): Map<number, [number, number]> {
      return new Map(
        [...tally].map(([id, t]) => [id, [t.seasons.size, t.episodes]]),
      );
    },
  };
}

/**
 * The year a series ended, as a card shows it («2008–2013»); null while it runs. A
 * miniseries IMDb gives no end ended the year it began.
 */
export function endedOf(
  t: Pick<Title, 'type' | 'year' | 'end'>,
): number | null {
  if (t.end) return Number(t.end);
  return t.type === 'tvMiniSeries' ? Number(t.year) || null : null;
}

/** A line of title.ratings: [number, score ×10, votes]; null for the header. */
export function readRatings(line: string): [number, number, number] | null {
  const [id, score, votes] = line.split('\t');
  const imdb = idOf(id);
  if (imdb === null) return null;
  return [imdb, Math.round(Number(score) * 10), Number(votes)];
}

const SERIES_TYPES = new Set(['tvSeries', 'tvMiniSeries']);

/**
 * Which top a title may stand in; null for none (an episode, a short, a TV film).
 * Documentaries, talk shows and the like stay, as in IMDb's own tops: on real data they
 * take a few places of the films and about a tenth of the series.
 */
export function kindOfTitle(t: Pick<Title, 'type' | 'genres'>): Kind | null {
  const animated = t.genres.includes('Animation');
  if (t.type === 'movie') return animated ? 'cartoon' : 'film';
  if (SERIES_TYPES.has(t.type)) return animated ? 'animseries' : 'series';
  return null;
}

/**
 * Who may stand in a top (`votes` at least) and m of the weighted score (`weight`): how
 * many votes a score needs to count in full. Films as IMDb counts its Top 250. Tuned on
 * the datasets of December 2026: with less weight, a new series or anime of its fans
 * (9.3 from 30 000 votes) stood above «Друзья» and «Симпсоны».
 */
export const TOP_RULES: Record<Kind, { votes: number; weight: number }> = {
  film: { votes: 25_000, weight: 25_000 },
  cartoon: { votes: 25_000, weight: 50_000 },
  series: { votes: 10_000, weight: 25_000 },
  animseries: { votes: 10_000, weight: 25_000 },
};

/**
 * The best of a type, as IMDb counts its top: (v·R + m·C) / (v + m), R a title's score,
 * v its votes, C the mean score of the candidates, m the weight. Equal: more votes first.
 * Each with the weighted score it stands by: «Всё» merges the tops by it.
 */
export function rankTop(
  titles: Iterable<Title>,
  kind: Kind,
  count: number,
): { title: Title; score: number }[] {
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
    .map((title) => ({ title, score: weighted(title) }))
    .sort((a, b) => b.score - a.score || b.title.votes - a.title.votes)
    .slice(0, count);
}

/** The best of a type, the best first. */
export const topCandidates = (
  titles: Iterable<Title>,
  kind: Kind,
  count: number,
): Title[] => rankTop(titles, kind, count).map((r) => r.title);

/** A place of «Всё»: the type and the place in its own top, from 0. */
export type TopRef = [Kind, number];

/**
 * «Всё»: the four tops merged by the weighted score each title has in its own top, the
 * best first; equal scores in the order of the types, then of the places. All of it comes
 * from the four: a title of the 250 best of all is among the 250 best of its type.
 */
export function topOfAll(
  tops: Record<Kind, readonly unknown[]>,
  score: (kind: Kind, place: number) => number,
  count = 250,
): TopRef[] {
  const refs = KINDS.flatMap((kind) =>
    tops[kind].map((_, place) => ({
      ref: [kind, place] as TopRef,
      score: score(kind, place),
    })),
  );
  return refs
    .sort((a, b) => b.score - a.score)
    .slice(0, count)
    .map((r) => r.ref);
}

/** Fewer votes than this, and the memory keeps nothing of a title: its score is chance. */
export const MIN_VOTES = 100;
const KEPT_TYPES = new Set(['movie', 'tvMovie', 'tvSeries', 'tvMiniSeries']);

/** The titles the memory keeps: films and series with enough votes. */
export function remembered(titles: Iterable<Title>): Title[] {
  const kept: Title[] = [];
  for (const t of titles) {
    if (KEPT_TYPES.has(t.type) && t.votes >= MIN_VOTES) kept.push(t);
  }
  return kept;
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
