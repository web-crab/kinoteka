/**
 * A card's years: a film's year; an ended series «2011–2019», a running one «с 2022».
 * `ended` is the last year of an ended series, null while it runs, undefined when unknown.
 */
export function yearsOf(
  year: string,
  ended: string | null | undefined,
): string {
  if (!year || ended === undefined) return year;
  if (ended === null) return `с ${year}`;
  return ended === year ? year : `${year}–${ended}`;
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
