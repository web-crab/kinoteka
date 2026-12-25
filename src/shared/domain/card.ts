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
  /** Все награды вместе; null — их нет или «Эмми» ещё запрашиваются. */
  awards: Awards | null;
  /** Длина фильма или сезоны сериала, для окна: «2 ч 16 мин», «8 сезонов, 73 серии»; '' — нет. */
  more: string;
  /**
   * Список записи в каталоге, если там, где карточка, списки показывают: null — не в каталоге
   * (карточка предлагает «Напотом»), undefined — списки не показывают.
   */
  status: Status | null | undefined;
  /** Номер IMDb сериала, для его «Эмми» (`withEmmy`); иначе ''. */
  imdb: string;
  /**
   * Тип записи — от топа, по жанрам IMDb (карточка топа), а не TMDB: сохранение с такой
   * карточки спрашивает тип у TMDB (`useSavedKind`).
   */
  imdbKind: boolean;
  facts: Facts;
}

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

/** Карточка целиком из памяти по номеру TMDB, сразу и без запросов. */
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
    genres: genres.slice(0, 2).join(', '),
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
 * Карточка с «Эмми» сериала из OMDb, перед наградами из памяти. Undefined — ответа ещё нет:
 * до него наград не показываем, иначе число прыгнет.
 */
export function withEmmy(card: Card, emmy: Award | null | undefined): Card {
  if (emmy === undefined) return card.awards ? { ...card, awards: null } : card;
  if (!emmy) return card;
  return { ...card, awards: toAwards([emmy, ...(card.awards?.list ?? [])]) };
}
