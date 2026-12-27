import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import searchFixture from '../../backend/fixtures/tmdb/search.json';
import { toggleTag } from '../../shared/domain/catalog';
import { searchResults } from '../../shared/tmdb/map';
import type { TmdbSearchResponse } from '../../shared/tmdb/types';
import { expectPlaceholder } from '../../test/photo';
import { renderApp } from '../../test/renderApp';

const response: TmdbSearchResponse = structuredClone(searchFixture);
const reloaded = searchResults(response).items.find((i) => i.tmdb === 604)!;
const win = () => screen.getByRole('dialog');
const itemOf = (
  services: Awaited<ReturnType<typeof renderApp>>['services'],
  id: string,
) => services.catalog.get().catalog.items.find((i) => i.id === id);
const STATUS_NAMES = ['Напотом', 'Топчик', 'Смотрено', 'Брошено'];

it('another part of the collection takes the place of this window: Esc goes where the first part came from', async () => {
  const { user, router } = await renderApp({
    path: '/movie/603?st=liked',
    beneath: ['/?st=liked'],
  });
  const parts = await within(win()).findByRole('region', { name: 'Все части' });
  await user.click(
    await within(parts).findByRole('link', { name: /^Матрица: Перезагрузка/ }),
  );
  expect(
    await within(win()).findByRole('heading', {
      name: 'Матрица: Перезагрузка',
    }),
  ).toBeVisible();
  expect(router.state.location.pathname).toBe('/movie/604');
  expect(router.state.location.search).toEqual({ st: 'liked' });
  expect(router.state.location.state.item?.tmdb).toBe(604);
  expect(router.state.location.state.__TSR_index).toBe(1);
  expect(router.history.length).toBe(2);
  await user.keyboard('{Escape}');
  await waitFor(() => expect(router.state.location.pathname).toBe('/'));
  expect(router.state.location.state.__TSR_index).toBe(0);
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
});

it('a direct link to a part: another part in its place, Esc to the catalog', async () => {
  const { user, router } = await renderApp({ path: '/movie/603' });
  const parts = await within(win()).findByRole('region', { name: 'Все части' });
  await user.click(
    await within(parts).findByRole('link', { name: /^Матрица: Перезагрузка/ }),
  );
  await waitFor(() =>
    expect(router.state.location.pathname).toBe('/movie/604'),
  );
  expect(router.state.location.state.__TSR_index).toBe(0);
  expect(router.history.length).toBe(1);
  await user.keyboard('{Escape}');
  await waitFor(() => expect(router.state.location.pathname).toBe('/'));
  expect(router.history.length).toBe(1);
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
});

it('«Похожее» opens its title a step of history above the window', async () => {
  const { user, router } = await renderApp({ path: '/movie/603' });
  const similar = await within(win()).findByRole('region', {
    name: 'Похожее',
  });
  await user.click(
    within(similar).getByRole('link', { name: /^Терминатор 2/ }),
  );
  await waitFor(() =>
    expect(router.state.location.pathname).toBe('/movie/280'),
  );
  expect(router.state.location.state.__TSR_index).toBe(1);
  expect(router.history.length).toBe(2);
});

