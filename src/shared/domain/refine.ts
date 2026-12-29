import type { Card } from './card';
import { kindMatches } from './filters';
import { KIND_FILTERS } from './labels';
import type { KindFilter } from './types';

/**
 * Порядок карточек списка. `recent` — как список пришёл: каталог — недавно изменённые
 * первыми, топ — по местам.
 */
export type Order = 'recent' | 'score' | 'year' | 'length';

export const ORDERS: readonly (readonly [Order, string])[] = [
  ['recent', 'Недавние'],
  ['score', 'Лучшие'],
  ['year', 'Новые'],
  ['length', 'Короткие'],
];

const has = (genres: readonly string[], ...any: string[]) =>
  any.some((g) => genres.includes(g));

/**
 * Тон записи по жанрам IMDb (их у записи не больше трёх). Он ровно один, поэтому три
 * варианта делят список между собой.
 */
type Tone = 'light' | 'tense' | 'serious';

/** Жанры, которые держат в напряжении. */
const TENSE = [
  'Thriller',
  'Horror',
  'Mystery',
  'Crime',
  'Film-Noir',
  'Action',
  'War',
  'Western',
];

/**
 * Тон записи, первый подходящий:
 * - лёгкий: комедия, с чем бы она ни была (криминальная, ужасы), кроме триллера; шоу;
 *   семейное и мюзикл, если это не драма и не документальное;
 * - напряжённый: триллер, ужасы, детектив, криминал, боевик, военный, вестерн;
 * - серьёзный: остальное — драма, биография, история, документальное, мелодрама и
 *   приключения, фантастика и фэнтези без всего названного выше.
 * Нет жанров (память не знает записи) — нет и тона.
 */
export function toneOf(genres: readonly string[]): Tone | null {
  if (!genres.length) return null;
  if (has(genres, 'Comedy') && !has(genres, 'Thriller')) return 'light';
  if (has(genres, 'Game-Show', 'Talk-Show', 'Reality-TV')) return 'light';
  if (
    has(genres, 'Family', 'Musical') &&
    !has(genres, 'Drama', 'Documentary')
  ) {
    return 'light';
  }
  return has(genres, ...TENSE) ? 'tense' : 'serious';
}

/**
 * До какого места топ ещё о чём-то говорит: топы мультфильмов и мультсериалов идут низко
 * (250-е места — 6.9 и 7.8 в памяти декабря 2026: там почти все известные), поэтому у них
 * считается только первая сотня.
 */
const TOP_PLACES: Record<KindFilter, number> = {
  all: 250,
  film: 250,
  series: 250,
  cartoon: 100,
  animseries: 100,
};

/**
 * «Признан», правило пользователя (24.12.2026): место в топе или выигранная премия
 * («Оскар», «Эмми», «Глобус»); одна оценка ни о чём не говорит.
 */
function acclaimed(card: Card): boolean {
  if (card.awards?.won) return true;
  return (
    card.top !== null &&
    card.topKind !== null &&
    card.top <= TOP_PLACES[card.topKind]
  );
}

/** Имена фильтров, они же в адресе. */
export type FilterKey =
  'tone' | 'year' | 'len' | 'ep' | 'vol' | 'best' | 'ended';

/**
 * Что сужает список сверх места, как это пишет адрес: выбранный вариант фильтра, у
 * переключателя — `true`. Только выбранное и только у фильтров, которые есть у типа
 * (`refineFor`).
 */
export type Refine = Partial<Record<FilterKey, string | true>>;

export const NO_REFINE: Refine = {};

export const isRefined = (r: Refine): boolean => Object.keys(r).length > 0;

/**
 * Фильтр: чип ряда или связка, где выбран один. Фильтр с одним вариантом — переключатель.
 */
interface Filter {
  key: FilterKey;
  /** Что он выбирает, для чтения с экрана. */
  label: string;
  /** Варианты по порядку ряда: значение в адресе и слова чипа. */
  choices: readonly (readonly [value: string | true, label: string])[];
  /** Какой вариант у карточки; null — никакой. */
  which: (card: Card) => string | true | null;
  /**
   * Знает ли карточка то, что читает фильтр. Фильтра, о котором не знает ни одна карточка
   * списка, в ряду нет (минут серии в памяти ещё нет); если знают — он на месте, вместе с
   * вариантами, под которые ничего не подходит.
   */
  known: (card: Card) => boolean;
}

const hasGenres = ({ facts }: Card) => facts.genres.length > 0;
const hasYear = ({ facts }: Card) => facts.year !== null;
/** Минуты фильма, у сериала — минуты серии. */
const hasMinutes = ({ facts }: Card) => facts.runtime > 0;
/** Известные минуты не больше отметки. */
const upTo = (minutes: number, mark: number) => minutes > 0 && minutes <= mark;

