/**
 * Годы карточки: у фильма год, у законченного сериала «2011–2019», у идущего «с 2022».
 * Сериал закончился в год начала — год один раз. Раньше начала (начало и конец — из разных баз,
 * «1983–1975») — тоже: конец неверен.
 * `ended` — последний год законченного сериала, null — ещё идёт, undefined — неизвестно.
 */
export function yearsOf(
  year: string | undefined,
  ended: number | null | undefined,
): string {
  // Запись каталога бывает и без поля `year`.
  if (!year) return '';
  if (ended === undefined) return year;
  if (ended === null) return `с ${year}`;
  return ended > Number(year) ? `${year}–${ended}` : year;
}

// Короткие имена там, где у браузера длинные, и исчезнувшие страны (в TMDB они есть).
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

let regions: Intl.DisplayNames | undefined;

/** Русское имя страны по коду ISO 3166-1; сам код, если имени нет. */
export function countryName(code: string): string {
  if (!code) return '';
  if (NAMES[code]) return NAMES[code];
  regions ??= new Intl.DisplayNames(['ru'], { type: 'region' });
  try {
    return regions.of(code) ?? code;
  } catch {
    // Неправильный код бросает RangeError.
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

/** Длительность: «2 ч 16 мин», ровно — «2 ч», меньше часа — «45 мин»; неизвестна — ''. */
export function runtimeText(min: number | null | undefined): string {
  if (!min) return '';
  const hours = Math.floor(min / 60);
  const rest = min % 60;
  return [hours && `${hours} ч`, rest && `${rest} мин`]
    .filter(Boolean)
    .join(' ');
}

/**
 * «8 сезонов, 73 серии»; без серий — одни сезоны, без сезонов — ''. `short`, на карточке:
 * одни серии, «73 серии», а без них «8 сез.».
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

/**
 * Длина в окне: «8 сезонов, 73 серии по 1 ч»; число серий неизвестно — «3 сезона, серии по
 * 45 мин». `more` — слова карточки (у фильма длительность), пустые, когда сезонов нет;
 * `episode` — длина серии, «по 45 мин» или ''.
 */
export function lengthText(
  more: string,
  episodes: number,
  episode: string,
): string {
  if (!episode) return more;
  if (more && episodes) return `${more} ${episode}`;
  return [more, `серии ${episode}`].filter(Boolean).join(', ');
}

// Жанры IMDb (src/shared/memory/codec.ts) по-русски, со строчной, как в TMDB.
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

/** Не жанр, а то, чем запись является: раньше любого жанра. */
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
 * Жанры IMDb, самые говорящие первыми: сначала что это, потом как оно идёт. IMDb даёт три
 * жанра по алфавиту, и первыми у половины каталога были «боевик, драма». Порядок выведен по
 * самым известным записям каждой тройки (данные IMDb, декабрь 2026); `genreNames` двигает
 * жанр, когда соседи меняют его смысл.
 */
const TELLING = [
  ...FORMATS,
  'Musical',
  // Комедия — это комедия, в каком бы мире ни шла: «Ghostbusters», «Shaun of the Dead».
  'Comedy',
  // Мир.
  'Horror',
  'Western',
  'Sci-Fi',
  'Fantasy',
  'War',
  'Sport',
  'Film-Noir',
  // Реальные события («Chernobyl»), а не костюмы: у «Gladiator» этого жанра нет.
  'History',
  // История. Детектив раньше боевика: «Sherlock Holmes»; боевик остаётся боевиком, какой бы
  // криминал в нём ни был: «John Wick».
  'Mystery',
  'Action',
  'Adventure',
  'Crime',
  'Thriller',
  'Romance',
  'Music',
  // То, что есть почти у всех.
  'Family',
  'Drama',
];

/**
 * Чем семейный фильм не должен быть, чтобы «семейный» стоял первым: мультфильмом (почти все
 * они «Family»), форматом, своим миром («Harry Potter» — фэнтези) или криминальной историей.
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

/** Что у комедии с драмой важнее комедии: «Knives Out» — криминал. */
const BEFORE_JOKES = ['Crime', 'Action'];

/** Миры, которые для истории любви только фон: «Eternal Sunshine», «Casablanca». */
const SETTINGS = ['Sci-Fi', 'Fantasy', 'War', 'Sport'];

const TRAGICOMEDY = 'трагикомедия';

/**
 * Жанры IMDb (до трёх) по-русски, самые говорящие первыми: первый — для карточки, первые
 * два — для окна. Мультфильм виден по постеру: у «Animation» имени здесь нет, и он
 * пропускается, как и жанр, которого сайт ещё не знает.
 */
export function genreNames(listed: readonly string[]): string[] {
  // Биография говорит мало («Oppenheimer», «GoodFellas»): только если у IMDb нет другого.
  const rest = listed.filter((g) => g !== 'Biography' && g in GENRE_NAMES);
  const imdb = rest.length ? listed.filter((g) => g !== 'Biography') : listed;
  const has = (g: string) => imdb.includes(g);
  const at = (g: string) => TELLING.indexOf(g);
  const place = new Map(TELLING.map((g, i) => [g, i]));
  const cartoon = has('Animation');
  const family = has('Family') && !imdb.some((g) => NOT_FAMILY_FIRST.has(g));
  const named = imdb.filter((g) => g in GENRE_NAMES);
  const dramedy = has('Comedy') && has('Drama');
  // Только эти два — один жанр: «The Truman Show». Третий говорит больше, чем смесь.
  if (dramedy && named.length === 2) return [TRAGICOMEDY];

  // Семейный фильм с живыми актёрами: «Home Alone».
  if (family) place.set('Family', -1);
  // Шутки мультфильма или блокбастера говорят мало: «Up», «Guardians of the Galaxy».
  // Мультфильм — сначала приключения, потом боевик.
  if (cartoon) place.set('Adventure', at('Action') - 0.5);
  if (cartoon || (has('Action') && has('Adventure')))
    place.set('Comedy', at('Action') + 0.5);
  // Криминал или боевик с драмой — не в первую очередь комедия: «Knives Out».
  if (dramedy && BEFORE_JOKES.some(has)) place.set('Comedy', at('Drama') - 0.5);
  // С драмой боевик — не главное: «Squid Game» — криминал, «Shōgun» — приключения,
  // «Pearl Harbor» — мелодрама.
  if (has('Drama'))
    place.set('Action', at(has('Romance') ? 'Romance' : 'Crime') + 0.5);
  // Для истории любви её мир — только фон.
  if (has('Romance') && has('Drama'))
    for (const g of SETTINGS) place.set(g, at('Romance') + 0.5);

  const rank = (g: string) => place.get(g) ?? TELLING.length;
  return named.sort((a, b) => rank(a) - rank(b)).map((g) => GENRE_NAMES[g]!);
}

/** Строка с прописной первой буквы: «фантастика, боевик» → «Фантастика, боевик». */
export const capital = (s: string): string =>
  s.charAt(0).toUpperCase() + s.slice(1);
