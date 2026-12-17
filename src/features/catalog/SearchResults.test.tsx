import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import { App } from '../../app/App';
import { TmdbError } from '../../shared/tmdb/client';
import { createTestServices, renderApp } from '../../test/renderApp';
import { expectPhotoShape, expectWholePhoto } from '../../test/photo';
import { seeEverything } from '../../test/seeAll';

afterEach(() => vi.restoreAllMocks());

const searchbox = () => screen.getByRole('searchbox', { name: 'Поиск' });
const region = (name: string) => screen.getByRole('region', { name });
function expectCards(el: HTMLElement, names: string[]) {
  const list = within(el).getAllByRole('button');
  expect(list).toHaveLength(names.length);
  names.forEach((name, i) => expect(list[i]).toHaveAccessibleName(name));
}

it('one letter shows only own matches', async () => {
  const { user } = renderApp();
  await user.type(searchbox(), 'м');
  expect(
    within(region('В каталоге')).getByRole('button', {
      name: 'Топчик Матрица 1999',
    }),
  ).toBeVisible();
  expect(screen.queryByText('Найдено в TMDB')).toBeNull();
  expect(screen.queryByText('Пока ничего — продолжайте печатать.')).toBeNull();
});

it('each part of the results has a big title with its count', async () => {
  const { user } = renderApp();
  await user.type(searchbox(), 'матрица');
  await within(region('Найдено в TMDB')).findAllByRole('button');
  const titles = screen
    .getAllByRole('heading', { level: 2 })
    .map((h) => h.textContent);
  expect(titles).toEqual(['В каталоге 1', 'Найдено в TMDB 2']);
});

it('people come between own titles and TMDB titles, with their count', async () => {
  const { user } = renderApp();
  // «ри» finds own titles, a person and TMDB titles.
  await user.type(searchbox(), 'ри');
  const people = await screen.findByRole('region', { name: 'Люди' });
  const titles = screen
    .getAllByRole('heading', { level: 2 })
    .map((h) => h.textContent);
  expect(titles).toEqual(['В каталоге 3', 'Люди 1', 'Найдено в TMDB 2']);
  expectCards(people, ['Киану Ривз Актёр']);
});

it('people alone: no empty TMDB block under them', async () => {
  const { user } = renderApp();
  await user.type(searchbox(), 'вачовски');
  expectCards(await screen.findByRole('region', { name: 'Люди' }), [
    'Лана Вачовски Режиссёр',
    'Лилли Вачовски Режиссёр',
  ]);
  expect(screen.queryByRole('region', { name: 'Найдено в TMDB' })).toBeNull();
  expect(screen.queryByText('Пока ничего — продолжайте печатать.')).toBeNull();
});

