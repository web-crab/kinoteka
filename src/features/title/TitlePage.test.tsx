import { screen, waitFor, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import searchFixture from '../../backend/fixtures/tmdb/search.json';
import type { TmdbSearchResponse } from '../../shared/tmdb/types';
import { searchItems } from '../../shared/tmdb/map';
import { renderApp } from '../../test/renderApp';
import { expectPhotoShape, expectWholePhoto } from '../../test/photo';

/** The TMDB score next to the kind select: a hidden «рейтинг» and the number. */
const rating = (value: string) => (_: string, el: Element | null) =>
  el?.tagName === 'SPAN' && el.textContent === `рейтинг ${value}`;

const response: TmdbSearchResponse = structuredClone(searchFixture);
const reloaded = searchItems(response).find((i) => i.tmdb === 604)!;
const sheet = () => screen.getByRole('dialog');
const itemOf = (
  services: ReturnType<typeof renderApp>['services'],
  id: string,
) => services.catalog.get().catalog.items.find((i) => i.id === id);

it('shows an unsaved title from history state with the tags hint', () => {
  renderApp({ path: '/movie/604', state: { depth: 1, item: reloaded } });
  const dialog = sheet();
  expect(
    within(dialog).getByRole('heading', { name: 'Матрица: Перезагрузка' }),
  ).toBeVisible();
  expect(
    within(dialog).getByText(
      'Сначала выберите статус — потом можно ставить теги.',
    ),
  ).toBeVisible();
  for (const name of ['Напотом', 'Топчик', 'Пойдет', 'Такое', 'Мимо']) {
    expect(within(dialog).getByRole('button', { name })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  }
  expect(within(dialog).getByRole('link', { name: 'TMDB' })).toHaveAttribute(
    'href',
    'https://www.themoviedb.org/movie/604',
  );
  expect(within(dialog).queryByRole('button', { name: 'Удалить' })).toBeNull();
});

it('choosing a status adds the title and keeps the page open', async () => {
  const { user, services, backend } = renderApp({
    path: '/movie/604',
    state: { depth: 1, item: reloaded },
  });
  await user.click(within(sheet()).getByRole('button', { name: 'Топчик' }));
  const saved = itemOf(services, 'movie:604');
  expect(saved).toMatchObject({
    status: 'liked',
    kind: 'film',
    title: 'Матрица: Перезагрузка',
  });
  expect(saved?.added).toEqual(expect.any(String));
  expect(saved?.updated).toBe(saved?.added);
  expect(
    within(sheet()).getByRole('button', { name: 'Топчик' }),
  ).toHaveAttribute('aria-pressed', 'true');
  expect(within(sheet()).getByRole('status')).toHaveTextContent(
    '«Матрица: Перезагрузка» → Топчик',
  );
  expect(location.pathname).toBe('/kinoteka/movie/604');
  expect(
    within(sheet()).getByRole('heading', { name: 'Матрица: Перезагрузка' }),
  ).toBeVisible();
  expect(
    within(sheet()).getByRole('textbox', { name: 'Новый тег' }),
  ).toBeVisible();
  await waitFor(() =>
    expect(backend.remote.log()).toContain('Топчик: Матрица: Перезагрузка'),
  );
});

it('a kind change of a saved title is saved', async () => {
  const { user, services, backend } = renderApp({ path: '/movie/603' });
  await user.selectOptions(
    within(sheet()).getByRole('combobox', { name: 'Что это' }),
    'Мультфильм',
  );
  expect(itemOf(services, 'movie:603')?.kind).toBe('cartoon');
  await waitFor(() => expect(backend.remote.log()).toContain('kind: Матрица'));
});

it('the kind chosen before saving is used when adding', async () => {
  const { user, services } = renderApp({
    path: '/movie/604',
    state: { depth: 1, item: reloaded },
  });
  const select = within(sheet()).getByRole('combobox', { name: 'Что это' });
  await user.selectOptions(select, 'Мультфильм');
  expect(select).toHaveValue('cartoon');
  expect(itemOf(services, 'movie:604')).toBeUndefined();
  await user.click(within(sheet()).getByRole('button', { name: 'Пойдет' }));
  expect(itemOf(services, 'movie:604')).toMatchObject({
    kind: 'cartoon',
    status: 'meh',
  });
});

it('toggles tags and adds a new one', async () => {
  const { user, services, backend } = renderApp({ path: '/movie/603' });
  const dialog = sheet();
  expect(
    within(dialog).getByRole('button', { name: 'пересмотреть' }),
  ).toHaveAttribute('aria-pressed', 'true');
  await user.click(within(dialog).getByRole('button', { name: 'с друзьями' }));
  expect(
    within(dialog).getByRole('button', { name: 'с друзьями' }),
  ).toHaveAttribute('aria-pressed', 'true');
  const input = within(dialog).getByRole('textbox', { name: 'Новый тег' });
  await user.type(input, '  #новый ');
  await user.click(within(dialog).getByRole('button', { name: 'Добавить' }));
  expect(within(dialog).getByRole('button', { name: 'новый' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  expect(input).toHaveValue('');
  expect(services.catalog.get().catalog.tags).toContain('новый');
  await waitFor(() =>
    expect(backend.remote.log()).toEqual(
      expect.arrayContaining(['+#с друзьями: Матрица', '+#новый: Матрица']),
    ),
  );
});

it('«Изменить теги» opens the tag manager', async () => {
  const { user } = renderApp({ path: '/movie/603' });
  await user.click(
    within(sheet()).getByRole('button', { name: 'Изменить теги' }),
  );
  expect(location.pathname).toBe('/kinoteka/tags');
  expect(history.state).toMatchObject({ depth: 2 });
  expect(await screen.findByRole('heading', { name: 'Теги' })).toBeVisible();
});

it('shows directors, cast and similar from TMDB', async () => {
  renderApp({ path: '/movie/603' });
  const dialog = sheet();
  const directors = await within(dialog).findByRole('region', {
    name: 'Режиссёр',
  });
  expect(
    within(directors).getByRole('button', { name: 'Лана Вачовски' }),
  ).toBeVisible();
  expect(within(directors).getAllByRole('button')).toHaveLength(2);
  const cast = within(dialog).getByRole('region', { name: 'В ролях' });
  expect(
    within(cast).getByRole('button', { name: 'Киану Ривз Нео' }),
  ).toBeVisible();
  const similar = within(dialog).getByRole('region', { name: 'Похожее' });
  expect(within(similar).getAllByRole('button')).toHaveLength(3);
  expect(
    within(similar).getByRole('button', { name: 'Матрица: Перезагрузка 2003' }),
  ).toBeVisible();
  expect(
    within(dialog).getByText(
      'The Matrix · 1999 · фантастика, боевик · 2 ч 16 мин',
    ),
  ).toBeVisible();
  expect(within(dialog).getByText(rating('8.2'))).toBeVisible();
});

it('a person opens one sheet deeper', async () => {
  const { user } = renderApp({ path: '/movie/603' });
  const directors = await within(sheet()).findByRole('region', {
    name: 'Режиссёр',
  });
  await user.click(
    within(directors).getByRole('button', { name: 'Лана Вачовски' }),
  );
  expect(location.pathname).toMatch(/^\/kinoteka\/person\/\d+$/);
  expect(history.state).toMatchObject({ depth: 2 });
});

it('shows the skeleton while details load', async () => {
  renderApp({ path: '/movie/603' });
  expect(screen.getByTestId('credits-skeleton')).toBeInTheDocument();
  await waitFor(() =>
    expect(screen.queryByTestId('credits-skeleton')).toBeNull(),
  );
  expect(
    within(sheet()).getByRole('region', { name: 'В ролях' }),
  ).toBeVisible();
});

it('deletes after confirmation and goes back', async () => {
  const { user, services, backend } = renderApp({ path: '/movie/603' });
  await user.click(within(sheet()).getByRole('button', { name: 'Удалить' }));
  expect(itemOf(services, 'movie:603')).toBeDefined();
  await user.click(
    within(sheet()).getByRole('button', { name: 'Точно удалить?' }),
  );
  expect(itemOf(services, 'movie:603')).toBeUndefined();
  await waitFor(() => expect(location.pathname).toBe('/kinoteka/'));
  expect(await screen.findByText('Удалено')).toBeInTheDocument();
  await waitFor(() =>
    expect(backend.remote.log()).toContain('delete: Матрица'),
  );
});

it('a direct link without a TMDB key says «Нужен ключ TMDB»', () => {
  renderApp({ path: '/movie/604', cfg: { tmdb: '' } });
  expect(within(sheet()).getByText('Нужен ключ TMDB')).toBeVisible();
  expect(screen.queryByTestId('credits-skeleton')).toBeNull();
});

it('a direct link to an unknown id shows «TMDB: ошибка 404»', async () => {
  renderApp({ path: '/movie/999' });
  expect(screen.getByTestId('credits-skeleton')).toBeInTheDocument();
  expect(await within(sheet()).findByText('TMDB: ошибка 404')).toBeVisible();
});

it('series show «Создатели»', async () => {
  renderApp({ path: '/tv/1399' });
  const creators = await within(sheet()).findByRole('region', {
    name: 'Создатели',
  });
  expect(
    within(creators).getByRole('button', { name: 'Дэвид Бениофф' }),
  ).toBeVisible();
  expect(
    within(sheet()).getByText(
      'Game of Thrones · 2011 · НФ и фэнтези, драма, боевик и приключения · 8 сез.',
    ),
  ).toBeVisible();
  expect(within(sheet()).getByText(rating('8.4'))).toBeVisible();
  expect(within(sheet()).getByRole('button', { name: 'Мимо' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});

it('the faces of the cast are whole 2:3 photos, not circles', async () => {
  renderApp({ path: '/movie/603', images: 'cdn' });
  const cast = await within(sheet()).findByRole('region', { name: 'В ролях' });
  const keanu = within(cast).getByRole('button', { name: /^Киану Ривз/ });
  expectWholePhoto(
    within(keanu).getByTestId('person-photo'),
    '/4D0PpNI0kmP58hgrwGC3wCjxhnm.jpg',
  );
  const weaving = within(cast).getByRole('button', { name: /^Хьюго Уивинг/ });
  const box = within(weaving).getByTestId('person-photo');
  expectPhotoShape(box);
  expect(box).toHaveTextContent(/^Х$/);
});
