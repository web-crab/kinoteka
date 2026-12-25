import type { CardNews } from '../follow/text';
import { KINDS, mediaOf } from '../memory/build';
import { imdbId } from '../memory/codec';
import type { Memory } from '../memory/memory';
import { toAwards, type Award, type Awards } from './awards';
import {
  capital,
  genreNames,
  runtimeText,
  seasonsText,
  yearsOf,
} from './titleMeta';
import type { Item, KindFilter, Status } from './types';

/** То, что читают фильтры и порядки списка (`refine.ts`): числа, не текст. */
export interface Facts {
  /** Год выхода; null — неизвестен. */
  year: number | null;
  /** Все жанры IMDb, названиями IMDb. */
  genres: readonly string[];
  /** Минуты фильма или серии сериала; 0 — неизвестно. */
  runtime: number;
  /** Сезоны и серии сериала; 0 — неизвестно. */
  seasons: number;
  episodes: number;
  /** Последний год завершённого сериала; null — идёт, undefined — неизвестно. */
  ended: number | null | undefined;
}

/** Что показывает карточка записи, готовое к отрисовке. */
export interface Card {
  item: Item;
  /**
   * Под названием: годы, длина фильма или сезоны и серии сериала, коротко:
   * «1999, 2 ч 16 мин», «2021–2024, 18 серий»; без них — одни годы.
   */
  line: string;
  /** Строка ниже, самый говорящий жанр: «Фантастика»; '' — нет. */
  genreLine: string;
  /** Годы из строки, для окна: «1999», «2021–2024». */
  years: string;
  /** Все жанры, для окна: «фантастика, боевик»; '' — нет. */
  genres: string;
  /** Оценка IMDb, по ней сортируют списки. Null — нет в памяти («—»); undefined — нет памяти. */
  rating: number | null | undefined;
  /** Место в топе списка, иначе в топе своего типа (`placeOf`); null — вне их. */
  top: number | null;
  /** В каком топе это место: туда ведёт плашка окна; null — вне топов. */
  topKind: KindFilter | null;
  /** Все награды вместе; null — их нет или ещё спрашиваются «Эмми». */
  awards: Awards | null;
  /** Длина фильма или сезоны сериала, для окна: «2 ч 16 мин», «8 сезонов, 73 серии»; '' — нет. */
  more: string;
  /**
   * Список записи в каталоге там, где список показывает статусы: null — не в каталоге
   * (карточка предлагает «Напотом»); undefined — список их не показывает.
   */
  status: Status | null | undefined;
  /** Номер IMDb сериала, для «Эмми» (`withEmmy`); у остального ''. */
  imdb: string;
  /**
   * Тип записи — по топу, из жанров IMDb (карточка топа), а не из TMDB: запись, сохранённая
   * с такой карточки, спрашивает тип TMDB (`useSavedKind`).
   */
  imdbKind: boolean;
  facts: Facts;
  /** Новость «Ждётся»: плашка на постере и строка; кладётся поверх (`withNews`). */
  news?: CardNews;
}

/**
 * Откуда номер карточки: топ списка; иначе топ типа записи или другого типа того же вида в TMDB.
 * Тип записи — по жанрам TMDB (мультфильм — жанр 16), топов — по IMDb (Animation): когда они
 * расходятся, место всё равно находится.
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

/** Карточка записи: всё из памяти по номеру TMDB, сразу и никого не спрашивая. */
export function toCard(
  item: Item,
  memory: Memory | null,
  options: { top?: KindFilter; status?: Status | null } = {},
): Card {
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
    genres: genres.join(', '),
    rating: memory ? (row ? row.score10 / 10 : null) : undefined,
    top,
    topKind,
    awards: toAwards(memory?.awards(item) ?? []),
    more: more(),
    status: options.status,
    imdb: row?.imdb ? imdbId(row.imdb) : '',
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

/**
 * Карточка с «Эмми» сериала из OMDb перед наградами памяти. Undefined — ответа ещё нет: пока
 * наград не показываем, иначе число прыгнет.
 */
export function withEmmy(card: Card, emmy: Award | null | undefined): Card {
  if (emmy === undefined) return card.awards ? { ...card, awards: null } : card;
  if (!emmy) return card;
  return { ...card, awards: toAwards([emmy, ...(card.awards?.list ?? [])]) };
}

/** Карточка с новостью; без новости — она же. */
export function withNews(card: Card, news: CardNews | undefined): Card {
  return news ? { ...card, news } : card;
}
