import { QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { expect, it, vi } from 'vitest';
import fixture from '../backend/fixtures/catalog.json';
import { ServicesProvider } from '../app/context';
import type { Services } from '../app/services';
import { createTestServices } from '../test/renderApp';
import { fix, setFollow, setStatus } from './domain/catalog';
import type { Item } from './domain/types';
import type { MemoryFile } from './memory/memory';
import { TmdbError, type TmdbClient } from './tmdb/client';
import { useSeason, useTitle } from './title';

// Что с этим делает экран — в TitlePage.test.tsx (список, 404), «Похожие» — в
// similar.test.tsx. Здесь — откуда окно берёт данные.

function setup({ matrix = true } = {}) {
  const catalog = fix(structuredClone(fixture));
  if (!matrix)
    catalog.items = catalog.items.filter((i) => i.id !== 'movie:603');
  const { services } = createTestServices({ catalog });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <ServicesProvider services={services}>
      <QueryClientProvider client={services.queryClient}>
        {children}
      </QueryClientProvider>
    </ServicesProvider>
  );
  return { services, wrapper };
}

/** TMDB молчит: о фильме говорят только каталог, память и «Ждётся». */
const neverAnswers = ({ backend, config }: Services) =>
  vi
    .spyOn(backend.tmdb(config.get()), 'details')
    .mockReturnValue(new Promise(() => {}));

const PASSED: Item = {
  id: 'movie:603',
  tmdb: 603,
  media: 'movie',
  kind: 'film',
  title: 'Матрица (с карточки)',
  orig: 'The Matrix',
  year: '1999',
  poster: '',
};

it("a saved title: the catalog's record with its list, its card, the parts with their lists", async () => {
  const { wrapper } = setup();
  const { result } = renderHook(() => useTitle('movie', 603), { wrapper });
  expect(result.current.mine?.status).toBe('liked');
  expect(result.current.base).toBe(result.current.mine);
  await waitFor(() => expect(result.current.data).toBeDefined());
  expect(result.current.card).toMatchObject({ rating: 8.7, top: 118 });
  expect(result.current.parts.map((c) => [c.item.tmdb, c.status])).toEqual([
    [603, 'liked'],
    [604, null],
    [605, null],
    [624860, null],
  ]);
  expect(result.current.trouble).toBeNull();
});

it('a part still ahead names its day instead of the year, and drops the name of the series', async () => {
  const { services, wrapper } = setup();
  const tmdb = services.backend.tmdb(services.config.get())!;
  vi.spyOn(tmdb, 'collection').mockResolvedValue({
    id: 2344,
    name: 'Матрица',
    parts: [
      { id: 603, title: 'Матрица', release_date: '1999-03-30' },
      { id: 9, title: 'Матрица: Завтра', release_date: '2999-12-17' },
    ],
  });
  const { result } = renderHook(() => useTitle('movie', 603), { wrapper });
  await waitFor(() => expect(result.current.parts).toHaveLength(2));
  expect(result.current.parts.map((c) => [c.part, c.line])).toEqual([
    ['Матрица', '1999, 2 ч 16 мин'],
    ['Завтра', '17 декабря 2999'],
  ]);
});

it("a title not saved: the card's record at once, and it stays when TMDB's answer comes", async () => {
  const { wrapper } = setup({ matrix: false });
  const { result } = renderHook(() => useTitle('movie', 603, PASSED), {
    wrapper,
  });
  expect(result.current.mine).toBeUndefined();
  expect(result.current.base).toBe(PASSED);
  expect(result.current.card?.item).toBe(PASSED);
  await waitFor(() => expect(result.current.data).toBeDefined());
  expect(result.current.base).toBe(PASSED);
  expect(result.current.card?.rating).toBe(8.7);
});

it("a top's card gives IMDb's type: once TMDB answers, the record takes TMDB's, to be saved with it", async () => {
  const { wrapper } = setup({ matrix: false });
  // У записи из топа — тип её топа, по жанрам IMDb; по жанрам TMDB «Матрица» — фильм.
  const fromTop: Item = { ...PASSED, kind: 'cartoon' };
  const { result } = renderHook(() => useTitle('movie', 603, fromTop), {
    wrapper,
  });
  expect(result.current.base).toBe(fromTop);
  await waitFor(() => expect(result.current.data).toBeDefined());
  expect(result.current.base).toEqual({ ...fromTop, kind: 'film' });
  expect(result.current.card?.item).toBe(result.current.base);
});

