import { QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { useState, type ReactNode } from 'react';
import { expect, it, vi } from 'vitest';
import { ServicesProvider } from '../app/context';
import { StartContext } from '../app/pages';
import { createTestServices } from '../test/renderApp';
import { markSeen } from './domain/catalog';
import type { Item } from './domain/types';
import type { FileAnswer } from './github/client';
import { useFollowing } from './following';
import { useFrames, useHome } from './home';

// Что на полке, проверяет `shelves` (domain/shelves.test.ts); здесь — откуда берёт это хук.
function setup(asked = true) {
  // Каталог фикстур: три записи в «Напотом», Матрица в «Топчике».
  const { backend, services } = createTestServices();
  const tmdb = backend.tmdb({ tmdb: 'k', gh: '', repo: '' })!;
  const tmdbAsked = vi.fn();
  for (const name of Object.keys(tmdb) as (keyof typeof tmdb)[]) {
    const spy = vi.spyOn(tmdb, name);
    if (asked) spy.mockImplementation(tmdbAsked);
  }
  let open = () => {};
  const Wrapper = ({ children }: { children: ReactNode }) => {
    // Новый объект — страница открыта снова (`Kept`).
    const [start, setStart] = useState({ y: 0 });
    open = () => setStart({ y: 0 });
    return (
      <ServicesProvider services={services}>
        <QueryClientProvider client={services.queryClient}>
          <StartContext value={start}>{children}</StartContext>
        </QueryClientProvider>
      </ServicesProvider>
    );
  };
  return {
    wrapper: Wrapper,
    backend,
    services,
    openAgain: () => open(),
    tmdb,
    tmdbAsked,
  };
}

const shelf = (home: ReturnType<typeof useHome>, key: string) =>
  home.shelves.find((s) => s.key === key);

it('useHome: «Напотом» with the memory’s scores and the top without own titles; nobody asked', async () => {
  const { wrapper, tmdbAsked } = setup();
  const { result } = renderHook(() => useHome(), { wrapper });
  expect(result.current.shelves).toEqual([]);
  await waitFor(() => expect(result.current.shelves).not.toEqual([]));
  const latest = shelf(result.current, 'latest')!.cards;
  expect(latest.map((c) => c.item.status)).toEqual(['later', 'later', 'later']);
  // Карусель: «Напотом», а какого типа там нет — из топа.
  expect(result.current.carousel).toHaveLength(5);
  // Оценки на карточках — из памяти.
  expect(latest.some((c) => typeof c.rating === 'number')).toBe(true);
  const unseen = shelf(result.current, 'top')!;
  expect(unseen.cards.length).toBeGreaterThan(0);
  // Не из каталога: у каждой карточки есть «Напотом».
  expect(unseen.cards.every((c) => c.status === null)).toBe(true);
  expect(tmdbAsked).not.toHaveBeenCalled();
});

it('useHome: a title saved from the top’s shelf stays on it, with its list, and the page as it was', async () => {
  const { wrapper, services } = setup();
  const { result } = renderHook(() => useHome(), { wrapper });
  await waitFor(() => expect(result.current.shelves).not.toEqual([]));
  const page = () =>
    result.current.shelves.map((s) => s.cards.map((c) => c.item.id));
  const before = page();
  const first = shelf(result.current, 'top')!.cards[0]!.item;
  act(() => {
    services.catalog.change((c) => {
      c.items.push({ ...first, status: 'later' });
    }, 'test');
  });
  await waitFor(() =>
    expect(shelf(result.current, 'top')!.cards[0]!.status).toBe('later'),
  );
  expect(page()).toEqual(before);
});

it('useHome: opened again, it holds what was added meanwhile', async () => {
  const { wrapper, services, openAgain } = setup();
  const { result } = renderHook(() => useHome(), { wrapper });
  await waitFor(() => expect(result.current.shelves).not.toEqual([]));
  const added = shelf(result.current, 'top')!.cards[0]!.item;
  /** «Напотом» на странице: карусель и все полки, кроме топа. */
  const later = () => {
    const { carousel, shelves } = result.current;
    const rows = shelves.filter((s) => s.key !== 'top').map((s) => s.cards);
    return [carousel, ...rows].flat().map((c) => c.item.id);
  };
  act(() => {
    services.catalog.change((c) => {
      c.items.unshift({ ...added, status: 'later' });
    }, 'test');
  });
  expect(later()).not.toContain(added.id);
  act(openAgain);
  expect(later()).toContain(added.id);
});

// На новом устройстве страница нарисована раньше, чем каталог пришёл с GitHub.
it('useHome: without the memory, a catalog that came after the page still fills the shelves', async () => {
  const { wrapper, backend, services } = setup();
  services.catalog.reset();
  vi.spyOn(backend.github(services.config.get())!, 'imdb').mockRejectedValue(
    new Error('HTTP 500'),
  );
  const { result } = renderHook(() => useHome(), { wrapper });
  expect(services.catalog.get().catalog.items).toEqual([]);
  await act(() => services.catalog.refresh());
  await waitFor(() => expect(result.current.shelves).not.toEqual([]));
  expect(shelf(result.current, 'latest')?.cards).toHaveLength(3);
});

it('useHome: a title saved from the top’s shelf before the first answer of GitHub stays on it', async () => {
  const { wrapper, services } = setup();
  const onGithub = services.catalog.get().catalog.items.map((i) => i.id);
  await services.catalog.idle();
  // Новое устройство: своей копии каталога нет.
  services.catalog.reset();
  const { result } = renderHook(() => useHome(), { wrapper });
  await waitFor(() => expect(result.current.shelves).not.toEqual([]));
  expect(services.catalog.get().firstIds).toBeUndefined();
  const top = () => shelf(result.current, 'top')!.cards.map((c) => c.item);
  const saved = top().find((i) => !onGithub.includes(i.id))!;
  await act(async () => {
    services.catalog.change((c) => {
      c.items.push({ ...saved, status: 'later' });
    }, 'test');
    await services.catalog.idle();
  });
  expect(services.catalog.get().firstIds).toBeDefined();
  const ids = top().map((i) => i.id);
  expect(ids).toContain(saved.id);
  expect(ids.some((id) => onGithub.includes(id))).toBe(false);
});

it('useHome: the shelf of the top is another tomorrow, but not while the page is open', async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 30, 12) });
  try {
    const { wrapper, services, openAgain } = setup();
    const { result } = renderHook(() => useHome(), { wrapper });
    await waitFor(() => expect(result.current.shelves).not.toEqual([]));
    const top = () => shelf(result.current, 'top')!.cards.map((c) => c.item.id);
    const today = top();
    vi.setSystemTime(new Date(2026, 11, 31, 12));
    act(() =>
      services.catalog.change((c) => void (c.items[0]!.tags = ['t']), 't'),
    );
    expect(top()).toEqual(today);
    act(openAgain);
    expect(top()).not.toEqual(today);
  } finally {
    vi.useRealTimers();
  }
});

