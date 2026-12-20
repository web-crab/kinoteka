// @vitest-environment jsdom
import { skipToken } from '@tanstack/react-query';
import { expect, it } from 'vitest';
import type { WikidataClient } from './client';
import { awardsOptions } from './queries';

const wd: WikidataClient = {
  awards: async () => ({ results: { bindings: [] } }),
};

it('awards are keyed by the IMDb id and wait without one', () => {
  expect(awardsOptions(wd, 'tt0133093').queryKey).toEqual([
    'wikidata',
    'awards',
    'tt0133093',
  ]);
  expect(awardsOptions(wd, null).queryFn).toBe(skipToken);
  expect(awardsOptions(null, 'tt0133093').queryFn).toBe(skipToken);
});

it('the cache and fresh times fit a timer: a longer one would fire at once', () => {
  const { gcTime, staleTime } = awardsOptions(wd, 'tt0133093');
  expect(gcTime ?? 0).toBeLessThanOrEqual(2 ** 31 - 1);
  // The timer of staleness waits a millisecond longer than staleTime.
  expect((staleTime as number) + 1).toBeLessThanOrEqual(2 ** 31 - 1);
});

it('useAwards gives the parsed awards of an IMDb id, nothing without one', async () => {
  const { renderHook, waitFor } = await import('@testing-library/react');
  const { createElement } = await import('react');
  const { QueryClientProvider } = await import('@tanstack/react-query');
  const { ServicesProvider } = await import('../../app/context');
  const { createServices } = await import('../../app/services');
  const { createFakeBackend } = await import('../../backend/fake');
  const { MemoryStorage } = await import('../storage/memory');
  const { useAwards } = await import('./queries');
  const storage = new MemoryStorage();
  const services = createServices(
    createFakeBackend({ storage, images: 'local' }),
    { storage, persist: false },
  );
  const wrapper = ({ children }: { children: React.ReactNode }) =>
    createElement(ServicesProvider, {
      services,
      children: createElement(QueryClientProvider, {
        client: services.queryClient,
        children,
      }),
    });
  const film = renderHook(() => useAwards('tt0133093'), { wrapper });
  await waitFor(() =>
    expect(film.result.current.data?.length).toBeGreaterThan(0),
  );
  const none = renderHook(() => useAwards(null), { wrapper });
  expect(none.result.current.fetchStatus).toBe('idle');
});
