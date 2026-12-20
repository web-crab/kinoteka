import { describe, expect, it } from 'vitest';
import type { Item } from '../../shared/domain/types';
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
  overview: '',
});

const ids = (items: readonly Item[]) => items.map((i) => i.tmdb);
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
      { ...film(13), id: 'tv:13', media: 'tv' as const, kind: 'series' as const },
    ];
    expect(ids(similarPool(similar, [...parts, ...catalog]))).toEqual([
      280, 13,
    ]);
  });
});

describe('similarOf', () => {
  it("puts IMDb's best score first, keeps TMDB's order on a tie, a title without a score last", () => {
    const pool = [film(1), film(2), film(3), film(4), film(5)];
    const rating = scores({ 1: 7, 2: 8, 4: 8, 5: 6.5 });
    expect(ids(similarOf(pool, rating))).toEqual([2, 4, 1, 5, 3]);
  });

  it('shows the ten best of the whole pool', () => {
    const pool = Array.from({ length: 30 }, (_, i) => film(i));
    const shown = similarOf(pool, (i) => 5 + i.tmdb / 10);
    expect(shown).toHaveLength(10);
    expect(shown[0]!.tmdb).toBe(29);
  });

  it('leaves its input alone', () => {
    const pool = [film(1), film(2)];
    similarOf(pool, scores({ 2: 8 }));
    expect(ids(pool)).toEqual([1, 2]);
  });
});
