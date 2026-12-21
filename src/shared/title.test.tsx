import { QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { expect, it, vi } from 'vitest';
import fixture from '../backend/fixtures/catalog.json';
import { ServicesProvider } from '../app/context';
import { createTestServices } from '../test/renderApp';
import { fix, setStatus } from './domain/catalog';
import type { Cfg, Item } from './domain/types';
import { useAfter, useTitle } from './title';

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

it('a title saved from «Похожее» stays there with its list until the next answer', async () => {
  const { services, wrapper } = setup();
  const { result, rerender } = renderHook(({ id }) => useTitle('movie', id), {
    wrapper,
    initialProps: { id: 603 },
  });
  await waitFor(() => expect(result.current.similar).not.toHaveLength(0));
  const t2 = result.current.similar.find((c) => c.item.tmdb === 280)!;
  expect(t2.status).toBeNull();
  act(() =>
    services.catalog.change(
      setStatus(t2.item, 'later', t2.item.kind, '2026-12-21T10:00:00.000Z'),
      'Напотом: Терминатор 2',
    ),
  );
  expect(
    result.current.similar.map((c) => [c.item.tmdb, c.status]),
  ).toContainEqual([280, 'later']);
  // Another window and back: the catalog's titles are hidden again.
  rerender({ id: 13 });
  await waitFor(() => expect(result.current.data?.item.tmdb).toBe(13));
  rerender({ id: 603 });
  await waitFor(() => expect(result.current.data?.item.tmdb).toBe(603));
  expect(result.current.similar.map((c) => c.item.tmdb)).not.toContain(280);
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

it('«Уже в кинотеке»: the similar titles the catalog holds, with their lists, apart from «Похожее»', async () => {
  const { wrapper } = setup();
  const { result } = renderHook(() => useTitle('tv', 1399), { wrapper });
  await waitFor(() => expect(result.current.similarMine.length).toBe(1));
  expect(result.current.similarMine[0]).toMatchObject({
    item: { id: 'tv:1396' },
    status: 'meh',
  });
  expect(result.current.similar.map((c) => c.item.id)).not.toContain('tv:1396');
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

function useAfterOf(media: 'movie' | 'tv', id: number) {
  const { mine, data } = useTitle(media, id);
  return useAfter(mine, data, 5);
}

it("«Того же режиссёра»: a film of «Топчик» gets its director's films not seen, from the filmography", async () => {
  const { services, wrapper } = setup();
  const { result } = renderHook(() => useAfterOf('movie', 603), { wrapper });
  await waitFor(() => expect(result.current).not.toBeNull());
  expect(result.current!.director).toBe('Лана Вачовски');
  expect(result.current!.works.map((c) => c.item.id)).toEqual(['movie:604']);
  // Seen since: nothing is left to offer.
  act(() =>
    services.catalog.change(
      setStatus(
        result.current!.works[0]!.item,
        'meh',
        'film',
        '2026-12-22T00:00:00.000Z',
      ),
      'test',
    ),
  );
  await waitFor(() => expect(result.current).toBeNull());
});

it('a title of another list, or not saved, does not ask for its director', async () => {
  const { services, wrapper } = setup({}, false);
  const tmdb = services.backend.tmdb(services.config.get())!;
  const person = vi.spyOn(tmdb, 'person');
  const { result } = renderHook(
    () => {
      const title = useTitle('movie', 603);
      return { title, after: useAfter(title.mine, title.data, 5) };
    },
    { wrapper },
  );
  await waitFor(() => expect(result.current.title.data).toBeDefined());
  expect(result.current.after).toBeNull();
  expect(person).not.toHaveBeenCalled();
});
