import { QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { expect, it, vi } from 'vitest';
import { ServicesProvider } from '../app/context';
import { createTestServices } from '../test/renderApp';
import { useHome } from './home';

// What a shelf holds is `shelves`' (domain/shelves.test.ts); here, where the hook takes it from.
function setup() {
  // The fixture catalog: three titles in «Напотом», Матрица in «Топчик».
  const { backend, services } = createTestServices();
  const tmdb = backend.tmdb({ tmdb: 'k', gh: '', repo: '' })!;
  const tmdbAsked = vi.fn();
  for (const name of Object.keys(tmdb) as (keyof typeof tmdb)[]) {
    vi.spyOn(tmdb, name).mockImplementation(tmdbAsked);
  }
  const wrapper = ({ children }: { children: ReactNode }) => (
    <ServicesProvider services={services}>
      <QueryClientProvider client={services.queryClient}>
        {children}
      </QueryClientProvider>
    </ServicesProvider>
  );
  return { wrapper, services, tmdbAsked };
}

const shelf = (home: ReturnType<typeof useHome>, key: string) =>
  home.shelves.find((s) => s.key === key);

it('useHome: «Напотом» with the memory’s scores and the top without own titles; nobody asked', async () => {
  const { wrapper, tmdbAsked } = setup();
  const { result } = renderHook(() => useHome(), { wrapper });
  expect(result.current.shelves).toEqual([]);
  await waitFor(() => expect(result.current.ready).toBe(true));
  expect(result.current.latest.map((c) => c.item.status)).toEqual([
    'later',
    'later',
    'later',
  ]);
  // The memory's scores are on the cards.
  expect(result.current.latest.some((c) => typeof c.rating === 'number')).toBe(
    true,
  );
  expect(result.current.later).toHaveLength(3);
  const unseen = shelf(result.current, 'top')!;
  expect(unseen.cards.length).toBeGreaterThan(0);
  // Not in the catalog: each card offers «Напотом».
  expect(unseen.cards.every((c) => c.status === null)).toBe(true);
  expect(tmdbAsked).not.toHaveBeenCalled();
});

it('useHome: a title saved from the top’s shelf stays on it, with its list, and the page as it was', async () => {
  const { wrapper, services } = setup();
  const { result } = renderHook(() => useHome(), { wrapper });
  await waitFor(() => expect(result.current.ready).toBe(true));
  const page = () =>
    result.current.shelves.map((s) => s.cards.map((c) => c.item.id));
  const before = page();
  const first = shelf(result.current, 'top')!.cards[0]!.item;
  act(() => {
    services.catalog.change((c) => {
      c.items.push({ ...first, status: 'later' });
    }, 'test');
  });
  await waitFor(() =>
    expect(shelf(result.current, 'top')!.cards[0]!.status).toBe('later'),
  );
  expect(page()).toEqual(before);
});
