import { QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { expect, it, vi } from 'vitest';
import { ServicesProvider } from '../app/context';
import { createTestServices } from '../test/renderApp';
import type { Item } from './domain/types';
import { useFrames, useHome } from './home';

// What a shelf holds is `shelves`' (domain/shelves.test.ts); here, where the hook takes it from.
function setup(asked = true) {
  // The fixture catalog: three titles in «Напотом», Матрица in «Топчик».
  const { backend, services } = createTestServices();
  const tmdb = backend.tmdb({ tmdb: 'k', gh: '', repo: '' })!;
  const tmdbAsked = vi.fn();
  for (const name of Object.keys(tmdb) as (keyof typeof tmdb)[]) {
    const spy = vi.spyOn(tmdb, name);
    if (asked) spy.mockImplementation(tmdbAsked);
  }
  const wrapper = ({ children }: { children: ReactNode }) => (
    <ServicesProvider services={services}>
      <QueryClientProvider client={services.queryClient}>
        {children}
      </QueryClientProvider>
    </ServicesProvider>
  );
  return { wrapper, services, tmdb, tmdbAsked };
}

const shelf = (home: ReturnType<typeof useHome>, key: string) =>
  home.shelves.find((s) => s.key === key);

it('useHome: «Напотом» with the memory’s scores and the top without own titles; nobody asked', async () => {
  const { wrapper, tmdbAsked } = setup();
  const { result } = renderHook(() => useHome(), { wrapper });
  expect(result.current.shelves).toEqual([]);
  await waitFor(() => expect(result.current.ready).toBe(true));
  const latest = shelf(result.current, 'latest')!.cards;
  expect(latest.map((c) => c.item.status)).toEqual(['later', 'later', 'later']);
  // The carousel: «Напотом», the top where it lacks a type.
  expect(result.current.carousel).toHaveLength(5);
  // The memory's scores are on the cards.
  expect(latest.some((c) => typeof c.rating === 'number')).toBe(true);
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

it('useFrames: each title’s frame and logo from its window’s answer, asked once; none for a title TMDB does not answer', async () => {
  const { wrapper, tmdb, services } = setup(false);
  const title = (media: Item['media'], id: number) =>
    ({ id: `${media}:${id}`, media, tmdb: id }) as Item;
  const items = [title('movie', 603), title('tv', 1399), title('movie', 1)];
  const { result, rerender } = renderHook(() => useFrames(items), { wrapper });
  expect(result.current.size).toBe(0);
  await waitFor(() => expect(result.current.size).toBe(2));
  expect(result.current.get('movie:603')).toEqual({
    backdrop: '/icmmSD4vTTDKOq2vvdulafOGw93.jpg',
    logo: '/logo-603-ru.png',
  });
  expect(result.current.get('tv:1399')?.logo).toBe('/logo-1399-en.png');
  rerender();
  expect(tmdb.details).toHaveBeenCalledTimes(3);
  // The window's own query: the window opens with the answer.
  expect(
    services.queryClient.getQueryData(['tmdb', 'title', 'movie', 603]),
  ).toBeDefined();
});
