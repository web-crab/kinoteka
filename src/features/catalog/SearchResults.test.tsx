import { act, screen, waitFor, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { renderApp } from '../../test/renderApp';

const searchbox = () => screen.getByRole('searchbox', { name: 'Поиск' });
const region = (name: string) => screen.getByRole('region', { name });

it('a person opens one step deep; «Назад» returns the query', async () => {
  const { user, router } = await renderApp();
  await user.type(searchbox(), 'ривз');
  const people = await screen.findByRole('region', { name: 'Люди' });
  await user.click(
    within(people).getByRole('link', { name: 'Киану Ривз Актёр' }),
  );
  await waitFor(() =>
    expect(router.state.location.pathname).toBe('/person/6384'),
  );
  expect(router.state.location.state.__TSR_index).toBe(2);
  expect(
    await screen.findByRole('heading', { name: 'Киану Ривз' }),
  ).toBeVisible();
  act(() => router.history.back());
  await waitFor(() => expect(router.state.location.pathname).toBe('/search'));
  expect(searchbox()).toHaveValue('ривз');
});

it('fast typing shows results of the last query only', async () => {
  const { user } = await renderApp();
  await user.type(searchbox(), 'мат');
  await user.clear(searchbox());
  await user.type(searchbox(), 'форрест');
  const tmdb = region('В каталоге');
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
    await within(region('В каталоге')).findByRole('link', {
      name: /^Матрица: Перезагрузка/,
    }),
  ).toBeVisible();
  await user.type(searchbox(), 'форрест', {
    initialSelectionStart: 0,
    initialSelectionEnd: 3,
  });
  expect(searchbox()).toHaveValue('форрест');
  expect(screen.queryByText(/Перезагрузка/)).toBeNull();
  expect(within(region('В каталоге')).getByText('Ищем…')).toBeVisible();
  expect(
    await within(region('В каталоге')).findByRole('link', {
      name: /^Форрест Гамп 1994(,| |$)/,
    }),
  ).toBeVisible();
});

it('the clear button empties the query and returns to the search page', async () => {
  const { user } = await renderApp();
  await user.type(searchbox(), 'мат');
  await user.click(screen.getByRole('button', { name: 'Очистить' }));
  expect(screen.queryByRole('region', { name: 'В коллекции' })).toBeNull();
  expect(
    screen.getByRole('heading', { level: 2, name: 'Поиск' }),
  ).toBeVisible();
});

it('Enter moves the focus to the first card found', async () => {
  const { user } = await renderApp();
  await user.type(searchbox(), 'матрица');
  const [first] = within(region('В коллекции')).getAllByRole('link');
  await user.keyboard('{Enter}');
  expect(first).toHaveFocus();
});

it('the type menu marks the chosen type with all own titles unfolded too', async () => {
  const { user } = await renderApp({ path: '/search?q=а&kind=film&all=true' });
  await user.click(await screen.findByRole('button', { name: 'Фильмы' }));
  const menu = screen.getByRole('group', { name: 'Тип' });
  expect(within(menu).getByRole('link', { current: 'page' })).toHaveTextContent(
    'Фильмы',
  );
});

it('«В коллекции» does not push the results down when the first own title is saved from them', async () => {
  const { user } = await renderApp();
  const own = () => screen.queryByRole('region', { name: 'В коллекции' });
  await user.type(searchbox(), 'перезагрузка');
  const later = await within(region('В каталоге')).findByRole('button', {
    name: 'Напотом: Матрица: Перезагрузка',
  });
  expect(own()).toBeNull();
  await user.click(later);
  expect(later).toHaveAttribute('aria-pressed', 'true');
  expect(own()).toBeNull();
  // Другой запрос — другая выдача: сохранённое стоит своим.
  await user.type(searchbox(), '{Backspace}');
  expect(own()).toBeVisible();
});
