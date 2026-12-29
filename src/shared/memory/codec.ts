// Что файл памяти знает о каждой записи, сжато: двести тысяч записей в паре мегабайт. Без
// импортов: ежемесячная сборка выполняет этот файл в Node как есть.

/**
 * Жанры IMDb по алфавиту, как в наборах. Новые — только в конец: место жанра — его буква в
 * файле.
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

/** Запись, как её хранит память: по номеру TMDB, фильмы и сериалы отдельно. */
export interface TitleRow {
  /** Номер TMDB. */
  id: number;
  /** Оценка IMDb ×10 (10…100). */
  score10: number;
  /** Жанры IMDb, до трёх, по алфавиту. */
  genres: readonly string[];
  /** Минуты фильма или серии сериала; 0 — неизвестно. В файле, собранном до 24.12.2026, — только фильмов. */
  runtime?: number;
  /** Сериал: номер IMDb («tt» отброшено). */
  imdb?: number;
  /** Сериал: год конца; null — ещё идёт. */
  ended?: number | null;
  /** Сериал: вышедшие сезоны и серии; 0 — неизвестно. */
  seasons?: number;
  episodes?: number;
}

/**
 * Записи одного вида TMDB (фильмы или сериалы): по столбцу на поле, порядок везде один —
 * номера по возрастанию. Числа — в системе с основанием 36 через запятую, пусто — 0 или нет.
 */
export interface PackedTitles {
  /** Каждый номер — шагом от предыдущего. */
  ids: string;
  /** Знак на запись: оценка ×10, местом в `SIGNS`. */
  scores: string;
  /** Буква на жанр (`GENRES`), записи через запятую. */
  genres: string;
  runtime?: string;
  /** Дальше — только у сериалов. */
  imdb?: string;
  ended?: string;
  seasons?: string;
  episodes?: string;
}

// Печатные знаки ASCII без «"» и «\»: JSON нечего экранировать. Их 93, оценок от 1.0 до 10.0 —
// 91.
const SIGNS = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i))
  .filter((c) => c !== '"' && c !== '\\')
  .join('');
const LOWEST = 10;

const NUMBERS = ['runtime', 'imdb', 'ended', 'seasons', 'episodes'] as const;
type NumberField = (typeof NUMBERS)[number];

const number36 = (n: number | null | undefined) => (n ? n.toString(36) : '');

/** Записи в любом порядке; столбец на каждое поле, которое у них есть. */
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

/** Записи, как их читает сайт: строка на запись, массив чисел на поле. */
export interface TitleTable {
  /** Номера TMDB по возрастанию: место здесь — строка записи. */
  ids: Uint32Array;
  scores: Uint8Array;
  /** Бит i — GENRES[i]. */
  genres: Uint32Array;
  /** null — такого столбца в файле нет. */
  numbers: Record<NumberField, Uint32Array | null>;
}

const COMMA = ','.charCodeAt(0);
// Оценка знака и бит жанра буквы, по коду знака.
const SCORE_OF = new Uint8Array(128);
for (let i = 0; i < SIGNS.length; i++)
  SCORE_OF[SIGNS.charCodeAt(i)] = i + LOWEST;
const GENRE_BIT = new Uint32Array(128);
for (let i = 0; i < LETTERS.length; i++)
  GENRE_BIT[LETTERS.charCodeAt(i)] = 1 << i;

/** Числа с основанием 36 через запятую, пусто — 0: по знаку, без новых строк. */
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
 * Записи файла в массивы чисел, по знаку: `Map` и строка на каждую из двухсот тысяч стоили на
 * телевизоре трети секунды при старте.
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

/** Строка таблицы по номеру TMDB, делением пополам; -1 — такого номера в ней нет. */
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

/** Запись таблицы по номеру TMDB; null — в памяти её нет. */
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

/** Ключ записи по номеру TMDB: «m603» — фильм, «t1399» — сериал. */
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

/** 68646 → «tt0068646»; у человека — «nm0000401». */
export const imdbId = (n: number, kind: 'tt' | 'nm' = 'tt'): string =>
  `${kind}${String(n).padStart(7, '0')}`;

/** «tt0068646» → 68646; null — номер человека или что-то другое. */
export function imdbNumber(id: string | undefined): number | null {
  const m = /^tt(\d+)$/.exec(id ?? '');
  return m ? Number(m[1]) : null;
}
