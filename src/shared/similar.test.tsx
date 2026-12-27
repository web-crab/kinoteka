import { QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { expect, it } from 'vitest';
import { ServicesProvider } from '../app/context';
import collection2344 from '../backend/fixtures/tmdb/collection-2344.json';
import movie603 from '../backend/fixtures/tmdb/movie-603.json';
import { createTestServices } from '../test/renderApp';
import { removeItem, setStatus } from './domain/catalog';
import { useMemory } from './memory/queries';
import { useSimilar } from './similar';
import type { TmdbDetails } from './tmdb/types';
import { mapCollection, mapTitleWindow } from './tmdb/window';

const MATRIX = {
  ...mapTitleWindow(movie603 as TmdbDetails, 'movie'),
  parts: mapCollection(collection2344),
};

/** «Похожее» «Матрицы»: 550 уже в каталоге, 280 новый; у TMDB 550 стоит раньше. */
async function setup() {
  const { services } = createTestServices();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <ServicesProvider services={services}>
      <QueryClientProvider client={services.queryClient}>
        {children}
      </QueryClientProvider>
    </ServicesProvider>
  );
  const memory = renderHook(() => useMemory(), { wrapper });
  await waitFor(() => expect(memory.result.current.settled).toBe(true));
  const open = () => {
    const { result } = renderHook(() => useSimilar(MATRIX), { wrapper });
    return () => result.current.map((c) => [c.item.tmdb, c.status]);
  };
  return { services, open };
}

it('a title saved from «Похожее» keeps its place until the window opens again', async () => {
  const { services, open } = await setup();
  const shown = open();
  expect(shown()).toEqual([
    [280, null],
    [550, 'liked'],
  ]);
  const t2 = MATRIX.recommendations.find((i) => i.tmdb === 280)!;
  act(() =>
    services.catalog.change(
      setStatus(t2, 'later', t2.kind, '2026-12-21T10:00:00.000Z'),
      'Напотом: Терминатор 2',
    ),
  );
  expect(shown()).toEqual([
    [280, 'later'],
    [550, 'liked'],
  ]);
  // Открыли снова: свои оба, в порядке TMDB.
  expect(open()()).toEqual([
    [550, 'liked'],
    [280, 'later'],
  ]);
});

it('an own title removed from «Похожее» keeps its place', async () => {
  const { services, open } = await setup();
  const shown = open();
  act(() =>
    services.catalog.change(removeItem('movie:550'), 'Убрано: Бойцовский клуб'),
  );
  expect(shown()).toEqual([
    [280, null],
    [550, null],
  ]);
});
