import type { Award } from '../omdb/map';

/**
 * A card's years: a film's year; an ended series «2011–2019», a running one «2022–…».
 * A series that ended the year it began is «2012–2012»: a range says it is a series.
 * `ended` is the last year of an ended series, null while it runs, undefined when unknown.
 */
export function yearsOf(
  year: string,
  ended: string | null | undefined,
): string {
  if (!year || ended === undefined) return year;
  return `${year}–${ended ?? '…'}`;
}

/** The line under a card's title, where the country was: «1999, боевик, фантастика». */
export function cardLine(
  year: string,
  ended: string | null | undefined,
  genres: readonly string[],
): string {
  return genresText([yearsOf(year, ended), ...genres].filter(Boolean));
}

// Short names where the browser's are long, and countries that are gone (TMDB keeps them).
const NAMES: Record<string, string> = {
  US: 'США',
  KR: 'Южная Корея',
  HK: 'Гонконг',
  SU: 'СССР',
  YU: 'Югославия',
  XC: 'Чехословакия',
  XG: 'ГДР',
  CS: 'Сербия и Черногория',
  GB: 'Британия',
};

let regions: Intl.DisplayNames | null | undefined;

/** A country's Russian name from its ISO 3166-1 code; the code itself where the browser knows no names. */
export function countryName(code: string): string {
  if (!code) return '';
  if (NAMES[code]) return NAMES[code];
  if (regions === undefined) {
    regions =
      typeof Intl.DisplayNames === 'function'
        ? new Intl.DisplayNames(['ru'], { type: 'region', fallback: 'code' })
        : null;
  }
  try {
    return regions?.of(code) ?? code;
  } catch {
    // An ill-formed code throws a RangeError.
    return code;
  }
}

const pluralRules = new Intl.PluralRules('ru');

/** «1 сезон», «2 сезона», «5 сезонов» */
export function plural(
  n: number,
  one: string,
  few: string,
  many: string,
): string {
  const form = pluralRules.select(n);
  return `${n} ${form === 'one' ? one : form === 'few' ? few : many}`;
}

const AWARDS = {
  oscar: ['«Оскар»', '«Оскара»', '«Оскаров»'],
  emmy: ['«Эмми»', '«Эмми»', '«Эмми»'],
} as const;

/** «4 «Оскара»», «59 «Эмми»»; without a win «3 номинации на «Оскар»». */
export function awardText(award: Award): string {
  const [one, few, many] = AWARDS[award.name];
  if (award.won) return plural(award.count, one, few, many);
  const nominations = plural(
    award.count,
    'номинация',
    'номинации',
    'номинаций',
  );
  return `${nominations} на ${one}`;
}

// «Лучший», «лучшая», «Лучшее», «Лучшие»; Wikidata's English «Best», «Outstanding».
const BEST = /^(?:лучш(?:ий|ая|ее|ие)|best|outstanding)\s+(?=\S)/i;

/**
 * A category as the window shows it: every one is the best of something, so without the word.
 * «Лучший оригинальный сценарий» → «Оригинальный сценарий». At display, not in the mapper:
 * the disk cache keeps Wikidata's names as they were.
 */
export function categoryText(category: string): string {
  const text = category.replace(BEST, '');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** A runtime: «2 ч 16 мин», under an hour «45 мин»; unknown ''. */
export function runtimeText(min: number | null | undefined): string {
  if (!min) return '';
  const hours = Math.floor(min / 60);
  return `${hours ? `${hours} ч ` : ''}${min % 60} мин`;
}

/** «8 сезонов, 73 серии»; without episodes the seasons alone; without seasons ''. */
export function seasonsText(seasons: number, episodes: number): string {
  if (!seasons) return '';
  const s = plural(seasons, 'сезон', 'сезона', 'сезонов');
  return episodes ? `${s}, ${plural(episodes, 'серия', 'серии', 'серий')}` : s;
}

// IMDb's genres (src/shared/memory/codec.ts) in Russian, lower case as TMDB names them.
const GENRE_NAMES: Record<string, string> = {
  Action: 'боевик',
  Adult: 'для взрослых',
  Adventure: 'приключения',
  Biography: 'биография',
  Comedy: 'комедия',
  Crime: 'криминал',
  Documentary: 'документальный',
  Drama: 'драма',
  Family: 'семейный',
  Fantasy: 'фэнтези',
  'Film-Noir': 'фильм-нуар',
  'Game-Show': 'игровое шоу',
  History: 'история',
  Horror: 'ужасы',
  Music: 'музыка',
  Musical: 'мюзикл',
  Mystery: 'детектив',
  News: 'новости',
  'Reality-TV': 'реалити-шоу',
  Romance: 'мелодрама',
  'Sci-Fi': 'фантастика',
  Short: 'короткометражка',
  Sport: 'спорт',
  'Talk-Show': 'ток-шоу',
  Thriller: 'триллер',
  War: 'военный',
  Western: 'вестерн',
};

/**
 * The genres a card shows of IMDb's (alphabetical, up to three): two at most, in Russian.
 * A cartoon is plain from its poster: «Animation» is left out.
 */
export function genreNames(imdb: readonly string[]): string[] {
  return imdb.flatMap((g) => GENRE_NAMES[g] ?? []).slice(0, 2);
}

/** Genres in lower case: «Боевик, фантастика». */
export function genresText(genres: readonly string[]): string {
  const text = genres.join(', ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}
