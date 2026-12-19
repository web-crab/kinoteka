import { describe, expect, it } from 'vitest';
import type { Item } from '../../shared/domain/types';
import { similarOf } from './similar';

const film = (id: number): Item => ({
  id: `movie:${id}`,
  tmdb: id,
  media: 'movie',
  kind: 'film',
  title: `Фильм ${id}`,
  orig: '',
  year: '2000',
  poster: '',
  overview: '',
});

const ids = (items: readonly Item[]) => items.map((i) => i.tmdb);

describe('similarOf', () => {
  it('hides the films of the collection and the titles of the catalog, by the whole id', () => {
    const similar = [film(604), film(280), film(550), film(13)];
    const parts = [film(603), film(604)];
    const catalog = [
      film(550),
      { ...film(13), id: 'tv:13', media: 'tv' as const },
    ];
    expect(ids(similarOf(similar, [...parts, ...catalog]))).toEqual([280, 13]);
  });

  it("keeps TMDB's order: it has no score to go by", () => {
    const similar = [film(1), film(2), film(3), film(4), film(5)];
    expect(ids(similarOf(similar, []))).toEqual([1, 2, 3, 4, 5]);
  });

  it('shows ten at most', () => {
    const similar = Array.from({ length: 30 }, (_, i) => film(i));
    const shown = similarOf(similar, []);
    expect(shown).toHaveLength(10);
    expect(shown[0]!.tmdb).toBe(0);
  });

  it('leaves its input alone', () => {
    const similar = [film(1), film(2)];
    similarOf(similar, [film(1)]);
    expect(ids(similar)).toEqual([1, 2]);
  });
});
