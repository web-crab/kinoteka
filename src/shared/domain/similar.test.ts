import { describe, expect, it } from 'vitest';
import { toCard, type Card } from './card';
import type { Item } from './types';
import { similarOf, similarPool } from './similar';

const film = (id: number): Item => ({
  id: `movie:${id}`,
  tmdb: id,
  media: 'movie',
  kind: 'film',
  title: `Film ${id}`,
  orig: '',
  year: '2000',
  poster: '',
});

const ids = (items: readonly Item[]) => items.map((i) => i.tmdb);
const cardIds = (cards: readonly Card[]) => cards.map((c) => c.item.tmdb);
/** Карточки с оценками IMDb. */
const scored = (
  pool: readonly Item[],
  rating: (i: Item) => number | null,
): Card[] => pool.map((i) => ({ ...toCard(i, null), rating: rating(i) }));
const scores =
  (of: Record<number, number>) =>
  (i: Item): number | null =>
    of[i.tmdb] ?? null;

const NONE: ReadonlySet<string> = new Set();

describe('similarPool', () => {
  it('hides the films of the collection, by the whole id', () => {
    const similar = [film(604), film(280), film(13)];
    const parts = [
      film(603),
      film(604),
      {
        ...film(13),
        id: 'tv:13',
        media: 'tv' as const,
        kind: 'series' as const,
      },
    ];
    expect(ids(similarPool(similar, parts))).toEqual([280, 13]);
  });
});

describe('similarOf', () => {
  it("chooses the five best by IMDb's score and leaves them in TMDB's order", () => {
    const rates = [7, 4, 9, 5, 3, 8, 2, 6, 4, 7];
    const cards = scored(
      rates.map((_, i) => film(i)),
      (i) => rates[i.tmdb]!,
    );
    expect(similarOf(cards, NONE).map((c) => c.rating)).toEqual([
      7, 9, 8, 6, 7,
    ]);
  });

  it('on a tie the earlier one is chosen, a title without a score last of all', () => {
    const pool = [1, 2, 3, 4, 5, 6, 7].map(film);
    const cards = scored(pool, scores({ 2: 6, 3: 8, 4: 6, 5: 8, 6: 8, 7: 6 }));
    expect(cardIds(similarOf(cards, NONE))).toEqual([2, 3, 4, 5, 6]);
  });

  it("the catalog's titles only fill the places the new ones leave: the best, after them, in TMDB's order", () => {
    const pool = [1, 2, 3, 4, 5, 6, 7].map(film);
    const cards = scored(pool, (i) => 5 + i.tmdb / 10);
    const owned = new Set(['movie:1', 'movie:2', 'movie:3', 'movie:4']);
    expect(cardIds(similarOf(cards, owned))).toEqual([5, 6, 7, 3, 4]);
    expect(cardIds(similarOf(cards, new Set(['movie:7'])))).toEqual([
      2, 3, 4, 5, 6,
    ]);
    const all = new Set(pool.map((i) => i.id));
    expect(cardIds(similarOf(cards, all))).toEqual([3, 4, 5, 6, 7]);
  });

  it('leaves its input alone', () => {
    const cards = scored([film(1), film(2)], scores({ 2: 8 }));
    similarOf(cards, NONE);
    expect(cardIds(cards)).toEqual([1, 2]);
  });
});
