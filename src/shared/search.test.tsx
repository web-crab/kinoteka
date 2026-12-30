import { QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { ServicesProvider } from '../app/context';
import { createTestServices } from '../test/renderApp';
import { leaveList, setStatus } from './domain/catalog';
import type { Cfg, KindFilter } from './domain/types';
import { useSearch } from './search';
import type { TmdbClient } from './tmdb/client';
import type { TmdbListItem, TmdbSearchResponse } from './tmdb/types';

afterEach(() => vi.restoreAllMocks());

// В каталоге фикстур есть «Матрица» (603, «Топчик»), продолжений нет.
function setup(cfg: Partial<Cfg> = {}, ask?: TmdbClient['search']) {
  const { services, backend } = createTestServices({ cfg });
  if (ask) {
    const real = backend.tmdb.bind(backend);
    vi.spyOn(backend, 'tmdb').mockImplementation((c) => {
      const client = real(c);
      return client && { ...client, search: ask };
    });
    services.queryClient.setDefaultOptions({ queries: { retry: false } });
  }
  const wrapper = ({ children }: { children: ReactNode }) => (
    <ServicesProvider services={services}>
      <QueryClientProvider client={services.queryClient}>
        {children}
      </QueryClientProvider>
    </ServicesProvider>
  );
  return { services, wrapper };
}

const search = (q: string, kd: KindFilter = 'all') =>
  renderHook(() => useSearch(q, kd), { wrapper: setup().wrapper });

it("TMDB's titles and its people, once the answer comes; own titles at once", async () => {
  const { result } = search('ри');
  await waitFor(() => expect(result.current.current).toBe(true));
  expect(result.current.found.map((i) => i.id)).toEqual([
    'movie:603',
    'movie:604',
    'movie:55931',
  ]);
  expect(result.current.people.map((p) => p.name)).toEqual(['Киану Ривз']);
  expect(result.current.failed).toBe(false);
  expect(result.current.own.map((i) => i.id)).toContain('movie:603');
});

it("an own title TMDB finds stays among TMDB's, in its place, as the catalog has it", async () => {
  const { result } = search('матрица');
  await waitFor(() => expect(result.current.current).toBe(true));
  const own = result.current.own.find((i) => i.id === 'movie:603')!;
  expect(result.current.found.find((i) => i.id === 'movie:603')).toBe(own);
});

it("a title saved from TMDB's results stays in its place among them, and joins own titles", async () => {
  const { services, wrapper } = setup();
  const { result } = renderHook(() => useSearch('ри', 'all'), { wrapper });
  await waitFor(() => expect(result.current.current).toBe(true));
  const order = result.current.found.map((i) => i.id);
  const reloaded = result.current.found.find((i) => i.id === 'movie:604')!;
  act(() =>
    services.catalog.change(
      setStatus(reloaded, 'later', reloaded.kind, '2026-12-21T10:00:00.000Z'),
      'Напотом: Матрица: Перезагрузка',
    ),
  );
  expect(result.current.found.map((i) => i.id)).toEqual(order);
  expect(result.current.own.map((i) => i.id)).toContain('movie:604');
  // Убрали: снова только у TMDB, на том же месте.
  act(() =>
    services.catalog.change(leaveList('movie:604', 'later'), '- Перезагрузка'),
  );
  expect(result.current.found.map((i) => i.id)).toEqual(order);
  expect(result.current.own.map((i) => i.id)).not.toContain('movie:604');
});

it('the type narrows own and found titles alike', async () => {
  const { result } = search('ри', 'cartoon');
  await waitFor(() => expect(result.current.current).toBe(true));
  expect(result.current.found.map((i) => i.id)).toEqual(['movie:55931']);
  expect(result.current.own.map((i) => i.id)).toEqual(['movie:129']);
});

it('without a TMDB key and for one letter TMDB is not asked: own titles alone', () => {
  for (const [cfg, q] of [
    [{ tmdb: '' }, 'матрица'],
    [{}, 'м'],
  ] as const) {
    const { services, wrapper } = setup(cfg);
    const { result } = renderHook(() => useSearch(q, 'all'), { wrapper });
    expect(result.current).toMatchObject({
      current: true,
      found: [],
      people: [],
      failed: false,
    });
    expect(result.current.own.map((i) => i.id)).toContain('movie:603');
    const asked = services.queryClient
      .getQueryCache()
      .findAll({ queryKey: ['tmdb', 'search'] });
    expect(asked.map((x) => x.state.fetchStatus)).not.toContain('fetching');
  }
});

it('an empty query is no search', () => {
  const { result } = search('  ');
  expect(result.current).toMatchObject({
    query: '',
    current: true,
    own: [],
    found: [],
  });
});

it('a year at the end of the query: the titles of that year first, then what the whole query finds', async () => {
  const { result } = search('дюна 1984');
  await waitFor(() => expect(result.current.current).toBe(true));
  expect(result.current.found.map((i) => i.id)).toEqual(['movie:841']);
  // Год — часть названия: за 1984-й ничего нет, находит весь запрос.
  const title = search('чудо-женщина 1984');
  await waitFor(() => expect(title.result.current.current).toBe(true));
  expect(title.result.current.found.map((i) => i.id)).toEqual(['movie:464052']);
});

it('«Ещё»: the next page of TMDB joins the first; none after the last', async () => {
  const { result } = search('дюн');
  await waitFor(() => expect(result.current.current).toBe(true));
  expect(result.current.found).toHaveLength(5);
  expect(result.current.more).not.toBeNull();
  act(() => result.current.more!());
  await waitFor(() => expect(result.current.found).toHaveLength(7));
  expect(result.current.current).toBe(true);
  expect(result.current.more).toBeNull();
  expect(result.current.loadingMore).toBe(false);
});

/** Страница TMDB: столько фильмов, сериалов и людей. */
const answer = (
  page: number,
  total: number,
  films: number,
  series = 0,
  people = 0,
) => {
  const some = (media_type: TmdbListItem['media_type'], count: number) =>
    Array.from({ length: count }, (_, i) => ({
      id: page * 1000 + i,
      media_type,
      title: `Т ${page}-${i}`,
      name: `Т ${page}-${i}`,
    }));
  return {
    page,
    total_pages: total,
    results: [
      ...some('person', people),
      ...some('tv', series),
      ...some('movie', films),
    ],
  };
};

const asking = (ask: TmdbClient['search'], kd: KindFilter) =>
  renderHook(() => useSearch('том', kd), { wrapper: setup({}, ask).wrapper });

it('a type with less than a row on the first page: the next pages are asked for until there is one', async () => {
  const ask = vi.fn<TmdbClient['search']>((_q, { page = 1 } = {}) =>
    Promise.resolve(answer(page, 9, page === 1 ? 0 : 3, 5, 1)),
  );
  const { result } = asking(ask, 'film');
  await waitFor(() => expect(result.current.found).toHaveLength(6));
  await waitFor(() => expect(result.current.loadingMore).toBe(false));
  expect(result.current.current).toBe(true);
  expect(result.current.more).not.toBeNull();
  expect(ask).toHaveBeenCalledTimes(3);
});

it('nothing of the type: five pages, then it says so and leaves «Ещё»; until then it is still searching', async () => {
  let go!: () => void;
  const second = new Promise<void>((done) => (go = done));
  const ask = vi.fn<TmdbClient['search']>(async (_q, { page = 1 } = {}) => {
    if (page === 2) await second;
    return answer(page, 9, 0, 5, 1);
  });
  const { result } = asking(ask, 'film');
  await waitFor(() => expect(result.current.people).toHaveLength(1));
  expect(result.current).toMatchObject({ current: false, more: null });
  go();
  await waitFor(() => expect(result.current.current).toBe(true));
  expect(ask).toHaveBeenCalledTimes(5);
  expect(result.current.found).toEqual([]);
  expect(result.current.more).not.toBeNull();
});

it('a failed first page: asked again on demand, busy meanwhile', async () => {
  let arrive!: (answer: TmdbSearchResponse) => void;
  const second = new Promise<TmdbSearchResponse>((done) => (arrive = done));
  const ask = vi
    .fn<TmdbClient['search']>()
    .mockRejectedValueOnce(new Error('500'))
    .mockReturnValueOnce(second);
  const { result } = asking(ask, 'all');
  await waitFor(() => expect(result.current.failed).toBe(true));
  act(() => result.current.more!());
  await waitFor(() => expect(result.current.loadingMore).toBe(true));
  // Пока повторяют, сбой ещё не забыт: строка о нём и кнопка стоят на месте.
  expect(result.current.failed).toBe(true);
  expect(result.current.more).not.toBeNull();
  arrive(answer(1, 1, 6));
  await waitFor(() => expect(result.current.found).toHaveLength(6));
  expect(result.current).toMatchObject({ failed: false, more: null });
});

it('a failed next page says so, keeps what has come and is asked again, not by itself', async () => {
  let down = true;
  const ask = vi.fn<TmdbClient['search']>((_q, { page = 1 } = {}) =>
    page === 2 && down
      ? Promise.reject(new Error('500'))
      : Promise.resolve(answer(page, 2, 3)),
  );
  const { result } = asking(ask, 'film');
  await waitFor(() => expect(result.current.failed).toBe(true));
  expect(result.current.found).toHaveLength(3);
  expect(ask).toHaveBeenCalledTimes(2);
  down = false;
  act(() => result.current.more!());
  await waitFor(() => expect(result.current.found).toHaveLength(6));
  expect(result.current).toMatchObject({ failed: false, more: null });
});

it('typing on: what the shorter query found stays, stale, until the answer comes', async () => {
  let arrive!: (answer: TmdbSearchResponse) => void;
  const second = new Promise<TmdbSearchResponse>((done) => (arrive = done));
  const ask = vi.fn<TmdbClient['search']>((q) =>
    q === 'том' ? Promise.resolve(answer(1, 3, 6, 0, 1)) : second,
  );
  const { result, rerender } = renderHook(
    ({ q }: { q: string }) => useSearch(q, 'all'),
    { wrapper: setup({}, ask).wrapper, initialProps: { q: 'том' } },
  );
  await waitFor(() => expect(result.current.current).toBe(true));
  expect(result.current.stale).toBe(false);
  const old = result.current.found;
  rerender({ q: 'томм' });
  const kept = {
    current: false,
    stale: true,
    more: null,
    loadingMore: false,
    failed: false,
  };
  // И в паузу набора, и пока ответ в пути.
  expect(result.current).toMatchObject(kept);
  await waitFor(() => expect(ask).toHaveBeenCalledTimes(2));
  expect(result.current).toMatchObject(kept);
  expect(result.current.found).toEqual(old);
  expect(result.current.people).toHaveLength(1);
  arrive(answer(2, 1, 5));
  await waitFor(() => expect(result.current.current).toBe(true));
  expect(result.current.stale).toBe(false);
  expect(result.current.found.map((i) => i.id)).toContain('movie:2000');
  expect(result.current.people).toEqual([]);
});

it('another query, not a longer or shorter one: nothing of the old answer stays', async () => {
  const ask = vi.fn<TmdbClient['search']>((q) =>
    q === 'том' ? Promise.resolve(answer(1, 1, 6)) : new Promise(() => {}),
  );
  const { result, rerender } = renderHook(
    ({ q }: { q: string }) => useSearch(q, 'all'),
    { wrapper: setup({}, ask).wrapper, initialProps: { q: 'том' } },
  );
  await waitFor(() => expect(result.current.found).toHaveLength(6));
  rerender({ q: 'джерри' });
  expect(result.current).toMatchObject({ found: [], stale: false });
  await waitFor(() => expect(ask).toHaveBeenCalledTimes(2));
  expect(result.current).toMatchObject({ found: [], stale: false });
});

it('a longer query that failed is asked again without the old results coming back', async () => {
  const ask = vi
    .fn<TmdbClient['search']>()
    .mockResolvedValueOnce(answer(1, 1, 6))
    .mockRejectedValueOnce(new Error('500'))
    .mockReturnValue(new Promise(() => {}));
  const { result, rerender } = renderHook(
    ({ q }: { q: string }) => useSearch(q, 'all'),
    { wrapper: setup({}, ask).wrapper, initialProps: { q: 'том' } },
  );
  await waitFor(() => expect(result.current.found).toHaveLength(6));
  rerender({ q: 'томм' });
  await waitFor(() => expect(result.current.failed).toBe(true));
  expect(result.current.found).toEqual([]);
  act(() => result.current.more!());
  await waitFor(() => expect(result.current.loadingMore).toBe(true));
  expect(result.current).toMatchObject({ found: [], stale: false });
  expect(result.current.more).not.toBeNull();
});

const typing = (ask: TmdbClient['search'], q: string) => {
  const { services, wrapper } = setup({}, ask);
  const hook = renderHook(({ q }: { q: string }) => useSearch(q, 'all'), {
    wrapper,
    initialProps: { q },
  });
  return { ...hook, services, type: (q: string) => hook.rerender({ q }) };
};

it('erased to one letter: TMDB is not asked, so nothing is awaited', async () => {
  const { result, type } = typing(() => Promise.resolve(answer(1, 1, 6)), 'то');
  await waitFor(() => expect(result.current.found).toHaveLength(6));
  type('т');
  expect(result.current).toMatchObject({
    current: true,
    stale: false,
    found: [],
  });
  await new Promise((done) => setTimeout(done, 400));
  expect(result.current.current).toBe(true);
});

it('the kept results belong to their own query, not to the one still on its way', async () => {
  const ask = vi.fn<TmdbClient['search']>((q) =>
    q === 'матр' ? Promise.resolve(answer(1, 1, 6)) : new Promise(() => {}),
  );
  const { result, type } = typing(ask, 'матр');
  await waitFor(() => expect(result.current.found).toHaveLength(6));
  type('мат');
  await waitFor(() => expect(ask).toHaveBeenCalledTimes(2));
  expect(result.current.stale).toBe(true);
  type('матч');
  expect(result.current).toMatchObject({ found: [], stale: false });
});

it('«Ещё» pressed while the results are being refreshed asks for the next page', async () => {
  let refreshing = false;
  const ask = vi.fn<TmdbClient['search']>((_q, { page = 1 } = {}) =>
    refreshing && page === 1
      ? new Promise(() => {})
      : Promise.resolve(answer(page, 2, 6)),
  );
  const { result, services } = typing(ask, 'том');
  await waitFor(() => expect(result.current.found).toHaveLength(6));
  refreshing = true;
  act(() => void services.queryClient.invalidateQueries());
  await waitFor(() => expect(ask).toHaveBeenCalledTimes(2));
  act(() => result.current.more!());
  await waitFor(() => expect(result.current.found).toHaveLength(12));
});
