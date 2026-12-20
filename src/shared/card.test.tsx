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
  const tmdb = backend.tmdb({ tmdb: 'k', gh: '', repo: '' })!;
  const briefs = vi.spyOn(tmdb, 'brief');
  const wrapper = ({ children }: { children: ReactNode }) => (
    <ServicesProvider services={services}>
      <QueryClientProvider client={services.queryClient}>
        {children}
      </QueryClientProvider>
    </ServicesProvider>
  );
  return { wrapper, asked, briefs };
}

const MATRIX = { media: 'movie', tmdb: 603, kind: 'film' } as const;

it("useCard gives IMDb's score and the Oscar from the memory, without OMDb", async () => {
  const { wrapper, asked } = setup({ omdb: 'fake-omdb-key' });
  const { result } = renderHook(() => useCard(MATRIX, true), { wrapper });
  await waitFor(() => expect(result.current.rating).toBe(8.7));
  expect(result.current.award).toEqual({
    name: 'oscar',
    won: true,
    count: 4,
  });
  expect(result.current.country).toBe('US');
  expect(result.current.top).toBe(118);
  expect(asked).not.toHaveBeenCalled();
});

it('a title the memory does not hold: no score («—»), and OMDb is not asked for one', async () => {
  const { wrapper, asked } = setup({ omdb: 'fake-omdb-key' });
  const { result } = renderHook(
    () => useCard({ media: 'movie', tmdb: 55931, kind: 'cartoon' }, true),
    { wrapper },
  );
  await waitFor(() => expect(result.current.country).toBe('JP'));
  expect(result.current.rating).toBeNull();
  expect(asked).not.toHaveBeenCalled();
});

it('a series: the score from the memory at once, the Emmy from OMDb', async () => {
  const { wrapper, asked } = setup({ omdb: 'fake-omdb-key' });
  const { result } = renderHook(
    () => useCard({ media: 'tv', tmdb: 94605, kind: 'animseries' }, true),
    { wrapper },
  );
  await waitFor(() => expect(result.current.rating).toBe(9));
  await waitFor(() =>
    expect(result.current.award).toMatchObject({ name: 'emmy', count: 8 }),
  );
  expect(asked).toHaveBeenCalledWith('tt11126994');
});

it("no memory: no score at all, not even «—», never TMDB's", async () => {
  const { wrapper } = setup({ gh: '', omdb: '' });
  const { result } = renderHook(() => useCard(MATRIX, true), { wrapper });
  await waitFor(() => expect(result.current.country).toBe('US'));
  expect(result.current.rating).toBeUndefined();
  expect(result.current.award).toBeNull();
  expect(result.current.top).toBeNull();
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

it("out of sight: the memory's score and place at once, TMDB not asked", async () => {
  const { wrapper, briefs } = setup();
  const { result } = renderHook(() => useCard(MATRIX, false), { wrapper });
  await waitFor(() => expect(result.current.rating).toBe(8.7));
  expect(result.current.top).toBe(118);
  await new Promise((r) => setTimeout(r, 20));
  expect(result.current.country).toBe('');
  expect(briefs).not.toHaveBeenCalled();
});

it("useImdbScores: any title's score by its TMDB id, at once, asking nobody", async () => {
  const { wrapper, asked, briefs } = setup({ omdb: 'fake-omdb-key' });
  const { result } = renderHook(() => useImdbScores(), { wrapper });
  await waitFor(() => expect(result.current.ready).toBe(true));
  expect(result.current.rating(MATRIX)).toBe(8.7);
  expect(result.current.rating({ media: 'tv', tmdb: 94605 })).toBe(9);
  expect(result.current.rating({ media: 'movie', tmdb: 55931 })).toBeNull();
  expect(briefs).not.toHaveBeenCalled();
  expect(asked).not.toHaveBeenCalled();
});

it('useImdbScores without a memory: ready, nothing known', async () => {
  const { wrapper } = setup({ gh: '' });
  const { result } = renderHook(() => useImdbScores(), { wrapper });
  await waitFor(() => expect(result.current.ready).toBe(true));
  expect(result.current.rating(MATRIX)).toBeNull();
});
