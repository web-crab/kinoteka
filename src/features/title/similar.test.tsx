import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { QueryProvider } from '../../app/QueryProvider';
import { ServicesProvider } from '../../app/context';
import { createServices } from '../../app/services';
import { createFakeBackend } from '../../backend/fake';
import type { Item } from '../../shared/domain/types';
import { MemoryStorage } from '../../shared/storage/memory';
import type { CardData } from '../catalog/useCardInfo';
import { bestSimilar, similarPool, useSimilar } from './similar';

const film = (id: number, rating?: number): Item => ({
  id: `movie:${id}`,
  tmdb: id,
  media: 'movie',
  kind: 'film',
  title: `Фильм ${id}`,
  orig: '',
  year: '2000',
  poster: '',
  overview: '',
  ...(rating !== undefined && { rating }),
});

const card = (imdb: number | null, tmdb: number | null = null): CardData => ({
  brief: { rating: tmdb, country: 'US' },
  omdb: imdb === null ? null : { imdb, award: null },
});

const ids = (items: readonly Item[]) => items.map((i) => i.tmdb);

describe('similarPool', () => {
  it('hides the films of the collection and the titles of the catalog, by the whole id', () => {
    const similar = [film(604, 7.1), film(280, 8.1), film(550, 8.4), film(13)];
    const parts = [film(603), film(604)];
    const catalog = [
      film(550),
      { ...film(13), id: 'tv:13', media: 'tv' as const },
    ];
    expect(ids(similarPool(similar, [...parts, ...catalog]))).toEqual([
      280, 13,
    ]);
  });

  it('puts the best TMDB score first, keeps TMDB order on a tie, a title without a score last', () => {
    const similar = [film(1, 7), film(2, 8), film(3), film(4, 8), film(5, 6.5)];
    expect(ids(similarPool(similar, []))).toEqual([2, 4, 1, 5, 3]);
  });

  it('weighs twenty at most', () => {
    const similar = Array.from({ length: 30 }, (_, i) => film(i, 5 + i / 10));
    const pool = similarPool(similar, []);
    expect(pool).toHaveLength(20);
    expect(pool[0]!.tmdb).toBe(29);
  });

  it('leaves its input alone', () => {
    const similar = [film(1, 6), film(2, 8)];
    similarPool(similar, [film(1)]);
    expect(ids(similar)).toEqual([1, 2]);
  });
});

describe('bestSimilar', () => {
  it('ranks by the score the cards show: IMDb, else TMDB; ten at most', () => {
    const pool = Array.from({ length: 12 }, (_, i) => film(i, 9 - i / 10));
    const cards = pool.map((_, i) => card(i === 11 ? 9.5 : 6 + i / 10));
    const best = bestSimilar(pool, cards);
    expect(best).toHaveLength(10);
    expect(ids(best).slice(0, 3)).toEqual([11, 10, 9]);
  });

  it('a card without data or a score: its TMDB list score, else last', () => {
    const pool = [film(1), film(2, 7.5), film(3)];
    const best = bestSimilar(pool, [card(null, 6.1), undefined, undefined]);
    expect(ids(best)).toEqual([2, 1, 3]);
  });
});

function setup() {
  const storage = new MemoryStorage();
  storage.setItem(
    'kt-dev.cfg',
    JSON.stringify({
      tmdb: 'fake-tmdb-key',
      gh: '',
      repo: 'fake/kinoteka-data',
    }),
  );
  const services = createServices(
    createFakeBackend({ storage, images: 'local' }),
    { storage, persist: false },
  );
  const wrapper = ({ children }: { children: ReactNode }) => (
    <ServicesProvider services={services}>
      <QueryProvider>{children}</QueryProvider>
    </ServicesProvider>
  );
  return { services, wrapper };
}

describe('useSimilar', () => {
  it('a title taken into the catalog leaves at once; the rest stay while the next candidate loads', async () => {
    const { services, wrapper } = setup();
    // Twenty-one candidates: the best twenty are weighed, their cards already known.
    const similar = Array.from({ length: 21 }, (_, i) =>
      film(i + 1, 9 - i / 10),
    );
    for (const item of similar.slice(0, 20)) {
      services.queryClient.setQueryData(
        ['card', 'movie', item.tmdb],
        card(item.rating!),
      );
    }
    const data = { similar, parts: [] };
    const { result, rerender } = renderHook(
      ({ catalog }) => useSimilar(data, catalog),
      { wrapper, initialProps: { catalog: [] as Item[] } },
    );
    expect(ids(result.current)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    // The 21st comes into the pool, its card on its way.
    rerender({ catalog: [film(3)] });
    expect(ids(result.current)).toEqual([1, 2, 4, 5, 6, 7, 8, 9, 10]);
    await waitFor(() =>
      expect(ids(result.current)).toEqual([1, 2, 4, 5, 6, 7, 8, 9, 10, 11]),
    );
  });
});
