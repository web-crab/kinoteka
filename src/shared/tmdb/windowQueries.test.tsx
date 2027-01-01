import { QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { ServicesProvider } from '../../app/context';
import { createServices } from '../../app/services';
import { createFakeBackend } from '../../backend/fake';
import type { Cfg } from '../domain/types';
import { MemoryStorage } from '../storage/memory';
import type { Dates } from '../follow/news';
import type { TmdbSeason } from './types';
import { createTestServices, TEST_CFG } from '../../test/renderApp';
import {
  titleOptions,
  usePersonWindow,
  useSeasonWindow,
  useTitleWindow,
} from './windowQueries';

const DAY = 24 * 60 * 60 * 1000;

function setup(cfg: Partial<Cfg> = {}) {
  const storage = new MemoryStorage();
  storage.setItem(
    'kt-dev.cfg',
    JSON.stringify({
      tmdb: 'fake-tmdb-key',
      gh: '',
      repo: 'fake/kinoteka-data',
      ...cfg,
    }),
  );
  const services = createServices(
    createFakeBackend({ storage, images: 'local' }),
    { storage, persist: false },
  );
  const wrapper = ({ children }: { children: ReactNode }) => (
    <ServicesProvider services={services}>
      <QueryClientProvider client={services.queryClient}>
        {children}
      </QueryClientProvider>
    </ServicesProvider>
  );
  return { services, wrapper };
}

describe('TMDB queries', () => {
  it('title details are cached under a new key', async () => {
    const { services, wrapper } = setup();
    const { result } = renderHook(() => useTitleWindow('movie', 603), {
      wrapper,
    });
    await waitFor(() => expect(result.current.data?.age).toBe('18+'));
    const cache = services.queryClient.getQueryCache();
    expect(
      cache.find({ queryKey: ['tmdb', 'title', 'movie', 603] }),
    ).toBeTruthy();
    expect(
      cache.find({ queryKey: ['tmdb', 'details', 'movie', 603] }),
    ).toBeUndefined();
  });

  it('a window comes with the films of its collection, by date: one query', async () => {
    const { services, wrapper } = setup();
    const { result } = renderHook(() => useTitleWindow('movie', 603), {
      wrapper,
    });
    await waitFor(() =>
      expect(result.current.data?.parts.map((p) => p.item.tmdb)).toEqual([
        603, 604, 605, 624860,
      ]),
    );
    const keys = services.queryClient
      .getQueryCache()
      .getAll()
      .map((q) => q.queryKey)
      .filter(([source]) => source === 'tmdb');
    expect(keys).toEqual([['tmdb', 'title', 'movie', 603]]);
  });

  it('a title without a collection asks for none; a collection that fails leaves the window whole', async () => {
    const { services, wrapper } = setup();
    const tmdb = services.backend.tmdb(services.config.get())!;
    const collection = vi.spyOn(tmdb, 'collection');
    const series = renderHook(() => useTitleWindow('tv', 1399), { wrapper });
    await waitFor(() => expect(series.result.current.data?.parts).toEqual([]));
    expect(collection).not.toHaveBeenCalled();
    collection.mockRejectedValue(new Error('TMDB: ошибка 500'));
    const film = renderHook(() => useTitleWindow('movie', 603), { wrapper });
    await waitFor(() => expect(film.result.current.data?.parts).toEqual([]));
    expect(film.result.current.data?.collection?.id).toBe(2344);
  });

  it('a collection that failed is asked again on the next open', async () => {
    const { services, wrapper } = setup();
    const tmdb = services.backend.tmdb(services.config.get())!;
    const collection = vi
      .spyOn(tmdb, 'collection')
      .mockRejectedValueOnce(new Error('Нет связи с TMDB'));
    const first = renderHook(() => useTitleWindow('movie', 603), { wrapper });
    await waitFor(() => expect(first.result.current.isSuccess).toBe(true));
    expect(first.result.current.data?.parts).toEqual([]);
    first.unmount();
    const again = renderHook(() => useTitleWindow('movie', 603), { wrapper });
    await waitFor(() =>
      expect(again.result.current.data?.parts.map((p) => p.item.tmdb)).toEqual([
        603, 604, 605, 624860,
      ]),
    );
    expect(collection).toHaveBeenCalledTimes(2);
  });

  it('a series that still airs comes with the dated episodes of its season, and is asked again in a day', async () => {
    const { services, wrapper } = setup();
    const season = vi.spyOn(
      services.backend.tmdb(services.config.get())!,
      'season',
    );
    const { result } = renderHook(() => useTitleWindow('tv', 100088), {
      wrapper,
    });
    await waitFor(() => expect(result.current.data?.episodes).toHaveLength(7));
    expect(season).toHaveBeenCalledWith(100088, 3);
    expect(result.current.data?.episodes[6]).toMatchObject({
      season: 3,
      episode: 7,
      finale: true,
    });
    const query = services.queryClient
      .getQueryCache()
      .find({ queryKey: ['tmdb', 'title', 'tv', 100088] })!;
    expect(query.isStaleByTime(DAY - 1000)).toBe(false);
    const { staleTime } = titleOptions(null, 'tv', 100088);
    expect(typeof staleTime === 'function' && staleTime(query as never)).toBe(
      DAY,
    );
  });

  it('a series between seasons is asked again in a day, a finished one and an old film in a week', () => {
    const staleTime = (media: 'movie' | 'tv', dates: Dates) => {
      const stale = titleOptions(null, media, 1).staleTime;
      const query = { state: { data: { season: null, dates } } };
      return typeof stale === 'function' && stale(query as never);
    };
    expect(staleTime('tv', { status: 'Returning Series' })).toBe(DAY);
    expect(staleTime('tv', { status: 'Ended' })).toBe(7 * DAY);
    expect(staleTime('movie', { cinema: '2099-01-01' })).toBe(DAY);
    expect(staleTime('movie', { cinema: '1999-03-31' })).toBe(7 * DAY);
  });

  it('a season that fails leaves the last and the next episode of the details', async () => {
    const { services, wrapper } = setup();
    vi.spyOn(
      services.backend.tmdb(services.config.get())!,
      'season',
    ).mockRejectedValue(new Error('down'));
    const { result } = renderHook(() => useTitleWindow('tv', 100088), {
      wrapper,
    });
    await waitFor(() => expect(result.current.data).toBeTruthy());
    expect(result.current.data?.episodes.map((e) => e.episode)).toEqual([4, 5]);
  });

  it('an ended series asks for its last season: its writers; a film for none', async () => {
    const { services, wrapper } = setup();
    const season = vi.spyOn(
      services.backend.tmdb(services.config.get())!,
      'season',
    );
    const film = renderHook(() => useTitleWindow('movie', 603), { wrapper });
    await waitFor(() => expect(film.result.current.data).toBeTruthy());
    expect(season).not.toHaveBeenCalled();
    const { result } = renderHook(() => useTitleWindow('tv', 1399), {
      wrapper,
    });
    await waitFor(() => expect(result.current.data).toBeTruthy());
    expect(season.mock.calls).toEqual([[1399, 8]]);
    expect(result.current.data?.crew.map((p) => [p.name, p.sub])).toEqual([
      ['Дэвид Бениофф', 'Сценарист'],
      ['Д. Б. Уайсс', 'Сценарист'],
      ['Джордж Р. Р. Мартин', 'Автор книги'],
    ]);
    expect(result.current.data?.season).toBeNull();
    expect(result.current.data?.episodes).toEqual([]);
  });

  it('before a new season the writers are of the last aired one, the episodes of the new', async () => {
    const { services, wrapper } = setup();
    const tmdb = services.backend.tmdb(services.config.get())!;
    const raw = await tmdb.details('tv', 1399);
    vi.spyOn(tmdb, 'details').mockResolvedValue({
      ...raw,
      next_episode_to_air: {
        air_date: '2030-01-01',
        season_number: 9,
        episode_number: 1,
      },
    });
    const last = await tmdb.season(1399, 8);
    let answer: (season: TmdbSeason) => void = () => {};
    // Последний не отвечает, пока не спросят и новый: ждать друг друга им незачем.
    const season = vi.spyOn(tmdb, 'season').mockImplementation(async (_, n) => {
      if (n === 8) return new Promise((done) => (answer = done));
      answer(last);
      return {
        episodes: [
          { air_date: '2030-01-01', season_number: 9, episode_number: 1 },
          { air_date: '2030-01-08', season_number: 9, episode_number: 2 },
        ],
      };
    });
    const { result } = renderHook(() => useTitleWindow('tv', 1399), {
      wrapper,
    });
    await waitFor(() => expect(result.current.data?.episodes).toHaveLength(2));
    expect(season).toHaveBeenCalledTimes(2);
    expect(result.current.data?.crew[0]?.sub).toBe('Сценарист');
  });

  it('a season that failed leaves the creators, and is asked again on the next open', async () => {
    const { services, wrapper } = setup();
    const tmdb = services.backend.tmdb(services.config.get())!;
    vi.spyOn(tmdb, 'season').mockRejectedValueOnce(new Error('down'));
    const first = renderHook(() => useTitleWindow('tv', 1399), { wrapper });
    await waitFor(() =>
      expect(first.result.current.data?.crew.map((p) => p.sub)).toEqual([
        'Создатель',
        'Создатель',
      ]),
    );
    first.unmount();
    const again = renderHook(() => useTitleWindow('tv', 1399), { wrapper });
    await waitFor(() =>
      expect(again.result.current.data?.crew).toHaveLength(3),
    );
  });

  it('of a cut season only the first part is asked about, and its people stay with the series', async () => {
    const { services, wrapper } = setup();
    const tmdb = services.backend.tmdb(services.config.get())!;
    const asked = vi.spyOn(tmdb, 'season');
    const { result, rerender } = renderHook(
      ({ n }) => useSeasonWindow(1399, n, true),
      { wrapper, initialProps: { n: 2 } },
    );
    expect(result.current.data).toBeNull();
    expect(asked).not.toHaveBeenCalled();
    rerender({ n: 1 });
    await waitFor(() => expect(result.current.data?.n).toBe(1));
    expect(result.current.data).toMatchObject({ cast: [], writers: [] });
  });

  it('a person window is kept mapped', async () => {
    const { services, wrapper } = setup();
    const person = renderHook(() => usePersonWindow(6384), { wrapper });
    await waitFor(() =>
      expect(person.result.current.data?.name).toBe('Киану Ривз'),
    );
    const raw = services.queryClient.getQueryData(['tmdb', 'person', 6384]);
    expect(raw).toEqual(person.result.current.data);
  });

  it('an unknown title ends in an error with the TMDB text', async () => {
    const { wrapper } = setup();
    const { result } = renderHook(() => useTitleWindow('tv', 5), { wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error?.message).toBe('TMDB: ошибка 404');
  });
});

describe('the overview', () => {
  const ask = async (overview: string, english: () => Promise<string>) => {
    const { backend, services } = createTestServices();
    const tmdb = backend.tmdb(TEST_CFG)!;
    const raw = await tmdb.details('movie', 603);
    vi.spyOn(tmdb, 'details').mockResolvedValue({ ...raw, overview });
    const asked = vi
      .spyOn(tmdb, 'english')
      .mockImplementation(async () => ({ overview: await english() }));
    const window = await services.queryClient.fetchQuery(
      titleOptions(tmdb, 'movie', 603),
    );
    return { window, asked };
  };

  it('is the English one when TMDB has no Russian', async () => {
    const { window } = await ask('', async () => 'A hacker learns the truth.');
    expect(window.overview).toBe('A hacker learns the truth.');
    expect(window.incomplete).toBeUndefined();
    expect(window.parts.length).toBeGreaterThan(0);
  });

  it('in Russian asks for no other', async () => {
    const { window, asked } = await ask('Хакер узнаёт правду.', async () => '');
    expect(window.overview).toBe('Хакер узнаёт правду.');
    expect(asked).not.toHaveBeenCalled();
  });

  it('in English is asked for along with the seasons, not after them', async () => {
    const { backend, services } = createTestServices();
    const tmdb = backend.tmdb(TEST_CFG)!;
    const raw = await tmdb.details('tv', 1399);
    vi.spyOn(tmdb, 'details').mockResolvedValue({ ...raw, overview: '' });
    const english = vi.spyOn(tmdb, 'english');
    // Сезон так и не отвечает.
    const season = vi
      .spyOn(tmdb, 'season')
      .mockReturnValue(new Promise(() => {}));
    void services.queryClient.fetchQuery(titleOptions(tmdb, 'tv', 1399));
    await waitFor(() => expect(season).toHaveBeenCalled());
    expect(english).toHaveBeenCalled();
  });

  it('that did not come is asked for again on the next opening', async () => {
    const { window } = await ask('', () =>
      Promise.reject(new Error('offline')),
    );
    expect(window).toMatchObject({ overview: '', incomplete: true });
  });
});
