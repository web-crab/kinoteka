import type { Memory } from '../memory/memory';
import type { Award } from '../omdb/map';
import {
  awardText,
  cardLine,
  genreNames,
  runtimeText,
  seasonsText,
  yearsOf,
} from './titleMeta';
import type { Item, KindFilter, Status } from './types';

/** An award with what a screen reader hears: «4 «Оскара»», «3 номинации на «Оскар»». */
export interface CardAward extends Award {
  text: string;
}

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
  /** The place in the top of its type, or of the list's top; null outside it. */
  top: number | null;
  award: CardAward | null;
  /** The plate under the pointer: «2 ч 16 мин», «8 сезонов, 73 серии»; '' none. */
  more: string;
  /** Its list in the catalog, where the list shows it. */
  status: Status | undefined;
  /** A series' IMDb id, for its Emmys (`withEmmy`); '' otherwise. */
  imdb: string;
}

const withText = (award: Award): CardAward => ({
  ...award,
  text: awardText(award),
});

/** A title's card, all from the memory by the TMDB id, at once and asking nobody. */
export function toCard(
  item: Item,
  memory: Memory | null,
  options: { top?: KindFilter; status?: Status } = {},
): Card {
  const facts = memory?.facts(item) ?? null;
  const oscar = memory?.oscar(item) ?? null;
  const genres = genreNames(facts?.genres ?? []);
  return {
    item,
    line: cardLine(item.year, facts?.ended, genres),
    years: yearsOf(item.year, facts?.ended),
    genres: genres.join(', '),
    rating: memory ? memory.rating(item) : undefined,
    top: memory?.place(options.top ?? item.kind, item) ?? null,
    award: oscar && withText(oscar),
    more: facts?.seasons
      ? seasonsText(facts.seasons, facts.episodes)
      : runtimeText(facts?.runtime),
    status: options.status,
    imdb: facts?.imdb ?? '',
  };
}

/** The card with a series' Emmys from OMDb; the memory's Oscars stay. */
export function withEmmy(card: Card, emmy: Award | null): Card {
  if (!emmy || card.award) return card;
  return { ...card, award: withText(emmy) };
}
