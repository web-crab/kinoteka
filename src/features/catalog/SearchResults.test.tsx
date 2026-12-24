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
const startsWith = (name: string) =>
  new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(,| |$)`);

function expectCards(el: HTMLElement, names: string[]) {
  const list = within(el).getAllByRole('link');
  expect(list).toHaveLength(names.length);
  // Название и год; дальше может идти то, что добавляет память (оценка, место).
  names.forEach((name, i) =>
    expect(list[i]).toHaveAccessibleName(startsWith(name)),
  );
}

it('one letter shows only own matches', async () => {
  const { user } = await renderApp();
  await user.type(searchbox(), 'м');
  expect(
    within(region('Добавлено')).getByRole('link', {
      name: /^Топчик Матрица 1999(,| |$)/,
    }),
  ).toBeVisible();
  expect(screen.queryByText('Все результаты')).toBeNull();
  expect(screen.queryByText('Пока ничего — продолжайте печатать.')).toBeNull();
});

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

it('people stay whatever the type', async () => {
  const { user } = await renderApp();
  await user.type(searchbox(), 'ри');
  await screen.findByRole('region', { name: 'Люди' });
  await user.click(screen.getByRole('link', { name: /^Сериалы \d+$/ }));
  expectCards(region('Люди'), ['Киану Ривз Актёр']);
  await user.click(screen.getByRole('link', { name: /^Фильмы \d+$/ }));
  expectCards(region('Люди'), ['Киану Ривз Актёр']);
});

it('people are not counted in the types', async () => {
  const { user } = await renderApp();
  await user.type(searchbox(), 'ривз');
  await screen.findByRole('region', { name: 'Люди' });
  expect(screen.getByRole('link', { name: 'Всё 0' })).toBeVisible();
});

it('finds in TMDB after typing', async () => {
  const { user } = await renderApp();
  await user.type(searchbox(), 'матрица');
  const tmdb = region('Все результаты');
  expect(
    await within(tmdb).findByRole('link', {
      name: /^Матрица: Перезагрузка 2003/,
    }),
  ).toBeVisible();
  expect(
    within(tmdb).getByRole('link', { name: /^Аниматрица 2003(,| |$)/ }),
  ).toBeVisible();
  // И своя запись тоже, на своём месте в выдаче TMDB.
  expect(within(tmdb).getAllByRole('link')).toHaveLength(3);
  const own = region('Добавлено');
  expect(within(own).getAllByRole('link')).toHaveLength(1);
  expect(
    within(own).getByRole('link', { name: /^Топчик Матрица 1999(,| |$)/ }),
  ).toBeVisible();
});

it('the kind filter applies to both lists', async () => {
  const { user } = await renderApp();
  await user.click(screen.getByRole('tab', { name: /^Мультфильмы \d+$/ }));
  await user.type(searchbox(), 'мат');
  const tmdb = region('Все результаты');
  await within(tmdb).findByRole('link', {
    name: /^Аниматрица 2003(,| |$)/,
  });
  expect(within(tmdb).getAllByRole('link')).toHaveLength(1);
  expect(screen.queryByRole('region', { name: 'Добавлено' })).toBeNull();
  await user.click(screen.getByRole('link', { name: /^Фильмы \d+$/ }));
  expect(
    await within(tmdb).findByRole('link', {
      name: /^Матрица: Перезагрузка 2003/,
    }),
  ).toBeVisible();
  expect(within(tmdb).getAllByRole('link')).toHaveLength(2);
  expectCards(region('Добавлено'), ['Топчик Матрица 1999']);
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
  expect(within(region('Все результаты')).getByText('Ищу…')).toHaveClass(
    'text-base',
  );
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

it('the query stays after a title is opened and closed', async () => {
  const { user, router } = await renderApp();
  await user.type(searchbox(), 'мат');
  await user.click(
    await within(region('Все результаты')).findByRole('link', {
      name: /^Матрица: Перезагрузка 2003/,
    }),
  );
  expect(router.state.location.pathname).toBe('/movie/604');
  await user.keyboard('{Escape}');
  await waitFor(() => expect(router.state.location.pathname).toBe('/'));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(searchbox()).toHaveValue('мат');
  expect(
    within(region('Все результаты')).getByRole('link', {
      name: /^Матрица: Перезагрузка 2003/,
    }),
  ).toBeVisible();
});
