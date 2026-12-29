import { act, screen, waitFor, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import type { Item } from '../../shared/domain/types';
import { renderApp } from '../../test/renderApp';

const searchbox = () => screen.getByRole('searchbox', { name: 'Поиск' });
const main = () => screen.getByRole('main');
const tab = (name: string) => screen.getByRole('link', { name });
const heading = (name: string) =>
  screen.queryByRole('heading', { level: 2, name });
const HINT = 'Здесь появится то, что вы открывали из поиска';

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

it('a title opened from the results is a recent one; nothing goes to the data file', async () => {
  const { user, storage, services, backend } = await renderApp();
  await user.type(searchbox(), 'мат');
  await user.click(matrixCard());
  expect(stored(storage)?.titles.map((t) => t.id)).toEqual(['movie:603']);
  await services.catalog.idle();
  expect(backend.remote.log()).toEqual([]);
});

it('a title opened from a list is no recent title: only those opened from the search are', async () => {
  const { user, storage } = await renderApp({ path: '/liked' });
  await user.click(
    within(main()).getByRole('link', { name: /^Матрица 1999(,| |$)/ }),
  );
  expect(await screen.findByRole('heading', { name: 'Матрица' })).toBeVisible();
  expect(stored(storage)?.titles ?? []).toEqual([]);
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
