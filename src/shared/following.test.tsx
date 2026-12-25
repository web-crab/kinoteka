import { QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import fixture from '../backend/fixtures/catalog.json';
import { ServicesProvider } from '../app/context';
import { createTestServices } from '../test/renderApp';
import { fix, setFollow } from './domain/catalog';
import type { Item } from './domain/types';
import type { News } from './follow/news';
import { useFollowing } from './following';
import { refreshFollow } from './follow/queries';

/** Аркейн (сериал «Топчика») с новым и ожидаемый фильм без даты. */
const TITLES: Record<string, News> = {
  'tv:94605': { now: { kind: 'season', season: 3, day: '2026-12-20' } },
  'movie:157336': { later: { kind: 'film' }, unreleased: true },
};

/** Сериал фикстур с идущим сезоном. */
const RUNNING: Item = {
  id: 'tv:100088',
  tmdb: 100088,
  media: 'tv',
  kind: 'series',
  title: 'Одни из нас',
  orig: 'The Last of Us',
  year: '2023',
  poster: '',
};

/** `titles` null: файла в репозитории нет. */
function setup(titles: Record<string, News> | null = TITLES) {
  const { backend, services } = createTestServices();
  const github = backend.github(services.config.get())!;
  const asked = vi.spyOn(github, 'follow').mockImplementation(async () =>
    titles
      ? {
          sha: 's',
          text: JSON.stringify({ v: 1, date: '2026-12-25', titles }),
        }
      : null,
  );
  const wrapper = ({ children }: { children: ReactNode }) => (
    <ServicesProvider services={services}>
      <QueryClientProvider client={services.queryClient}>
        {children}
      </QueryClientProvider>
    </ServicesProvider>
  );
  const { result } = renderHook(() => useFollowing(), { wrapper });
  const item = (id: string) =>
    services.catalog.get().catalog.items.find((i) => i.id === id)!;
  return { result, services, asked, item };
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
    expect(result.current.newsOf('tv:94605')).toEqual(TITLES['tv:94605']);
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
    // Запись, которую держали до правки, отвечает так же, как нынешняя из каталога.
    expect(result.current.followed(arcane)).toBe(false);
    expect(asked).toHaveBeenCalledTimes(1);
  });

  it('«follow» turned on, the save through and the file asked again: the title is in the list', async () => {
    const catalog = fix(structuredClone(fixture));
    catalog.items.push({ ...RUNNING, status: 'later' });
    const { services } = createTestServices({ catalog });
    const wrapper = ({ children }: { children: ReactNode }) => (
      <ServicesProvider services={services}>
        <QueryClientProvider client={services.queryClient}>
          {children}
        </QueryClientProvider>
      </ServicesProvider>
    );
    const { result } = renderHook(() => useFollowing(), { wrapper });
    await waitFor(() => expect(result.current.settled).toBe(true));
    expect(ids(result.current.list)).not.toContain(RUNNING.id);
    act(() =>
      services.catalog.change(
        setFollow(RUNNING, true, RUNNING.kind, '2026-12-25T10:00:00.000Z'),
        'follow',
      ),
    );
    await act(async () => {
      await services.catalog.idle();
      await refreshFollow(services.queryClient, services.followDisk);
    });
    await waitFor(() => expect(ids(result.current.list)).toContain(RUNNING.id));
  });

  it('once awaited, out now: followed while it has news, not hidden as unreleased', async () => {
    const { result, item } = setup({
      'movie:157336': {
        now: { kind: 'digital', day: '2026-12-20' },
        waited: true,
      },
    });
    await waitFor(() => expect(result.current.list).toHaveLength(1));
    expect(result.current.followed(item('movie:157336'))).toBe(true);
    expect(result.current.unreleased.size).toBe(0);
  });

  it('a running series with no news: not in the list, its status readable', async () => {
    const { result } = setup({ 'tv:94605': { status: 'Returning Series' } });
    await waitFor(() => expect(result.current.settled).toBe(true));
    expect(result.current.list).toEqual([]);
    expect(result.current.newsOf('tv:94605')).toEqual({
      status: 'Returning Series',
    });
  });

  it('no file: nothing, settled; the rule alone still answers', async () => {
    const { result, item } = setup(null);
    await waitFor(() => expect(result.current.settled).toBe(true));
    expect(result.current).toMatchObject({ list: [], fresh: 0 });
    expect(result.current.unreleased.size).toBe(0);
    expect(result.current.followed(item('tv:94605'))).toBe(true);
  });

  it('a title not in the catalog is not followed, whatever the file still says', async () => {
    const { result, item } = setup({
      'movie:1': { later: { kind: 'film' }, unreleased: true },
    });
    await waitFor(() => expect(result.current.settled).toBe(true));
    const outside = { ...item('tv:94605'), id: 'movie:1', tmdb: 1 };
    expect(result.current.followed(outside)).toBe(false);
    expect(result.current.list).toEqual([]);
    expect(result.current.unreleased.size).toBe(0);
  });
});
