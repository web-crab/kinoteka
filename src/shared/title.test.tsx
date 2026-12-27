import { QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { expect, it, vi } from 'vitest';
import fixture from '../backend/fixtures/catalog.json';
import { ServicesProvider } from '../app/context';
import { createTestServices } from '../test/renderApp';
import { fix, removeItem, setStatus } from './domain/catalog';
import type { Cfg, Item } from './domain/types';
import type { TmdbClient } from './tmdb/client';
import { useSeason, useTitle } from './title';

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
    [604, null],
    [605, null],
    [624860, null],
  ]);
  expect(result.current.similar.length).toBeGreaterThan(0);
  expect(result.current.error).toBeNull();
});

it('a title saved from «Похожее» keeps its place until the next answer, then stands with the own', async () => {
  const { services, wrapper } = setup();
  const { result, rerender } = renderHook(({ id }) => useTitle('movie', id), {
    wrapper,
    initialProps: { id: 603 },
  });
  await waitFor(() => expect(result.current.similar).not.toHaveLength(0));
  const shown = () =>
    result.current.similar.map((c) => [c.item.tmdb, c.status]);
  // Новый — первым, хотя у TMDB свой стоит раньше.
  expect(shown()).toEqual([
    [280, null],
    [550, 'liked'],
  ]);
  const t2 = result.current.similar[0]!;
  act(() =>
    services.catalog.change(
      setStatus(t2.item, 'later', t2.item.kind, '2026-12-21T10:00:00.000Z'),
      'Напотом: Терминатор 2',
    ),
  );
  expect(shown()).toEqual([
    [280, 'later'],
    [550, 'liked'],
  ]);
  // Другое окно и обратно: сохранённый — уже свой, а свои стоят в порядке TMDB.
  rerender({ id: 13 });
  await waitFor(() => expect(result.current.data?.item.tmdb).toBe(13));
  rerender({ id: 603 });
  await waitFor(() => expect(result.current.data?.item.tmdb).toBe(603));
  expect(shown()).toEqual([
    [550, 'liked'],
    [280, 'later'],
  ]);
});

it('an own title removed from «Похожее» keeps its place until the next answer', async () => {
  const { services, wrapper } = setup();
  const { result } = renderHook(() => useTitle('movie', 603), { wrapper });
  await waitFor(() => expect(result.current.similar).not.toHaveLength(0));
  act(() =>
    services.catalog.change(removeItem('movie:550'), 'Убрано: Бойцовский клуб'),
  );
  // У TMDB он раньше 280: став новым, он прыгнул бы вперёд из-под пальца.
  expect(result.current.similar.map((c) => [c.item.tmdb, c.status])).toEqual([
    [280, null],
    [550, null],
  ]);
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

it('a running series: the episodes ahead today; an ended one has none', async () => {
  const { wrapper } = setup();
  const running = renderHook(() => useTitle('tv', 100088), { wrapper });
  await waitFor(() =>
    expect(running.result.current.coming.map((e) => e.episode)).toEqual([
      5, 6, 7,
    ]),
  );
  const ended = renderHook(() => useTitle('tv', 1399), { wrapper });
  await waitFor(() => expect(ended.result.current.data).toBeDefined());
  expect(ended.result.current.coming).toEqual([]);
});

/** The services with every `seasonWindow` call counted, and failing when told to. */
function seasons(fail = false) {
  const made = setup();
  const { backend } = made.services;
  const asked = vi.fn<(id: number, n: number) => void>();
  const real = backend.tmdb.bind(backend);
  backend.tmdb = (cfg) => {
    const tmdb = real(cfg);
    if (!tmdb) return tmdb;
    const client: TmdbClient = {
      ...tmdb,
      seasonWindow: (id, n) => {
        asked(id, n);
        return fail
          ? Promise.reject(new Error('no network'))
          : tmdb.seasonWindow(id, n);
      },
    };
    return client;
  };
  return { ...made, asked };
}

it('no season chosen: nothing is asked', () => {
  const { wrapper, asked } = seasons();
  const { result } = renderHook(() => useSeason(1399, null), { wrapper });
  expect(result.current).toBeNull();
  expect(asked).not.toHaveBeenCalled();
});

it('a chosen season: its plot and cast once they come, asked once', async () => {
  const { wrapper, asked } = seasons();
  const { result, rerender } = renderHook(() => useSeason(1399, 1), {
    wrapper,
  });
  expect(result.current).toBeNull();
  await waitFor(() => expect(result.current?.cast).toHaveLength(19));
  rerender();
  expect(asked).toHaveBeenCalledTimes(1);
});

it("another season chosen before the first came: never the first one's cast", async () => {
  const { wrapper } = seasons();
  const { result, rerender } = renderHook(({ n }) => useSeason(1399, n), {
    wrapper,
    initialProps: { n: 1 },
  });
  rerender({ n: 2 });
  expect(result.current).toBeNull();
  await waitFor(() =>
    expect(result.current).toEqual({ overview: '', cast: [], writers: [] }),
  );
  await act(() => new Promise((r) => setTimeout(r, 20)));
  expect(result.current?.cast).toEqual([]);
});

it('a season that did not come is none', async () => {
  const { wrapper, asked } = seasons(true);
  const { result } = renderHook(() => useSeason(1399, 1), { wrapper });
  await waitFor(() => expect(asked).toHaveBeenCalled());
  await act(() => new Promise((r) => setTimeout(r, 20)));
  expect(result.current).toBeNull();
});