const TONE: Filter = {
  key: 'tone',
  label: 'Тон',
  choices: [
    ['light', 'Лёгкий'],
    ['tense', 'Напряжённый'],
    ['serious', 'Серьёзный'],
  ],
  which: ({ facts }) => toneOf(facts.genres),
  known: hasGenres,
};

const BEST: Filter = {
  key: 'best',
  label: 'Признан',
  choices: [[true, 'Признан']],
  which: (card) => acclaimed(card) || null,
  // Место в топе и премии знает память: без неё неизвестно ничего.
  known: ({ rating }) => rating !== undefined,
};

/** Короткий фильм или мультфильм; у сериала минуты — это серия, его чип не касается. */
const SHORT_FILM: Filter = {
  key: 'len',
  label: 'Длина',
  choices: [['short', 'До 2 ч']],
  which: ({ item, facts }) =>
    item.media === 'movie' && upTo(facts.runtime, 120) ? 'short' : null,
  known: (card) => card.item.media === 'movie' && hasMinutes(card),
};

const SHORT_EPISODES: Filter = {
  key: 'ep',
  label: 'Серия',
  choices: [['short', 'Серии до 30 мин']],
  which: ({ facts }) => (upTo(facts.runtime, 30) ? 'short' : null),
  known: hasMinutes,
};

/** Годы фильма. */
const FILM_YEARS: Filter = {
  key: 'year',
  label: 'Эпоха',
  choices: [
    ['old', 'До 1990'],
    ['mid', '1990–2014'],
    ['new', '2015+'],
  ],
  which: ({ facts: { year } }) => {
    if (year === null) return null;
    return year < 1990 ? 'old' : year < 2015 ? 'mid' : 'new';
  },
  known: hasYear,
};

/** Годы мультфильма: под тем же именем свои отметки. */
const CARTOON_YEARS: Filter = {
  key: 'year',
  label: 'Эпоха',
  choices: [
    ['old', 'До 2000'],
    ['00s', '2000-е'],
    ['10s', '2010-е'],
    ['new', '2020+'],
  ],
  which: ({ facts: { year } }) => {
    if (year === null) return null;
    if (year < 2000) return 'old';
    return year < 2010 ? '00s' : year < 2020 ? '10s' : 'new';
  },
  known: hasYear,
};

/** Объём сериала: один сезон. */
const MINI: Filter = {
  key: 'vol',
  label: 'Объём',
  choices: [['mini', 'Мини']],
  which: ({ facts }) => (facts.seasons === 1 ? 'mini' : null),
  known: ({ facts }) => facts.seasons > 0,
};

/**
 * Объём мультсериала — по сериям: длинное аниме у IMDb — один сезон (220 серий в одном,
 * выгрузки декабря 2026).
 */
const EPISODES: Filter = {
  key: 'vol',
  label: 'Объём',
  choices: [
    ['few', 'До 30 серий'],
    ['many', '30+ серий'],
  ],
  which: ({ facts: { episodes } }) => {
    if (!episodes) return null;
    return episodes < 30 ? 'few' : 'many';
  },
  known: ({ facts }) => facts.episodes > 0,
};

/** Сериал закончился. */
const ENDED: Filter = {
  key: 'ended',
  label: 'Завершён',
  choices: [[true, 'Завершён']],
  which: ({ facts }) => typeof facts.ended === 'number' || null,
  known: ({ facts }) => facts.ended !== undefined,
};

/**
 * Фильтры каждого типа по порядку ряда, как их задал пользователь (24.12.2026): первым
 * то, что сильнее различает записи, «Признан» сразу после тона. У «Всё» — те, что
 * подходят любой записи, и «До 2 ч»: на него ведёт полка коротких, где фильмы вместе с
 * мультфильмами.
 */
const FILTERS: Record<KindFilter, readonly Filter[]> = {
  all: [TONE, BEST, SHORT_FILM],
  film: [TONE, BEST, SHORT_FILM, FILM_YEARS],
  series: [TONE, BEST, MINI, SHORT_EPISODES, ENDED],
  cartoon: [BEST, SHORT_FILM, CARTOON_YEARS],
  animseries: [BEST, EPISODES, ENDED],
};

/**
 * Фильтры топа — из тех, что есть у его типа (решение пользователя 29.12.2026). «Признан» там
 * подошёл бы каждому.
 */
export const TOP_FILTERS: readonly FilterKey[] = ['tone', 'len'];

/**
 * Что из выбора остаётся у типа: по каждому его фильтру — вариант, который у него есть.
 * Так же читается разобранный адрес: чего не знает ни один фильтр типа, то не выбор.
 */
