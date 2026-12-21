import { QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { expect, it } from 'vitest';
import fixture from '../backend/fixtures/catalog.json';
import { ServicesProvider } from '../app/context';
import { createTestServices } from '../test/renderApp';
import { fix } from './domain/catalog';
import type { Cfg, Item } from './domain/types';
import { useTitle } from './title';

// What the window's screen does with it is TitlePage's (TitlePage.test.tsx): «Похожее»'s
// choice and order, the basket, a 404, no key. Here, where the window takes its data from.

function setup(cfg: Partial<Cfg> = {}, matrix = true) {
  const catalog = fix(structuredClone(fixture));
  if (!matrix)
    catalog.items = catalog.items.filter((i) => i.id !== 'movie:603');
  const { services } = createTestServices({ cfg, catalog });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <ServicesProvider services={services}>
      <QueryClientProvider client={services.queryClient}>
        {children}
      </QueryClientProvider>
    </ServicesProvider>
  );
  return { services, wrapper };
}

const PASSED: Item = {
  id: 'movie:603',
  tmdb: 603,
  media: 'movie',
  kind: 'film',
  title: 'Матрица (с карточки)',
  orig: 'The Matrix',
  year: '1999',
  poster: '',
};

it("a saved title: the catalog's record with its list, its card, the parts with their lists", async () => {
  const { wrapper } = setup();
  const { result } = renderHook(() => useTitle('movie', 603), { wrapper });
  expect(result.current.mine?.status).toBe('liked');
  expect(result.current.base).toBe(result.current.mine);
  await waitFor(() => expect(result.current.data).toBeDefined());
  expect(result.current.card).toMatchObject({ rating: 8.7, top: 118 });
  expect(result.current.parts.map((c) => [c.item.tmdb, c.status])).toEqual([
    [603, 'liked'],
    [604, undefined],
    [605, undefined],
    [624860, undefined],
  ]);
  expect(result.current.similar.length).toBeGreaterThan(0);
  expect(result.current.error).toBeNull();
});

it("a title not saved: the card's record at once, and it stays when TMDB's answer comes", async () => {
  const { wrapper } = setup({}, false);
  const { result } = renderHook(() => useTitle('movie', 603, PASSED), {
    wrapper,
  });
  expect(result.current.mine).toBeUndefined();
  expect(result.current.base).toBe(PASSED);
  expect(result.current.card?.item).toBe(PASSED);
  await waitFor(() => expect(result.current.data).toBeDefined());
  expect(result.current.base).toBe(PASSED);
  expect(result.current.card?.rating).toBe(8.7);
});

it("a top's card gives IMDb's type: once TMDB answers, the record takes TMDB's, to be saved with it", async () => {
  const { wrapper } = setup({}, false);
  // A top's record carries its top's type, from IMDb's genres; TMDB's make the Matrix a film.
  const fromTop: Item = { ...PASSED, kind: 'cartoon' };
  const { result } = renderHook(() => useTitle('movie', 603, fromTop), {
    wrapper,
  });
  expect(result.current.base).toBe(fromTop);
  await waitFor(() => expect(result.current.data).toBeDefined());
  expect(result.current.base).toEqual({ ...fromTop, kind: 'film' });
  expect(result.current.card?.item).toBe(result.current.base);
});

it("without a record from the card: nothing until TMDB's answer, then its record", async () => {
  const { wrapper } = setup({}, false);
  const { result } = renderHook(() => useTitle('movie', 603), { wrapper });
  expect(result.current.base).toBeUndefined();
  expect(result.current.card).toBeNull();
  await waitFor(() => expect(result.current.base?.title).toBe('Матрица'));
});

it("without a TMDB key: the catalog's record and its card, no answer and no error", () => {
  const { wrapper } = setup({ tmdb: '' });
  const { result } = renderHook(() => useTitle('movie', 603), { wrapper });
  expect(result.current).toMatchObject({
    noKey: true,
    data: undefined,
    error: null,
    parts: [],
    similar: [],
  });
  expect(result.current.base?.status).toBe('liked');
});

it("an unknown title: TMDB's error text", async () => {
  const { wrapper } = setup();
  const { result } = renderHook(() => useTitle('tv', 5), { wrapper });
  await waitFor(() => expect(result.current.error).toBe('TMDB: ошибка 404'));
  expect(result.current.noKey).toBe(false);
});
