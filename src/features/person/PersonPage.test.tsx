import { screen, waitFor, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { renderApp } from '../../test/renderApp';
import { expectPhotoShape, expectWholePhoto } from '../../test/photo';

const sheet = () => screen.getByRole('dialog');

it('shows the name, the birth line and the bio', async () => {
  renderApp({ path: '/person/6384' });
  expect(
    await within(sheet()).findByRole('heading', { name: 'Киану Ривз' }),
  ).toBeVisible();
  expect(within(sheet()).getByText('1964 г. р. · Бейрут, Ливан')).toBeVisible();
  expect(
    within(sheet()).getByText(/^Канадский актёр\. Известен по ролям/),
  ).toBeVisible();
});

it('counts titles from the catalog', async () => {
  renderApp({ path: '/person/6384' });
  expect(await within(sheet()).findByText('В ваших списках: 1')).toBeVisible();
});

it('puts the bigger section first', async () => {
  renderApp({ path: '/person/6384' });
  const acted = await within(sheet()).findByRole('region', {
    name: 'Актёр · 2',
  });
  const directed = within(sheet()).getByRole('region', {
    name: 'Режиссёр · 1',
  });
  expect(
    acted.compareDocumentPosition(directed) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  const cards = within(acted).getAllByRole('button');
  expect(cards).toHaveLength(2);
  expect(cards[0]).toHaveAccessibleName(
    'Матрица: Перезагрузка 2003 рейтинг 7.1',
  );
  expect(cards[1]).toHaveAccessibleName('Топчик Матрица 1999 рейтинг 8.2');
});

it('a director comes first when directing is the bigger part', async () => {
  renderApp({ path: '/person/9340' });
  const directed = await within(sheet()).findByRole('region', {
    name: 'Режиссёр · 2',
  });
  expect(within(directed).getAllByRole('button')).toHaveLength(2);
  expect(within(sheet()).queryByRole('region', { name: /^Актёр/ })).toBeNull();
});

it('opens a title from the filmography', async () => {
  const { user } = renderApp({ path: '/person/6384' });
  const acted = await within(sheet()).findByRole('region', {
    name: 'Актёр · 2',
  });
  await user.click(
    within(acted).getByRole('button', {
      name: 'Матрица: Перезагрузка 2003 рейтинг 7.1',
    }),
  );
  expect(location.pathname).toBe('/kinoteka/movie/604');
  expect(history.state).toMatchObject({
    depth: 2,
    item: { id: 'movie:604' },
  });
  expect(
    await within(sheet()).findByRole('heading', {
      name: 'Матрица: Перезагрузка',
    }),
  ).toBeVisible();
});

it('shows the skeleton while loading and the error text on failure', async () => {
  const ok = renderApp({ path: '/person/6384' });
  expect(screen.getByTestId('person-skeleton')).toBeInTheDocument();
  await waitFor(() =>
    expect(screen.queryByTestId('person-skeleton')).toBeNull(),
  );
  ok.unmount();
  renderApp({ path: '/person/1' });
  expect(await within(sheet()).findByText('TMDB: ошибка 404')).toBeVisible();
  expect(screen.queryByTestId('person-skeleton')).toBeNull();
  expect(
    within(sheet()).getByRole('button', { name: 'Закрыть' }),
  ).toBeVisible();
});

it('the photo is 2:3 and whole, in the two sizes TMDB has for people', async () => {
  renderApp({ path: '/person/6384', images: 'cdn' });
  await within(sheet()).findByRole('heading', { name: 'Киану Ривз' });
  expectWholePhoto(
    within(sheet()).getByTestId('person-photo'),
    '/4D0PpNI0kmP58hgrwGC3wCjxhnm.jpg',
  );
});

it('without a photo the page shows the first letter in the 2:3 shape', async () => {
  renderApp({ path: '/person/9340' });
  await within(sheet()).findByRole('heading', { name: 'Лана Вачовски' });
  const box = within(sheet()).getByTestId('person-photo');
  expectPhotoShape(box);
  expect(box).toHaveTextContent(/^Л$/);
});
