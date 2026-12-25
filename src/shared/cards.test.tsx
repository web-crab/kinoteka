import { QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { expect, it, vi } from 'vitest';
import { ServicesProvider } from '../app/context';
import fixture from '../backend/fixtures/catalog.json';
import { createTestServices } from '../test/renderApp';
import { useCards, useEmmy, useTitleCard, useTop } from './cards';
import { fix } from './domain/catalog';
import type { Catalog, Cfg, Item } from './domain/types';
import type { News } from './follow/news';

// Что на карточке, проверяет `toCard` (domain/card.test.ts); здесь — откуда берут это хуки.
function setup(
  cfg: Partial<Cfg> = {},
  catalog?: Catalog,
  titles: Record<string, News> = {},
) {
  // Каталог фикстур: Матрица «Топчик», Унесённые призраками «Напотом».
  const { backend, services } = createTestServices({ cfg, catalog });
  // Без токена GitHub клиента нет: спрашивать follow.json некому.
  const github = backend.github(services.config.get());
  const follow = vi.fn(async () => ({
    sha: 's',
    text: JSON.stringify({ v: 1, date: '2026-12-25', titles }),
  }));
  if (github) github.follow = follow;
  const omdb = vi.spyOn(
    backend.omdb({ tmdb: '', gh: '', repo: '', omdb: 'k' })!,
    'title',
  );
  const tmdb = backend.tmdb({ tmdb: 'k', gh: '', repo: '' })!;
  const tmdbAsked = vi.fn();
  for (const name of Object.keys(tmdb) as (keyof typeof tmdb)[]) {
    vi.spyOn(tmdb, name).mockImplementation(tmdbAsked);
  }
  const wrapper = ({ children }: { children: ReactNode }) => (
    <ServicesProvider services={services}>
      <QueryClientProvider client={services.queryClient}>
        {children}
      </QueryClientProvider>
    </ServicesProvider>
  );
  return { wrapper, omdb, tmdbAsked, follow };
}

const record = (tmdb: number, over: Partial<Item> = {}): Item => ({
  id: `${over.media ?? 'movie'}:${tmdb}`,
  tmdb,
  media: 'movie',
  kind: 'film',
  title: '',
  orig: '',
  year: '1999',
  poster: '',
  ...over,
});

const MATRIX = record(603);
const SPIRITED = record(129, { kind: 'cartoon' });
const ARCANE = record(94605, { media: 'tv', kind: 'animseries' });

it("useCards: the memory's cards, the catalog's lists and the list's top; nobody asked", async () => {
  const { wrapper, omdb, tmdbAsked } = setup();
  const { result } = renderHook(
    () =>
      useCards([MATRIX, SPIRITED, record(55931)], { status: true, top: 'all' }),
    { wrapper },
  );
  await waitFor(() => expect(result.current.ready).toBe(true));
  const { cards } = result.current;
  expect(cards.map((c) => c.rating)).toEqual([8.7, 8.6, null]);
  // Null: не в каталоге, карточка предлагает «Напотом».
  expect(cards.map((c) => c.status)).toEqual(['liked', 'later', null]);
  expect(cards[1]!.top).toBe(43);
  expect(omdb).not.toHaveBeenCalled();
  expect(tmdbAsked).not.toHaveBeenCalled();
});

it('useCards without a memory: ready, no score at all', async () => {
  const { wrapper } = setup({ gh: '' });
  const { result } = renderHook(() => useCards([MATRIX]), { wrapper });
  await waitFor(() => expect(result.current.ready).toBe(true));
  expect(result.current.cards[0]!.rating).toBeUndefined();
});

it('useTop: the top as cards, numbered in it, own titles with their lists; nobody asked', async () => {
  const { wrapper, omdb, tmdbAsked } = setup();
  const { result } = renderHook(() => useTop('cartoon'), { wrapper });
  expect(result.current).toMatchObject({ pending: true, missing: false });
  await waitFor(() => expect(result.current.pending).toBe(false));
  const { cards } = result.current;
  expect(cards).toHaveLength(250);
  expect(cards[10]).toMatchObject({ top: 11, status: 'later' });
  expect(cards[10]!.item.id).toBe('movie:129');
  expect(result.current.missing).toBe(false);
  expect(omdb).not.toHaveBeenCalled();
  expect(tmdbAsked).not.toHaveBeenCalled();
});

it('useTop without a memory: no cards, missing', async () => {
  const { wrapper } = setup({ gh: '' });
  const { result } = renderHook(() => useTop('all'), { wrapper });
  await waitFor(() => expect(result.current.pending).toBe(false));
  expect(result.current).toMatchObject({ cards: [], missing: true });
});

it("useEmmy: a series' Emmys once it is in sight; a film asks nothing", async () => {
  const { wrapper, omdb } = setup();
  const { result, rerender } = renderHook(
    ({ seen }) => [
      useEmmy(useCards([ARCANE]).cards[0]!, seen),
      useEmmy(useCards([MATRIX]).cards[0]!, seen),
    ],
    { wrapper, initialProps: { seen: false } },
  );
  await waitFor(() => expect(result.current[0]!.rating).toBe(9));
  await new Promise((r) => setTimeout(r, 20));
  expect(omdb).not.toHaveBeenCalled();
  rerender({ seen: true });
  await waitFor(() => expect(result.current[0]!.awards?.text).toBe('Эмми 8'));
  expect(omdb.mock.calls).toEqual([['tt11126994']]);
});

it("useTitleCard: the window's card, its Emmys at once; none without a record", async () => {
  const { wrapper } = setup();
  expect(
    renderHook(() => useTitleCard(undefined), { wrapper }).result.current,
  ).toBeNull();
  const { result } = renderHook(() => useTitleCard(ARCANE), { wrapper });
  await waitFor(() => expect(result.current?.awards?.text).toBe('Эмми 8'));
  expect(result.current?.top).toBe(3);
});

it('useCards: the news on a followed record of the catalog while it is not seen', async () => {
  const catalog = fix(structuredClone(fixture));
  const set = (id: string, over: Partial<Item>) =>
    Object.assign(
      catalog.items.find((i) => i.id === id)!,
      over,
    );
  set('movie:603', { follow: true });
  set('movie:550', { follow: true, seen: '2026-12-20' });
  set('tv:1396', { follow: false });
  const now = { kind: 'trailer' as const, day: '2026-12-20' };
  const ids = ['movie:603', 'movie:550', 'tv:1396', 'tv:94605', 'movie:1'];
  const { wrapper } = setup({}, catalog, {
    ...Object.fromEntries(ids.map((id) => [id, { now }])),
    // Объявлено, но ничего не вышло: коралловой плашки нет.
    'movie:157336': { later: { kind: 'film' }, unreleased: true },
  });
  // Карточке хватает id: остальное о записи берётся из каталога, а не из списка.
  const items = [
    MATRIX,
    record(550),
    record(1396, { media: 'tv', kind: 'series' }),
    ARCANE,
    record(1),
    record(157336),
  ];
  const { result } = renderHook(() => useCards(items), { wrapper });
  await waitFor(() => expect(result.current.cards[0]!.news).toBeDefined());
  expect(result.current.cards.map((c) => c.news?.tone)).toEqual([
    'new',
    undefined,
    undefined,
    'new',
    undefined,
    undefined,
  ]);
  expect(result.current.cards[0]!.news).toEqual({
    badge: 'Трейлер',
    tone: 'new',
    line: 'Новый трейлер',
  });
});

it('useCards does not wait for the follow file', async () => {
  const { wrapper, follow } = setup();
  follow.mockImplementation(() => new Promise(() => {}));
  const { result } = renderHook(() => useCards([ARCANE]), { wrapper });
  await waitFor(() => expect(result.current.ready).toBe(true));
  expect(follow).toHaveBeenCalled();
  expect(result.current.cards[0]!.news).toBeUndefined();
});
