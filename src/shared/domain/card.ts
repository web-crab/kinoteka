import type { CardNews } from '../follow/text';
import { KINDS, mediaOf } from '../memory/build';
import type { Memory } from '../memory/memory';
import { toAwards, type Awards } from './awards';
import {
  capital,
  genreNames,
  runtimeText,
  seasonsText,
  yearsOf,
} from './titleMeta';
import type { Item, KindFilter, Status } from './types';

/** Что читают фильтры и порядок списка (`refine.ts`): числа, а не текст. */
export interface Facts {
  /** Год выхода; null — неизвестен. */
  year: number | null;
  /** Жанры IMDb, все, под именами IMDb. */
  genres: readonly string[];
  /** Минуты фильма, у сериала — минуты серии; 0 — неизвестно. */
  runtime: number;
  /** Сезоны и серии сериала; 0 — неизвестно. */
  seasons: number;
  episodes: number;
  /** Последний год законченного сериала; null — ещё идёт, undefined — неизвестно. */
  ended: number | null | undefined;
}

/** Что показывает карточка, готовое к выводу. */
export interface Card {
  item: Item;
  /**
   * Под названием: годы и коротко длина фильма или число серий: «1999, 2 ч 16 мин»,
   * «2021–2024, 18 серий»; без них — одни годы.
   */
  line: string;
  /** Строка под ней, самый говорящий жанр: «Фантастика»; '' — нет. */
  genreLine: string;
  /** Полка «Давно лежат»: когда запись положили в «Напотом», вместо жанра: «2 года назад». */
  ago?: string;
  /** Слайд карусели: почему он здесь, под строкой сведений: «Вы ждали»; у своих — нет. */
  why?: string;
  /** «Все части»: имя без имени серии («Судный день»), строки жанра у такой карточки нет. */
  part?: string;
  /** «Ждётся»: когда вышло или выйдет, вместо жанра: «Вчера», «29 марта»; '' — дня нет. */
  when?: string;
  /** Годы той же строки, для окна: «1999», «2021–2024». */
  years: string;
  /** Два самых говорящих жанра, для окна: «фантастика, боевик»; '' — нет. */
  genres: string;
  /** Оценка IMDb, по ней сортируют списки. Null — нет в памяти («—»), undefined — нет памяти. */
  rating: number | null | undefined;
  /** Место в топе списка, иначе в топе своего типа (`placeOf`); null — вне топов. */
  top: number | null;
  /** В каком топе это место, туда ведёт плашка окна; null — вне топов. */
  topKind: KindFilter | null;
  /** Все награды вместе; null — их нет. */
  awards: Awards | null;
  /** Длина фильма или сезоны сериала, для окна: «2 ч 16 мин», «8 сезонов, 73 серии»; '' — нет. */
  more: string;
  /**
   * Список записи, если там, где карточка, списки показывают: null — ни в одном, даже если лежит
   * в каталоге с тегом (карточка предлагает «Напотом»), undefined — списки не показывают.
   */
  status: Status | null | undefined;
  /** Там, где карточка, показывают только своё: снятая со списка, она уходит из-под курсора. */
  own?: boolean;
  /**
   * Тип записи — от топа, по жанрам IMDb (карточка топа), а не TMDB: сохранение с такой
   * карточки спрашивает тип у TMDB (`useSavedKind`).
   */
  imdbKind: boolean;
  facts: Facts;
  /** Новость «Ждётся»: строка вместо лет; её кладёт поверх `useCards`. */
  news?: CardNews;
}

/**
 * Виденное: лежит в любом списке, кроме «Напотом». С новостью — снова нет: есть что смотреть.
 */
export const isSeen = ({ status, news }: Card): boolean =>
  !news && status != null && status !== 'later';

/**
 * Откуда номер карточки: топ списка, иначе топ типа записи или другого типа того же вида на
 * TMDB. Тип записи — по жанрам TMDB (мультфильм — жанр 16), у топов — по жанрам IMDb
 * (Animation): когда они расходятся, место всё равно находится.
 */
function placeOf(
  item: Item,
  memory: Memory | null,
  top: KindFilter | undefined,
): [number, KindFilter] | [null, null] {
  if (!memory) return [null, null];
  const tops: KindFilter[] = top
    ? [top]
    : [
        item.kind,
        ...KINDS.filter((k) => k !== item.kind && mediaOf(k) === item.media),
      ];
  for (const kind of tops) {
    const place = memory.place(kind, item);
    if (place) return [place, kind];
  }
  return [null, null];
}

interface Options {
  top?: KindFilter;
  status?: Status | null;
  own?: boolean;
}

/** Готовые карточки каждой записи из одной памяти: по одной на топ и список. */
const made = new WeakMap<
  Item,
  { memory: Memory | null; cards: Map<string, Card> }
>();

/**
 * Карточка целиком из памяти по номеру TMDB, сразу и без запросов. Из того же — та же самая:
 * по ней `TitleCard` видит, что рисовать нечего, а открытый снова список её не собирает. У
 * каждой страницы под открытой (`Kept`) карточка своя: одна на всех собиралась бы ими заново
 * после каждой правки.
 */
export function toCard(
  item: Item,
  memory: Memory | null,
  options: Options = {},
): Card {
  const key = `${options.top} ${options.status} ${options.own}`;
  let kept = made.get(item);
  if (kept?.memory !== memory) {
    kept = { memory, cards: new Map() };
    made.set(item, kept);
  }
  const card = kept.cards.get(key) ?? makeCard(item, memory, options);
  kept.cards.set(key, card);
  return card;
}

/** Карточки с добавкой каждой карточки: по одной на добавку. */
const extended = new WeakMap<Card, Map<string, Card>>();

/**
 * Карточка, на которой что-то стоит поверх (новость, срок полки). Из той же карточки с той же
 * добавкой — та же самая, как у `toCard`: иначе любая правка каталога рисовала бы такие заново.
 */
export function cardWith(card: Card, more: Partial<Card>): Card {
  let made = extended.get(card);
  if (!made) extended.set(card, (made = new Map()));
  const key = JSON.stringify(more);
  const full = made.get(key) ?? { ...card, ...more };
  made.set(key, full);
  return full;
}

function makeCard(item: Item, memory: Memory | null, options: Options): Card {
  const row = memory?.title(item) ?? null;
  const genres = genreNames(row?.genres ?? []);
  const years = yearsOf(item.year, row?.ended);
  // Минуты сериала — это минуты серии, а не его длина.
  const more = (short?: boolean) =>
    item.media === 'tv'
      ? seasonsText(row?.seasons ?? 0, row?.episodes ?? 0, short)
      : runtimeText(row?.runtime);
  const [top, topKind] = placeOf(item, memory, options.top);
  return {
    item,
    line: [years, more(true)].filter(Boolean).join(', '),
    genreLine: capital(genres[0] ?? ''),
    years,
    genres: genres.slice(0, 2).join(', '),
    rating: memory ? (row ? row.score10 / 10 : null) : undefined,
    top,
    topKind,
    awards: toAwards(memory?.awards(item) ?? []),
    more: more(),
    status: options.status,
    own: options.own,
    imdbKind: options.top !== undefined,
    facts: {
      year: Number.parseInt(item.year, 10) || null,
      genres: row?.genres ?? [],
      runtime: row?.runtime ?? 0,
      seasons: row?.seasons ?? 0,
      episodes: row?.episodes ?? 0,
      ended: row?.ended,
    },
  };
}