it("without a record from the card: nothing until TMDB's answer, then its record", async () => {
  const { wrapper } = setup({ matrix: false });
  const { result } = renderHook(() => useTitle('movie', 603), { wrapper });
  expect(result.current.base).toBeUndefined();
  expect(result.current.card).toBeNull();
  await waitFor(() => expect(result.current.base?.title).toBe('Матрица'));
});

it('an unknown title: TMDB has none such', async () => {
  const { wrapper } = setup();
  const { result } = renderHook(() => useTitle('tv', 5), { wrapper });
  await waitFor(() =>
    expect(result.current.trouble).toMatchObject({ missing: true }),
  );
});

it('asked again after a failure: the trouble stays till the answer comes', async () => {
  const { services, wrapper } = setup({ matrix: false });
  const tmdb = services.backend.tmdb(services.config.get())!;
  const answer = await tmdb.details('movie', 603);
  const details = vi
    .spyOn(tmdb, 'details')
    .mockRejectedValue(new TmdbError(500, 'TMDB: ошибка 500'));
  const { result } = renderHook(() => useTitle('movie', 603, PASSED), {
    wrapper,
  });
  expect(result.current.trouble).toBeNull();
  await waitFor(() => expect(result.current.trouble).not.toBeNull(), {
    timeout: 5000,
  });
  const { promise, resolve } = Promise.withResolvers<typeof answer>();
  const asked = details.mock.calls.length;
  details.mockReturnValue(promise);
  act(() => result.current.trouble!.retry());
  await act(() => new Promise((r) => setTimeout(r, 20)));
  expect(details).toHaveBeenCalledTimes(asked + 1);
  expect(result.current.trouble?.busy).toBe(true);
  await act(async () => resolve(answer));
  await waitFor(() => expect(result.current.data).toBeDefined());
  expect(result.current.trouble).toBeNull();
});

it('a running series: the episodes ahead today; an ended one has none', async () => {
  const { wrapper } = setup();
  const running = renderHook(() => useTitle('tv', 100088), { wrapper });
  await waitFor(() =>
    expect(running.result.current.coming.map((e) => e.episode)).toEqual([
      5, 6, 7,
    ]),
  );
  const ended = renderHook(() => useTitle('tv', 1399), { wrapper });
  await waitFor(() => expect(ended.result.current.data).toBeDefined());
  expect(ended.result.current.coming).toEqual([]);
});

it('a new season of a merged series: the file knows where it starts', async () => {
  const { wrapper, services } = setup();
  const cfg = services.config.get();
  const tmdb = services.backend.tmdb(cfg)!;
  const raw = await tmdb.details('tv', 100088);
  const one = <T extends object>(ep: T) => ({ ...ep, season_number: 1 });
  vi.spyOn(tmdb, 'details').mockResolvedValue({
    ...raw,
    seasons: [{ season_number: 1, air_date: '2023-01-15' }],
    last_episode_to_air: one(raw.last_episode_to_air!),
    next_episode_to_air: one(raw.next_episode_to_air!),
  });
  const start = [4, raw.next_episode_to_air!.air_date];
  vi.spyOn(services.backend.github(cfg)!, 'follow').mockResolvedValue({
    sha: 's',
    text: JSON.stringify({ v: 1, titles: { 'tv:100088': { start } } }),
  });
  const { result } = renderHook(() => useTitle('tv', 100088), { wrapper });
  await waitFor(() =>
    expect(result.current.news.next).toMatchObject({
      kind: 'season',
      season: 2,
    }),
  );
  expect(result.current.coming[0]).toMatchObject({ season: 2, episode: 1 });
});

// Страницу открыли с вечера: «завтра» стояло на ней и утром.
it('a page left open overnight counts the days from the new one', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  try {
    const { wrapper } = setup();
    const { result } = renderHook(() => useTitle('tv', 100088), { wrapper });
    await waitFor(() => expect(result.current.coming).toHaveLength(3));
    vi.setSystemTime(
      Date.parse(result.current.coming[0]!.date) + 36 * 60 * 60 * 1000,
    );
    act(() => void document.dispatchEvent(new Event('visibilitychange')));
    expect(result.current.coming.map((e) => e.episode)).toEqual([6, 7]);
  } finally {
    vi.useRealTimers();
  }
});

