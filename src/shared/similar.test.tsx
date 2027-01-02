import { QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { type ReactNode } from 'react';
import { expect, it, vi } from 'vitest';
import { ServicesProvider } from '../app/context';
import collection2344 from '../backend/fixtures/tmdb/collection-2344.json';
import movie603 from '../backend/fixtures/tmdb/movie-603.json';
import { createTestServices, TEST_CFG } from '../test/renderApp';
import { fix, leaveList, setStatus } from './domain/catalog';
import type { Catalog, Item } from './domain/types';
import { useMemory } from './memory/queries';
import { useSimilar, useSimilarList } from './similar';
import { TmdbError } from './tmdb/client';
import { toItem } from './tmdb/map';
import type { TmdbDetails } from './tmdb/types';
import { mapCollection, mapTitleWindow } from './tmdb/window';

const MATRIX = {
  ...mapTitleWindow(movie603 as TmdbDetails, 'movie'),
  parts: mapCollection(collection2344),
};

function site(catalog?: Catalog) {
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

/** «Похожие» «Матрицы»: 550 уже в каталоге, 280 новый; у TMDB 550 стоит раньше. */
async function setup(catalog?: Catalog) {
  const { services, wrapper } = site(catalog);
  const memory = renderHook(() => useMemory(), { wrapper });
  await waitFor(() => expect(memory.result.current.settled).toBe(true));
  const open = () => {
    const { result } = renderHook(() => useSimilar(MATRIX), { wrapper });
    return () => result.current.map((c) => [c.item.tmdb, c.status]);
  };
  return { services, wrapper, open };
}

it('a title saved from «Похожие» keeps its place until the window opens again', async () => {
  const { services, open } = await setup();
  const shown = open();
  expect(shown()).toEqual([
    [280, null],
    [550, 'liked'],
  ]);
  const t2 = MATRIX.recommendations.find((r) => r.item.tmdb === 280)!.item;
  act(() =>
    services.catalog.change(
      setStatus(t2, 'later', t2.kind, '2026-12-21T10:00:00.000Z'),
      'Напотом: Терминатор 2',
    ),
  );
  expect(shown()).toEqual([
    [280, 'later'],
    [550, 'liked'],
  ]);
  // Открыли снова: свои оба, в порядке TMDB.
  expect(open()()).toEqual([
    [550, 'liked'],
    [280, 'later'],
  ]);
});

it('an own title taken out of its list from «Похожие» keeps its place', async () => {
  const { services, open } = await setup();
  const shown = open();
  act(() =>
    services.catalog.change(
      leaveList('movie:550', 'liked'),
      'Убрано: Бойцовский клуб',
    ),
  );
  expect(shown()).toEqual([
    [280, null],
    [550, null],
  ]);
});

it('the memory came after the title: the five are chosen again, by its scores', async () => {
  const { services, wrapper } = site();
  const github = services.backend.github(TEST_CFG)!;
  const file = await github.imdb();
  let come: (answer: typeof file) => void = () => {};
  vi.spyOn(github, 'imdb').mockReturnValue(
    new Promise((done) => (come = done)),
  );
  // Десять без оценки, последним — «Форрест Гамп».
  const ids = [...Array.from({ length: 10 }, (_, i) => 1000 + i), 13];
  const recommendations = ids.map((id) => ({ item: film(id), backdrop: '' }));
  const { result } = renderHook(
    () => useSimilar({ ...MATRIX, recommendations }),
    { wrapper },
  );
  const shown = () => result.current.map((c) => c.item.tmdb);
  expect(shown()).toEqual([1000, 1001, 1002, 1003, 1004]);
  act(() => come(file));
  await waitFor(() => expect(shown()).toEqual([1000, 1001, 1002, 1003, 13]));
});

it('the memory read again, a day later, leaves a saved title in its place', async () => {
  const { services, wrapper, open } = await setup();
  const shown = open();
  const { result } = renderHook(() => useMemory().memory, { wrapper });
  const before = result.current;
  const t2 = MATRIX.recommendations.find((r) => r.item.tmdb === 280)!.item;
  act(() =>
    services.catalog.change(
      setStatus(t2, 'later', t2.kind, '2026-12-21T10:00:00.000Z'),
      'Напотом: Терминатор 2',
    ),
  );
  void services.queryClient.invalidateQueries({ queryKey: ['memory'] });
  await waitFor(() => expect(result.current).not.toBe(before));
  expect(shown()).toEqual([
    [280, 'later'],
    [550, 'liked'],
  ]);
});

/** Советы TMDB по двадцать на страницу, номерами подряд с 1000; у каждого есть кадр. */
async function setupList(total_pages: number, catalog?: Catalog) {
  const { services, wrapper } = await setup(catalog);
  const answer = (page: number) => ({
    total_pages,
    results: Array.from({ length: 20 }, (_, i) => ({
      // Последний на странице повторяет первого со следующей.
      id: 1000 + (page - 1) * 19 + i,
      title: 'Фильм',
      backdrop_path: '/frame.jpg',
    })),
  });
  const asked = vi
    .spyOn(services.backend.tmdb(TEST_CFG)!, 'recommendations')
    .mockImplementation(async (_media, _id, page) => answer(page));
  const pages = () => asked.mock.calls.map((c) => c[2]);
  // Первая страница советов приходит с самим фильмом.
  const data = mapTitleWindow(
    { ...(movie603 as TmdbDetails), recommendations: answer(1) },
    'movie',
  );
  const list = (items: Item[] = [], recommendationPages = total_pages) => {
    const parts = items.map((item) => ({ item, day: '' }));
    return renderHook(
      () => useSimilarList({ ...data, parts, recommendationPages }),
      { wrapper },
    ).result;
  };
  return { services, asked, pages, list };
}

const film = (id: number) => toItem({ id, title: 'Фильм' }, 'movie');

it('the banner and the first twenty stand at once, from the answer of the title; the rest of the sixty joins them, and no more', async () => {
  const { list, pages } = await setupList(7);
  const similar = list();
  expect(similar.current.pending).toBe(false);
  const { lead, cards } = similar.current;
  expect(lead).not.toBeNull();
  expect(cards).toHaveLength(19);
  await waitFor(() => expect(similar.current.cards).toHaveLength(60));
  expect(pages()).toEqual([2, 3, 4, 5]);
  expect(similar.current.lead!.card.item.id).toBe(lead!.card.item.id);
  const ids = similar.current.cards.map((c) => c.item.id);
  expect(ids).not.toContain(lead!.card.item.id);
  expect(ids.slice(0, 19)).toEqual(cards.map((c) => c.item.id));
});

it('TMDB has more pages than before, beyond the ones we ask for: nothing is asked again', async () => {
  const { list, pages } = await setupList(12);
  const similar = list();
  await waitFor(() => expect(similar.current.cards).toHaveLength(60));
  expect(list([], 13).current.cards).toHaveLength(60);
  expect(pages()).toEqual([2, 3, 4, 5]);
});

it('with nothing for the banner among the first twenty, the page waits for the rest: a late banner would push the cards down', async () => {
  const onGithub = fix({});
  for (let id = 1000; id < 1020; id++) {
    setStatus(
      film(id),
      'watched',
      'film',
      '2026-12-01T10:00:00.000Z',
    )(onGithub);
  }
  const { list } = await setupList(2, onGithub);
  const similar = list();
  expect(similar.current.pending).toBe(true);
  await waitFor(() => expect(similar.current.pending).toBe(false));
  expect(similar.current.lead!.card.item.id).toBe('movie:1020');
});

it('the rest that did not come leaves the first twenty; asked once more, it comes', async () => {
  const { asked, list } = await setupList(3);
  // Две страницы, каждую спрашивают дважды.
  for (let i = 0; i < 4; i++) {
    asked.mockRejectedValueOnce(new TmdbError(500, 'TMDB: ошибка 500'));
  }
  const similar = list();
  await waitFor(() => expect(similar.current.failed).toBe(true), {
    timeout: 4000,
  });
  expect(similar.current.cards).toHaveLength(19);
  act(() => similar.current.retry());
  await waitFor(() => expect(similar.current.failed).toBe(false));
  expect(similar.current.cards.length).toBeGreaterThan(19);
});

it('the lead is a title not in the catalog; saved from here, it stays the lead', async () => {
  const { services, list } = await setupList(1);
  const save = (id: string) => {
    const item = similar.current.cards.find((c) => c.item.id === id);
    const { item: found } = item ?? similar.current.lead!.card;
    act(() =>
      services.catalog.change(
        setStatus(found, 'later', 'film', '2026-12-28T10:00:00.000Z'),
        'Напотом: Фильм',
      ),
    );
  };
  let similar = list([film(1001)]);
  expect(similar.current.lead).toMatchObject({
    card: { item: { id: 'movie:1000' }, status: null },
    backdrop: '/frame.jpg',
  });
  save('movie:1000');
  expect(similar.current.lead).toMatchObject({
    card: { item: { id: 'movie:1000' }, status: 'later' },
  });
  // Открыли снова: он уже свой, а часть коллекции (1001) не показывается нигде.
  similar = list([film(1001)]);
  expect(similar.current.lead!.card.item.id).toBe('movie:1002');
  const rest = similar.current.cards.map((c) => c.item.id);
  expect(rest[0]).toBe('movie:1000');
  expect(rest).not.toContain('movie:1001');
});

it('a lead chosen before the catalog came from GitHub gives way to one not in it; own changes meanwhile do not count', async () => {
  const onGithub = fix({});
  setStatus(
    film(1000),
    'watched',
    'film',
    '2026-12-01T10:00:00.000Z',
  )(onGithub);
  const { services, list } = await setupList(1, onGithub);
  await services.catalog.idle();
  // Новое устройство: своей копии каталога нет.
  services.catalog.reset();
  const similar = list();
  expect(similar.current.lead!.card.item.id).toBe('movie:1000');
  await act(async () => {
    services.catalog.change(
      setStatus(film(1001), 'later', 'film', '2026-12-28T10:00:00.000Z'),
      'Напотом: Фильм',
    );
    await services.catalog.idle();
  });
  expect(similar.current.lead!.card).toMatchObject({
    item: { id: 'movie:1001' },
    status: 'later',
  });
});
