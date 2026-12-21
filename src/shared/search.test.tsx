import { QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { expect, it } from 'vitest';
import { ServicesProvider } from '../app/context';
import { createTestServices } from '../test/renderApp';
import { removeItem, setStatus } from './domain/catalog';
import { DEFAULT_VIEW } from './domain/filters';
import type { Cfg, View } from './domain/types';
import { useSearch } from './search';

// The fixture catalog holds «Матрица» (603, «Топчик»), not its sequels.
function setup(cfg: Partial<Cfg> = {}) {
  const { services } = createTestServices({ cfg });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <ServicesProvider services={services}>
      <QueryClientProvider client={services.queryClient}>
        {children}
      </QueryClientProvider>
    </ServicesProvider>
  );
  return { services, wrapper };
}

const search = (q: string, view: View = DEFAULT_VIEW) =>
  renderHook(() => useSearch(q, view), { wrapper: setup().wrapper });

it("TMDB's titles not in the catalog and its people, once the answer comes; own titles at once", async () => {
  const { result } = search('ри');
  await waitFor(() => expect(result.current.current).toBe(true));
  expect(result.current.items.map((i) => i.id)).toEqual([
    'movie:604',
    'movie:55931',
  ]);
  expect(result.current.found).toEqual(result.current.items);
  expect(result.current.people.map((p) => p.name)).toEqual(['Киану Ривз']);
  expect(result.current.error).toBeNull();
  expect(result.current.own.map((i) => i.id)).toContain('movie:603');
});

it("a title saved from TMDB's results stays among them, not in own titles, until the next query", async () => {
  const { services, wrapper } = setup();
  const { result, rerender } = renderHook(
    ({ q }) => useSearch(q, DEFAULT_VIEW),
    {
      wrapper,
      initialProps: { q: 'ри' },
    },
  );
  await waitFor(() => expect(result.current.current).toBe(true));
  const reloaded = result.current.found[0]!;
  act(() =>
    services.catalog.change(
      setStatus(reloaded, 'later', reloaded.kind, '2026-12-21T10:00:00.000Z'),
      'Напотом: Матрица: Перезагрузка',
    ),
  );
  expect(result.current.found.map((i) => i.id)).toEqual([
    'movie:604',
    'movie:55931',
  ]);
  expect(result.current.own.map((i) => i.id)).not.toContain('movie:604');
  // The next query: TMDB's titles without the catalog's, the saved one among own titles.
  rerender({ q: 'рил' });
  await waitFor(() => expect(result.current.current).toBe(true));
  rerender({ q: 'ри' });
  await waitFor(() =>
    expect(result.current.found.map((i) => i.id)).toEqual(['movie:55931']),
  );
  expect(result.current.own.map((i) => i.id)).toContain('movie:604');
});

it("an own title taken out of the catalog goes over to TMDB's at once, not out of the search", async () => {
  const { services, wrapper } = setup();
  const { result } = renderHook(() => useSearch('матрица', DEFAULT_VIEW), {
    wrapper,
  });
  await waitFor(() => expect(result.current.current).toBe(true));
  expect(result.current.own.map((i) => i.id)).toContain('movie:603');
  expect(result.current.found.map((i) => i.id)).not.toContain('movie:603');
  act(() => services.catalog.change(removeItem('movie:603'), '- Матрица'));
  expect(result.current.own.map((i) => i.id)).not.toContain('movie:603');
  const matrix = result.current.found.find((i) => i.id === 'movie:603')!;
  expect(matrix).toBeDefined();
  // Saved again from there, it stays there, as any title of TMDB's.
  act(() =>
    services.catalog.change(
      setStatus(matrix, 'later', matrix.kind, '2026-12-21T10:00:00.000Z'),
      'Напотом: Матрица',
    ),
  );
  expect(result.current.found.map((i) => i.id)).toContain('movie:603');
  expect(result.current.own.map((i) => i.id)).not.toContain('movie:603');
});

it('the type narrows own and found titles alike; the filters still count all of TMDB', async () => {
  const { result } = search('ри', { ...DEFAULT_VIEW, kd: 'cartoon' });
  await waitFor(() => expect(result.current.current).toBe(true));
  expect(result.current.items).toHaveLength(2);
  expect(result.current.found.map((i) => i.id)).toEqual(['movie:55931']);
  expect(result.current.own.map((i) => i.id)).toEqual(['movie:129']);
});

it('without a TMDB key and for one letter TMDB is not asked: own titles alone', () => {
  for (const [cfg, q] of [
    [{ tmdb: '' }, 'матрица'],
    [{}, 'м'],
  ] as const) {
    const { services, wrapper } = setup(cfg);
    const { result } = renderHook(() => useSearch(q, DEFAULT_VIEW), {
      wrapper,
    });
    expect(result.current).toMatchObject({
      current: true,
      items: [],
      found: [],
      people: [],
      error: null,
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
    items: [],
  });
});

it('a year at the end of the query goes to TMDB apart from the text and finds own titles of that year', async () => {
  const { result } = search('дюна 1984');
  await waitFor(() => expect(result.current.current).toBe(true));
  expect(result.current.found.map((i) => i.id)).toEqual(['movie:841']);
  // An own title of the year; the sequels of 2003 by their year.
  const own = search('матрица 1999');
  await waitFor(() => expect(own.result.current.current).toBe(true));
  expect(own.result.current.own.map((i) => i.id)).toEqual(['movie:603']);
  expect(own.result.current.found).toEqual([]);
  const sequels = search('матрица 2003');
  await waitFor(() => expect(sequels.result.current.current).toBe(true));
  expect(sequels.result.current.own).toEqual([]);
  expect(sequels.result.current.found.map((i) => i.id)).toEqual([
    'movie:604',
    'movie:55931',
  ]);
});

it('a year that finds nothing was a part of the title: the whole query is asked', async () => {
  const { result } = search('чудо-женщина 1984');
  await waitFor(() => expect(result.current.current).toBe(true));
  expect(result.current.found.map((i) => i.id)).toEqual(['movie:464052']);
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

it('a title saved from the results stays among them when the next page comes', async () => {
  const { services, wrapper } = setup();
  const { result } = renderHook(() => useSearch('дюн', DEFAULT_VIEW), {
    wrapper,
  });
  await waitFor(() => expect(result.current.current).toBe(true));
  const dune = result.current.found[0]!;
  act(() =>
    services.catalog.change(
      setStatus(dune, 'later', dune.kind, '2026-12-22T10:00:00.000Z'),
      'Напотом: Дюна',
    ),
  );
  act(() => result.current.more!());
  await waitFor(() => expect(result.current.found).toHaveLength(7));
  expect(result.current.found[0]!.id).toBe(dune.id);
});
