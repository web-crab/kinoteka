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
  /** Minutes: a film's, an episode's of a series; 0 unknown. A file built before 24.12.2026 has the films' alone. */
  runtime?: number;
  /** A series: the IMDb number («tt» left out). */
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
  /** TMDB ids, ascending: a title's row is its place here. */
  ids: Uint32Array;
  scores: Uint8Array;
  /** Bit i: GENRES[i]. */
  genres: Uint32Array;
  /** Empty where the file has no such column. */
  numbers: Record<NumberField, Uint32Array | null>;
}

const COMMA = ','.charCodeAt(0);
// A sign's score and a letter's genre bit, by the sign's code.
const SCORE_OF = new Uint8Array(128);
for (let i = 0; i < SIGNS.length; i++)
  SCORE_OF[SIGNS.charCodeAt(i)] = i + LOWEST;
const GENRE_BIT = new Uint32Array(128);
for (let i = 0; i < LETTERS.length; i++)
  GENRE_BIT[LETTERS.charCodeAt(i)] = 1 << i;

/** Base 36 numbers by commas, an empty place 0: read sign by sign, no string made. */
function readColumn(column: string, n: number): Uint32Array {
  const out = new Uint32Array(n);
  let i = 0;
  let v = 0;
  for (let k = 0; k < column.length; k++) {
    const c = column.charCodeAt(k);
    if (c === COMMA) {
      out[i++] = v;
      v = 0;
    } else {
      // 0–9, a–z.
      v = v * 36 + (c <= 57 ? c - 48 : c - 87);
    }
  }
  if (i < n) out[i] = v;
  return out;
}

/**
 * The file's titles into typed arrays, sign by sign: a Map and a string a title (of some
 * 200 thousand) were a third of a second at the start on a TV.
 */
export function unpackTitles(p: PackedTitles): TitleTable {
  let n = p.ids ? 1 : 0;
  for (let k = 0; k < p.ids.length; k++) if (p.ids.charCodeAt(k) === COMMA) n++;
  const ids = readColumn(p.ids, n);
  for (let i = 1; i < n; i++) ids[i]! += ids[i - 1]!;
  const scores = new Uint8Array(n);
  for (let i = 0; i < n; i++) scores[i] = SCORE_OF[p.scores.charCodeAt(i)] ?? 0;
  const genres = new Uint32Array(n);
  let row = 0;
  for (let k = 0; k < p.genres.length; k++) {
    const c = p.genres.charCodeAt(k);
    if (c === COMMA) row++;
    else if (row < n) genres[row]! |= GENRE_BIT[c] ?? 0;
  }
  const numbers = {} as TitleTable['numbers'];
  for (const field of NUMBERS) {
    const column = p[field];
    numbers[field] = column === undefined ? null : readColumn(column, n);
  }
  return { ids, scores, genres, numbers };
}

/** A title's row in the table by its TMDB id, halving the ids; -1 when it is not there. */
export function rowOf(table: TitleTable, id: number): number {
  const { ids } = table;
  let lo = 0;
  let hi = ids.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >>> 1;
    const at = ids[mid]!;
    if (at === id) return mid;
    if (at < id) lo = mid + 1;
    else hi = mid - 1;
  }
  return -1;
}

/** A title of the table by its TMDB id; null when the memory does not hold it. */
export function readRow(table: TitleTable, id: number): TitleRow | null {
  const i = rowOf(table, id);
  if (i < 0) return null;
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

/** A title's key by its TMDB id: «m603» a film, «t1399» a series. */
export const titleKey = (t: { media: 'movie' | 'tv'; tmdb: number }): string =>
  `${t.media === 'movie' ? 'm' : 't'}${t.tmdb}`;

/** Награда человека в файле: место категории в `cats`, победа, год церемонии, чей ключ. */
export interface PersonPrize {
  cat: number;
  won: boolean;
  year: number;
  /** `titleKey` работы; '' — без работы или TMDB её не знает. */
  work: string;
}

/** «3+1997m133958»: награды человека — такие слова через пробел. */
export const packPersonPrize = (p: PersonPrize): string =>
  `${p.cat}${p.won ? '+' : '-'}${p.year}${p.work}`;

export const readPersonPrizes = (words: string): PersonPrize[] =>
  [...words.matchAll(/(\d+)([+-])(\d{4})([mt]\d+)?/g)].map((m) => ({
    cat: Number(m[1]),
    won: m[2] === '+',
    year: Number(m[3]),
    work: m[4] ?? '',
  }));

/** 68646 → «tt0068646». */
export const imdbId = (n: number): string => `tt${String(n).padStart(7, '0')}`;

/** «tt0068646» → 68646; null for a person's id or anything else. */
export function imdbNumber(id: string | undefined): number | null {
  const m = /^tt(\d+)$/.exec(id ?? '');
  return m ? Number(m[1]) : null;
}
