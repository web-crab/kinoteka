import { focusManager, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { ServicesProvider } from '../app/context';
import { createTestServices } from '../test/renderApp';
import { markSeen, setFollow } from './domain/catalog';
import type { News } from './follow/news';
import { useFollowTrouble } from './follow/queries';
import { useFollowing } from './following';

/** Аркейн (сериал «Топчика») с новым и ожидаемый фильм без даты. */
const TITLES: Record<string, News> = {
  'tv:94605': { now: { kind: 'season', season: 3, day: '2026-12-20' } },
  'movie:157336': { later: { kind: 'film' }, unreleased: true },
};

function setup(titles: Record<string, News> = TITLES) {
  const { backend, services } = createTestServices();
  const github = backend.github(services.config.get())!;
  const asked = vi.spyOn(github, 'follow').mockImplementation(async () => ({
    sha: 's',
    text: JSON.stringify({ v: 1, titles }),
  }));
  const wrapper = ({ children }: { children: ReactNode }) => (
    <ServicesProvider services={services}>
      <QueryClientProvider client={services.queryClient}>
        {children}
      </QueryClientProvider>
    </ServicesProvider>
  );
  const { result } = renderHook(() => useFollowing(), { wrapper });
  const trouble = () =>
    renderHook(() => useFollowTrouble(), { wrapper }).result;
  const item = (id: string) =>
    services.catalog.get().catalog.items.find((i) => i.id === id)!;
  return { result, services, asked, item, trouble };
}

const ids = (list: readonly { item: { id: string } }[]) =>
  list.map((w) => w.item.id);

describe('useFollowing', () => {
  it('the list of the followed with news, the new first; the unreleased apart', async () => {
    const { result } = setup();
    await waitFor(() => expect(result.current.settled).toBe(true));
    expect(ids(result.current.list)).toEqual(['tv:94605', 'movie:157336']);
    expect(result.current.fresh).toBe(1);
    expect([...result.current.unreleased]).toEqual(['movie:157336']);
  });

  it('«follow» off on an unreleased title: no list, no badge, still known as unreleased', async () => {
    const { result, services, item } = setup({
      'movie:157336': {
        unreleased: true,
        now: { kind: 'trailer', day: '2099-01-01' },
      },
    });
    await waitFor(() => expect(result.current.settled).toBe(true));
    const film = item('movie:157336');
    act(() =>
      services.catalog.change(
        setFollow(film, false, film.kind, '2026-12-25T10:00:00.000Z'),
        'follow',
      ),
    );
    expect(result.current.list).toEqual([]);
    expect(result.current.fresh).toBe(0);
    expect([...result.current.unreleased]).toEqual(['movie:157336']);
  });

  it('«follow» turned off: gone at once, the file not asked again', async () => {
    const { result, services, asked, item } = setup();
    await waitFor(() => expect(result.current.list).toHaveLength(2));
    const arcane = item('tv:94605');
    act(() =>
      services.catalog.change(
        setFollow(arcane, false, arcane.kind, '2026-12-25T10:00:00.000Z'),
        'follow',
      ),
    );
    expect(ids(result.current.list)).toEqual(['movie:157336']);
    expect(result.current.fresh).toBe(0);
    expect(asked).toHaveBeenCalledTimes(1);
  });

  it('once awaited, out now: followed while it has news, not hidden as unreleased', async () => {
    const { result } = setup({
      'movie:157336': {
        now: { kind: 'digital', day: '2026-12-20' },
        waited: true,
      },
    });
    await waitFor(() => expect(result.current.list).toHaveLength(1));
    expect(result.current.unreleased.size).toBe(0);
  });

  it('a running series with no news: not in the list', async () => {
    const { result } = setup({ 'tv:94605': { status: 'Returning Series' } });
    await waitFor(() => expect(result.current.settled).toBe(true));
    expect(result.current.list).toEqual([]);
  });

  it('GitHub did not answer: that is trouble, not an empty list; asked again, the file comes', async () => {
    const { result, asked, trouble } = setup();
    asked.mockRejectedValueOnce(new Error('нет сети'));
    asked.mockRejectedValueOnce(new Error('нет сети'));
    const late = trouble();
    await waitFor(() => expect(late.current?.busy).toBe(false), {
      timeout: 8000,
    });
    act(() => late.current!.retry());
    await waitFor(() => expect(result.current.list).toHaveLength(2), {
      timeout: 4000,
    });
    expect(late.current).toBeNull();
  }, 15_000);

  it('a title not in the catalog is not followed, whatever the file still says', async () => {
    const { result } = setup({
      'movie:1': { later: { kind: 'film' }, unreleased: true },
    });
    await waitFor(() => expect(result.current.settled).toBe(true));
    expect(result.current.list).toEqual([]);
    expect(result.current.unreleased.size).toBe(0);
  });

  it('a title just seen keeps its place until the file changes, only no longer new', async () => {
    const { result, services } = setup({
      'movie:157336': {
        next: { kind: 'cinema', day: '2099-01-01' },
        unreleased: true,
      },
      'tv:94605': { now: { kind: 'season', season: 3, day: '2098-12-20' } },
    });
    await waitFor(() => expect(result.current.fresh).toBe(1));
    act(() =>
      services.catalog.change(markSeen('tv:94605', '2098-12-20'), 'seen'),
    );
    expect(result.current.fresh).toBe(0);
    expect(ids(result.current.list)).toEqual(['tv:94605', 'movie:157336']);
  });

  it('back to a tab left open for hours: the file is asked again', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      const { result, asked } = setup();
      await waitFor(() => expect(result.current.settled).toBe(true));
      const back = () =>
        act(async () => {
          focusManager.setFocused(false);
          focusManager.setFocused(true);
        });
      await back();
      expect(asked).toHaveBeenCalledTimes(1);
      vi.advanceTimersByTime(7 * 60 * 60 * 1000);
      await back();
      await waitFor(() => expect(asked).toHaveBeenCalledTimes(2));
    } finally {
      focusManager.setFocused(undefined);
      vi.useRealTimers();
    }
  });
});
