import { KINDS, mediaOf } from '../memory/build';
import { imdbId } from '../memory/codec';
import type { Memory } from '../memory/memory';
import type { Award } from './awards';
import {
  cardLine,
  genreNames,
  runtimeText,
  seasonsText,
  yearsOf,
} from './titleMeta';
import type { Item, KindFilter, Status } from './types';

/** What a title's card shows, ready to draw. */
export interface Card {
  item: Item;
  /** «1999, боевик, фантастика», «2021–2024, боевик»; '' without them. */
  line: string;
  /** The line's years, for the window: «1999», «2021–2024». */
  years: string;
  /** The line's genres, for the window: «боевик, фантастика»; '' none. */
  genres: string;
  /** IMDb's score, the lists sort by it. Null: not in the memory («—»); undefined: no memory. */
  rating: number | null | undefined;
  /** The place in the list's top, else in the top of its type (`placeOf`); null outside them. */
  top: number | null;
  /** The top `top` is a place of, where its window's plate leads; null outside them. */
  topKind: KindFilter | null;
  award: Award | null;
  /** The plate under the pointer: «2 ч 16 мин», «8 сезонов, 73 серии»; '' none. */
  more: string;
  /** Its list in the catalog, where the list shows it. */
  status: Status | undefined;
  /** A series' IMDb id, for its Emmys (`withEmmy`); '' otherwise. */
  imdb: string;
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
  options: { top?: KindFilter; status?: Status } = {},
): Card {
  const row = memory?.title(item) ?? null;
  const genres = genreNames(row?.genres ?? []);
  const [top, topKind] = placeOf(item, memory, options.top);
  return {
    item,
    line: cardLine(item.year, row?.ended, genres),
    years: yearsOf(item.year, row?.ended),
    genres: genres.join(', '),
    rating: memory ? (row ? row.score10 / 10 : null) : undefined,
    top,
    topKind,
    award: memory?.oscar(item) ?? null,
    more: row?.seasons
      ? seasonsText(row.seasons, row.episodes ?? 0)
      : runtimeText(row?.runtime),
    status: options.status,
    imdb: row?.imdb ? imdbId(row.imdb) : '',
  };
}

/** The card with a series' Emmys from OMDb; the memory's Oscars stay. */
export function withEmmy(card: Card, emmy: Award | null): Card {
  if (!emmy || card.award) return card;
  return { ...card, award: emmy };
}
