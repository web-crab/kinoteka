import type { Memory } from '../memory/memory';
import type { Award } from '../omdb/map';
import {
  awardText,
  cardLine,
  genreNames,
  runtimeText,
  seasonsText,
} from './titleMeta';
import type { Item, KindFilter, Status } from './types';

/** An award as a card shows it: a medal with the wins, and what a screen reader hears. */
export interface CardAward extends Award {
  /** «4 «Оскара»», «3 номинации на «Оскар»», «59 «Эмми»». */
  text: string;
}

/** What a card of a title shows, ready: the card only draws it. */
export interface Card {
  /** The record: the window's link, the poster. */
  item: Item;
  title: string;
  /** The line under the title: «1999, боевик, фантастика», «2021–2024, боевик»; '' without them. */
  line: string;
  /**
   * IMDb's score, from the memory; the lists are sorted by it. Null: the memory does not hold
   * the title (too new or too little known), the card shows «—». Undefined: no memory (yet).
   */
  rating: number | null | undefined;
  /** The place among the 250 best: of its type, or of the top the list is; null outside it. */
  top: number | null;
  /** A film's Oscars (the memory's) or a series' Emmys (OMDb's, `withEmmy`); null without them. */
  award: CardAward | null;
  /** The plate under the pointer: a film's «2 ч 16 мин», a series' «8 сезонов, 73 серии»; '' none. */
  more: string;
  /** Its list in the catalog, where the list shows it. */
  status: Status | undefined;
  /** A series' IMDb id, for its Emmys; '' for a film or a title the memory does not hold. */
  imdb: string;
}

const NONE: readonly string[] = [];

const withText = (award: Award): CardAward => ({
  ...award,
  text: awardText(award),
});

/**
 * A title's card, all from the memory by the TMDB id, at once and asking nobody: IMDb's
 * score, the Oscars, the top place, genres, minutes, a series' years and seasons. The place
 * is in the top of its type, or in `top`, the top the list is («Всё» numbers its own).
 */
export function toCard(
  item: Item,
  memory: Memory | null,
  options: { top?: KindFilter; status?: Status } = {},
): Card {
  const facts = memory?.facts(item) ?? null;
  const oscar = memory?.oscar(item) ?? null;
  return {
    item,
    title: item.title,
    line: cardLine(
      item.year,
      facts?.ended,
      facts ? genreNames(facts.genres) : NONE,
    ),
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

/** The card with a series' Emmys, OMDb's answer; the memory's Oscars stay. */
export function withEmmy(card: Card, emmy: Award | null): Card {
  if (!emmy || card.award) return card;
  return { ...card, award: withText(emmy) };
}
