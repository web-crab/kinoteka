// What the memory file knows of each title, small: some 200 thousand titles in a couple of
// megabytes. No imports: the monthly build script runs this file in Node as it is.

/**
 * IMDb's genres, alphabetical as the datasets list them. Only ever added to at the end: a
 * genre's place is its letter in the file.
 */
export const GENRES = [
  'Action',
  'Adult',
  'Adventure',
  'Animation',
  'Biography',
  'Comedy',
  'Crime',
  'Documentary',
  'Drama',
  'Family',
  'Fantasy',
  'Film-Noir',
  'Game-Show',
  'History',
  'Horror',
  'Music',
  'Musical',
  'Mystery',
  'News',
  'Reality-TV',
  'Romance',
  'Sci-Fi',
  'Short',
  'Sport',
  'Talk-Show',
  'Thriller',
  'War',
  'Western',
] as const;

const LETTERS = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';

/** A title as the memory keeps it: by TMDB id, films and series apart. */
export interface TitleRow {
  /** TMDB's id. */
  id: number;
  /** IMDb's score ×10 (10…100). */
  score10: number;
  /** IMDb's genres, up to three, alphabetical. */
  genres: readonly string[];
  /** A film: minutes; 0 unknown. */
  runtime?: number;
  /** A series: the IMDb number («tt» left out), for OMDb's Emmys. */
  imdb?: number;
  /** A series: the year it ended; null while it runs. */
  ended?: number | null;
  /** A series: seasons and episodes aired; 0 unknown. */
  seasons?: number;
  episodes?: number;
}

/**
 * The titles of one kind of TMDB's (films or series), a column a field, the same order in
 * each: the ids ascending. Numbers are base 36 by commas, an empty place for 0 or none.
 */
export interface PackedTitles {
  /** Each id as the step from the one before. */
  ids: string;
  /** One sign a title: its score ×10 as an index into `SIGNS`. */
  scores: string;
  /** A letter a genre (`GENRES`), the titles by commas. */
  genres: string;
  /** Films. */
  runtime?: string;
  /** Series. */
  imdb?: string;
  ended?: string;
  seasons?: string;
  episodes?: string;
}

// The printable ASCII signs without «"» and «\»: nothing JSON has to escape, 93 of them,
// enough for the 91 scores from 1.0 to 10.0.
const SIGNS = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i))
  .filter((c) => c !== '"' && c !== '\\')
  .join('');
const LOWEST = 10;

const NUMBERS = ['runtime', 'imdb', 'ended', 'seasons', 'episodes'] as const;
type NumberField = (typeof NUMBERS)[number];

const number36 = (n: number | null | undefined) => (n ? n.toString(36) : '');

/** Titles in any order; a column for each field the titles have. */
export function packTitles(rows: readonly TitleRow[]): PackedTitles {
  const sorted = [...rows].sort((a, b) => a.id - b.id);
  let last = 0;
  const ids: string[] = [];
  let scores = '';
  const genres: string[] = [];
  for (const row of sorted) {
    ids.push((row.id - last).toString(36));
    scores += SIGNS[row.score10 - LOWEST];
    genres.push(
      row.genres
        .map((g) => GENRES.indexOf(g as (typeof GENRES)[number]))
        .filter((i) => i >= 0)
        .sort((a, b) => a - b)
        .map((i) => LETTERS[i])
        .join(''),
    );
    last = row.id;
  }
  const packed: PackedTitles = {
    ids: ids.join(','),
    scores,
    genres: genres.join(','),
  };
  for (const field of NUMBERS) {
    if (sorted.some((r) => r[field] !== undefined)) {
      packed[field] = sorted.map((r) => number36(r[field])).join(',');
    }
  }
  return packed;
}

/** The titles as the site reads them: a row a title, a typed array a field. */
export interface TitleTable {
  /** TMDB id → row. */
  at: Map<number, number>;
  scores: Uint8Array;
  /** Bit i: GENRES[i]. */
  genres: Uint32Array;
  /** Empty where the file has no such column. */
  numbers: Record<NumberField, Uint32Array | null>;
}

export function unpackTitles(p: PackedTitles): TitleTable {
  const steps = p.ids ? p.ids.split(',') : [];
  const at = new Map<number, number>();
  const scores = new Uint8Array(steps.length);
  let id = 0;
  steps.forEach((step, i) => {
    id += Number.parseInt(step, 36);
    at.set(id, i);
    scores[i] = SIGNS.indexOf(p.scores[i] ?? '') + LOWEST;
  });
  const genres = new Uint32Array(steps.length);
  if (steps.length) {
    p.genres.split(',').forEach((letters, i) => {
      for (const c of letters) genres[i]! |= 1 << LETTERS.indexOf(c);
    });
  }
  const numbers = {} as TitleTable['numbers'];
  for (const field of NUMBERS) {
    const column = p[field];
    numbers[field] =
      column === undefined ? null : new Uint32Array(steps.length);
    if (column && steps.length) {
      column.split(',').forEach((v, i) => {
        numbers[field]![i] = v ? Number.parseInt(v, 36) : 0;
      });
    }
  }
  return { at, scores, genres, numbers };
}

/** A title of the table by its TMDB id; null when the memory does not hold it. */
export function readRow(table: TitleTable, id: number): TitleRow | null {
  const i = table.at.get(id);
  if (i === undefined) return null;
  const bits = table.genres[i]!;
  const row: TitleRow = {
    id,
    score10: table.scores[i]!,
    genres: GENRES.filter((_, g) => bits & (1 << g)),
  };
  for (const field of NUMBERS) {
    const column = table.numbers[field];
    if (!column) continue;
    const v = column[i]!;
    if (field === 'ended') row.ended = v || null;
    else row[field] = v;
  }
  return row;
}

/** 68646 → «tt0068646». */
export const imdbId = (n: number): string => `tt${String(n).padStart(7, '0')}`;

/** «tt0068646» → 68646; null for a person's id or anything else. */
export function imdbNumber(id: string | undefined): number | null {
  const m = /^tt(\d+)$/.exec(id ?? '');
  return m ? Number(m[1]) : null;
}
