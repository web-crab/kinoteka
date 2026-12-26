import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import { TmdbError } from '../../shared/tmdb/client';
import {
  createTestServices,
  renderApp,
  renderAppWith,
} from '../../test/renderApp';

afterEach(() => vi.restoreAllMocks());

const searchbox = () => screen.getByRole('searchbox', { name: 'Поиск' });
const region = (name: string) => screen.getByRole('region', { name });

it('a person opens one sheet deep; the query is remembered, the person is no recent title', async () => {
  const { user, router } = await renderApp();
  await user.type(searchbox(), 'ривз');
  const people = await screen.findByRole('region', { name: 'Люди' });
  await user.click(
    within(people).getByRole('link', { name: 'Киану Ривз Актёр' }),
  );
  await waitFor(() =>
    expect(router.state.location.pathname).toBe('/person/6384'),
  );
  expect(router.state.location.state.__TSR_index).toBe(1);
  expect(
    await within(screen.getByRole('dialog')).findByRole('heading', {
      name: 'Киану Ривз',
    }),
  ).toBeVisible();
  await user.keyboard('{Escape}');
  await waitFor(() => expect(router.state.location.pathname).toBe('/'));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(searchbox()).toHaveValue('ривз');
  await user.click(screen.getByRole('button', { name: 'Очистить' }));
  expect(
    within(screen.getByRole('list', { name: 'Недавние запросы' })).getByRole(
      'button',
      { name: 'ривз' },
    ),
  ).toBeVisible();
  expect(screen.queryByRole('region', { name: 'Недавно открытые' })).toBeNull();
});

it('fast typing shows results of the last query only', async () => {
  const { user } = await renderApp();
  await user.type(searchbox(), 'мат');
  await user.clear(searchbox());
  await user.type(searchbox(), 'форрест');
  const tmdb = region('Все результаты');
  expect(
    await within(tmdb).findByRole('link', {
      name: /^Форрест Гамп 1994(,| |$)/,
    }),
  ).toBeVisible();
  expect(within(tmdb).getAllByRole('link')).toHaveLength(1);
  expect(screen.queryByText(/Перезагрузка/)).toBeNull();
});

it('replacing the query hides the results of the old one at once', async () => {
  const { user } = await renderApp();
  await user.type(searchbox(), 'мат');
  expect(
    await within(region('Все результаты')).findByRole('link', {
      name: /^Матрица: Перезагрузка/,
    }),
  ).toBeVisible();
  await user.type(searchbox(), 'форрест', {
    initialSelectionStart: 0,
    initialSelectionEnd: 3,
  });
  expect(searchbox()).toHaveValue('форрест');
  expect(screen.queryByText(/Перезагрузка/)).toBeNull();
  expect(within(region('Все результаты')).getByText('Ищу…')).toBeVisible();
  expect(
    await within(region('Все результаты')).findByRole('link', {
      name: /^Форрест Гамп 1994(,| |$)/,
    }),
  ).toBeVisible();
});

it('a TMDB error shows in place of the results', async () => {
  const { services, backend } = createTestServices();
  const real = backend.tmdb.bind(backend);
  vi.spyOn(backend, 'tmdb').mockImplementation((cfg) => {
    const client = real(cfg);
    return (
      client && {
        ...client,
        search: () => Promise.reject(new TmdbError(401, 'TMDB не принял ключ')),
      }
    );
  });
  const user = userEvent.setup();
  await renderAppWith(services, { path: '/' });
  await user.type(searchbox(), 'мат');
  expect(
    await within(region('Все результаты')).findByText('TMDB не принял ключ'),
  ).toBeVisible();
});

it('the clear button empties the query and returns to the search page', async () => {
  const { user } = await renderApp();
  await user.type(searchbox(), 'мат');
  await user.click(screen.getByRole('button', { name: 'Очистить' }));
  expect(screen.queryByRole('region', { name: 'Добавлено' })).toBeNull();
  expect(
    screen.getByRole('heading', { level: 2, name: 'Поиск' }),
  ).toBeVisible();
});
