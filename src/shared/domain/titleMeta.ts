/**
 * A card's years: a film's year; an ended series «2011–2019», a running one «с 2022».
 * A series that ended the year it began: the year once.
 * `ended` is the last year of an ended series, null while it runs, undefined when unknown.
 */
export function yearsOf(
  year: string,
  ended: number | null | undefined,
): string {
  if (!year || ended === undefined || String(ended) === year) return year;
  return ended === null ? `с ${year}` : `${year}–${ended}`;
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

/** A runtime: «2 ч 16 мин», under an hour «45 мин»; unknown ''. */
export function runtimeText(min: number | null | undefined): string {
  if (!min) return '';
  const hours = Math.floor(min / 60);
  return `${hours ? `${hours} ч ` : ''}${min % 60} мин`;
}

/**
 * «8 сезонов, 73 серии»; without episodes the seasons alone; without seasons ''. `short`,
 * on a card: the episodes alone, «73 серии»; without them «8 сез.».
 */
export function seasonsText(
  seasons: number,
  episodes: number,
  short = false,
): string {
  if (!seasons) return '';
  const e = episodes && plural(episodes, 'серия', 'серии', 'серий');
  if (short) return e || `${seasons} сез.`;
  const s = plural(seasons, 'сезон', 'сезона', 'сезонов');
  return e ? `${s}, ${e}` : s;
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
  'Film-Noir': 'нуар',
  'Game-Show': 'игровое шоу',
  History: 'реальные события',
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

/** Not a genre but what a title is: before any genre. */
const FORMATS = [
  'Documentary',
  'Reality-TV',
  'Talk-Show',
  'Game-Show',
  'News',
  'Short',
  'Adult',
];

/**
 * IMDb's genres, the most telling first: what a title is before how it goes. IMDb lists a
 * title's three by the alphabet, so its first ones were «боевик, драма» for half the catalog.
 * The order is read off the best known titles of each three (IMDb's datasets, December
 * 2026); `genreNames` moves a genre where its neighbours change what it says.
 */
const TELLING = [
  ...FORMATS,
  'Musical',
  // A comedy is a comedy, whatever its world: «Ghostbusters», «Shaun of the Dead».
  'Comedy',
  // A world.
  'Horror',
  'Western',
  'Sci-Fi',
  'Fantasy',
  'War',
  'Sport',
  'Film-Noir',
  // Real events («Chernobyl»), not a costume: «Gladiator» has none.
  'History',
  // A story. A mystery before the action: «Sherlock Holmes»; an action film whatever its
  // crime: «John Wick».
  'Mystery',
  'Action',
  'Adventure',
  'Crime',
  'Thriller',
  'Romance',
  'Music',
  // What nearly every title has.
  'Family',
  'Drama',
];

/**
 * What a family film must not be for «семейный» to come first: a cartoon (nearly every one
 * is «Family»), a format, a world of its own («Harry Potter» is a fantasy) or a crime
 * story.
 */
const NOT_FAMILY_FIRST = new Set([
  'Animation',
  ...FORMATS,
  'Sci-Fi',
  'Fantasy',
  'Horror',
  'Western',
  'War',
  'Musical',
  'Film-Noir',
  'Crime',
  'Thriller',
  'Mystery',
]);

/** What a comedy with drama is before it is a comedy: «Knives Out» is a crime story. */
const BEFORE_JOKES = ['Crime', 'Action'];

/** The worlds a love story is only set in: «Eternal Sunshine», «Casablanca». */
const SETTINGS = ['Sci-Fi', 'Fantasy', 'War', 'Sport'];

const TRAGICOMEDY = 'трагикомедия';

/**
 * IMDb's genres of a title (up to three) in Russian, the most telling first: the first is
 * the card's, all of them the window's. A cartoon is plain from its poster: «Animation»
 * has no name here and is left out, as is a genre the site does not know yet.
 */
export function genreNames(listed: readonly string[]): string[] {
  // A life says little («Oppenheimer», «GoodFellas»): only when IMDb has nothing else.
  const rest = listed.filter((g) => g !== 'Biography' && g in GENRE_NAMES);
  const imdb = rest.length ? listed.filter((g) => g !== 'Biography') : listed;
  const has = (g: string) => imdb.includes(g);
  const at = (g: string) => TELLING.indexOf(g);
  const place = new Map(TELLING.map((g, i) => [g, i]));
  const cartoon = has('Animation');
  const family = has('Family') && !imdb.some((g) => NOT_FAMILY_FIRST.has(g));
  const named = imdb.filter((g) => g in GENRE_NAMES);
  const dramedy = has('Comedy') && has('Drama');
  // The two and nothing else, one genre: «The Truman Show». A third says more than the mix.
  if (dramedy && named.length === 2) return [TRAGICOMEDY];

  // A family film, live action: «Home Alone».
  if (family) place.set('Family', -1);
  // The jokes of a cartoon or of a blockbuster say little: «Up», «Guardians of the
  // Galaxy». A cartoon is an adventure before it is an action film.
  if (cartoon) place.set('Adventure', at('Action') - 0.5);
  if (cartoon || (has('Action') && has('Adventure')))
    place.set('Comedy', at('Action') + 0.5);
  // A crime story or an action film with drama is not a comedy first: «Knives Out».
  if (dramedy && BEFORE_JOKES.some(has)) place.set('Comedy', at('Drama') - 0.5);
  // With drama the action is not the point: «Squid Game» is a crime story, «Shōgun» an
  // adventure, «Pearl Harbor» a love story.
  if (has('Drama'))
    place.set('Action', at(has('Romance') ? 'Romance' : 'Crime') + 0.5);
  // A love story is only set in its world.
  if (has('Romance') && has('Drama'))
    for (const g of SETTINGS) place.set(g, at('Romance') + 0.5);

  const rank = (g: string) => place.get(g) ?? TELLING.length;
  return named.sort((a, b) => rank(a) - rank(b)).map((g) => GENRE_NAMES[g]!);
}

/** A string with its first letter upper case: «фантастика, боевик» → «Фантастика, боевик». */
export const capital = (s: string): string =>
  s.charAt(0).toUpperCase() + s.slice(1);
