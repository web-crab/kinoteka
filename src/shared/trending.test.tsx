import { QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { expect, it, vi } from 'vitest';
import { ServicesProvider } from '../app/context';
import { createTestServices, TEST_CFG } from '../test/renderApp';
import type { Cfg, KindFilter } from './domain/types';
import type { TmdbClient } from './tmdb/client';
import { useTrending } from './trending';

// В каталоге фикстур есть «Матрица» (603).
function trending(
  kind: KindFilter = 'all',
  cfg: Partial<Cfg> = {},
  answer?: TmdbClient['trending'],
) {
  const { services, backend } = createTestServices({ cfg });
  if (answer) {
    vi.spyOn(backend.tmdb(TEST_CFG)!, 'trending').mockImplementation(answer);
  }
  const wrapper = ({ children }: { children: ReactNode }) => (
    <ServicesProvider services={services}>
      <QueryClientProvider client={services.queryClient}>
        {children}
      </QueryClientProvider>
    </ServicesProvider>
  );
  return { services, ...renderHook(() => useTrending(kind), { wrapper }) };
}

it('two films to a series, each in the order of TMDB, a film of both pages once; an own title is as the catalog has it', async () => {
  const { result, services } = trending();
  expect(result.current.items).toEqual([]);
  await waitFor(() => expect(result.current.pending).toBe(false));
  expect(result.current.items.map((i) => i.id)).toEqual([
    'movie:693134',
    'movie:603',
    'tv:90228',
    'movie:55931',
    'movie:841',
    'tv:94605',
  ]);
  expect(result.current.items[1]).toBe(
    services.catalog.get().catalog.items.find((i) => i.id === 'movie:603'),
  );
});

it('forty films and twenty series, though a film of the first page is on the second too', async () => {
  // По двадцать на странице; вторая начинается с последнего фильма первой.
  const { result } = trending('all', {}, async (media, page = 1) => ({
    results: Array.from({ length: 20 }, (_, i) => ({
      id: (page - 1) * 19 + i + 1,
      media_type: media,
      title: `${media} ${page} ${i}`,
    })),
  }));
  await waitFor(() => expect(result.current.pending).toBe(false));
  const count = (media: string) =>
    result.current.items.filter((i) => i.media === media).length;
  expect([count('movie'), count('tv')]).toEqual([40, 20]);
});

it('a type narrows them', async () => {
  const { result } = trending('animseries');
  await waitFor(() => expect(result.current.items).toHaveLength(1));
  expect(result.current.items[0]!.id).toBe('tv:94605');
});

it('without a TMDB key nothing is asked', () => {
  const { result } = trending('all', { tmdb: '' });
  expect(result.current).toEqual({ items: [], pending: false, error: null });
});