/** Сервисы, где каждый вызов `season` сосчитан. */
function seasons() {
  const made = setup();
  const { backend } = made.services;
  const asked = vi.fn<(id: number, n: number) => void>();
  const real = backend.tmdb.bind(backend);
  backend.tmdb = (cfg) => {
    const tmdb = real(cfg);
    const client: TmdbClient = {
      ...tmdb,
      season: (id, n) => {
        asked(id, n);
        return tmdb.season(id, n);
      },
    };
    return client;
  };
  return { ...made, asked };
}

it('no season chosen: nothing is asked', () => {
  const { wrapper, asked } = seasons();
  const { result } = renderHook(() => useSeason(1399, null), { wrapper });
  expect(result.current.season).toBeNull();
  expect(asked).not.toHaveBeenCalled();
});

it('a chosen season: its plot and cast once they come, asked once', async () => {
  const { wrapper, asked } = seasons();
  const { result, rerender } = renderHook(() => useSeason(1399, 1), {
    wrapper,
  });
  expect(result.current.season).toBeNull();
  await waitFor(() => expect(result.current.season?.cast).toHaveLength(19));
  rerender();
  expect(asked).toHaveBeenCalledTimes(1);
});

it('the last season comes with the series: chosen, it is there at once and asked no more', async () => {
  const { wrapper, asked } = seasons();
  const series = renderHook(() => useTitle('tv', 1399), { wrapper });
  // По ссылке на сам сезон оба спрашивают разом.
  const byLink = renderHook(() => useSeason(1399, 8), { wrapper });
  await waitFor(() => expect(series.result.current.data).toBeDefined());
  expect(byLink.result.current.season?.n).toBe(8);
  byLink.unmount();
  const { result } = renderHook(() => useSeason(1399, 8), { wrapper });
  expect(result.current.season?.writers).not.toEqual([]);
  expect(asked.mock.calls).toEqual([[1399, 8]]);
});

it("another season chosen before the first came: never the first one's cast", async () => {
  const { wrapper } = seasons();
  const { result, rerender } = renderHook(({ n }) => useSeason(1399, n), {
    wrapper,
    initialProps: { n: 1 },
  });
  rerender({ n: 2 });
  expect(result.current.season).toBeNull();
  await waitFor(() =>
    expect(result.current.season).toEqual({
      n: 2,
      overview: '',
      cast: [],
      writers: [],
      episodes: expect.any(Array),
    }),
  );
  await act(() => new Promise((r) => setTimeout(r, 20)));
  expect(result.current.season?.cast).toEqual([]);
});

it('a failed season asked again: the one before it does not come back meanwhile', async () => {
  const { services, wrapper } = setup();
  const tmdb = services.backend.tmdb(services.config.get())!;
  const { result, rerender } = renderHook(({ n }) => useSeason(1399, n), {
    wrapper,
    initialProps: { n: 1 },
  });
  await waitFor(() => expect(result.current.season?.n).toBe(1));
  const asked = vi
    .spyOn(tmdb, 'season')
    .mockRejectedValue(new TmdbError(404, 'TMDB: ошибка 404'));
  rerender({ n: 2 });
  await waitFor(() => expect(result.current.trouble).not.toBeNull());
  asked.mockReturnValue(new Promise(() => {}));
  act(() => result.current.trouble!.retry());
  await act(() => new Promise((r) => setTimeout(r, 20)));
  expect(result.current.trouble?.busy).toBe(true);
  expect(result.current.season).toBeNull();
});

it('the news counted from the answer of the window, and whether the record is followed', async () => {
  const { wrapper, services } = setup();
  const { result } = renderHook(() => useTitle('tv', 100088), { wrapper });
  expect(result.current.news).toEqual({});
  await waitFor(() => expect(result.current.news.next).toBeDefined());
  expect(result.current.news.next).toMatchObject({ kind: 'episode' });
  // Не из каталога: не следим.
  expect(result.current.followed).toBe(false);
  expect(result.current.fresh).toBe(false);
  const item = result.current.base!;
  act(() =>
    services.catalog.change(
      setFollow(item, true, item.kind, '2020-01-01T00:00:00.000Z'),
      'follow',
    ),
  );
  expect(result.current.followed).toBe(true);
  expect(result.current.fresh).toBe(true);
});

