import { act, screen, waitFor, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import fixture from '../../backend/fixtures/catalog.json';
import { fix } from '../../shared/domain/catalog';
import type { Catalog, Item } from '../../shared/domain/types';
import { renderApp } from '../../test/renderApp';

const searchbox = () => screen.getByRole('searchbox', { name: 'Поиск' });
const main = () => screen.getByRole('main');
const tab = (name: string) => screen.getByRole('link', { name });
const heading = (name: string) =>
  screen.queryByRole('heading', { level: 2, name });
const HINT = 'Здесь появятся недавние запросы и то, что вы открывали';

const matrix: Item = {
  id: 'movie:603',
  tmdb: 603,
  media: 'movie',
  kind: 'film',
  title: 'Матрица',
  orig: 'The Matrix',
  year: '1999',
  poster: '',
};

function stored(storage: Storage) {
  return JSON.parse(storage.getItem('kt-dev.recent') ?? 'null') as {
    titles: Item[];
  } | null;
}

/** Каталог, в файле данных которого есть эти запросы поиска. */
const withQueries = (...searches: string[]): Catalog => ({
  ...fix(structuredClone(fixture)),
  searches,
});

it('a click on the field opens the search page: «Поиск», no list current; the types count nothing yet', async () => {
  const { user, router } = await renderApp({ path: '/liked' });
  await user.click(searchbox());
  expect(router.state.location.pathname).toBe('/search');
  expect(heading('Поиск')).toBeVisible();
  expect(tab('Топчик 3')).not.toHaveAttribute('aria-current');
  expect(screen.getByRole('tab', { name: 'Всё' })).toBeVisible();
  // Недавних нет — и теги выбирать не из чего.
  expect(screen.queryByRole('group', { name: 'Теги' })).toBeNull();
  expect(screen.getByText(HINT)).toBeVisible();
});

it('typing from a list opens the search page with the results, type and tags with them', async () => {
  const { user } = await renderApp();
  await user.type(searchbox(), 'мат');
  expect(screen.getByRole('region', { name: 'Добавлено' })).toBeVisible();
  expect(screen.getByRole('tablist', { name: 'Тип' })).toBeVisible();
});

it('focus alone does not open the search', async () => {
  const { user, router } = await renderApp();
  while (document.activeElement !== searchbox()) await user.tab();
  expect(router.state.location.pathname).toBe('/later');
  expect(heading('Поиск')).toBeNull();
});

const matrixCard = () =>
  within(screen.getByRole('region', { name: 'Добавлено' })).getByRole('link', {
    name: /^Топчик Матрица 1999(,| |$)/,
  });

it('a card opened from the results saves the query to the data file, once; a click beside the cards does not', async () => {
  const { user, router, services, backend } = await renderApp();
  await user.type(searchbox(), 'мат');
  await user.click(main());
  expect(services.catalog.get().catalog.searches).toBeUndefined();
  await user.click(matrixCard());
  act(() => router.history.back());
  await waitFor(() => expect(router.state.location.pathname).toBe('/search'));
  await user.click(matrixCard());
  expect(services.catalog.get().catalog.searches).toEqual(['мат']);
  await services.catalog.idle();
  expect(backend.remote.catalog().searches).toEqual(['мат']);
  expect(backend.remote.log()).toEqual(['search: мат']);
});

it('without a GitHub token the query stays on the device, with no word about it', async () => {
  const { user, services } = await renderApp({ cfg: { gh: '' } });
  await user.type(searchbox(), 'мат');
  await user.click(matrixCard());
  expect(services.catalog.get().catalog.searches).toEqual(['мат']);
  expect(services.toasts.get()).toBeNull();
});

it('opening a result records the title and the query', async () => {
  const { user, storage, services } = await renderApp();
  await user.type(searchbox(), 'мат');
  await user.click(
    within(screen.getByRole('region', { name: 'Добавлено' })).getByRole(
      'link',
      { name: /^Топчик Матрица 1999(,| |$)/ },
    ),
  );
  expect(stored(storage)?.titles.map((t) => t.id)).toEqual(['movie:603']);
  expect(services.catalog.get().catalog.searches).toEqual(['мат']);
});

it('a title opened from a list is no recent title: only those opened from the search are', async () => {
  const { user, storage } = await renderApp({ path: '/liked' });
  await user.click(
    within(main()).getByRole('link', { name: /^Матрица 1999(,| |$)/ }),
  );
  expect(await screen.findByRole('heading', { name: 'Матрица' })).toBeVisible();
  expect(stored(storage)?.titles ?? []).toEqual([]);
});

it('a query row puts its text in the field; its ✕ removes only it; «Очистить» clears everything', async () => {
  const { user, storage, services, backend } = await renderApp({
    catalog: withQueries('нолан', 'матрица'),
    recent: { titles: [matrix] },
  });
  await user.click(searchbox());
  const queries = () => screen.getByRole('list', { name: 'Недавние запросы' });
  await user.click(within(queries()).getByRole('button', { name: 'матрица' }));
  expect(searchbox()).toHaveValue('матрица');
  expect(screen.getByRole('region', { name: 'Добавлено' })).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Очистить' }));
  expect(heading('Поиск')).toBeVisible();
  await user.click(
    screen.getByRole('button', { name: 'Удалить запрос «нолан»' }),
  );
  expect(
    within(queries())
      .getAllByRole('listitem')
      .map((li) => li.textContent),
  ).toEqual(['матрица']);
  await user.click(screen.getByRole('button', { name: 'Очистить историю' }));
  expect(screen.getByText(HINT)).toBeVisible();
  expect(stored(storage)).toEqual({ titles: [] });
  await services.catalog.idle();
  expect(backend.remote.catalog().searches).toEqual([]);
  expect(backend.remote.log()).toEqual(['-search: нолан', 'clear searches']);
});

it('back to the search from a list, the type counts match the results at once, not a moment later', async () => {
  const { user, router } = await renderApp({ path: '/liked' });
  await user.type(searchbox(), 'форрест');
  await screen.findByRole('region', { name: 'Все результаты' });
  const all = screen.getByRole('tab', { name: /^Всё \d+$/ });
  await waitFor(() => expect(all).not.toHaveAccessibleName('Всё 0'));
  const counted = all.textContent;
  await user.click(tab('Топчик 3'));
  // На списке достаточно долго, чтобы закончилась любая пауза набора.
  await new Promise((r) => setTimeout(r, 400));
  act(() => router.history.back());
  await screen.findByRole('region', { name: 'Все результаты' });
  expect(screen.getByRole('tab', { name: /^Всё \d+$/ })).toHaveTextContent(
    counted!,
  );
});

it('a type with no recent titles says so instead of an empty page', async () => {
  const { user } = await renderApp({
    path: '/search',
    recent: { titles: [matrix] },
  });
  const recent = () => screen.getByRole('region', { name: 'Недавно открытые' });
  expect(within(recent()).getByRole('link', { name: /Матрица/ })).toBeVisible();
  await user.click(screen.getByRole('tab', { name: 'Мультсериалы' }));
  expect(recent()).toHaveTextContent('Среди недавно открытых таких нет');
});