it('a person opens one sheet deep; the query is remembered, the person is no recent title', async () => {
  const { user, container } = renderApp();
  await user.type(searchbox(), 'ривз');
  const people = await screen.findByRole('region', { name: 'Люди' });
  await user.click(
    within(people).getByRole('button', { name: 'Киану Ривз Актёр' }),
  );
  expect(location.pathname).toBe('/kinoteka/person/6384');
  expect(history.state).toMatchObject({ depth: 1 });
  expect(
    await within(screen.getByRole('dialog')).findByRole('heading', {
      name: 'Киану Ривз',
    }),
  ).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Закрыть' }));
  await waitFor(() => expect(location.pathname).toBe('/kinoteka/'));
  await waitFor(() =>
    expect(container.querySelector('dialog')).not.toHaveAttribute('open'),
  );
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

it('people stay whatever the type or the tags', async () => {
  const { user } = renderApp();
  await user.type(searchbox(), 'ри');
  await screen.findByRole('region', { name: 'Люди' });
  await user.click(screen.getByRole('button', { name: /^Сериалы \d+$/ }));
  expectCards(region('Люди'), ['Киану Ривз Актёр']);
  await user.click(screen.getByRole('button', { name: /^Фильмы \d+$/ }));
  await user.click(screen.getByRole('button', { name: /^пересмотреть \d+$/ }));
  expect(screen.queryByRole('region', { name: 'Найдено в TMDB' })).toBeNull();
  expectCards(region('Люди'), ['Киану Ривз Актёр']);
  await user.click(screen.getByRole('button', { name: /^Без тегов \d+$/ }));
  expectCards(region('Люди'), ['Киану Ривз Актёр']);
});

it('people are not counted in the types', async () => {
  const { user } = renderApp();
  await user.type(searchbox(), 'ривз');
  await screen.findByRole('region', { name: 'Люди' });
  expect(screen.getByRole('button', { name: 'Всё 0' })).toBeVisible();
});

it('finds in TMDB after typing', async () => {
  const { user } = renderApp();
  await user.type(searchbox(), 'матрица');
  const tmdb = region('Найдено в TMDB');
  expect(
    await within(tmdb).findByRole('button', {
      name: /^Матрица: Перезагрузка 2003/,
    }),
  ).toBeVisible();
  expect(
    within(tmdb).getByRole('button', { name: 'Аниматрица 2003' }),
  ).toBeVisible();
  expect(within(tmdb).getAllByRole('button')).toHaveLength(2);
  const own = region('В каталоге');
  expect(within(own).getAllByRole('button')).toHaveLength(1);
  expect(
    within(own).getByRole('button', { name: 'Топчик Матрица 1999' }),
  ).toBeVisible();
});

it('a TMDB result in sight shows its country; unknown to IMDb, it keeps its TMDB score', async () => {
  seeEverything();
  const { user } = renderApp();
  await user.type(searchbox(), 'матрица');
  expect(
    await within(region('Найдено в TMDB')).findByRole('button', {
      name: 'Матрица: Перезагрузка 2003 · США рейтинг 7.1',
    }),
  ).toBeVisible();
});

it('the kind filter applies to both lists', async () => {
  const { user } = renderApp();
  await user.click(screen.getByRole('button', { name: /^Мультфильмы \d+$/ }));
  await user.type(searchbox(), 'мат');
  const tmdb = region('Найдено в TMDB');
  await within(tmdb).findByRole('button', {
    name: 'Аниматрица 2003',
  });
  expect(within(tmdb).getAllByRole('button')).toHaveLength(1);
  expect(screen.queryByRole('region', { name: 'В каталоге' })).toBeNull();
  await user.click(screen.getByRole('button', { name: /^Фильмы \d+$/ }));
  expect(
    await within(tmdb).findByRole('button', {
      name: /^Матрица: Перезагрузка 2003/,
    }),
  ).toBeVisible();
  expect(within(tmdb).getAllByRole('button')).toHaveLength(1);
  expectCards(region('В каталоге'), ['Топчик Матрица 1999']);
});

it('in a search, a chosen tag narrows own titles and hides TMDB; «Без тегов» keeps TMDB', async () => {
  const { user } = renderApp();
  await user.type(searchbox(), 'мат');
  const tmdb = region('Найдено в TMDB');
  await within(tmdb).findByRole('button', {
    name: 'Аниматрица 2003',
  });
  expect(screen.getByRole('button', { name: 'Всё 3' })).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'пересмотреть 1' }));
  expectCards(region('В каталоге'), ['Топчик Матрица 1999']);
  expect(screen.queryByRole('region', { name: 'Найдено в TMDB' })).toBeNull();
  expect(screen.getByRole('button', { name: 'Всё 3' })).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Без тегов 2' }));
  expect(screen.queryByRole('region', { name: 'В каталоге' })).toBeNull();
  expect(within(region('Найдено в TMDB')).getAllByRole('button')).toHaveLength(
    2,
  );
});

it('without a TMDB key shows «Нужен ключ TMDB»', async () => {
  const { user } = renderApp({ cfg: { tmdb: '' } });
  await user.type(searchbox(), 'мат');
  expect(screen.getByText('Нужен ключ TMDB')).toBeVisible();
  expect(
    screen.getByText(
      'Чтобы искать по базе фильмов, добавьте ключ в настройках.',
    ),
  ).toBeVisible();
  expect(region('В каталоге')).toBeVisible();
  expect(screen.queryByText('Найдено в TMDB')).toBeNull();
});

