import type { TmdbCrew, TmdbPersonRef, TmdbSeason } from './types';

// TMDB's jobs, the whole string.
/** The script itself. */
const SCRIPT = ['Screenplay', 'Writer', 'Teleplay', 'Scenario Writer'];
/** When nobody has the script. */
const SPARE = [
  'Story',
  'Author',
  'Adaptation',
  'Dialogue',
  'Screenstory',
  'Co-Writer',
];
/** «The story too»: tells one from a crowd. */
const STORY = ['Story', 'Screenstory'];
/** The head writer of an anime, written down for the season. */
const HEAD = ['Series Composition'];
/** The book the title is made from. */
const BOOK = ['Novel', 'Book'];
/** More is a crowd. */
const MAX = 4;

export type Writer = TmdbPersonRef & { role: 'Сценарист' | 'Автор книги' };

/** The writers, then the authors of the book: a writer is not repeated, a crowd of authors is nobody. */
function withRoles(writers: TmdbPersonRef[], book: TmdbPersonRef[]): Writer[] {
  const authors = book.filter((a) => !writers.some((w) => w.id === a.id));
  return [
    ...writers.map((p) => ({ ...p, role: 'Сценарист' as const })),
    ...(authors.length <= MAX ? authors : []).map((p) => ({
      ...p,
      role: 'Автор книги' as const,
    })),
  ];
}

/** The writers of a film by its credits, the author of its book last. */
export function movieWriters(crew: readonly TmdbCrew[]): Writer[] {
  /** Who has one of the jobs, each once, in TMDB's order. */
  const withJob = (jobs: string[]): TmdbPersonRef[] => {
    const found = new Map<number, TmdbPersonRef>();
    for (const c of crew) {
      if (jobs.includes(c.job ?? '') && !found.has(c.id)) found.set(c.id, c);
    }
    return [...found.values()];
  };

  const writers = (): TmdbPersonRef[] => {
    const script = withJob(SCRIPT);
    if (script.length === 0) {
      const spare = withJob(SPARE);
      return spare.length <= MAX ? spare : [];
    }
    if (script.length <= MAX) return script;
    // Of a crowd only the film's directors, then who has the story too.
    const directors = new Set(withJob(['Director']).map((p) => p.id));
    const story = new Set(withJob(STORY).map((p) => p.id));
    return [
      ...script.filter((p) => directors.has(p.id)),
      ...script.filter((p) => !directors.has(p.id) && story.has(p.id)),
    ].slice(0, MAX);
  };

  return withRoles(writers(), withJob(BOOK));
}

/**
 * The writers of a season: who wrote at least half of its aired episodes; last, the author
 * of the book, named in at least half too.
 */
export function seasonWriters(
  { episodes = [], aggregate_credits }: TmdbSeason,
  today = new Date().toISOString().slice(0, 10),
): Writer[] {
  const aired = episodes.filter((e) => e.air_date && e.air_date <= today);
  // A season not yet begun counts by all its episodes.
  const total = aired.length || episodes.length;
  if (total === 0) return [];

  // A person is listed once per department: summed by id.
  type Row = { who: TmdbPersonRef; script: number; head: number; book: number };
  const did = new Map<number, Row>();
  for (const c of aggregate_credits?.crew ?? []) {
    const row = did.get(c.id) ?? { who: c, script: 0, head: 0, book: 0 };
    for (const { job, episode_count } of c.jobs) {
      if (SCRIPT.includes(job)) row.script += episode_count;
      if (HEAD.includes(job)) row.head += episode_count;
      if (BOOK.includes(job)) row.book += episode_count;
    }
    did.set(c.id, row);
  }

  /** Who has at least half of the episodes, the most first. */
  const half = (count: (row: Row) => number): TmdbPersonRef[] =>
    [...did.values()]
      .map((row) => ({ who: row.who, count: count(row) }))
      .filter(({ count }) => count * 2 >= total)
      .sort((a, b) => b.count - a.count)
      .map(({ who }) => who);

  // Not a sum: a head writer's scripts are of the same episodes.
  const script = half((row) => Math.max(row.script, row.head));
  return withRoles(
    script.length <= MAX ? script : [],
    half((row) => row.book),
  );
}