it('a running series with nothing announced can be followed; a closed one cannot', async () => {
  const { wrapper, services } = setup();
  let status = 'Returning Series';
  const real = services.backend.tmdb.bind(services.backend);
  services.backend.tmdb = (cfg) => {
    const tmdb = real(cfg);
    return {
      ...tmdb,
      details: async (media, id) => ({
        ...(await tmdb.details(media, id)),
        status,
        next_episode_to_air: null,
        last_episode_to_air: {
          air_date: '2020-01-01',
          season_number: 1,
          episode_number: 8,
        },
        seasons: [{ season_number: 1, air_date: '2019-11-01' }],
        videos: { results: [] },
      }),
    };
  };
  const running = renderHook(() => useTitle('tv', 100088), { wrapper });
  expect(running.result.current.switchable).toBe(false);
  await waitFor(() => expect(running.result.current.data).toBeDefined());
  expect(running.result.current.news).toEqual({ status });
  expect(running.result.current.followed).toBe(false);
  expect(running.result.current.switchable).toBe(true);
  running.unmount();
  status = 'Ended';
  services.queryClient.clear();
  const ended = renderHook(() => useTitle('tv', 100088), { wrapper });
  await waitFor(() => expect(ended.result.current.data).toBeDefined());
  expect(ended.result.current.switchable).toBe(false);
});

it('a finished series of «Топчик» has no switch before TMDB answers: the memory knows it ended', async () => {
  const { wrapper, services } = setup();
  const item = services.catalog
    .get()
    .catalog.items.find((i) => i.id === 'tv:1399')!;
  act(() =>
    services.catalog.change(
      setStatus(item, 'liked', item.kind, '2026-12-21T10:00:00.000Z'),
      'Топчик',
    ),
  );
  neverAnswers(services);
  const { result } = renderHook(() => useTitle('tv', 1399), { wrapper });
  await waitFor(() =>
    expect(result.current.card?.facts.ended).toEqual(expect.any(Number)),
  );
  expect(result.current.data).toBeUndefined();
  expect(result.current.followed).toBe(true);
  expect(result.current.switchable).toBe(false);
});

it('a cancelled series IMDb still counts as running has no switch before TMDB answers: the file knows', async () => {
  const { wrapper, services } = setup();
  neverAnswers(services);
  const github = services.backend.github(services.config.get())!;
  const memory = JSON.parse((await github.imdb())!.text!) as MemoryFile;
  // Без года конца IMDb считает идущими всех.
  memory.titles.tv.ended = '';
  vi.spyOn(github, 'imdb').mockResolvedValue({
    sha: 'm',
    text: JSON.stringify(memory),
  });
  vi.spyOn(github, 'follow').mockResolvedValue({
    sha: 's',
    text: JSON.stringify({
      v: 1,
      titles: { 'tv:94605': { status: 'Canceled' } },
    }),
  });
  const { result } = renderHook(() => useTitle('tv', 94605), { wrapper });
  await waitFor(() => expect(result.current.card?.facts.ended).toBeNull());
  await waitFor(() => expect(result.current.news.status).toBe('Canceled'));
  expect(result.current.followed).toBe(true);
  expect(result.current.switchable).toBe(false);
  // И в «Брошено», где за ним не следят.
  act(() =>
    services.catalog.change(
      setStatus(
        result.current.mine!,
        'dropped',
        'animseries',
        '2026-12-21T10:00:00.000Z',
      ),
      'Брошено',
    ),
  );
  expect(result.current.followed).toBe(false);
  expect(result.current.switchable).toBe(false);
});

it('TMDB does not answer: the page tells the news of the file, which it marks as seen', async () => {
  const { wrapper, services } = setup();
  neverAnswers(services);
  const news = { now: { kind: 'season', season: 3, day: '2099-01-01' } };
  vi.spyOn(
    services.backend.github(services.config.get())!,
    'follow',
  ).mockResolvedValue({
    sha: 's',
    text: JSON.stringify({ v: 1, titles: { 'tv:94605': news } }),
  });
  const { result } = renderHook(() => useTitle('tv', 94605), { wrapper });
  await waitFor(() => expect(result.current.fresh).toBe(true));
  expect(result.current.news).toEqual(news);
});
