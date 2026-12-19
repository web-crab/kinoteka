import { QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { expect, it } from 'vitest';
import { ServicesProvider } from '../app/context';
import { createServices } from '../app/services';
import { createFakeBackend } from '../backend/fake';
import { useCard } from './card';
import type { Cfg } from './domain/types';
import { MemoryStorage } from './storage/memory';

function setup(cfg: Partial<Cfg> = {}) {
  const storage = new MemoryStorage();
  storage.setItem(
    'kt-dev.cfg',
    JSON.stringify({ tmdb: 'fake-tmdb-key', gh: '', repo: 'x/y', ...cfg }),
  );
  const services = createServices(
    createFakeBackend({ storage, images: 'local' }),
    { storage, persist: false },
  );
  return ({ children }: { children: ReactNode }) => (
    <ServicesProvider services={services}>
      <QueryClientProvider client={services.queryClient}>
        {children}
      </QueryClientProvider>
    </ServicesProvider>
  );
}

const MATRIX = { media: 'movie', tmdb: 603, kind: 'film' } as const;

it("useCard gives IMDb's score and the Oscar with an OMDb key", async () => {
  const wrapper = setup({ omdb: 'fake-omdb-key' });
  const { result } = renderHook(() => useCard(MATRIX, true), { wrapper });
  await waitFor(() => expect(result.current.rating).toBe(8.7));
  expect(result.current.imdb).toBe(true);
  expect(result.current.award).toMatchObject({ name: 'oscar', won: true });
  expect(result.current.country).toBe('US');
  await waitFor(() => expect(result.current.top).toBe(118));
});

it('useCard finds a title in the top of its type; without the type, in none', async () => {
  const wrapper = setup();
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
  await new Promise((r) => setTimeout(r, 50));
  expect(asFilm.result.current.top).toBeNull();
  const unknown = renderHook(
    () => useCard({ media: 'tv', tmdb: 94605 }, true),
    { wrapper },
  );
  await waitFor(() => expect(unknown.result.current.rating).not.toBeNull());
  expect(unknown.result.current.top).toBeNull();
});

it("useCard gives TMDB's score without an OMDb key", async () => {
  const wrapper = setup();
  const { result } = renderHook(() => useCard(MATRIX, true), { wrapper });
  await waitFor(() => expect(result.current.rating).toBe(8.2));
  expect(result.current.imdb).toBe(false);
  expect(result.current.award).toBeNull();
});

it('useCard asks nothing until the card is in sight', async () => {
  const wrapper = setup();
  const { result } = renderHook(() => useCard(MATRIX, false), { wrapper });
  await new Promise((r) => setTimeout(r, 20));
  expect(result.current.rating).toBeNull();
  expect(result.current.top).toBeNull();
});
