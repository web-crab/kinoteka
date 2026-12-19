// The IMDb scores of the memory file, small: hundreds of thousands of titles in about a
// megabyte. No imports: the monthly build script runs this file in Node as it is.

/** The ids and scores of the memory, side by side. */
export interface PackedRatings {
  /** IMDb numbers in ascending order, each as the step from the one before, base 36, by commas. */
  ids: string;
  /** One sign a title: its score ×10 (10…100) as an index into `SIGNS`. */
  scores: string;
}

// The printable ASCII signs without «"» and «\»: nothing JSON has to escape, 93 of them,
// enough for the 91 scores from 1.0 to 10.0.
const SIGNS = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i))
  .filter((c) => c !== '"' && c !== '\\')
  .join('');
const LOWEST = 10;

/** Rows of [IMDb number, score ×10], in any order. */
export function packRatings(
  rows: readonly (readonly [number, number])[],
): PackedRatings {
  const sorted = [...rows].sort((a, b) => a[0] - b[0]);
  let last = 0;
  const ids: string[] = [];
  let scores = '';
  for (const [id, score] of sorted) {
    ids.push((id - last).toString(36));
    scores += SIGNS[score - LOWEST];
    last = id;
  }
  return { ids: ids.join(','), scores };
}

/** IMDb number → score ×10. */
export function unpackRatings(p: PackedRatings): Map<number, number> {
  const out = new Map<number, number>();
  if (!p.ids) return out;
  let id = 0;
  p.ids.split(',').forEach((step, i) => {
    id += Number.parseInt(step, 36);
    out.set(id, SIGNS.indexOf(p.scores[i] ?? '') + LOWEST);
  });
  return out;
}

/** «tt0068646» → 68646; null for a person's id or anything else. */
export function imdbNumber(id: string | undefined): number | null {
  const m = /^tt(\d+)$/.exec(id ?? '');
  return m ? Number(m[1]) : null;
}
