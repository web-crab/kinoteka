import { QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { expect, it, vi } from 'vitest';
import { ServicesProvider } from '../app/context';
import { createTestServices } from '../test/renderApp';
import { useCards, useEmmy, useTitleCard } from './cards';
import type { Cfg, Item } from './domain/types';

function setup(cfg: Partial<Cfg> = {}) {
  // The fixture catalog: Матрица and Аркейн «Топчик», Унесённые призраками «Напотом».
  const { backend, services } = createTestServices({ cfg });
  const omdb = backend.omdb({ tmdb: '', gh: '', repo: '', omdb: 'k' })!;
  const asked = vi.spyOn(omdb, 'title');
  // The cards ask TMDB nothing: any of its requests.
  const tmdb = backend.tmdb({ tmdb: 'k', gh: '', repo: '' })!;
  const tmdbAsked = vi.fn();
  for (const name of Object.keys(tmdb) as (keyof typeof tmdb)[]) {
    vi.spyOn(tmdb, name).mockImplementation(async () => {
      tmdbAsked(name);
      throw new Error('TMDB asked');
    });
  }
  const wrapper = ({ children }: { children: ReactNode }) => (
    <ServicesProvider services={services}>
      <QueryClientProvider client={services.queryClient}>
        {children}
      </QueryClientProvider>
    </ServicesProvider>
  );
  return { wrapper, asked, tmdbAsked };
}

const record = (over: Partial<Item> & Pick<Item, 'tmdb' | 'title'>): Item => ({
  id: `${over.media ?? 'movie'}:${over.tmdb}`,
  media: 'movie',
  kind: 'film',
  orig: '',
  year: '1999',
  poster: '',
  overview: '',
  ...over,
});

const MATRIX = record({ tmdb: 603, title: 'Матрица' });
const SPIRITED = record({
  tmdb: 129,
  title: 'Унесённые призраками',
  kind: 'cartoon',
  year: '2001',
});
const ARCANE = record({
  tmdb: 94605,
  title: 'Аркейн',
  media: 'tv',
  kind: 'animseries',
  year: '2021',
});
const UNKNOWN = record({ tmdb: 55931, title: 'Немо', kind: 'cartoon' });

it('useCards: any list as cards from the memory alone, at once; TMDB and OMDb not asked', async () => {
  const { wrapper, asked, tmdbAsked } = setup({ omdb: 'fake-omdb-key' });
  const { result } = renderHook(() => useCards([MATRIX, ARCANE, UNKNOWN]), {
    wrapper,
  });
  await waitFor(() => expect(result.current.ready).toBe(true));
  const [matrix, arcane, unknown] = result.current.cards;
  expect(matrix).toEqual({
    item: MATRIX,
    title: 'Матрица',
    line: '1999, боевик, фантастика',
    rating: 8.7,
    top: 118,
    award: { name: 'oscar', won: true, count: 4, text: '4 «Оскара»' },
    more: '2 ч 16 мин',
    status: undefined,
    imdb: '',
  });
  expect(arcane).toMatchObject({
    line: '2021–2024, боевик, приключения',
    rating: 9,
    top: 3,
    award: null,
    more: '2 сезона, 18 серий',
    imdb: 'tt11126994',
  });
  expect(unknown).toMatchObject({ rating: null, line: '1999', more: '' });
  expect(asked).not.toHaveBeenCalled();
  expect(tmdbAsked).not.toHaveBeenCalled();
});

it("useCards: the catalog's lists where the list shows them; places in the top the list is", async () => {
  const { wrapper } = setup();
  const { result } = renderHook(
    () => useCards([MATRIX, SPIRITED, UNKNOWN], { status: true, top: 'all' }),
    { wrapper },
  );
  await waitFor(() => expect(result.current.ready).toBe(true));
  expect(result.current.cards.map((c) => c.status)).toEqual([
    'liked',
    'later',
    undefined,
  ]);
  // In «Всё» the fake memory takes the four in turn: the 11th cartoon is 43rd.
  expect(result.current.cards[1]!.top).toBe(43);
});

it('useCards without a memory: ready, no score at all, not even «—»', async () => {
  const { wrapper } = setup({ gh: '', omdb: '' });
  const { result } = renderHook(() => useCards([MATRIX]), { wrapper });
  await waitFor(() => expect(result.current.ready).toBe(true));
  expect(result.current.cards[0]).toMatchObject({
    rating: undefined,
    award: null,
    top: null,
    line: '1999',
    more: '',
  });
});

it("useEmmy: a series' Emmys from OMDb by the memory's IMDb id, once it is in sight", async () => {
  const { wrapper, asked, tmdbAsked } = setup({ omdb: 'fake-omdb-key' });
  const { result, rerender } = renderHook(
    ({ seen }) => useEmmy(useCards([ARCANE]).cards[0]!, seen),
    { wrapper, initialProps: { seen: false } },
  );
  await waitFor(() => expect(result.current.rating).toBe(9));
  await new Promise((r) => setTimeout(r, 20));
  expect(result.current.award).toBeNull();
  expect(asked).not.toHaveBeenCalled();
  rerender({ seen: true });
  await waitFor(() =>
    expect(result.current.award).toMatchObject({
      name: 'emmy',
      count: 8,
      text: '8 «Эмми»',
    }),
  );
  expect(asked).toHaveBeenCalledWith('tt11126994');
  expect(tmdbAsked).not.toHaveBeenCalled();
});

it('useEmmy asks nothing for a film', async () => {
  const { wrapper, asked } = setup({ omdb: 'fake-omdb-key' });
  const { result } = renderHook(
    () => useEmmy(useCards([MATRIX]).cards[0]!, true),
    { wrapper },
  );
  await waitFor(() => expect(result.current.rating).toBe(8.7));
  await new Promise((r) => setTimeout(r, 20));
  expect(asked).not.toHaveBeenCalled();
  expect(result.current.award).toMatchObject({ name: 'oscar' });
});

it("useTitleCard: the window's card, its Emmys asked at once; none without a record yet", async () => {
  const { wrapper, asked } = setup({ omdb: 'fake-omdb-key' });
  const none = renderHook(() => useTitleCard(undefined), { wrapper });
  expect(none.result.current).toBeNull();
  const { result } = renderHook(() => useTitleCard(ARCANE), { wrapper });
  await waitFor(() =>
    expect(result.current?.award).toMatchObject({ name: 'emmy', count: 8 }),
  );
  expect(result.current).toMatchObject({ rating: 9, top: 3 });
  expect(asked).toHaveBeenCalledWith('tt11126994');
});
