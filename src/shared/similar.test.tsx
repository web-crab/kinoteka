import { QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { useState, type ReactNode } from 'react';
import { expect, it, vi } from 'vitest';
import { ServicesProvider } from '../app/context';
import collection2344 from '../backend/fixtures/tmdb/collection-2344.json';
import movie603 from '../backend/fixtures/tmdb/movie-603.json';
import { createTestServices, TEST_CFG } from '../test/renderApp';
import { fix, removeItem, setStatus } from './domain/catalog';
import type { Catalog, Item } from './domain/types';
import { useMemory } from './memory/queries';
import { useSimilar, useSimilarList } from './similar';
import type { TmdbDetails } from './tmdb/types';
import { mapCollection, mapTitleWindow } from './tmdb/window';

const MATRIX = {
  ...mapTitleWindow(movie603 as TmdbDetails, 'movie'),
  parts: mapCollection(collection2344),
};

/** «Похожее» «Матрицы»: 550 уже в каталоге, 280 новый; у TMDB 550 стоит раньше. */
async function setup(catalog?: Catalog) {
  const { services } = createTestServices({ catalog });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <ServicesProvider services={services}>
      <QueryClientProvider client={services.queryClient}>
        {children}
      </QueryClientProvider>
    </ServicesProvider>
  );
  const memory = renderHook(() => useMemory(), { wrapper });
  await waitFor(() => expect(memory.result.current.settled).toBe(true));
  const open = () => {
    const { result } = renderHook(() => useSimilar(MATRIX), { wrapper });
    return () => result.current.map((c) => [c.item.tmdb, c.status]);
  };
  return { services, wrapper, open };
}

it('a title saved from «Похожее» keeps its place until the window opens again', async () => {
  const { services, open } = await setup();
  const shown = open();
  expect(shown()).toEqual([
    [280, null],
    [550, 'liked'],
  ]);
  const t2 = MATRIX.recommendations.find((i) => i.tmdb === 280)!;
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

it('an own title removed from «Похожее» keeps its place', async () => {
  const { services, open } = await setup();
  const shown = open();
  act(() =>
    services.catalog.change(removeItem('movie:550'), 'Убрано: Бойцовский клуб'),
  );
  expect(shown()).toEqual([
    [280, null],
    [550, null],
  ]);
});

/** Советы TMDB по двадцать на страницу, номерами подряд с 1000; у каждого есть кадр. */
async function setupList(total_pages: number, catalog?: Catalog) {
  const { services, wrapper } = await setup(catalog);
  const asked = vi
    .spyOn(services.backend.tmdb(TEST_CFG)!, 'recommendations')
    .mockImplementation(async (_media, _id, page) => ({
      total_pages,
      results: Array.from({ length: 20 }, (_, i) => ({
        // Последний на странице повторяет первого со следующей.
        id: 1000 + (page - 1) * 19 + i,
        title: 'Фильм',
        backdrop_path: '/frame.jpg',
        overview: 'О чём он',
      })),
    }));
  const pages = () => asked.mock.calls.map((c) => c[2]);
  const list = (hidden: { id: string }[] = [], before?: number) =>
    renderHook(
      () => {
        const [shown, show] = useState(before);
        return useSimilarList('movie', 603, hidden, shown, show);
      },
      { wrapper },
    ).result;
  return { services, pages, list };
}

it('the similar come sixty at a time, full rows in any grid; «Ещё» adds sixty under them, asking TMDB only when it has to', async () => {
  const { pages, list } = await setupList(7);
  const similar = list();
  const sizes = () => similar.current.portions.map((p) => p.length);
  await waitFor(() => expect(similar.current.pending).toBe(false));
  // 5 × 19 + 1 записей, лучший стоит отдельно; неполная порция ждёт следующего ответа.
  expect(pages()).toEqual([1, 2, 3, 4, 5]);
  expect(sizes()).toEqual([60]);
  const first = similar.current.portions[0]!.map((c) => c.item.id);
  expect(first).not.toContain(similar.current.lead!.card.item.id);
  act(() => similar.current.more!());
  await waitFor(() => expect(sizes()).toEqual([60, 60]));
  expect(pages()).toEqual([1, 2, 3, 4, 5, 6, 7]);
  expect(similar.current.portions[0]!.map((c) => c.item.id)).toEqual(first);
  // Остаток уже пришёл: показан сразу, без запроса.
  act(() => similar.current.more!());
  expect(sizes()).toEqual([60, 60, 13]);
  expect(pages()).toHaveLength(7);
  expect(similar.current.more).toBeNull();
  // Открыли заново, ответы в кэше: снова одна порция; «Назад» приносит, сколько их было.
  for (const [before, titles] of [
    [undefined, 60],
    [3, 133],
  ]) {
    const again = list([], before);
    await waitFor(() => expect(again.current.pending).toBe(false));
    expect(again.current.portions.flat()).toHaveLength(titles!);
  }
});

it('the lead is a title not in the catalog; saved from here, it stays the lead', async () => {
  const { services, list } = await setupList(1);
  const save = (id: string) => {
    const item = similar.current.portions[0]!.find((c) => c.item.id === id);
    const { item: found } = item ?? similar.current.lead!.card;
    act(() =>
      services.catalog.change(
        setStatus(found, 'later', 'film', '2026-12-28T10:00:00.000Z'),
        'Напотом: Фильм',
      ),
    );
  };
  let similar = list([{ id: 'movie:1001' }]);
  await waitFor(() => expect(similar.current.pending).toBe(false));
  expect(similar.current.lead).toMatchObject({
    card: { item: { id: 'movie:1000' }, status: null },
    backdrop: '/frame.jpg',
    about: 'О чём он',
  });
  save('movie:1000');
  expect(similar.current.lead).toMatchObject({
    card: { item: { id: 'movie:1000' }, status: 'later' },
  });
  // Открыли снова: он уже свой, а часть коллекции (1001) не показывается нигде.
  similar = list([{ id: 'movie:1001' }]);
  await waitFor(() => expect(similar.current.pending).toBe(false));
  expect(similar.current.lead!.card.item.id).toBe('movie:1002');
  const rest = similar.current.portions[0]!.map((c) => c.item.id);
  expect(rest[0]).toBe('movie:1000');
  expect(rest).not.toContain('movie:1001');
});

it('a lead chosen before the catalog came from GitHub gives way to one not in it; own changes meanwhile do not count', async () => {
  const film = (tmdb: number): Item => ({
    id: `movie:${tmdb}`,
    tmdb,
    media: 'movie',
    kind: 'film',
    title: 'Фильм',
    orig: '',
    year: '',
    poster: '',
  });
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
  await waitFor(() => expect(similar.current.pending).toBe(false));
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
