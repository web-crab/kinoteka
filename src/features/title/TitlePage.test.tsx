import { screen, waitFor, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import searchFixture from '../../backend/fixtures/tmdb/search.json';
import { searchItems } from '../../shared/tmdb/map';
import type { TmdbSearchResponse } from '../../shared/tmdb/types';
import { expectPhotoShape, expectWholePhoto } from '../../test/photo';
import { renderApp } from '../../test/renderApp';

const response: TmdbSearchResponse = structuredClone(searchFixture);
const reloaded = searchItems(response).find((i) => i.tmdb === 604)!;
const win = () => screen.getByRole('dialog');
const itemOf = (
  services: ReturnType<typeof renderApp>['services'],
  id: string,
) => services.catalog.get().catalog.items.find((i) => i.id === id);
const STATUS_NAMES = ['Напотом', 'Топчик', 'Пойдет', 'Такое', 'Мимо'];

it('the Matrix window', async () => {
  renderApp({ path: '/movie/603' });
  const w = win();
  expect(within(w).getByRole('heading', { name: 'Матрица' })).toBeVisible();
  expect(await within(w).findByText('The Matrix')).toBeVisible();
  expect(
    within(w).getByText('Фильм · 1999 · США, Австралия · 2 ч 16 мин'),
  ).toBeVisible();
  expect(within(w).getByText('18+')).toBeVisible();
  expect(within(w).getByText('фантастика, боевик')).toBeVisible();
  expect(await within(w).findByText('8.7')).toBeVisible();
  expect(within(w).getByText('IMDb')).toBeVisible();
  // Two plates: in the title row on a computer, first in the facts on a phone (CSS picks one).
  expect(
    await within(w).findAllByText('118-е место в топ-250 TMDB'),
  ).toHaveLength(2);
  const lana = within(w).getByRole('button', {
    name: 'Режиссёр Лана Вачовски',
  });
  expect(within(lana).getByText('Лана')).not.toBe(
    within(lana).getByText('Вачовски'),
  );
  expect(
    within(w).getByRole('button', { name: 'Режиссёр Лилли Вачовски' }),
  ).toBeVisible();
  expect(within(w).queryByText(/^Режиссёры?$/)).toBeNull();
  expect(within(w).queryByRole('combobox', { name: 'Что это' })).toBeNull();
  expect(within(w).queryByRole('link', { name: /TMDB/ })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Закрыть' })).toBeNull();
  expect(within(w).getByRole('button', { name: 'Назад' })).toBeVisible();
});

it('awards panel lists the Oscars', async () => {
  renderApp({ path: '/movie/603' });
  const panel = await within(win()).findByRole('region', { name: 'Награды' });
  expect(await within(panel).findByText('4 «Оскара»')).toBeVisible();
  expect(
    await within(panel).findByText('Лучший звуковой монтаж'),
  ).toBeVisible();
  expect(within(panel).getAllByRole('listitem')).toHaveLength(4);
  expect(within(panel).queryByText(/номинаци/)).toBeNull();
});

it('a series: creators, seasons and only the number of Emmys', async () => {
  renderApp({ path: '/tv/1399' });
  const w = win();
  expect(
    await within(w).findByText(
      'Сериал · 2011–2019 · США · 8 сезонов, 73 серии · серия ≈ 1 ч',
    ),
  ).toBeVisible();
  expect(
    within(w).getByRole('button', { name: 'Создатель Дэвид Бениофф' }),
  ).toBeVisible();
  const panel = await within(w).findByRole('region', { name: 'Награды' });
  expect(await within(panel).findByText('59 «Эмми»')).toBeVisible();
  expect(within(panel).queryAllByRole('listitem')).toHaveLength(0);
  expect(within(w).getByRole('button', { name: 'Мимо' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});

it('cast shows 15 people', async () => {
  renderApp({ path: '/movie/603' });
  const cast = await within(win()).findByRole('region', { name: 'В ролях' });
  const people = within(cast).getAllByRole('button');
  expect(people).toHaveLength(15);
  expect(people[0]).toHaveAccessibleName('Киану Ривз Нео');
});

it('collection and similar', async () => {
  renderApp({ path: '/movie/603' });
  const coll = await within(win()).findByRole('region', {
    name: 'Коллекция «Матрица (Коллекция)»',
  });
  const parts = within(coll).getAllByRole('button');
  expect(parts).toHaveLength(4);
  const here = parts.find((b) => b.getAttribute('aria-current') === 'true')!;
  expect(here).toHaveAccessibleName(/^Топчик Матрица сейчас/);
  expect(within(here).getByText('сейчас')).toBeVisible();
  expect(parts.filter((b) => b.hasAttribute('aria-current'))).toHaveLength(1);
  // A mini card shows only the status icon on its poster: no score, place or status name.
  await waitFor(() => expect(within(coll).queryByText('7.1')).toBeNull());
  expect(within(coll).queryByText('№ 118')).toBeNull();
  expect(within(here).getByText('Топчик')).toHaveClass('sr-only');
  const similar = within(win()).getByRole('region', { name: 'Похожее' });
  expect(
    within(similar).queryByRole('button', { name: /^Матрица: / }),
  ).toBeNull();
  expect(
    within(similar).getByRole('button', { name: /^Терминатор 2/ }),
  ).toBeVisible();
});

it('status buttons', async () => {
  const { user, services, backend } = renderApp({
    path: '/movie/604',
    state: { depth: 1, item: reloaded },
  });
  const group = within(win()).getByRole('group', { name: 'Список' });
  for (const name of STATUS_NAMES) {
    expect(within(group).getByRole('button', { name })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  }
  await user.click(within(group).getByRole('button', { name: 'Топчик' }));
  expect(itemOf(services, 'movie:604')).toMatchObject({
    status: 'liked',
    kind: 'film',
    title: 'Матрица: Перезагрузка',
  });
  expect(screen.getByRole('status')).toHaveTextContent(
    '«Матрица: Перезагрузка» → Топчик',
  );
  expect(location.pathname).toBe('/kinoteka/movie/604');
  expect(within(group).getByRole('button', { name: 'Топчик' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await waitFor(() =>
    expect(backend.remote.log()).toContain('Топчик: Матрица: Перезагрузка'),
  );
  const before = backend.remote.log().length;
  await user.click(within(group).getByRole('button', { name: 'Топчик' }));
  await new Promise((r) => setTimeout(r, 50));
  expect(backend.remote.log()).toHaveLength(before);
});

it('an unsaved title shows the tags hint and no trash', () => {
  renderApp({ path: '/movie/604', state: { depth: 1, item: reloaded } });
  expect(within(win()).getByText('Теги — после выбора списка')).toBeVisible();
  expect(
    within(win()).queryByRole('button', { name: 'Убрать из каталога' }),
  ).toBeNull();
});

it('trash asks once more, then removes and closes', async () => {
  const { user, services, backend } = renderApp({ path: '/movie/603' });
  await user.click(
    within(win()).getByRole('button', { name: 'Убрать из каталога' }),
  );
  expect(itemOf(services, 'movie:603')).toBeDefined();
  await user.click(
    within(win()).getByRole('button', { name: 'Точно убрать?' }),
  );
  expect(itemOf(services, 'movie:603')).toBeUndefined();
  await waitFor(() => expect(location.pathname).toBe('/kinoteka/'));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(await screen.findByText('Удалено')).toBeInTheDocument();
  await waitFor(() =>
    expect(backend.remote.log()).toContain('delete: Матрица'),
  );
});

it('404 keeps the window usable', async () => {
  const lost = { ...reloaded, id: 'movie:1', tmdb: 1 };
  const { user } = renderApp({
    path: '/movie/1',
    state: { depth: 1, item: lost },
  });
  expect(
    within(win()).getByRole('heading', { name: 'Матрица: Перезагрузка' }),
  ).toBeVisible();
  expect(await within(win()).findByText('TMDB: ошибка 404')).toBeVisible();
  await user.keyboard('{Escape}');
  await waitFor(() => expect(location.pathname).toBe('/kinoteka/'));
});

it('without a TMDB key', async () => {
  const { user, services } = renderApp({
    path: '/movie/603',
    cfg: { tmdb: '' },
  });
  expect(within(win()).getByText('Нужен ключ TMDB')).toBeVisible();
  expect(within(win()).getByRole('heading', { name: 'Матрица' })).toBeVisible();
  await user.click(within(win()).getByRole('button', { name: 'Пойдет' }));
  expect(itemOf(services, 'movie:603')?.status).toBe('meh');
});

it('poster is 2:3 and starts at the top', () => {
  renderApp({ path: '/movie/603' });
  const poster = within(win()).getByTestId('window-poster');
  expect(poster).toHaveClass('self-start');
  expect(poster).toHaveClass('aspect-[2/3]');
});

it('the faces of the cast are whole 2:3 photos, not circles', async () => {
  renderApp({ path: '/movie/603', images: 'cdn' });
  const cast = await within(win()).findByRole('region', { name: 'В ролях' });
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

it('a person opens one window deeper', async () => {
  const { user } = renderApp({ path: '/movie/603' });
  await user.click(
    await within(win()).findByRole('button', {
      name: 'Режиссёр Лана Вачовски',
    }),
  );
  expect(location.pathname).toMatch(/^\/kinoteka\/person\/\d+$/);
  expect(history.state).toMatchObject({ depth: 2 });
});
