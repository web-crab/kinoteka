// The IMDb scores of the memory file, small: hundreds of thousands of titles in about a
// megabyte. No imports: the monthly build script runs this file in Node as it is.

/** The ids, scores and votes of the memory, side by side. */
export interface PackedRatings {
  /** IMDb numbers in ascending order, each as the step from the one before, base 36, by commas. */
  ids: string;
  /** One sign a title: its score ×10 (10…100) as an index into `SIGNS`. */
  scores: string;
  /**
   * One sign a title: how many voted, on a log scale — 20 steps a tenfold, from 100 votes
   * (the first sign) to about 4 million (the last); a step is about 12 %. Enough to sort by.
   */
  votes: string;
}

// The printable ASCII signs without «"» and «\»: nothing JSON has to escape, 93 of them,
// enough for the 91 scores from 1.0 to 10.0.
const SIGNS = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i))
  .filter((c) => c !== '"' && c !== '\\')
  .join('');
const LOWEST = 10;
const STEPS_A_TENFOLD = 20;

const voteStep = (votes: number) =>
  Math.min(
    SIGNS.length - 1,
    Math.max(0, Math.round((Math.log10(votes) - 2) * STEPS_A_TENFOLD)),
  );
const votesOf = (step: number) =>
  Math.round(10 ** (2 + step / STEPS_A_TENFOLD));

/** Rows of [IMDb number, score ×10, votes], in any order. */
export function packRatings(
  rows: readonly (readonly [number, number, number])[],
): PackedRatings {
  const sorted = [...rows].sort((a, b) => a[0] - b[0]);
  let last = 0;
  const ids: string[] = [];
  let scores = '';
  let votes = '';
  for (const [id, score, voted] of sorted) {
    ids.push((id - last).toString(36));
    scores += SIGNS[score - LOWEST];
    votes += SIGNS[voteStep(voted)];
    last = id;
  }
  return { ids: ids.join(','), scores, votes };
}

/** A title's line of the memory: IMDb's score ×10 and about how many voted. */
export interface Rated {
  score10: number;
  votes: number;
}

/** The memory's scores by IMDb number: a map to the place, the rest in two byte arrays. */
export interface Ratings {
  get(imdb: number): Rated | undefined;
}

export function unpackRatings(p: PackedRatings): Ratings {
  const places = new Map<number, number>();
  const steps = p.ids ? p.ids.split(',') : [];
  const scores = new Uint8Array(steps.length);
  const votes = new Uint8Array(steps.length);
  let id = 0;
  steps.forEach((step, i) => {
    id += Number.parseInt(step, 36);
    places.set(id, i);
    scores[i] = SIGNS.indexOf(p.scores[i] ?? '') + LOWEST;
    votes[i] = Math.max(0, SIGNS.indexOf(p.votes[i] ?? ''));
  });
  return {
    get(imdb) {
      const i = places.get(imdb);
      return i === undefined
        ? undefined
        : { score10: scores[i]!, votes: votesOf(votes[i]!) };
    },
  };
}

/** «tt0068646» → 68646; null for a person's id or anything else. */
export function imdbNumber(id: string | undefined): number | null {
  const m = /^tt(\d+)$/.exec(id ?? '');
  return m ? Number(m[1]) : null;
}
