import { imdbId } from '../memory/codec';
import type { Memory } from '../memory/memory';
import type { Award } from './awards';
import {
  genreNames,
  genresText,
  runtimeText,
  seasonsText,
  yearsOf,
} from './titleMeta';
import type { Item, KindFilter, Status } from './types';

/** What a title's card shows, ready to draw. */
export interface Card {
  item: Item;
  /**
   * Under the title: the years, a film's length or a series' seasons and episodes: «1999,
   * 2 ч 16 мин», «2021–2024, 2 сезона, 18 серий»; the years alone without them.
   */
  line: string;
  /** The line on a narrow card: «2021–2024, 2 сез., 18 сер.»; a film's is the line. */
  short: string;
  /** The line under it: «Боевик, фантастика»; '' none. */
  genreLine: string;
  /** The line's years, for the window: «1999», «2021–2024». */
  years: string;
  /** The line's genres, for the window: «боевик, фантастика»; '' none. */
  genres: string;
  /** IMDb's score, the lists sort by it. Null: not in the memory («—»); undefined: no memory. */
  rating: number | null | undefined;
  /** The place in the top of its type, or of the list's top; null outside it. */
  top: number | null;
  award: Award | null;
  /** A film's length or a series' seasons, for the window: «2 ч 16 мин», «8 сезонов, 73 серии»; '' none. */
  more: string;
  /**
   * Its list in the catalog, where the list shows lists: null, not in the catalog (the card
   * offers «Напотом»); undefined, the list does not show them.
   */
  status: Status | null | undefined;
  /** A series' IMDb id, for its Emmys (`withEmmy`); '' otherwise. */
  imdb: string;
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
  const more = (short?: boolean) =>
    row?.seasons
      ? seasonsText(row.seasons, row.episodes ?? 0, short)
      : runtimeText(row?.runtime);
  const line = (text: string) => [years, text].filter(Boolean).join(', ');
  return {
    item,
    line: line(more()),
    short: line(more(true)),
    genreLine: genresText(genres),
    years,
    genres: genres.join(', '),
    rating: memory ? (row ? row.score10 / 10 : null) : undefined,
    top: memory?.place(options.top ?? item.kind, item) ?? null,
    award: memory?.oscar(item) ?? null,
    more: more(),
    status: options.status,
    imdb: row?.imdb ? imdbId(row.imdb) : '',
  };
}

/** The card with a series' Emmys from OMDb; the memory's Oscars stay. */
export function withEmmy(card: Card, emmy: Award | null): Card {
  if (!emmy || card.award) return card;
  return { ...card, award: emmy };
}