it('useHome: the new first in the carousel, whatever its list; the unreleased on no shelf', async () => {
  const { wrapper, backend, services } = setup();
  // Аркейн («Топчик») с новым сезоном, Интерстеллар («Напотом») ещё не вышел.
  vi.spyOn(backend.github(services.config.get())!, 'follow').mockResolvedValue({
    sha: 's',
    text: JSON.stringify({
      v: 1,
      titles: {
        'tv:94605': { now: { kind: 'season', season: 3, day: '2026-12-20' } },
        'movie:157336': { later: { kind: 'film' }, unreleased: true },
      },
    }),
  });
  const { result } = renderHook(() => useHome(), { wrapper });
  await waitFor(() =>
    expect(result.current.carousel[0]?.item.id).toBe('tv:94605'),
  );
  expect(result.current.carousel[0]!.news?.badge).toBe('Новый сезон');
  const shown = [
    ...result.current.carousel,
    ...result.current.shelves.flatMap((s) => s.cards),
  ].map((c) => c.item.id);
  expect(shown).not.toContain('movie:157336');
  // Открыли и вернулись: слайд на месте, только уже без плашки.
  act(() =>
    services.catalog.change(markSeen('tv:94605', '2026-12-20'), 'seen'),
  );
  expect(result.current.carousel[0]!.item.id).toBe('tv:94605');
  expect(result.current.carousel[0]!.news).toBeUndefined();
});

