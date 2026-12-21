import { describe, expect, it } from 'vitest';
import { toCard, type Card } from './card';
import type { Item } from './types';
import { similarOf, similarOwned, similarPool } from './similar';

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
/** The cards of the pool with IMDb's scores. */
const scored = (
  pool: readonly Item[],
  rating: (i: Item) => number | null,
): Card[] => pool.map((i) => ({ ...toCard(i, null), rating: rating(i) }));
const scores =
  (of: Record<number, number>) =>
  (i: Item): number | null =>
    of[i.tmdb] ?? null;

describe('similarPool', () => {
  it('hides the films of the collection and the titles of the catalog, by the whole id', () => {
    const similar = [film(604), film(280), film(550), film(13)];
    const parts = [film(603), film(604)];
    const catalog = [
      film(550),
      {
        ...film(13),
        id: 'tv:13',
        media: 'tv' as const,
        kind: 'series' as const,
      },
    ];
    expect(ids(similarPool(similar, [...parts, ...catalog]))).toEqual([
      280, 13,
    ]);
  });
});

describe('similarOf', () => {
  it("puts IMDb's best score first, keeps TMDB's order on a tie, a title without a score last", () => {
    const pool = [film(1), film(2), film(3), film(4), film(5)];
    const cards = scored(pool, scores({ 1: 7, 2: 8, 4: 8, 5: 6.5 }));
    expect(cardIds(similarOf(cards))).toEqual([2, 4, 1, 5, 3]);
  });

  it('orders the whole pool: the window shows ten, then ten more', () => {
    const pool = Array.from({ length: 30 }, (_, i) => film(i));
    const shown = similarOf(scored(pool, (i) => 5 + i.tmdb / 10));
    expect(shown).toHaveLength(30);
    expect(shown[0]!.item.tmdb).toBe(29);
  });

  it('leaves its input alone', () => {
    const cards = scored([film(1), film(2)], scores({ 2: 8 }));
    similarOf(cards);
    expect(cardIds(cards)).toEqual([1, 2]);
  });
});

describe('similarOwned', () => {
  it("the similar titles of the catalog, in TMDB's order, without the films of the collection", () => {
    const similar = [film(604), film(280), film(550), film(13)];
    const owned = new Set(['movie:13', 'movie:604', 'movie:550', 'tv:280']);
    expect(ids(similarOwned(similar, [film(604)], owned))).toEqual([550, 13]);
  });
});
