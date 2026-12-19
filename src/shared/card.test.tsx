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

const MATRIX = { media: 'movie', tmdb: 603 } as const;

it("useCard gives IMDb's score and the Oscar with an OMDb key", async () => {
  const wrapper = setup({ omdb: 'fake-omdb-key' });
  const { result } = renderHook(() => useCard(MATRIX, true), { wrapper });
  await waitFor(() => expect(result.current.rating).toBe(8.7));
  expect(result.current.imdb).toBe(true);
  expect(result.current.award).toMatchObject({ name: 'oscar', won: true });
  expect(result.current.country).toBe('US');
  await waitFor(() => expect(result.current.top).toBe(118));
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
