import { QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { useState, type ReactNode } from 'react';
import { expect, it, vi } from 'vitest';
import { ServicesProvider } from '../app/context';
import { StartContext } from '../app/pages';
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
  let open = () => {};
  const Wrapper = ({ children }: { children: ReactNode }) => {
    // Новый объект — страница открыта снова (`Kept`).
    const [start, setStart] = useState({ y: 0 });
    open = () => setStart({ y: 0 });
    return (
      <ServicesProvider services={services}>
        <QueryClientProvider client={services.queryClient}>
          <StartContext value={start}>{children}</StartContext>
        </QueryClientProvider>
      </ServicesProvider>
    );
  };
  return {
    wrapper: Wrapper,
    services,
    openAgain: () => open(),
    tmdb,
    tmdbAsked,
  };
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

it('useHome: opened again, it holds what was added meanwhile', async () => {
  const { wrapper, services, openAgain } = setup();
  const { result } = renderHook(() => useHome(), { wrapper });
  await waitFor(() => expect(result.current.ready).toBe(true));
  const added = shelf(result.current, 'top')!.cards[0]!.item;
  /** «Напотом» на странице: карусель и все полки, кроме топа. */
  const later = () => {
    const { carousel, shelves } = result.current;
    const rows = shelves.filter((s) => s.key !== 'top').map((s) => s.cards);
    return [carousel, ...rows].flat().map((c) => c.item.id);
  };
  act(() => {
    services.catalog.change((c) => {
      c.items.unshift({ ...added, status: 'later' });
    }, 'test');
  });
  expect(later()).not.toContain(added.id);
  act(openAgain);
  expect(later()).toContain(added.id);
});

it('useFrames: each title’s frame from its window’s answer, asked once; none for a title without one', async () => {
  const { wrapper, tmdb, services } = setup(false);
  const title = (media: Item['media'], id: number) =>
    ({ id: `${media}:${id}`, media, tmdb: id }) as Item;
  const items = [title('movie', 603), title('tv', 1399), title('movie', 1)];
  const { result, rerender } = renderHook(() => useFrames(items), { wrapper });
  expect(result.current.size).toBe(0);
  // The fixture's series has no frame, the third title no answer.
  await waitFor(() => expect(result.current.size).toBe(1));
  expect(result.current.get('movie:603')).toBe(
    '/icmmSD4vTTDKOq2vvdulafOGw93.jpg',
  );
  rerender();
  expect(tmdb.details).toHaveBeenCalledTimes(3);
  // The window's own query: the window opens with the answer.
  expect(
    services.queryClient.getQueryData(['tmdb', 'title', 'movie', 603]),
  ).toBeDefined();
});