it('useHome: no carousel until «Ждётся» has answered: its slides would be replaced', async () => {
  const { wrapper, backend, services } = setup();
  let answer: (file: FileAnswer) => void = () => {};
  vi.spyOn(backend.github(services.config.get())!, 'follow').mockReturnValue(
    new Promise((done) => (answer = done)),
  );
  const { result } = renderHook(() => useHome(), { wrapper });
  await waitFor(() => expect(result.current.shelves).not.toEqual([]));
  expect(result.current.carousel).toEqual([]);
  answer({ sha: 's', text: '{}' });
  await waitFor(() => expect(result.current.carousel).toHaveLength(5));
});

it('useHome: «Ждётся» asked again after a failure leaves the carousel where it is', async () => {
  const { wrapper, backend, services } = setup();
  const follow = vi.spyOn(backend.github(services.config.get())!, 'follow');
  follow.mockRejectedValue(new Error('HTTP 500'));
  const { result } = renderHook(() => useHome(), { wrapper });
  await waitFor(() => expect(result.current.carousel).toHaveLength(5));
  follow.mockReturnValue(new Promise(() => {}));
  act(() => {
    void services.queryClient.refetchQueries({ queryKey: ['follow'] });
  });
  await waitFor(() =>
    expect(services.queryClient.isFetching({ queryKey: ['follow'] })).toBe(1),
  );
  expect(result.current.carousel).toHaveLength(5);
});

it('useHome: a new season of a watched series is not in the carousel', async () => {
  const { wrapper, backend, services } = setup();
  services.catalog.change((c) => {
    c.items.find((i) => i.id === 'tv:94605')!.status = 'watched';
  }, 'test');
  const season = { kind: 'season', season: 3, day: '2099-01-01' };
  vi.spyOn(backend.github(services.config.get())!, 'follow').mockResolvedValue({
    sha: 's',
    text: JSON.stringify({
      v: 1,
      titles: { 'tv:94605': { now: season, season } },
    }),
  });
  const { result } = renderHook(
    () => ({ home: useHome(), following: useFollowing() }),
    { wrapper },
  );
  await waitFor(() => expect(result.current.following.fresh).toBe(1));
  await waitFor(() => expect(result.current.home.shelves).not.toEqual([]));
  expect(result.current.home.carousel.map((c) => c.item.id)).not.toContain(
    'tv:94605',
  );
});

it('useFrames: each title’s frame from its window’s answer, asked once; none for a title without one', async () => {
  const { wrapper, tmdb, services } = setup(false);
  const title = (media: Item['media'], id: number) =>
    ({ id: `${media}:${id}`, media, tmdb: id }) as Item;
  const items = [title('movie', 603), title('tv', 1399), title('movie', 1)];
  const { result, rerender } = renderHook(() => useFrames(items, 3), {
    wrapper,
  });
  expect(result.current.size).toBe(0);
  // У сериала фикстур нет кадра, у третьей записи — ответа.
  await waitFor(() => expect(result.current.size).toBe(1));
  expect(result.current.get('movie:603')).toBe(
    '/icmmSD4vTTDKOq2vvdulafOGw93.jpg',
  );
  rerender();
  expect(tmdb.details).toHaveBeenCalledTimes(3);
  // Запрос самого окна: оно откроется с готовым ответом.
  expect(
    services.queryClient.getQueryData(['tmdb', 'title', 'movie', 603]),
  ).toBeDefined();
});

it('useFrames: only the first are asked about; back at the start, the frames of the rest stay', async () => {
  const { wrapper, tmdb } = setup(false);
  const items = [
    { id: 'movie:1', media: 'movie', tmdb: 1 },
    { id: 'movie:603', media: 'movie', tmdb: 603 },
  ] as Item[];
  const { result, rerender } = renderHook(
    ({ count }) => useFrames(items, count),
    { wrapper, initialProps: { count: 1 } },
  );
  expect(tmdb.details).toHaveBeenCalledTimes(1);
  rerender({ count: 2 });
  await waitFor(() => expect(result.current.has('movie:603')).toBe(true));
  rerender({ count: 1 });
  expect(result.current.has('movie:603')).toBe(true);
});
