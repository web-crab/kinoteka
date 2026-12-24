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

/** What the filters and the orders of a list read (`refine.ts`): numbers, not text. */
export interface Facts {
  /** The year it came out; null unknown. */
  year: number | null;
  /** IMDb's genres, all of them, as IMDb names them. */
  genres: readonly string[];
  /** A film's minutes, a series' minutes an episode; 0 unknown. */
  runtime: number;
  /** A series' seasons and episodes; 0 unknown. */
  seasons: number;
  episodes: number;
  /** The last year of an ended series, null while it runs, undefined when unknown. */
  ended: number | null | undefined;
  /** The age it is for, years: 0, 6, 12, 16, 18; null unknown (the memory knows the animated ones'). */
  age: number | null;
}

/** What a title's card shows, ready to draw. */
export interface Card {
  item: Item;
  /**
   * Under the title: the years, a film's length or a series' seasons and episodes, short:
   * «1999, 2 ч 16 мин», «2021–2024, 2 сез., 18 сер.»; the years alone without them.
   */
  line: string;
  /** The line under it, the most telling genre: «Фантастика»; '' none. */
  genreLine: string;
  /** The line's years, for the window: «1999», «2021–2024». */
  years: string;
  /** All the genres, for the window: «фантастика, боевик»; '' none. */
  genres: string;
  /** IMDb's score, the lists sort by it. Null: not in the memory («—»); undefined: no memory. */
  rating: number | null | undefined;
  /** The place in the list's top, else in the top of its type (`placeOf`); null outside them. */
  top: number | null;
  /** The top `top` is a place of, where its window's plate leads; null outside them. */
  topKind: KindFilter | null;
  /** All its prizes together; null without any, or while the Emmys are asked. */
  awards: Awards | null;
  /** A film's length or a series' seasons, for the window: «2 ч 16 мин», «8 сезонов, 73 серии»; '' none. */
  more: string;
  /**
   * Its list in the catalog, where the list shows lists: null, not in the catalog (the card
   * offers «Напотом»); undefined, the list does not show them.
   */
  status: Status | null | undefined;
  /** A series' IMDb id, for its Emmys (`withEmmy`); '' otherwise. */
  imdb: string;
  /**
   * The record's type is its top's, from IMDb's genres (a top's card), not TMDB's: a title
   * saved from the card asks TMDB's (`useSavedKind`).
   */
  imdbKind: boolean;
  facts: Facts;
}

/**
 * Where a card's number is: the list's top; else the top of the title's type, or the other
 * type of its kind on TMDB. The record's type is TMDB's genres' (a cartoon: genre 16), the
 * tops' IMDb's (Animation): when they differ, the place is still found.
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

/** A title's card, all from the memory by the TMDB id, at once and asking nobody. */
export function toCard(
  item: Item,
  memory: Memory | null,
  options: { top?: KindFilter; status?: Status | null } = {},
): Card {
  const row = memory?.title(item) ?? null;
  const genres = genreNames(row?.genres ?? []);
  const years = yearsOf(item.year, row?.ended);
  // A series' minutes are an episode's: never its length.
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
      age: row?.age ?? null,
    },
  };
}

/**
 * The card with a series' Emmys from OMDb, before the memory's prizes. Undefined, the answer
 * is still to come: no awards till then, or the number would jump.
 */
export function withEmmy(card: Card, emmy: Award | null | undefined): Card {
  if (emmy === undefined) return card.awards ? { ...card, awards: null } : card;
  if (!emmy) return card;
  return { ...card, awards: toAwards([emmy, ...(card.awards?.list ?? [])]) };
}