export function refineFor(
  r: Partial<Record<FilterKey, unknown>>,
  kind: KindFilter,
): Refine {
  const kept: Refine = {};
  for (const f of FILTERS[kind]) {
    const choice = f.choices.find(([value]) => value === r[f.key]);
    if (choice) kept[f.key] = choice[0];
  }
  return kept;
}

/** То же, когда тип ещё не известен: варианты, которые есть хоть у одного. */
export const refineAny = (r: Partial<Record<FilterKey, unknown>>): Refine =>
  Object.assign({}, ...KIND_FILTERS.map(([kind]) => refineFor(r, kind)));

/** Подходит ли карточка под всё выбранное в фильтрах типа. */
const matches = (card: Card, r: Refine, kind: KindFilter): boolean =>
  FILTERS[kind].every(
    (f) => r[f.key] === undefined || f.which(card) === r[f.key],
  );

/**
 * Карточки списка типа, которые оставил выбор, в том же порядке; ничего не выбрано — тот
 * же список.
 */
export function refineCards(
  cards: readonly Card[],
  r: Refine,
  kind: KindFilter,
): readonly Card[] {
  return isRefined(r) ? cards.filter((c) => matches(c, r, kind)) : cards;
}

/**
 * Счётчики вкладок типов: у открытого — сколько карточек оставил выбор, у остальных — все
 * их карточки («Всё» — весь список): фильтры соседних вкладок не касаются.
 */
export function countKinds(
  cards: readonly Card[],
  r: Refine,
  open: KindFilter,
): Record<KindFilter, number> {
  return Object.fromEntries(
    KIND_FILTERS.map(([kind]) => {
      const own = cards.filter((c) => kindMatches(c.item, kind));
      return [kind, (kind === open ? refineCards(own, r, kind) : own).length];
    }),
  ) as Record<KindFilter, number>;
}

/** Минуты фильма; сериалы после всех фильмов, по сериям; неизвестные в конце. */
function lengthKey({ item, facts }: Card): number {
  if (item.media === 'tv') {
    return facts.episodes || facts.seasons
      ? 1e6 + facts.episodes + facts.seasons * 1e3
      : Infinity;
  }
  return facts.runtime || Infinity;
}

const COMPARE: Record<
  Exclude<Order, 'recent'>,
  (a: Card, b: Card) => number
> = {
  score: (a, b) => (b.rating ?? -1) - (a.rating ?? -1),
  year: (a, b) => (b.facts.year ?? -1) - (a.facts.year ?? -1),
  length: (a, b) => {
    const [x, y] = [lengthKey(a), lengthKey(b)];
    return x === y ? 0 : x - y;
  },
};

/** Карточки по порядку; равные остаются как пришли. */
export function sortCards(
  cards: readonly Card[],
  order: Order,
): readonly Card[] {
  return order === 'recent' ? cards : [...cards].sort(COMPARE[order]);
}

/** Вариант кнопкой: сколько он оставит и какой выбор сделает щелчок. */
export interface Chip {
  /** Его значение в адресе. */
  key: string;
  label: string;
  /** Сколько карточек покажет список с ним на месте выбора его фильтра. */
  count: number;
  selected: boolean;
  /** Выбор с ним, а если он уже выбран — без него. */
  next: Refine;
}

/** Фильтр в ряду: связка чипов с одним выбором или один чип-переключатель. */
export interface ChipGroup {
  key: FilterKey;
  /** Что он выбирает, для чтения с экрана: «Тон»; у переключателя — его слова. */
  label: string;
  chips: Chip[];
}

/**
 * Ряд фильтров типа над его карточками: у каждого варианта — сколько карточек он оставит
 * при выборе остальных фильтров; тот, что не оставит ни одной, стоит на месте: ряд
 * одинаков в каждом списке. Фильтра, о котором карточки ничего не знают, в ряду нет, пока
 * он не выбран: выбранный должно быть чем снять.
 */
export function chipGroups(
  cards: readonly Card[],
  r: Refine,
  kind: KindFilter,
): ChipGroup[] {
  return FILTERS[kind]
    .filter((f) => r[f.key] !== undefined || cards.some(f.known))
    .map((f) => {
      // Что оставили остальные фильтры: каждый чип считает свои карточки среди этих.
      const others = refineFor({ ...r, [f.key]: undefined }, kind);
      const left = cards.filter((c) => matches(c, others, kind));
      return {
        key: f.key,
        label: f.label,
        chips: f.choices.map(([value, label]) => {
          const selected = r[f.key] === value;
          return {
            key: String(value),
            label,
            selected,
            count: left.filter((c) => f.which(c) === value).length,
            next: selected ? others : { ...others, [f.key]: value },
          };
        }),
      };
    });
}

/** Выбор и порядок в адресе: только выбранное. */
export interface RefineSearch extends Refine {
  by?: Exclude<Order, 'recent'>;
}