it('fast typing shows results of the last query only', async () => {
  const { user } = renderApp();
  await user.type(searchbox(), 'мат');
  await user.clear(searchbox());
  await user.type(searchbox(), 'форрест');
  const tmdb = region('Найдено в TMDB');
  expect(
    await within(tmdb).findByRole('button', {
      name: 'Форрест Гамп 1994',
    }),
  ).toBeVisible();
  expect(within(tmdb).getAllByRole('button')).toHaveLength(1);
  expect(screen.queryByText(/Перезагрузка/)).toBeNull();
});

it('replacing the query hides the results of the old one at once', async () => {
  const { user } = renderApp();
  await user.type(searchbox(), 'мат');
  expect(
    await within(region('Найдено в TMDB')).findByRole('button', {
      name: /^Матрица: Перезагрузка/,
    }),
  ).toBeVisible();
  await user.type(searchbox(), 'форрест', {
    initialSelectionStart: 0,
    initialSelectionEnd: 3,
  });
  expect(searchbox()).toHaveValue('форрест');
  expect(screen.queryByText(/Перезагрузка/)).toBeNull();
  expect(within(region('Найдено в TMDB')).getByText('Ищу…')).toBeVisible();
  expect(within(region('Найдено в TMDB')).getByText('Ищу…')).toHaveClass(
    'text-base',
  );
  expect(
    await within(region('Найдено в TMDB')).findByRole('button', {
      name: 'Форрест Гамп 1994',
    }),
  ).toBeVisible();
});

it('says «Пока ничего» while TMDB finds nothing', async () => {
  const { user } = renderApp();
  await user.type(searchbox(), 'щщщ');
  await waitFor(() =>
    expect(
      screen.getByText('Пока ничего — продолжайте печатать.'),
    ).toBeVisible(),
  );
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
  history.replaceState(null, '', '/kinoteka/');
  render(<App services={services} />);
  await user.type(searchbox(), 'мат');
  expect(
    await within(region('Найдено в TMDB')).findByText('TMDB не принял ключ'),
  ).toBeVisible();
});

it('the clear button empties the query and returns to the search page', async () => {
  const { user } = renderApp();
  await user.type(searchbox(), 'мат');
  await user.click(screen.getByRole('button', { name: 'Очистить' }));
  expect(screen.queryByRole('region', { name: 'В каталоге' })).toBeNull();
  expect(
    screen.getByRole('heading', { level: 2, name: 'Поиск' }),
  ).toBeVisible();
});

it('the query stays after a title is opened and closed', async () => {
  const { user, container } = renderApp();
  await user.type(searchbox(), 'мат');
  await user.click(
    await within(region('Найдено в TMDB')).findByRole('button', {
      name: /^Матрица: Перезагрузка 2003/,
    }),
  );
  expect(location.pathname).toBe('/kinoteka/movie/604');
  await user.click(screen.getByRole('button', { name: 'Закрыть' }));
  await waitFor(() => expect(location.pathname).toBe('/kinoteka/'));
  await waitFor(() =>
    expect(container.querySelector('dialog')).not.toHaveAttribute('open'),
  );
  expect(searchbox()).toHaveValue('мат');
  expect(
    within(region('Найдено в TMDB')).getByRole('button', {
      name: /^Матрица: Перезагрузка 2003/,
    }),
  ).toBeVisible();
});

it('a person photo is 2:3 and whole', async () => {
  const { user } = renderApp({ images: 'cdn' });
  await user.type(searchbox(), 'ривз');
  const people = await screen.findByRole('region', { name: 'Люди' });
  const card = within(people).getByRole('button', { name: 'Киану Ривз Актёр' });
  expectWholePhoto(
    within(card).getByTestId('person-photo'),
    '/4D0PpNI0kmP58hgrwGC3wCjxhnm.jpg',
  );
});

it('a person without a photo gets the first letter in the same 2:3 shape', async () => {
  const { user } = renderApp();
  await user.type(searchbox(), 'вачовски');
  const people = await screen.findByRole('region', { name: 'Люди' });
  for (const name of ['Лана Вачовски Режиссёр', 'Лилли Вачовски Режиссёр']) {
    const card = within(people).getByRole('button', { name });
    const box = within(card).getByTestId('person-photo');
    expectPhotoShape(box);
    expect(box).toHaveTextContent(/^Л$/);
    expect(box.querySelector('img')).toBeNull();
  }
});