it('trash asks once more, then removes; the window stays', async () => {
  const { user, services, backend, router } = await renderApp({
    path: '/movie/603',
  });
  const lists = await within(win()).findByRole('group', { name: 'Список' });
  await user.click(
    within(win()).getByRole('button', { name: 'Убрать из кинотеки' }),
  );
  expect(itemOf(services, 'movie:603')).toBeDefined();
  await user.click(
    within(win()).getByRole('button', { name: 'Точно убрать?' }),
  );
  expect(itemOf(services, 'movie:603')).toBeUndefined();
  expect(await screen.findByText('Удалено')).toBeInTheDocument();
  await new Promise((r) => setTimeout(r, 50));
  expect(router.state.location.pathname).toBe('/movie/603');
  expect(router.history.length).toBe(1);
  const title = within(win()).getByRole('heading', { name: 'Матрица' });
  expect(document.activeElement).toBe(title);
  for (const name of STATUS_NAMES) {
    expect(within(lists).getByRole('button', { name })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  }
  expect(within(win()).queryByRole('button', { name: /Тег/ })).toBeNull();
  expect(
    within(win()).queryByRole('button', { name: 'Убрать из кинотеки' }),
  ).toBeNull();
  await waitFor(() =>
    expect(backend.remote.log()).toContain('delete: Матрица'),
  );
});

it('404 keeps the window usable: the title can be saved, removed and saved again', async () => {
  const lost = { ...reloaded, id: 'movie:1', tmdb: 1 };
  const { user, services, router } = await renderApp({
    path: '/movie/1',
    beneath: ['/'],
    item: lost,
  });
  expect(
    within(win()).getByRole('heading', { name: 'Матрица: Перезагрузка' }),
  ).toBeVisible();
  expect(await within(win()).findByText('TMDB: ошибка 404')).toBeVisible();
  const lists = within(win()).getByRole('group', { name: 'Список' });
  await user.click(within(lists).getByRole('button', { name: 'Напотом' }));
  expect(itemOf(services, 'movie:1')).toMatchObject({
    title: 'Матрица: Перезагрузка',
  });
  await user.click(
    within(win()).getByRole('button', { name: 'Убрать из кинотеки' }),
  );
  await user.click(
    within(win()).getByRole('button', { name: 'Точно убрать?' }),
  );
  expect(itemOf(services, 'movie:1')).toBeUndefined();
  await user.click(within(lists).getByRole('button', { name: 'Топчик' }));
  expect(itemOf(services, 'movie:1')).toMatchObject({ status: 'liked' });
  await user.keyboard('{Escape}');
  await waitFor(() => expect(router.state.location.pathname).toBe('/'));
});

it("removed without TMDB's answer, a title keeps its name and lists and goes back as it was removed", async () => {
  // Прямая ссылка: записи в history.state нет, TMDB отвечает 404.
  const { user, services } = await renderApp({ path: '/movie/550' });
  expect(await within(win()).findByText('TMDB: ошибка 404')).toBeVisible();
  services.catalog.change(toggleTag('movie:550', 'пересмотреть', false), '');
  await user.click(
    within(win()).getByRole('button', { name: 'Убрать из кинотеки' }),
  );
  await user.click(
    within(win()).getByRole('button', { name: 'Точно убрать?' }),
  );
  expect(itemOf(services, 'movie:550')).toBeUndefined();
  expect(
    within(win()).getByRole('heading', { name: 'Бойцовский клуб' }),
  ).toBeVisible();
  const lists = within(win()).getByRole('group', { name: 'Список' });
  await user.click(within(lists).getByRole('button', { name: 'Смотрено' }));
  expect(itemOf(services, 'movie:550')).toMatchObject({
    title: 'Бойцовский клуб',
    status: 'watched',
    tags: ['с друзьями'],
  });
});

it('without a TMDB key: the title, a hint and the lists', async () => {
  await renderApp({ path: '/movie/603', cfg: { tmdb: '' } });
  expect(within(win()).getByRole('heading', { name: 'Матрица' })).toBeVisible();
  expect(within(win()).getByText('Нужен ключ TMDB')).toBeVisible();
  expect(within(win()).getByRole('group', { name: 'Список' })).toBeVisible();
  expect(
    within(win()).getByRole('button', { name: 'Убрать из кинотеки' }),
  ).toBeVisible();
});

// CDN TMDB отвечает с Access-Control-Allow-Origin только на запрос с Origin и не пишет Vary:
// Origin, на год: картинка, которую старый сайт загрузил без CORS (люди в w185, размер фото
// режиссёра), с CORS из кэша браузера падает.
it("a director's photo that fails with CORS loads again without it, then gives way to a placeholder", async () => {
  await renderApp({ path: '/movie/603', images: 'cdn' });
  const lana = await within(win()).findByRole('link', {
    name: /Лана Вачовски/,
  });
  const box = within(lana).getByTestId('person-photo');
  const img = () => box.querySelector('img');
  const src = 'https://image.tmdb.org/t/p/w185/4nE4ttPQBuw1virOz0LYT08c1Vm.jpg';
  expect(img()).toHaveAttribute('crossorigin', 'anonymous');
  fireEvent.error(img()!);
  expect(img()).toHaveAttribute('src', src);
  expect(img()).not.toHaveAttribute('crossorigin');
  fireEvent.error(img()!);
  expectPlaceholder(box, 'person');
});

// Карусель главной грузит тот же w1280 без CORS: шапка фильма, открытого из неё, получала из кэша
// копию без заголовка и оставалась без фона.
it('a backdrop that fails with CORS loads again without it', async () => {
  await renderApp({ path: '/movie/603', images: 'cdn' });
  await within(win()).findByRole('region', { name: 'Кадры' });
  const img = () => win().querySelector('.window-backdrop img');
  const src =
    'https://image.tmdb.org/t/p/w1280/icmmSD4vTTDKOq2vvdulafOGw93.jpg';
  expect(img()).toHaveAttribute('crossorigin', 'anonymous');
  fireEvent.error(img()!);
  expect(img()).toHaveAttribute('src', src);
  expect(img()).not.toHaveAttribute('crossorigin');
});

it('a person opens one window deeper', async () => {
  const { user, router } = await renderApp({
    path: '/movie/603',
    beneath: ['/'],
  });
  await user.click(
    await within(win()).findByRole('link', {
      name: /Лана Вачовски/,
    }),
  );
  await waitFor(() =>
    expect(router.state.location.pathname).toMatch(/^\/person\/\d+$/),
  );
  expect(router.state.location.state.__TSR_index).toBe(2);
});
