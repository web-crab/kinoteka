import { QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { expect, it, vi } from 'vitest';
import { ServicesProvider } from '../app/context';
import { createServices } from '../app/services';
import { createFakeBackend } from '../backend/fake';
import { useCard, useImdbScores } from './card';
import type { Cfg } from './domain/types';
import { MemoryStorage } from './storage/memory';

function setup(cfg: Partial<Cfg> = {}) {
  const storage = new MemoryStorage();
  storage.setItem(
    'kt-dev.cfg',
    JSON.stringify({
      tmdb: 'fake-tmdb-key',
      gh: 'fake-gh-token',
      repo: 'x/y',
      ...cfg,
    }),
  );
  const backend = createFakeBackend({ storage, images: 'local' });
  const services = createServices(backend, { storage, persist: false });
  const omdb = backend.omdb({ tmdb: '', gh: '', repo: '', omdb: 'k' })!;
  const asked = vi.spyOn(omdb, 'title');
  // The card asks TMDB nothing: any of its requests.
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

const MATRIX = { media: 'movie', tmdb: 603, kind: 'film' } as const;

it("a film from the memory alone: IMDb's score, the Oscar, genres, minutes; TMDB and OMDb not asked", async () => {
  const { wrapper, asked, tmdbAsked } = setup({ omdb: 'fake-omdb-key' });
  const { result } = renderHook(() => useCard(MATRIX, true), { wrapper });
  await waitFor(() => expect(result.current.rating).toBe(8.7));
  expect(result.current).toEqual({
    rating: 8.7,
    ended: undefined,
    award: { name: 'oscar', won: true, count: 4 },
    top: 118,
    genres: ['боевик', 'фантастика'],
    runtime: 136,
    seasons: 0,
    episodes: 0,
  });
  expect(asked).not.toHaveBeenCalled();
  expect(tmdbAsked).not.toHaveBeenCalled();
});

it('a title the memory does not hold: no score («—»), nothing more, nobody asked', async () => {
  const { wrapper, asked, tmdbAsked } = setup({ omdb: 'fake-omdb-key' });
  const { result } = renderHook(
    () => useCard({ media: 'movie', tmdb: 55931, kind: 'cartoon' }, true),
    { wrapper },
  );
  await waitFor(() => expect(result.current.rating).toBeNull());
  expect(result.current.genres).toEqual([]);
  expect(result.current.runtime).toBe(0);
  expect(asked).not.toHaveBeenCalled();
  expect(tmdbAsked).not.toHaveBeenCalled();
});

it("a series: years and seasons from the memory, the Emmy from OMDb by the memory's IMDb id", async () => {
  const { wrapper, asked, tmdbAsked } = setup({ omdb: 'fake-omdb-key' });
  const { result } = renderHook(
    () => useCard({ media: 'tv', tmdb: 94605, kind: 'animseries' }, true),
    { wrapper },
  );
  await waitFor(() => expect(result.current.rating).toBe(9));
  expect(result.current).toMatchObject({
    ended: '2024',
    seasons: 2,
    episodes: 18,
    genres: ['боевик', 'приключения'],
  });
  await waitFor(() =>
    expect(result.current.award).toMatchObject({ name: 'emmy', count: 8 }),
  );
  expect(asked).toHaveBeenCalledWith('tt11126994');
  expect(tmdbAsked).not.toHaveBeenCalled();
});

it("no memory: no score at all, not even «—»; nothing more, never TMDB's", async () => {
  const { wrapper } = setup({ gh: '', omdb: '' });
  const { result } = renderHook(() => useCard(MATRIX, true), { wrapper });
  await new Promise((r) => setTimeout(r, 20));
  expect(result.current).toMatchObject({
    rating: undefined,
    award: null,
    top: null,
    genres: [],
    runtime: 0,
  });
});

it('useCard finds a title in the top of its type; without the type, in none', async () => {
  const { wrapper } = setup();
  const spirited = renderHook(
    () => useCard({ media: 'movie', tmdb: 129, kind: 'cartoon' }, true),
    { wrapper },
  );
  await waitFor(() => expect(spirited.result.current.top).toBe(11));
  const arcane = renderHook(
    () => useCard({ media: 'tv', tmdb: 94605, kind: 'animseries' }, true),
    { wrapper },
  );
  await waitFor(() => expect(arcane.result.current.top).toBe(3));
  // Asked as a film, a cartoon is not in the top of films.
  const asFilm = renderHook(
    () => useCard({ media: 'movie', tmdb: 129, kind: 'film' }, true),
    { wrapper },
  );
  await waitFor(() => expect(asFilm.result.current.rating).not.toBeNull());
  expect(asFilm.result.current.top).toBeNull();
  const unknown = renderHook(
    () => useCard({ media: 'tv', tmdb: 94605 }, true),
    { wrapper },
  );
  await waitFor(() => expect(unknown.result.current.rating).not.toBeNull());
  expect(unknown.result.current.top).toBeNull();
});

it("out of sight: all the memory's at once; a series' Emmy waits till it is in sight", async () => {
  const { wrapper, asked } = setup({ omdb: 'fake-omdb-key' });
  const { result, rerender } = renderHook(
    ({ seen }) => useCard({ media: 'tv', tmdb: 94605 }, seen),
    { wrapper, initialProps: { seen: false } },
  );
  await waitFor(() => expect(result.current.rating).toBe(9));
  expect(result.current.seasons).toBe(2);
  await new Promise((r) => setTimeout(r, 20));
  expect(asked).not.toHaveBeenCalled();
  rerender({ seen: true });
  await waitFor(() =>
    expect(result.current.award).toMatchObject({ name: 'emmy' }),
  );
});

it("useImdbScores: any title's score by its TMDB id, at once, asking nobody", async () => {
  const { wrapper, asked, tmdbAsked } = setup({ omdb: 'fake-omdb-key' });
  const { result } = renderHook(() => useImdbScores(), { wrapper });
  await waitFor(() => expect(result.current.ready).toBe(true));
  expect(result.current.rating(MATRIX)).toBe(8.7);
  expect(result.current.rating({ media: 'tv', tmdb: 94605 })).toBe(9);
  expect(result.current.rating({ media: 'movie', tmdb: 55931 })).toBeNull();
  expect(tmdbAsked).not.toHaveBeenCalled();
  expect(asked).not.toHaveBeenCalled();
});

it('useImdbScores without a memory: ready, nothing known', async () => {
  const { wrapper } = setup({ gh: '' });
  const { result } = renderHook(() => useImdbScores(), { wrapper });
  await waitFor(() => expect(result.current.ready).toBe(true));
  expect(result.current.rating(MATRIX)).toBeNull();
});
